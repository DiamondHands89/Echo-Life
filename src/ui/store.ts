// App-wide game store: holds the GameState, persists it, records the log
// lines produced by each action (shown as a result popup), and manages paid
// entitlements, gems, rewarded ads, Time Machine snapshots and the trophy case.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import {
  applyAdorable, bundleById, ensureRosters, canAdRevive, checkDeath, continueAs, GEM_PACKS, GEMS_PER_CHALLENGE, GEMS_PER_LIFE, migrate, migrateEntitlements, newGame, PRODUCTS,
  productById, quickRevive, reviveGemCost, setEntitlement, setFeatureEnabled, type Entitlement, type GameState, type NewLifeOptions,
} from '../engine';
import { STUB_AD_SECONDS } from './ads';
import { purchase, restorePurchases } from './purchases';

const SAVE_KEY = 'echo-life:save:v1';
const ENTITLEMENTS_KEY = 'echo-life:entitlements';
const LEGACY_PREMIUM_KEY = 'echo-life:premium';
const TROPHIES_KEY = 'echo-life:trophies';
const SNAP_KEY = 'echo-life:snapshots';
const GEMS_KEY = 'echo-life:gems';
const DISABLED_KEY = 'echo-life:disabled-features';
const MAX_SNAPSHOTS = 5;

type Listener = () => void;

export interface Trophies {
  /** ribbon id -> times earned */
  ribbons: Record<string, number>;
  /** challenge ids completed */
  challenges: string[];
  lives: number;
}

interface Snapshot {
  age: number;
  year: number;
  data: string;
}

export interface AdState {
  secondsLeft: number;
  resolve: (watched: boolean) => void;
}

class GameStore {
  g: GameState | null = null;
  entitlements = new Set<Entitlement>();
  disabled = new Set<Entitlement>();
  gems = 0;
  trophies: Trophies = { ribbons: {}, challenges: [], lives: 0 };
  snapshots: Snapshot[] = [];
  ad: AdState | null = null;
  loaded = false;
  /** Lines produced by the latest player action(s), shown in a result popup. */
  result: string[] = [];
  private version = 0;
  private listeners = new Set<Listener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private adTimer: ReturnType<typeof setInterval> | null = null;
  /** Player id of the last life whose end was recorded in the trophy case. */
  private finalizedOf: string | null = null;

  /** Owned (whether or not it's switched on). */
  has(e: Entitlement): boolean {
    return this.entitlements.has(e);
  }

  enabled(e: Entitlement): boolean {
    return this.entitlements.has(e) && !this.disabled.has(e);
  }

