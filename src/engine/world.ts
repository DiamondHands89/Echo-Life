// Countries, regions, their laws, and emigration.
//
// By default the game uses fictional countries so their laws can be designed
// for gameplay. With "The Real World" unlock, lives take place in real
// countries, states and cities with real laws (see realworld.ts).

import { adjust, bump, clamp, isAlive, money, playerAge, player, say } from './core';
import { hasEntitlement } from './entitlements';
import { kinLabel } from './family';
import { ask } from './prompts';
import { REAL_COUNTRIES } from './realworld';
import { chance, pick } from './rng';
import type { GameState } from './types';

/** 'polygyny' = a man may take more than one wife (customary/religious law). */
export type PluralLaw = 'legal' | 'polygyny' | 'illegal';
export type CannabisLaw = 'legal' | 'decriminalized' | 'illegal';

export interface Region {
  id: string;
  name: string;
  cities: string[];
  /** Overrides of the national law, where the region differs. */
  drinkingAge?: number;
  cannabis?: CannabisLaw;
  cannabisAge?: number;
  votingAge?: number;
  note?: string;
}

export type OfficeKey = 'council' | 'schoolboard' | 'mayor' | 'regional' | 'national' | 'governor' | 'senator' | 'leader';

export interface Country {
  id: string;
  name: string;
  emoji: string;
  government: 'republic' | 'parliamentary' | 'monarchy';
  /** Title of the elected head of government. */
  leaderTitle: string;
  pluralMarriage: PluralLaw;
  sameSexMarriage: boolean;
  votingAge: number;
  /** Minimum age to buy alcohol; Infinity = alcohol prohibited. */
  drinkingAge: number;
  cannabis: CannabisLaw;
  cannabisAge?: number;
  /** Years of mandatory military service (0 = none). */
  conscription: number;
  conscriptionAge?: number;
  conscriptionMenOnly?: boolean;
  salaryMult: number;
  costMult: number;
  taxMult: number;
  /** 0..1 — how hard it is to immigrate. */
  difficulty: number;
  cities: string[];
  blurb: string;
  /** Real-world countries only. */
  real?: boolean;
  regionLabel?: string;
  regions?: Region[];
  /** Minimum ages per office; null = no such elected office. */
  officeAges?: Partial<Record<OfficeKey, number | null>>;
  officeTitles?: Partial<Record<OfficeKey, string>>;
  notes?: string[];
}

const F = (c: Omit<Country, 'sameSexMarriage'> & { sameSexMarriage?: boolean }): Country => ({ sameSexMarriage: true, ...c });

/** The fictional world (default). */
export const COUNTRIES: Country[] = [
  F({
    id: 'meridia', name: 'Republic of Meridia', emoji: '🦅', government: 'republic', leaderTitle: 'President',
    pluralMarriage: 'illegal', votingAge: 18, drinkingAge: 21, cannabis: 'illegal', conscription: 0,
    salaryMult: 1.15, costMult: 1.15, taxMult: 1, difficulty: 0.55,
    cities: ['Harborview', 'New Calder', 'Silverlake', 'Redwater'], blurb: 'A large, wealthy republic. High salaries, high costs.',
  }),
  F({
    id: 'aurelia', name: 'Aurelia', emoji: '🌻', government: 'parliamentary', leaderTitle: 'Prime Minister',
    pluralMarriage: 'legal', votingAge: 16, drinkingAge: 18, cannabis: 'legal', conscription: 0,
    salaryMult: 1.05, costMult: 1.05, taxMult: 1.25, difficulty: 0.45,
    cities: ['Solvenna', 'Port Aster', 'Lindmoor'], blurb: 'Progressive and social. Plural marriage is legal; voting starts at 16.',
  }),
  F({
    id: 'norvhal', name: 'Kingdom of Norvhal', emoji: '🏔️', government: 'monarchy', leaderTitle: 'Prime Minister',
    pluralMarriage: 'illegal', votingAge: 18, drinkingAge: 18, cannabis: 'illegal', conscription: 1,
    salaryMult: 1.1, costMult: 1.2, taxMult: 1.35, difficulty: 0.5,
    cities: ['Fjellby', 'Kaldvik', 'Ostrand'], blurb: 'A cold northern monarchy with a royal family and generous welfare. Conscription: 1 year.',
  }),
  F({
    id: 'costaverde', name: 'Costa Verde', emoji: '🌴', government: 'republic', leaderTitle: 'President',
    pluralMarriage: 'illegal', votingAge: 18, drinkingAge: 18, cannabis: 'legal', conscription: 0,
    salaryMult: 0.7, costMult: 0.65, taxMult: 0.8, difficulty: 0.25,
    cities: ['Playa Sol', 'San Ardo', 'Bahía Clara'], blurb: 'Warm, relaxed and affordable. Lower salaries.',
  }),
  F({
    id: 'kaldoria', name: 'Kingdom of Kaldoria', emoji: '🦁', government: 'monarchy', leaderTitle: 'Prime Minister',
    pluralMarriage: 'legal', votingAge: 18, drinkingAge: 21, cannabis: 'illegal', conscription: 2,
    salaryMult: 0.95, costMult: 0.9, taxMult: 0.9, difficulty: 0.6,
    cities: ['Kaldora', 'Merrowind', 'Thessa'], blurb: 'An old monarchy where plural marriage is legal. Conscription: 2 years.',
  }),
  F({
    id: 'sunmara', name: 'Sunmara Isles', emoji: '🌊', government: 'monarchy', leaderTitle: 'Chief Minister',
    pluralMarriage: 'illegal', votingAge: 18, drinkingAge: 18, cannabis: 'illegal', conscription: 0,
    salaryMult: 1.0, costMult: 1.4, taxMult: 0.3, difficulty: 0.85,
    cities: ['Coral Harbor', 'Isla Mar'], blurb: 'A tiny island kingdom and tax haven. Very hard to get into.',
  }),
  F({
    id: 'veloria', name: 'Veloria', emoji: '🎭', government: 'parliamentary', leaderTitle: 'Chancellor',
    pluralMarriage: 'legal', votingAge: 16, drinkingAge: 16, cannabis: 'legal', conscription: 0,
    salaryMult: 0.95, costMult: 0.95, taxMult: 1.1, difficulty: 0.35,
    cities: ['Velor', 'Brisa', 'Antemont'], blurb: 'Artsy and liberal. Plural marriage legal; low drinking age.',
  }),
  F({
    id: 'eastmarch', name: 'Eastmarch Federation', emoji: '🐻', government: 'republic', leaderTitle: 'President',
    pluralMarriage: 'illegal', votingAge: 18, drinkingAge: 18, cannabis: 'illegal', conscription: 1,
    salaryMult: 0.6, costMult: 0.55, taxMult: 0.85, difficulty: 0.2,
    cities: ['Gradny', 'Volsk', 'Mirograd'], blurb: 'A vast, inexpensive federation. Conscription: 1 year.',
  }),
];

