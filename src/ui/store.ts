// App-wide game store: holds the GameState, persists it, and records the
// log lines produced by each action so they can be shown as a result popup.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { newGame, setPremium, type GameState, type NewLifeOptions } from '../engine';
import { purchasePremium, restorePurchases } from './purchases';

const SAVE_KEY = 'echo-life:save:v1';
const PREMIUM_KEY = 'echo-life:premium';

type Listener = () => void;

class GameStore {
  g: GameState | null = null;
  premium = false;
  loaded = false;
  /** Lines produced by the latest player action(s), shown in a result popup. */
  result: string[] = [];
  private version = 0;
  private listeners = new Set<Listener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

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
      const [save, prem] = await Promise.all([AsyncStorage.getItem(SAVE_KEY), AsyncStorage.getItem(PREMIUM_KEY)]);
      if (save) {
        const g = JSON.parse(save) as GameState;
        g.eventHistory ??= {};
        this.g = g;
      }
      this.premium = prem === '1';
    } catch {
      this.g = null;
    }
    setPremium(this.premium);
    this.loaded = true;
    this.emit();
  }

  private persist() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const data = this.g ? JSON.stringify(this.g) : null;
      (data ? AsyncStorage.setItem(SAVE_KEY, data) : AsyncStorage.removeItem(SAVE_KEY)).catch(() => {});
    }, 250);
  }

  newLife(opts: NewLifeOptions) {
    this.g = newGame(opts);
    this.result = [];
    this.persist();
    this.emit();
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
    if (!opts.silent && g.playerId === prevPlayer) {
      const fresh: string[] = [];
      if (g.log.length === entries) fresh.push(...(g.log[entries - 1]?.lines.slice(lastLen) ?? []));
      else {
        fresh.push(...(g.log[entries - 1]?.lines.slice(lastLen) ?? []));
        for (const e of g.log.slice(entries)) fresh.push(...e.lines);
      }
      this.result.push(...fresh);
    }
    this.persist();
    this.emit();
  }

  clearResult() {
    this.result = [];
    this.emit();
  }

  async buyPremium(): Promise<boolean> {
    const ok = await purchasePremium();
    if (ok) await this.setPremiumFlag(true);
    return ok;
  }

  async restore(): Promise<boolean> {
    const ok = await restorePurchases();
    if (ok) await this.setPremiumFlag(true);
    return ok;
  }

  async setPremiumFlag(v: boolean) {
    this.premium = v;
    setPremium(v);
    await AsyncStorage.setItem(PREMIUM_KEY, v ? '1' : '0').catch(() => {});
    this.emit();
  }

  deleteSave() {
    this.g = null;
    this.result = [];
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
