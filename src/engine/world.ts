// Countries, their laws, and emigration. Countries are fictional so their laws
// can be designed for gameplay without misrepresenting real legal systems.

import { adjust, clamp, isAlive, money, playerAge, player, say } from './core';
import { kinLabel } from './family';
import { ask } from './prompts';
import { chance } from './rng';
import type { GameState } from './types';

export interface Country {
  id: string;
  name: string;
  emoji: string;
  government: 'republic' | 'parliamentary' | 'monarchy';
  /** Title of the elected head of government. */
  leaderTitle: string;
  pluralMarriage: boolean;
  votingAge: number;
  drinkingAge: number;
  cannabisLegal: boolean;
  /** Years of mandatory military service at 18 (0 = none). */
  conscription: number;
  salaryMult: number;
  costMult: number;
  taxMult: number;
  /** 0..1 — how hard it is to immigrate. */
  difficulty: number;
  cities: string[];
  blurb: string;
}

export const COUNTRIES: Country[] = [
  {
    id: 'meridia', name: 'Republic of Meridia', emoji: '🦅', government: 'republic', leaderTitle: 'President',
    pluralMarriage: false, votingAge: 18, drinkingAge: 21, cannabisLegal: false, conscription: 0,
    salaryMult: 1.15, costMult: 1.15, taxMult: 1, difficulty: 0.55,
    cities: ['Harborview', 'New Calder', 'Silverlake', 'Redwater'], blurb: 'A large, wealthy republic. High salaries, high costs.',
  },
  {
    id: 'aurelia', name: 'Aurelia', emoji: '🌻', government: 'parliamentary', leaderTitle: 'Prime Minister',
    pluralMarriage: true, votingAge: 16, drinkingAge: 18, cannabisLegal: true, conscription: 0,
    salaryMult: 1.05, costMult: 1.05, taxMult: 1.25, difficulty: 0.45,
    cities: ['Solvenna', 'Port Aster', 'Lindmoor'], blurb: 'Progressive and social. Plural marriage is legal; voting starts at 16.',
  },
  {
    id: 'norvhal', name: 'Kingdom of Norvhal', emoji: '🏔️', government: 'monarchy', leaderTitle: 'Prime Minister',
    pluralMarriage: false, votingAge: 18, drinkingAge: 18, cannabisLegal: false, conscription: 1,
    salaryMult: 1.1, costMult: 1.2, taxMult: 1.35, difficulty: 0.5,
    cities: ['Fjellby', 'Kaldvik', 'Ostrand'], blurb: 'A cold northern monarchy with a royal family and generous welfare. Conscription: 1 year.',
  },
  {
    id: 'costaverde', name: 'Costa Verde', emoji: '🌴', government: 'republic', leaderTitle: 'President',
    pluralMarriage: false, votingAge: 18, drinkingAge: 18, cannabisLegal: true, conscription: 0,
    salaryMult: 0.7, costMult: 0.65, taxMult: 0.8, difficulty: 0.25,
    cities: ['Playa Sol', 'San Ardo', 'Bahía Clara'], blurb: 'Warm, relaxed and affordable. Lower salaries.',
  },
  {
    id: 'kaldoria', name: 'Kingdom of Kaldoria', emoji: '🦁', government: 'monarchy', leaderTitle: 'Prime Minister',
    pluralMarriage: true, votingAge: 18, drinkingAge: 21, cannabisLegal: false, conscription: 2,
    salaryMult: 0.95, costMult: 0.9, taxMult: 0.9, difficulty: 0.6,
    cities: ['Kaldora', 'Merrowind', 'Thessa'], blurb: 'An old monarchy where plural marriage is legal. Conscription: 2 years.',
  },
  {
    id: 'sunmara', name: 'Sunmara Isles', emoji: '🌊', government: 'monarchy', leaderTitle: 'Chief Minister',
    pluralMarriage: false, votingAge: 18, drinkingAge: 18, cannabisLegal: false, conscription: 0,
    salaryMult: 1.0, costMult: 1.4, taxMult: 0.3, difficulty: 0.85,
    cities: ['Coral Harbor', 'Isla Mar'], blurb: 'A tiny island kingdom and tax haven. Very hard to get into.',
  },
  {
    id: 'veloria', name: 'Veloria', emoji: '🎭', government: 'parliamentary', leaderTitle: 'Chancellor',
    pluralMarriage: true, votingAge: 16, drinkingAge: 16, cannabisLegal: true, conscription: 0,
    salaryMult: 0.95, costMult: 0.95, taxMult: 1.1, difficulty: 0.35,
    cities: ['Velor', 'Brisa', 'Antemont'], blurb: 'Artsy and liberal. Plural marriage legal; low drinking age.',
  },
  {
    id: 'eastmarch', name: 'Eastmarch Federation', emoji: '🐻', government: 'republic', leaderTitle: 'President',
    pluralMarriage: false, votingAge: 18, drinkingAge: 18, cannabisLegal: false, conscription: 1,
    salaryMult: 0.6, costMult: 0.55, taxMult: 0.85, difficulty: 0.2,
    cities: ['Gradny', 'Volsk', 'Mirograd'], blurb: 'A vast, inexpensive federation. Conscription: 1 year.',
  },
];

