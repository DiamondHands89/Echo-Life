// God Mode: paid tools to reshape your life. Every function is a no-op unless unlocked.

import { clamp, player, say } from './core';
import { hasEntitlement } from './entitlements';
import type { GameState, Stats } from './types';

const ok = () => hasEntitlement('godMode');

export function godAdjustStat(g: GameState, stat: keyof Stats | 'karma', delta: number): void {
  if (!ok()) return;
  if (stat === 'karma') g.karma = clamp(g.karma + delta);
  else player(g).stats[stat] = clamp(player(g).stats[stat] + delta);
}

export function godCureAll(g: GameState): void {
  if (!ok()) return;
  const n = g.illnesses.length;
  g.illnesses = [];
  say(g, `✨ ${n ? `Divine intervention cured ${n} condition${n > 1 ? 's' : ''}.` : 'You were already in perfect health.'}`);
}

export function godClearAddictions(g: GameState): void {
  if (!ok()) return;
  g.addictions = {};
  say(g, `✨ Every craving vanished.`);
}

export function godAdjustPerson(g: GameState, id: string, field: 'closeness' | 'openness' | 'looks' | 'health', delta: number): void {
  if (!ok()) return;
  const p = g.people[id];
  if (!p) return;
  if (field === 'closeness') {
    const r = g.relations[id];
    if (r) r.closeness = clamp(r.closeness + delta);
  } else if (field === 'openness') p.openness = clamp(p.openness + delta);
  else p.stats[field] = clamp(p.stats[field] + delta);
}
