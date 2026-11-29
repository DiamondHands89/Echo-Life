import type { GameState, Person, Relation, Stats } from './types';
import { hasEntitlement } from './entitlements';

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

export function player(g: GameState): Person {
  return g.people[g.playerId];
}

export function ageOf(g: GameState, p: Person): number {
  const end = p.deathYear ?? g.year;
  return end - p.birthYear;
}

export function playerAge(g: GameState): number {
  return ageOf(g, player(g));
}

export function isAlive(p: Person): boolean {
  return p.deathYear === undefined;
}

export function fullName(p: Person): string {
  return `${p.first} ${p.last}`;
}

/** Append a line to the current year of the life log. */
export function say(g: GameState, line: string): void {
  let entry = g.log[g.log.length - 1];
  const age = playerAge(g);
  if (!entry || entry.year !== g.year) {
    entry = { year: g.year, age, lines: [] };
    g.log.push(entry);
  }
  entry.lines.push(line);
}

export function adjust(g: GameState, delta: Partial<Stats>, who: Person = player(g)): void {
  for (const k of Object.keys(delta) as (keyof Stats)[]) {
    who.stats[k] = clamp(Math.round(who.stats[k] + (delta[k] ?? 0)));
  }
}

export function relation(g: GameState, id: string): Relation {
  let r = g.relations[id];
  if (!r) {
    r = { closeness: 50, metYear: g.year };
    g.relations[id] = r;
  }
  return r;
}

/** Closeness at or above this is "good standing". */
export const GOOD_STANDING = 50;

/** Too Adorable: relationships can't fall out of good standing. */
export function adorable(_g?: GameState): boolean {
  return hasEntitlement('tooAdorable');
}

/** Apply the Too Adorable floor to a closeness change. */
export function floorCloseness(before: number, after: number): number {
  if (!adorable() || after >= before) return after;
  return Math.max(after, Math.min(before, GOOD_STANDING));
}

/** Too Adorable: lift every living relationship (and pet) to good standing. */
export function applyAdorable(g: GameState): void {
  if (!adorable(g)) return;
  for (const [id, r] of Object.entries(g.relations)) {
    const p = g.people[id];
    if (!p || p.deathYear !== undefined) continue;
    if (r.closeness < GOOD_STANDING) r.closeness = GOOD_STANDING;
    if (r.social === 'enemy') r.social = 'acquaintance';
  }
  for (const pet of g.pets) if (pet.closeness < GOOD_STANDING) pet.closeness = GOOD_STANDING;
}

export function bump(g: GameState, id: string, delta: number): void {
  const r = relation(g, id);
  r.closeness = floorCloseness(r.closeness, clamp(Math.round(r.closeness + delta)));
}

/** Count of times an action key was used this year; increments it. */
export function countFlag(g: GameState, key: string): number {
  const n = g.yearFlags[key] ?? 0;
  g.yearFlags[key] = n + 1;
  return n;
}

export function flag(g: GameState, key: string): number {
  return g.yearFlags[key] ?? 0;
}

/** Diminishing returns: full effect first use, halves after, 0 after `max` uses. */
export function diminish(g: GameState, key: string, max = 4): number {
  const n = countFlag(g, key);
  if (n >= max) return 0;
  return 1 / (1 + n);
}

export function money(n: number): string {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(Math.round(n));
  if (a >= 1_000_000_000) return `${sign}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1_000_000) return `${sign}$${(a / 1e6).toFixed(2)}M`;
  return `${sign}$${a.toLocaleString('en-US')}`;
}

/**
 * Pays for things on behalf of a child living at home (see household.ts).
 * Returns true/false when it handled the payment, or null to fall back to
 * the player's own money.
 */
type MinorPayer = (g: GameState, amount: number, what: string) => boolean | null;
let minorPayer: MinorPayer | null = null;
export function registerMinorPayer(fn: MinorPayer): void {
  minorPayer = fn;
}

/**
 * Pay for something. Children living at home don't spend their own cash:
 * a parent or guardian pays, depending on generosity and ability to pay.
 * Pass `own` for purchases a parent would never fund (e.g. drugs).
 */
export function spend(g: GameState, amount: number, what: string, opts: { own?: boolean } = {}): boolean {
  if (!opts.own && minorPayer) {
    const handled = minorPayer(g, amount, what);
    if (handled !== null) return handled;
  }
  if (g.money < amount) {
    say(g, `You couldn't afford ${what} (${money(amount)}).`);
    return false;
  }
  g.money -= amount;
  return true;
}

export function pronoun(p: Person, form: 'subj' | 'obj' | 'poss' = 'subj'): string {
  const table = {
    male: { subj: 'he', obj: 'him', poss: 'his' },
    female: { subj: 'she', obj: 'her', poss: 'her' },
    nonbinary: { subj: 'they', obj: 'them', poss: 'their' },
  } as const;
  return table[p.gender][form];
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function netWorth(g: GameState): number {
  const assets = g.assets.reduce((s, a) => s + a.value - (a.loan ?? 0), 0);
  const stocks = Object.entries(g.portfolio ?? {}).reduce((s, [id, h]) => s + h.shares * (g.market?.[id] ?? 0), 0);
  return g.money + assets + stocks - g.education.studentLoans + (g.luxury?.data.businessValue ?? 0);
}

export function inPrison(g: GameState): boolean {
  return !!g.crime.prison;
}