export const countryById = (id: string): Country => COUNTRIES.find((c) => c.id === id) ?? COUNTRIES[0];
export const currentCountry = (g: GameState): Country => countryById(g.country);

export function pluralMarriageLegal(g: GameState): boolean {
  return currentCountry(g).pluralMarriage;
}

/** Destinations open to the player, with the chance of being accepted. */
export function emigrationOptions(g: GameState): { country: Country; chance: number; cost: number }[] {
  const me = player(g);
  return COUNTRIES.filter((c) => c.id !== g.country).map((country) => {
    let p = 1 - country.difficulty + (me.stats.smarts - 50) / 200 + (g.money > 250000 ? 0.2 : g.money > 50000 ? 0.1 : 0);
    if (g.job) p += 0.1;
    if (g.crime.record.length) p -= 0.25;
    return { country, chance: clamp(p, 0.05, 0.95), cost: Math.round(6000 * country.costMult) };
  });
}

export function emigrate(g: GameState, countryId: string): void {
  if (playerAge(g) < 18) {
    say(g, `You must be 18 to emigrate.`);
    return;
  }
  if (g.crime.prison) return;
  const opt = emigrationOptions(g).find((o) => o.country.id === countryId);
  if (!opt) return;
  if (g.money < opt.cost) {
    say(g, `You need ${money(opt.cost)} for visas and moving costs.`);
    return;
  }
  g.money -= opt.cost;
  if (!chance(opt.chance)) {
    say(g, `🛂 Your visa application to ${opt.country.name} was rejected. (${money(opt.cost)} in fees lost)`);
    adjust(g, { happiness: -5 });
    return;
  }
  const from = currentCountry(g);
  g.country = countryId;
  player(g).country = countryId;
  if (!g.countriesLived.includes(countryId)) g.countriesLived.push(countryId);
  g.milestones.countries = g.countriesLived.length;
  // Household partners and minor children may come along; extended family stays.
  const movers: string[] = [];
  for (const [id, r] of Object.entries(g.relations)) {
    const p = g.people[id];
    if (!r.household || !p || !isAlive(p)) continue;
    const isMinorChild = p.parentIds.includes(g.playerId) && g.year - p.birthYear < 18;
    const isPartner = r.romance === 'spouse' || r.romance === 'partner' || r.romance === 'fiance';
    if (isMinorChild || (isPartner && chance(0.3 + r.closeness / 140))) {
      p.country = countryId;
      movers.push(p.first);
    } else {
      r.household = false;
      if (isPartner) r.closeness = clamp(r.closeness - 10);
    }
  }
  g.livesWithFamily = false;
  // Rentals and homes stay behind; you'll rent at first.
  say(g, `✈️ You emigrated from ${from.name} to ${opt.country.emoji} ${opt.country.name}!${movers.length ? ` ${movers.join(', ')} came with you.` : ''}`);
  if (!opt.country.pluralMarriage && from.pluralMarriage) say(g, `⚖️ Plural marriage isn't legally recognized here. Existing marriages stand, but new ones beyond your first spouse won't be legal.`);
  if (opt.country.pluralMarriage && !from.pluralMarriage) say(g, `⚖️ Plural marriage is legal in ${opt.country.name}.`);
  if (g.job) {
    say(g, `You left your job as part of the move.`);
    g.job = null;
  }
  adjust(g, { happiness: 6 });
}

export function livingAbroad(g: GameState): boolean {
  return g.country !== g.homeCountry;
}

/** Fly home to see the extended family (when living abroad). */
export function visitHome(g: GameState): void {
  const c = countryById(g.homeCountry);
  const cost = Math.round(1500 * Math.max(c.costMult, currentCountry(g).costMult));
  if (g.money < cost) {
    say(g, `A trip to ${c.name} costs ${money(cost)} — you can't afford it.`);
    return;
  }
  if (g.yearFlags.visitHome) {
    say(g, `You already visited home this year.`);
    return;
  }
  g.yearFlags.visitHome = 1;
  g.money -= cost;
  let n = 0;
  for (const [id, r] of Object.entries(g.relations)) {
    if (kinLabel(g, id) && g.people[id] && isAlive(g.people[id])) {
      r.closeness = clamp(r.closeness + 6);
      n++;
    }
  }
  adjust(g, { happiness: 8 });
  say(g, `🛬 You flew home to ${c.name} and caught up with ${n} relatives (${money(cost)}).`);
}

/** Mandatory service notice when turning 18 in a conscription country. */
export function conscriptionCheck(g: GameState): void {
  const c = currentCountry(g);
  if (!c.conscription || playerAge(g) !== 18 || g.military || g.crime.prison) return;
  ask(g, 'world.conscription', 'Conscription notice', `${c.name} requires ${c.conscription} year${c.conscription > 1 ? 's' : ''} of military service for 18-year-olds.`, [
    'Report for duty',
    'Request alternative civilian service',
    'Dodge the draft',
  ]);
}
// The 'world.conscription' handler lives in military.ts.