export const ALL_COUNTRIES: Country[] = [...COUNTRIES, ...REAL_COUNTRIES];

export const countryById = (id: string): Country => ALL_COUNTRIES.find((c) => c.id === id) ?? COUNTRIES[0];
export const currentCountry = (g: GameState): Country => countryById(g.country);

/** True when The Real World is owned and switched on. */
export function realWorldActive(): boolean {
  return hasEntitlement('realWorld');
}

/** Countries a new life or an emigration can use. */
export function availableCountries(): Country[] {
  return realWorldActive() ? REAL_COUNTRIES : COUNTRIES;
}

export function currentRegion(g: GameState): Region | undefined {
  return currentCountry(g).regions?.find((r) => r.id === g.region);
}

/** "Los Angeles, California, United States" */
export function placeName(g: GameState): string {
  const c = currentCountry(g);
  const r = currentRegion(g);
  return [g.city, r?.name, c.name].filter(Boolean).join(', ');
}

export interface Laws {
  country: Country;
  region?: Region;
  pluralMarriage: PluralLaw;
  sameSexMarriage: boolean;
  votingAge: number;
  drinkingAge: number;
  cannabis: CannabisLaw;
  cannabisAge: number;
  conscription: number;
  conscriptionAge: number;
  conscriptionMenOnly: boolean;
}

/** The laws that apply where the player lives (region overrides country). */
export function laws(g: GameState): Laws {
  const c = currentCountry(g);
  const r = currentRegion(g);
  return {
    country: c,
    region: r,
    pluralMarriage: c.pluralMarriage,
    sameSexMarriage: c.sameSexMarriage,
    votingAge: r?.votingAge ?? c.votingAge,
    drinkingAge: r?.drinkingAge ?? c.drinkingAge,
    cannabis: r?.cannabis ?? c.cannabis,
    cannabisAge: r?.cannabisAge ?? c.cannabisAge ?? 18,
    conscription: c.conscription,
    conscriptionAge: c.conscriptionAge ?? 18,
    conscriptionMenOnly: !!c.conscriptionMenOnly,
  };
}

/** Pick a region and city for a newly placed life or move. */
export function placeIn(g: GameState, countryId: string, regionId?: string): void {
  const c = countryById(countryId);
  g.country = countryId;
  const region = c.regions?.find((r) => r.id === regionId) ?? (c.regions?.length ? pick(c.regions) : undefined);
  g.region = region?.id;
  g.city = pick(region?.cities ?? c.cities);
}

