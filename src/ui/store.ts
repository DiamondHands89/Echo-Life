// App-wide game store: holds the GameState, persists it, records the log
// lines produced by each action (shown as a result popup), manages paid
// entitlements, Time Machine snapshots, and the cross-life trophy case.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { checkDeath, migrate, newGame, PRODUCTS, setEntitlement, type Entitlement, type GameState, type NewLifeOptions } from '../engine';
import { purchase, restorePurchases } from './purchases';

const SAVE_KEY = 'echo-life:save:v1';
const ENTITLEMENTS_KEY = 'echo-life:entitlements';
const LEGACY_PREMIUM_KEY = 'echo-life:premium';
const TROPHIES_KEY = 'echo-life:trophies';
const SNAP_KEY = 'echo-life:snapshots';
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

class GameStore {
  g: GameState | null = null;
  entitlements = new Set<Entitlement>();
  trophies: Trophies = { ribbons: {}, challenges: [], lives: 0 };
  snapshots: Snapshot[] = [];
  loaded = false;
  /** Lines produced by the latest player action(s), shown in a result popup. */
  result: string[] = [];
  private version = 0;
  private listeners = new Set<Listener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private recordedDeathOf: string | null = null;

  get premium(): boolean {
    return this.entitlements.has('premium');
  }

  has(e: Entitlement): boolean {
    return this.entitlements.has(e);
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
      const [save, ents, legacyPrem, trophies, snaps] = await Promise.all(
        [SAVE_KEY, ENTITLEMENTS_KEY, LEGACY_PREMIUM_KEY, TROPHIES_KEY, SNAP_KEY].map((k) => AsyncStorage.getItem(k)),
      );
      if (save) this.g = migrate(JSON.parse(save) as GameState);
      const list: Entitlement[] = ents ? JSON.parse(ents) : [];
      if (legacyPrem === '1' && !list.includes('premium')) list.push('premium');
      this.entitlements = new Set(list);
      if (trophies) this.trophies = { ...this.trophies, ...JSON.parse(trophies) };
      if (snaps) this.snapshots = JSON.parse(snaps);
      if (this.g && !this.g.alive) this.recordedDeathOf = this.g.playerId;
    } catch {
      this.g = null;
    }
    for (const p of PRODUCTS) setEntitlement(p.id, this.entitlements.has(p.id));
    this.loaded = true;
    this.emit();
  }

  private persist() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const data = this.g ? JSON.stringify(this.g) : null;
      (data ? AsyncStorage.setItem(SAVE_KEY, data) : AsyncStorage.removeItem(SAVE_KEY)).catch(() => {});
      AsyncStorage.setItem(SNAP_KEY, JSON.stringify(this.snapshots)).catch(() => {});
    }, 250);
  }

  newLife(opts: NewLifeOptions) {
    this.g = newGame(opts);
    this.result = [];
    this.snapshots = [];
    this.recordedDeathOf = null;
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
    if (!opts.silent && g.playerId === prevPlayer) {
      const fresh: string[] = [];
      fresh.push(...(g.log[entries - 1]?.lines.slice(lastLen) ?? []));
      for (const e of g.log.slice(entries)) fresh.push(...e.lines);
      this.result.push(...fresh);
    }
    if (g.playerId !== prevPlayer) this.snapshots = [];
    this.recordDeath();
    this.persist();
    this.emit();
  }

  private recordDeath() {
    const g = this.g;
    if (!g || g.alive || this.recordedDeathOf === g.playerId) return;
    this.recordedDeathOf = g.playerId;
    const t = this.trophies;
    t.lives++;
    if (g.ribbon) t.ribbons[g.ribbon] = (t.ribbons[g.ribbon] ?? 0) + 1;
    if (g.challenge && g.challengeDone && !t.challenges.includes(g.challenge)) t.challenges.push(g.challenge);
    AsyncStorage.setItem(TROPHIES_KEY, JSON.stringify(t)).catch(() => {});
  }

  /** Time Machine: restore the snapshot taken before a given year was lived. */
  travelBack(index: number) {
    if (!this.has('timeMachine')) return;
    const snap = this.snapshots[index];
    if (!snap) return;
    const g = migrate(JSON.parse(snap.data) as GameState);
    this.snapshots = this.snapshots.slice(0, index);
    this.g = g;
    this.recordedDeathOf = null;
    this.result = [`⏳ You traveled back in time to age ${snap.age}.`];
    this.persist();
    this.emit();
  }

  clearResult() {
    this.result = [];
    this.emit();
  }

  async buy(e: Entitlement): Promise<boolean> {
    const ok = await purchase(e);
    if (ok) await this.grant([e]);
    return ok;
  }

  async restore(): Promise<number> {
    const got = await restorePurchases();
    await this.grant(got);
    return got.length;
  }

  private async grant(list: Entitlement[]) {
    for (const e of list) {
      this.entitlements.add(e);
      setEntitlement(e, true);
    }
    await AsyncStorage.setItem(ENTITLEMENTS_KEY, JSON.stringify([...this.entitlements])).catch(() => {});
    this.emit();
  }

  deleteSave() {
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
