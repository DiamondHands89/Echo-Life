// Substance use and addiction. Legality depends on the current country's laws.

import { adjust, bump, clamp, diminish, money, playerAge, player, say, spend } from './core';
import { arrest } from './crime';
import { familyOf } from './family';
import { chance, int, pick } from './rng';
import type { GameState } from './types';
import { laws } from './world';

export interface Substance {
  id: string;
  label: string;
  emoji: string;
  /** Dependence gained per use. */
  hook: number;
  happiness: number;
  health: number;
  cost: number;
  legal: (g: GameState) => boolean;
  overdose?: number;
}

export const SUBSTANCES: Substance[] = [
  { id: 'alcohol', label: 'Drink alcohol', emoji: '🍺', hook: 6, happiness: 5, health: -2, cost: 40, legal: (g) => playerAge(g) >= laws(g).drinkingAge },
  { id: 'nicotine', label: 'Smoke or vape', emoji: '🚬', hook: 12, happiness: 2, health: -3, cost: 30, legal: (g) => playerAge(g) >= 18 },
  { id: 'cannabis', label: 'Smoke cannabis', emoji: '🌿', hook: 5, happiness: 6, health: -1, cost: 50, legal: (g) => laws(g).cannabis !== 'illegal' && playerAge(g) >= laws(g).cannabisAge },
  { id: 'party', label: 'Take party drugs', emoji: '💊', hook: 12, happiness: 10, health: -6, cost: 120, legal: () => false, overdose: 0.02 },
  { id: 'opioids', label: 'Use opioids', emoji: '💉', hook: 22, happiness: 9, health: -9, cost: 200, legal: () => false, overdose: 0.05 },
];

export const substanceById = (id: string) => SUBSTANCES.find((s) => s.id === id);

export const isAddicted = (g: GameState, id: string) => (g.addictions[id] ?? 0) >= 60;
export const addictionsList = (g: GameState) => Object.entries(g.addictions).filter(([, v]) => v >= 60).map(([id]) => id);

export function takeSubstance(g: GameState, id: string): void {
  const s = substanceById(id);
  if (!s || playerAge(g) < 14) return;
  // Kids pay for this themselves — no parent is funding it.
  if (!spend(g, s.cost, s.label.toLowerCase(), { own: true })) return;
  const k = diminish(g, `sub:${id}`, 4) || 0.3;
  adjust(g, { happiness: Math.round(s.happiness * k), health: s.health });
  g.addictions[id] = clamp((g.addictions[id] ?? 0) + s.hook);
  g.milestones.substanceUses = (g.milestones.substanceUses ?? 0) + 1;
  say(g, `${s.emoji} ${pick(['You had a wild night.', 'You felt great for a while.', 'You lost track of time.', 'It took the edge off.'])}`);
  if (s.overdose && chance(s.overdose * (1 + (g.addictions[id] ?? 0) / 100))) {
    if (chance(0.25)) {
      g.deathCause = `an overdose`;
      player(g).stats.health = 0;
      say(g, `🚑 You overdosed.`);
      return;
    }
    adjust(g, { health: -25 });
    say(g, `🚑 You overdosed and were rushed to the hospital. You survived.`);
  }
  if (!s.legal(g)) {
    const minor = playerAge(g) < 18;
    if (minor && chance(0.3)) {
      say(g, `😠 Your family found out.`);
      for (const f of familyOf(g, g.playerId)) if (f.group === 'parents' || f.group === 'grandparents') bump(g, f.id, -int(4, 10));
    } else if (!minor && chance(0.08)) {
      say(g, `🚓 Police caught you with drugs.`);
      arrest(g, 'drug possession', [0, 2]);
    }
  }
  if (g.addictions[id] >= 60 && !g.yearFlags[`hooked:${id}`]) {
    g.yearFlags[`hooked:${id}`] = 1;
    say(g, `⚠️ You're becoming dependent on ${s.label.replace(/^(Drink|Smoke or vape|Smoke|Take|Use) /, '')}.`);
  }
}

export function rehab(g: GameState): void {
  const hooked = addictionsList(g);
  if (!hooked.length) {
    say(g, `You don't have an addiction to treat.`);
    return;
  }
  const cost = 12000;
  if (playerAge(g) >= 18 && !spend(g, cost, 'rehab')) return;
  for (const id of hooked) {
    if (chance(0.65)) {
      g.addictions[id] = int(0, 20);
      say(g, `🏥 Rehab helped you break your ${id} dependence.`);
    } else {
      g.addictions[id] = clamp(g.addictions[id] - 25);
      say(g, `🏥 Rehab helped, but you're still struggling with ${id}.`);
    }
  }
  adjust(g, { health: 8, happiness: -3 });
}

export function quitColdTurkey(g: GameState): void {
  const hooked = Object.keys(g.addictions).filter((id) => g.addictions[id] > 0);
  if (!hooked.length) return;
  if (!diminish(g, 'coldturkey', 1)) {
    say(g, `You're already trying to quit this year.`);
    return;
  }
  for (const id of hooked) {
    if (chance(0.35 - g.addictions[id] / 400)) {
      g.addictions[id] = 0;
      say(g, `💪 You quit ${id} cold turkey!`);
    } else {
      g.addictions[id] = clamp(g.addictions[id] - 10);
      say(g, `😖 Withdrawal from ${id} was brutal. You relapsed.`);
    }
  }
  adjust(g, { happiness: -6, health: 2 });
}

export function substancesYear(g: GameState): void {
  for (const id of Object.keys(g.addictions)) {
    const lvl = g.addictions[id];
    if (lvl >= 60) {
      const s = substanceById(id);
      const drain = Math.round((s?.cost ?? 50) * int(40, 90));
      g.money -= drain;
      adjust(g, { health: -Math.round(lvl / 20), happiness: -3 });
      if (g.job) g.job.performance = clamp(g.job.performance - int(3, 10));
      g.milestones.addictedYears = (g.milestones.addictedYears ?? 0) + 1;
      say(g, `${s?.emoji ?? '⚠️'} Your ${id} addiction cost you ${money(drain)} and your health this year.`);
      if (s?.overdose && chance(s.overdose)) {
        adjust(g, { health: -20 });
        say(g, `🚑 You overdosed this year and barely survived.`);
      }
    } else {
      g.addictions[id] = clamp(lvl - 8);
      if (g.addictions[id] === 0) delete g.addictions[id];
    }
  }
}