/** Short human summary of a place's laws. */
export function lawLines(c: Country, r?: Region): string[] {
  const drinking = r?.drinkingAge ?? c.drinkingAge;
  const cannabis = r?.cannabis ?? c.cannabis;
  const voting = r?.votingAge ?? c.votingAge;
  return [
    c.government === 'monarchy' ? 'Monarchy' : c.government === 'republic' ? 'Republic' : 'Parliamentary democracy',
    c.pluralMarriage === 'legal' ? 'Plural marriage legal' : c.pluralMarriage === 'polygyny' ? 'Polygyny only (customary/religious law)' : 'Plural marriage not legal',
    c.sameSexMarriage ? 'Same-sex marriage legal' : 'Same-sex marriage not recognized',
    `Voting ${voting}+`,
    Number.isFinite(drinking) ? `Drinking ${drinking}+` : 'Alcohol prohibited',
    cannabis === 'legal' ? 'Cannabis legal' : cannabis === 'decriminalized' ? 'Cannabis decriminalized' : 'Cannabis illegal',
    c.conscription ? `Conscription ${c.conscription} yr${c.conscriptionMenOnly ? ' (men)' : ''}` : 'No conscription',
  ];
}

/** Destinations open to the player, with the chance of being accepted. */
export function emigrationOptions(g: GameState): { country: Country; chance: number; cost: number }[] {
  const me = player(g);
  return availableCountries().filter((c) => c.id !== g.country).map((country) => {
    let p = 1 - country.difficulty + (me.stats.smarts - 50) / 200 + (g.money > 250000 ? 0.2 : g.money > 50000 ? 0.1 : 0);
    if (g.job) p += 0.1;
    if (g.crime.record.length) p -= 0.25;
    return { country, chance: clamp(p, 0.05, 0.95), cost: Math.round(6000 * country.costMult) };
  });
}

export function emigrate(g: GameState, countryId: string, regionId?: string): void {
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
  placeIn(g, countryId, regionId);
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
      if (isPartner) bump(g, id, -10);
    }
  }
  g.livesWithFamily = false;
  say(g, `✈️ You emigrated from ${from.name} to ${opt.country.emoji} ${placeName(g)}!${movers.length ? ` ${movers.join(', ')} came with you.` : ''}`);
  if (opt.country.pluralMarriage !== from.pluralMarriage) say(g, `⚖️ ${lawLines(opt.country)[1]} in ${opt.country.name}. Existing marriages stand.`);
  if (opt.country.sameSexMarriage !== from.sameSexMarriage) say(g, `⚖️ ${lawLines(opt.country)[2]} in ${opt.country.name}.`);
  if (g.job) {
    say(g, `You left your job as part of the move.`);
    g.job = null;
  }
  adjust(g, { happiness: 6 });
}

/** Move to another state/province in the same country. */
export function moveRegion(g: GameState, regionId: string): void {
  const c = currentCountry(g);
  const r = c.regions?.find((x) => x.id === regionId);
  if (!r || r.id === g.region) return;
  if (playerAge(g) < 18) {
    say(g, `You must be 18 to move on your own.`);
    return;
  }
  const cost = Math.round(2500 * c.costMult);
  if (g.money < cost) {
    say(g, `Moving to ${r.name} costs ${money(cost)} — you can't afford it.`);
    return;
  }
  g.money -= cost;
  placeIn(g, c.id, regionId);
  g.livesWithFamily = false;
  for (const rel of Object.values(g.relations)) if (!rel.romance && rel.household) rel.household = false;
  say(g, `🚚 You moved to ${placeName(g)} (${money(cost)}).`);
  if (r.note) say(g, `⚖️ ${r.note}`);
  if (g.job && chance(0.6)) {
    say(g, `You had to leave your job for the move.`);
    g.job = null;
  }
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
  for (const [id] of Object.entries(g.relations)) {
    if (kinLabel(g, id) && g.people[id] && isAlive(g.people[id])) {
      bump(g, id, 6);
      n++;
    }
  }
  adjust(g, { happiness: 8 });
  say(g, `🛬 You flew home to ${c.name} and caught up with ${n} relatives (${money(cost)}).`);
}

/** Mandatory service notice at the conscription age. */
export function conscriptionCheck(g: GameState): void {
  const L = laws(g);
  if (!L.conscription || playerAge(g) !== L.conscriptionAge || g.military || g.crime.prison) return;
  if (L.conscriptionMenOnly && player(g).gender !== 'male') return;
  ask(g, 'world.conscription', 'Conscription notice', `${L.country.name} requires ${L.conscription} year${L.conscription > 1 ? 's' : ''} of military service${L.conscriptionMenOnly ? ' for men' : ''} at ${L.conscriptionAge}.`, [
    'Report for duty',
    'Request alternative civilian service',
    'Dodge the draft',
  ]);
}
// The 'world.conscription' handler lives in military.ts.