  ownsAll(items: Entitlement[]): boolean {
    return items.every((e) => this.entitlements.has(e));
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  async load() {
    try {
      const keys = [SAVE_KEY, ENTITLEMENTS_KEY, LEGACY_PREMIUM_KEY, TROPHIES_KEY, SNAP_KEY, GEMS_KEY, DISABLED_KEY];
      const [save, ents, legacyPrem, trophies, snaps, gems, disabled] = await Promise.all(keys.map((k) => AsyncStorage.getItem(k)));
      if (save) this.g = migrate(JSON.parse(save) as GameState);
      const raw: string[] = ents ? JSON.parse(ents) : [];
      if (legacyPrem === '1') raw.push('premium');
      this.entitlements = new Set(migrateEntitlements(raw));
      this.disabled = new Set(disabled ? (JSON.parse(disabled) as Entitlement[]) : []);
      if (trophies) this.trophies = { ...this.trophies, ...JSON.parse(trophies) };
      if (snaps) this.snapshots = JSON.parse(snaps);
      this.gems = gems ? Number(gems) || 0 : 0;
    } catch {
      this.g = null;
    }
    this.syncEngine();
    this.loaded = true;
    this.emit();
  }

  private syncEngine() {
    for (const p of PRODUCTS) {
      setEntitlement(p.id, this.entitlements.has(p.id));
      setFeatureEnabled(p.id, !this.disabled.has(p.id));
    }
  }

  private persist() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const data = this.g ? JSON.stringify(this.g) : null;
      (data ? AsyncStorage.setItem(SAVE_KEY, data) : AsyncStorage.removeItem(SAVE_KEY)).catch(() => {});
      AsyncStorage.setItem(SNAP_KEY, JSON.stringify(this.snapshots)).catch(() => {});
    }, 250);
  }

  private persistWallet() {
    AsyncStorage.setItem(GEMS_KEY, String(this.gems)).catch(() => {});
    AsyncStorage.setItem(TROPHIES_KEY, JSON.stringify(this.trophies)).catch(() => {});
  }

  newLife(opts: NewLifeOptions) {
    this.finalizeLife();
    this.g = newGame(opts);
    this.result = [];
    this.snapshots = [];
    this.persist();
    this.emit();
  }

  /** Age up, keeping a snapshot for the Time Machine. */
  ageUp(fn: (g: GameState) => void) {
    const g = this.g;
    if (!g || !g.alive || g.pending.length) return;
    this.snapshots.push({ age: g.year - g.people[g.playerId].birthYear, year: g.year, data: JSON.stringify(g) });
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
    this.act(fn, { silent: true });
  }

  /**
   * Run an engine action. New log lines are collected for the result popup
   * unless `silent` (aging up shows its lines in the life log instead).
   */
  act(fn: (g: GameState) => void, opts: { silent?: boolean } = {}) {
    const g = this.g;
    if (!g) return;
    const entries = g.log.length;
    const lastLen = g.log[entries - 1]?.lines.length ?? 0;
    const prevPlayer = g.playerId;
    fn(g);
    // Fatal actions (an overdose, a botched mission) take effect immediately.
    if (g.alive && g.people[g.playerId].stats.health <= 0) checkDeath(g);
    // New school stage or job: meet the people there.
    ensureRosters(g);
    if (!opts.silent && g.playerId === prevPlayer) {
      const fresh: string[] = [];
      fresh.push(...(g.log[entries - 1]?.lines.slice(lastLen) ?? []));
      for (const e of g.log.slice(entries)) fresh.push(...e.lines);
      this.result.push(...fresh);
    }
    if (g.playerId !== prevPlayer) this.snapshots = [];
    this.persist();
    this.emit();
  }

  /**
   * Record a finished life in the trophy case and pay out gems. Only called
   * once the player moves on (new life / heir), so revives and time travel
   * never double-count a death.
   */
  private finalizeLife() {
    const g = this.g;
    if (!g || g.alive || this.finalizedOf === g.playerId) return;
    this.finalizedOf = g.playerId;
    const t = this.trophies;
    t.lives++;
    if (g.ribbon) t.ribbons[g.ribbon] = (t.ribbons[g.ribbon] ?? 0) + 1;
    this.gems += GEMS_PER_LIFE;
    if (g.challenge && g.challengeDone && !t.challenges.includes(g.challenge)) {
      t.challenges.push(g.challenge);
      this.gems += GEMS_PER_CHALLENGE;
    }
    this.persistWallet();
  }

  /** Generational play: the old life is over for good; carry on as an heir. */
  continueAs(heirId: string) {
    if (!this.g || this.g.alive) return;
    this.finalizeLife();
    this.act((gg) => continueAs(gg, heirId), { silent: true });
  }

  // ------------------------------------------------------------- revives

  reviveCost(): number {
    return this.g ? reviveGemCost(this.g) : 0;
  }

  canAdRevive(): boolean {
    return !!this.g && canAdRevive(this.g);
  }

  reviveWithGems(): boolean {
    const g = this.g;
    if (!g || g.alive) return false;
    const cost = reviveGemCost(g);
    if (this.gems < cost) return false;
    this.gems -= cost;
    this.persistWallet();
    this.act((gg) => quickRevive(gg, 'gems'));
    return true;
  }

  async reviveWithAd(): Promise<boolean> {
    const g = this.g;
    if (!g || g.alive || !canAdRevive(g)) return false;
    const watched = await this.showRewardedAd();
    if (!watched || !this.g || this.g.alive) return false;
    this.act((gg) => quickRevive(gg, 'ad'));
    return true;
  }

  /** Stub rewarded ad: an in-app placeholder with a countdown. */
  showRewardedAd(): Promise<boolean> {
    return new Promise((resolve) => {
      this.ad = { secondsLeft: STUB_AD_SECONDS, resolve };
      this.emit();
      this.adTimer = setInterval(() => {
        if (!this.ad) return;
        this.ad.secondsLeft = Math.max(0, this.ad.secondsLeft - 1);
        if (this.ad.secondsLeft === 0 && this.adTimer) clearInterval(this.adTimer);
        this.emit();
      }, 1000);
    });
  }

  closeAd() {
    const ad = this.ad;
    if (!ad) return;
    if (this.adTimer) clearInterval(this.adTimer);
    this.ad = null;
    ad.resolve(ad.secondsLeft === 0);
    this.emit();
  }

  // ---------------------------------------------------------- time machine

  /** Time Machine: restore the snapshot taken before a given year was lived. */
  travelBack(index: number) {
    if (!this.has('timeMachine')) return;
    const snap = this.snapshots[index];
    if (!snap) return;
    const g = migrate(JSON.parse(snap.data) as GameState);
    this.snapshots = this.snapshots.slice(0, index);
    this.g = g;
    this.result = [`⏳ You traveled back in time to age ${snap.age}.`];
    this.persist();
    this.emit();
  }

  clearResult() {
    this.result = [];
    this.emit();
  }

  // ------------------------------------------------------------- purchases

  /** Buy a single feature or a bundle. */
  async buy(id: string): Promise<boolean> {
    const bundle = bundleById(id);
    const items: Entitlement[] = bundle?.items ?? (productById(id) ? [id as Entitlement] : []);
    if (!items.length) return false;
    const ok = await purchase(id);
    if (ok) {
      if (bundle?.gems) {
        this.gems += bundle.gems;
        this.persistWallet();
      }
      await this.grant(items);
    }
    return ok;
  }

  async buyGems(packId: string): Promise<boolean> {
    const pack = GEM_PACKS.find((p) => p.id === packId);
    if (!pack) return false;
    const ok = await purchase(pack.id);
    if (ok) {
      this.gems += pack.gems;
      this.persistWallet();
      this.emit();
    }
    return ok;
  }

  async restore(): Promise<number> {
    const got = await restorePurchases();
    await this.grant(got);
    return got.length;
  }

  private async grant(list: Entitlement[]) {
    for (const e of list) this.entitlements.add(e);
    this.syncEngine();
    if (this.g) {
      applyAdorable(this.g);
      this.persist();
    }
    await AsyncStorage.setItem(ENTITLEMENTS_KEY, JSON.stringify([...this.entitlements])).catch(() => {});
    this.emit();
  }

  /** Switch an owned feature (e.g. Too Adorable) on or off. */
  setEnabled(e: Entitlement, on: boolean) {
    if (on) this.disabled.delete(e);
    else this.disabled.add(e);
    this.syncEngine();
    AsyncStorage.setItem(DISABLED_KEY, JSON.stringify([...this.disabled])).catch(() => {});
    if (this.g) {
      applyAdorable(this.g);
      this.persist();
    }
    this.emit();
  }

  deleteSave() {
    this.finalizeLife();
    this.g = null;
    this.result = [];
    this.snapshots = [];
    this.persist();
    this.emit();
  }
}

export const store = new GameStore();

/** Re-render whenever the store changes. Returns the store for convenience. */
export function useStore(): GameStore {
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return store;
}

/** The current game; screens below the start screen can assume it exists. */
export function useGame(): GameState {
  const s = useStore();
  return s.g!;
}
