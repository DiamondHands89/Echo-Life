// Household finances in early life. While the player is a child living with
// family, money for activities comes from the household adults — subject to
// how much they have and how generous they feel — not from the child's cash.

import { ageOf, clamp, isAlive, money, playerAge, registerMinorPayer, say } from './core';
import { kinLabel } from './family';
import { chance } from './rng';
import type { GameState, Person } from './types';

export const ADULT_AGE = 18;

/** Adults the child lives with (parents, grandparents, guardians...). */
export function householdAdults(g: GameState): Person[] {
  return Object.entries(g.relations)
    .filter(([id, r]) => r.household && g.people[id] && isAlive(g.people[id]) && ageOf(g, g.people[id]) >= 18 && id !== g.playerId)
    .map(([id]) => g.people[id]);
}

/** True while household adults pay for the player's activities. */
export function supportedByHousehold(g: GameState): boolean {
  return playerAge(g) < ADULT_AGE && g.livesWithFamily && householdAdults(g).length > 0;
}

export function householdWealth(g: GameState): number {
  return householdAdults(g).reduce((s, p) => s + Math.max(0, p.wealth), 0);
}

export const HOUSEHOLD_TIERS = [
  { min: 0, label: 'Struggling', emoji: '🥫', desc: 'Money is very tight; extras are rare.' },
  { min: 15000, label: 'Getting by', emoji: '🧾', desc: 'Bills get paid, but treats need saving up for.' },
  { min: 80000, label: 'Comfortable', emoji: '🏡', desc: 'The family can afford most everyday things.' },
  { min: 400000, label: 'Well-off', emoji: '💼', desc: 'Lessons, trips and gadgets are within reach.' },
  { min: 2000000, label: 'Wealthy', emoji: '💎', desc: 'Money is rarely a concern.' },
] as const;

export function householdTier(g: GameState): (typeof HOUSEHOLD_TIERS)[number] {
  const w = householdWealth(g);
  let tier: (typeof HOUSEHOLD_TIERS)[number] = HOUSEHOLD_TIERS[0];
  for (const t of HOUSEHOLD_TIERS) if (w >= t.min) tier = t;
  return tier;
}

const tierIndex = (g: GameState) => HOUSEHOLD_TIERS.indexOf(householdTier(g));

/** How likely a household adult is to pay, 0..1. */
export function generosity(g: GameState, p: Person, amount: number): number {
  const ability = p.wealth / Math.max(1, amount);
  if (ability < 1) return 0;
  const closeness = g.relations[p.id]?.closeness ?? 50;
  const comfort = ability >= 50 ? 0.3 : ability >= 10 ? 0.15 : ability >= 3 ? 0 : -0.2;
  return clamp(0.2 + closeness / 140 + comfort, 0.03, 0.97);
}

function label(g: GameState, p: Person): string {
  const k = kinLabel(g, p.id);
  return k ? `your ${k.toLowerCase()} ${p.first}` : p.first;
}

registerMinorPayer((g, amount, what) => {
  if (!supportedByHousehold(g)) return null;
  // Ask the adults most able to pay first.
  const adults = householdAdults(g).sort((a, b) => b.wealth - a.wealth);
  const refused: Person[] = [];
  for (const p of adults) {
    const gen = generosity(g, p, amount);
    if (gen <= 0) continue;
    if (chance(gen)) {
      p.wealth -= amount;
      say(g, `💳 ${label(g, p).replace(/^./, (c) => c.toUpperCase())} paid for ${what} (${money(amount)}).`);
      return true;
    }
    refused.push(p);
  }
  if (refused.length) say(g, `🙅 ${label(g, refused[0]).replace(/^./, (c) => c.toUpperCase())} wouldn't pay for ${what}.`);
  else say(g, `💸 Your family can't afford ${what} (${money(amount)}) right now.`);
  return false;
});

/** Birth line and yearly updates when the family's situation changes. */
export function describeHouseholdFinances(g: GameState): string {
  const t = householdTier(g);
  return `${t.emoji} Your household is ${t.label.toLowerCase()}. ${t.desc}`;
}

export function householdFinanceYear(g: GameState): void {
  if (!supportedByHousehold(g)) {
    delete g.milestones.householdTier;
    return;
  }
  const idx = tierIndex(g);
  const prev = g.milestones.householdTier;
  g.milestones.householdTier = idx;
  if (prev === undefined || prev === idx) return;
  const t = HOUSEHOLD_TIERS[idx];
  say(g, idx > prev ? `📈 Your family's finances improved — the household is now ${t.label.toLowerCase()}.` : `📉 Money got tighter at home — the household is now ${t.label.toLowerCase()}.`);
}
