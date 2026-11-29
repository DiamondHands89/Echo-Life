// Wills & estates, ribbons at death, and challenges.

import { ageOf, isAlive, netWorth, playerAge, player, say } from './core';
import { familyOf } from './family';
import { notice } from './prompts';
import { spouses } from './relationships';
import type { GameState, WillState } from './types';
import type { Entitlement } from './entitlements';

export const WILL_MIN_AGE = 25;

// ------------------------------------------------------------------- wills

export function writeWill(g: GameState, will: Omit<WillState, 'writtenYear'>): void {
  if (playerAge(g) < WILL_MIN_AGE) {
    say(g, `You can write a will from age ${WILL_MIN_AGE}.`);
    return;
  }
  g.will = { ...will, writtenYear: g.year };
  const who = will.mode === 'single' && will.beneficiaryId ? g.people[will.beneficiaryId]?.first : undefined;
  const desc = will.mode === 'children' ? 'split equally among your children'
    : will.mode === 'spousesChildren' ? 'split between your spouses and children'
    : will.mode === 'single' ? `left entirely to ${who}`
    : 'distributed by default inheritance rules';
  say(g, `📜 You wrote a will: your estate will be ${desc}${will.charityPct ? `, after ${will.charityPct}% goes to charity` : ''}.`);
}

/**
 * Split the dead player's estate. Credits NPC wealth for everyone except the
 * continuing heir, and returns the heir's share.
 */
export function distributeEstate(g: GameState, heirId: string): { heirShare: number; charity: number } {
  const old = player(g);
  let pool = Math.max(0, netWorth(g));
  const will = g.will;
  const charity = will ? Math.round(pool * (will.charityPct / 100)) : 0;
  pool -= charity;
  const alive = (ids: string[]) => ids.filter((id) => g.people[id] && isAlive(g.people[id]));
  const sp = alive(old.spouseIds);
  const kids = alive(old.childIds);
  const shares = new Map<string, number>();
  const give = (id: string, amt: number) => shares.set(id, (shares.get(id) ?? 0) + amt);
  const mode = will?.mode ?? 'default';

  if (mode === 'single' && will?.beneficiaryId && alive([will.beneficiaryId]).length) give(will.beneficiaryId, pool);
  else if (mode === 'children' && kids.length) kids.forEach((k) => give(k, pool / kids.length));
  else if (mode === 'spousesChildren' && (sp.length || kids.length)) {
    const half = sp.length && kids.length ? pool / 2 : pool;
    sp.forEach((s) => give(s, half / sp.length));
    if (kids.length) kids.forEach((k) => give(k, (pool - (sp.length ? half : 0)) / kids.length));
  } else {
    // Default rules: spouses get a third when there are children, else all.
    let rest = pool;
    if (sp.length) {
      const spouseShare = kids.length ? pool / 3 : pool;
      sp.forEach((s) => give(s, spouseShare / sp.length));
      rest -= spouseShare;
    }
    if (kids.length) kids.forEach((k) => give(k, rest / kids.length));
    else if (!sp.length) give(heirId, pool * ((g.relations[heirId]?.closeness ?? 0) >= 60 ? 0.5 : 0.25));
  }
  let heirShare = 0;
  for (const [id, amt] of shares) {
    if (id === heirId) heirShare += amt;
    else if (g.people[id]) g.people[id].wealth += Math.round(amt);
  }
  return { heirShare: Math.round(heirShare), charity };
}

// ----------------------------------------------------------------- ribbons

export interface Ribbon {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  test: (g: GameState, c: LifeSummary) => boolean;
}

export interface LifeSummary {
  age: number;
  netWorth: number;
  descendants: number;
  grandchildren: number;
  prisonYears: number;
  programs: number;
  familyCloseness: number;
}

export function summarize(g: GameState): LifeSummary {
  const me = player(g);
  const fam = familyOf(g, g.playerId);
  const desc = fam.filter((f) => f.group === 'children' && !/Step|in-law/.test(f.label));
  const livingFam = fam.filter((f) => isAlive(g.people[f.id]) && g.relations[f.id]);
  return {
    age: ageOf(g, me),
    netWorth: netWorth(g),
    descendants: desc.length,
    grandchildren: desc.filter((f) => /Grand/.test(f.label) && isAlive(g.people[f.id])).length,
    prisonYears: g.crime.record.reduce((s, r) => s + r.sentence, 0),
    programs: g.education.completed.filter((c) => !['elementary', 'middle', 'high'].includes(c)).length,
    familyCloseness: livingFam.length ? livingFam.reduce((s, f) => s + g.relations[f.id].closeness, 0) / livingFam.length : 0,
  };
}

const M = (g: GameState, k: string) => g.milestones[k] ?? 0;

export const RIBBONS: Ribbon[] = [
  { id: 'sovereign', name: 'Sovereign', emoji: '👑', desc: 'Wore the crown.', test: (g) => M(g, 'monarch') > 0 },
  { id: 'statesman', name: 'Head of State', emoji: '🏛️', desc: 'Led the nation.', test: (g) => M(g, 'officeLevel') >= 5 },
  { id: 'tycoon', name: 'Tycoon', emoji: '💎', desc: 'Died worth $100M or more.', test: (_g, c) => c.netWorth >= 1e8 },
  { id: 'hero', name: 'War Hero', emoji: '🎖️', desc: 'Earned the Medal of Valor or reached general.', test: (g) => M(g, 'valor') > 0 || M(g, 'militaryRank') >= 16 },
  { id: 'superstar', name: 'Superstar', emoji: '🌟', desc: 'Reached global fame.', test: (g) => g.fame.fame >= 85 },
  { id: 'dynasty', name: 'Dynasty', emoji: '🌳', desc: 'Left 10+ descendants.', test: (_g, c) => c.descendants >= 10 },
  { id: 'polyamorous', name: 'Big Heart', emoji: '💞', desc: 'Had multiple spouses or 3+ partners at once.', test: (g) => M(g, 'maxSpouses') >= 2 || M(g, 'maxPartners') >= 3 },
  { id: 'outlaw', name: 'Outlaw', emoji: '🦹', desc: 'Five or more convictions.', test: (g) => g.crime.record.length >= 5 },
  { id: 'jailbird', name: 'Jailbird', emoji: '⛓️', desc: 'Sentenced to 10+ years in total.', test: (_g, c) => c.prisonYears >= 10 },
  { id: 'globetrotter', name: 'Globetrotter', emoji: '🌍', desc: 'Lived in 3+ countries.', test: (g) => g.countriesLived.length >= 3 },
  { id: 'investor', name: 'Investor', emoji: '📈', desc: 'Built a $1M+ portfolio.', test: (g) => M(g, 'maxPortfolio') >= 1e6 },
  { id: 'scholar', name: 'Scholar', emoji: '🎓', desc: 'Completed 3+ programs after high school.', test: (_g, c) => c.programs >= 3 },
  { id: 'philanthropist', name: 'Philanthropist', emoji: '🤲', desc: 'Left half your estate to charity, or lived with saintly karma.', test: (g) => (g.will?.charityPct ?? 0) >= 50 || g.karma >= 92 },
  { id: 'heartbreaker', name: 'Heartbreaker', emoji: '💘', desc: 'Dated 8+ people.', test: (g) => M(g, 'partnersEver') >= 8 },
  { id: 'party', name: 'Party Animal', emoji: '🥳', desc: 'Lived hard and partied harder.', test: (g) => M(g, 'substanceUses') >= 40 || M(g, 'addictedYears') >= 5 },
  { id: 'centenarian', name: 'Centenarian', emoji: '🎂', desc: 'Lived to 100.', test: (_g, c) => c.age >= 100 },
  { id: 'rich', name: 'Rich', emoji: '💰', desc: 'Died a millionaire.', test: (_g, c) => c.netWorth >= 5e6 },
  { id: 'family', name: 'Family First', emoji: '👪', desc: 'Stayed close to the whole family.', test: (_g, c) => c.familyCloseness >= 72 },
  { id: 'healthy', name: 'Healthy', emoji: '🥗', desc: 'Lived past 85 without vices.', test: (g, c) => c.age >= 85 && !M(g, 'substanceUses') },
  { id: 'brief', name: 'Gone Too Soon', emoji: '🥀', desc: 'Died before 30.', test: (_g, c) => c.age < 30 },
  { id: 'average', name: 'Ordinary Life', emoji: '🙂', desc: 'A life like most.', test: () => true },
];

export const ribbonById = (id?: string) => RIBBONS.find((r) => r.id === id);

/** All ribbons earned; the first is the headline ribbon. */
export function earnedRibbons(g: GameState): Ribbon[] {
  const c = summarize(g);
  const got = RIBBONS.filter((r) => r.id !== 'average' && r.test(g, c));
  return got.length ? got : [RIBBONS[RIBBONS.length - 1]];
}

// -------------------------------------------------------------- challenges

export interface Challenge {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  /** Scenario adjustments applied when starting this challenge. */
  setup?: { wealth?: 'poor' | 'rich'; royal?: boolean; familySize?: 'small' | 'huge' };
  done: (g: GameState) => boolean;
  /** Paid feature needed to attempt this challenge. */
  requires?: Entitlement;
}

export const CHALLENGES: Challenge[] = [
  { id: 'dynasty', name: 'Dynasty', emoji: '🌳', desc: 'Have 10 living grandchildren.', done: (g) => summarize(g).grandchildren >= 10 },
  { id: 'polycule', name: 'Polycule', emoji: '💞', desc: 'Be married to 3 spouses at the same time.', requires: 'lovers', done: (g) => spouses(g).length >= 3 },
  { id: 'head_of_state', name: 'Leader of the Nation', emoji: '🏛️', desc: 'Become President, Prime Minister or Chancellor.', done: (g) => M(g, 'officeLevel') >= 5 },
  { id: 'royal_flush', name: 'Royal Flush', emoji: '👑', desc: 'Born far down the royal line — take the throne.', setup: { royal: true, familySize: 'huge' }, done: (g) => M(g, 'monarch') > 0 },
  { id: 'rags', name: 'Rags to Riches', emoji: '💸', desc: 'Born into poverty, reach a $10M net worth.', setup: { wealth: 'poor' }, done: (g) => netWorth(g) >= 1e7 },
  { id: 'globetrotter', name: 'Globetrotter', emoji: '🌍', desc: 'Live in 4 different countries.', done: (g) => g.countriesLived.length >= 4 },
  { id: 'clean', name: 'Clean Living', emoji: '😇', desc: 'Reach 90 with no criminal record and no substance use.', done: (g) => playerAge(g) >= 90 && !g.crime.record.length && !M(g, 'substanceUses') },
  { id: 'four_star', name: 'Four Stars', emoji: '⭐', desc: 'Reach the highest officer rank in the military.', done: (g) => M(g, 'militaryRank') >= 18 },
  { id: 'lone_wolf', name: 'Lone Wolf', emoji: '🐺', desc: 'Born into a tiny family, reach $1M by 30.', setup: { familySize: 'small' }, done: (g) => playerAge(g) <= 30 && netWorth(g) >= 1e6 },
];

export const challengeById = (id?: string) => CHALLENGES.find((c) => c.id === id);

export function checkChallenge(g: GameState): void {
  const c = challengeById(g.challenge);
  if (!c || g.challengeDone || !g.alive) return;
  if (c.done(g)) {
    g.challengeDone = true;
    say(g, `🏆 Challenge complete: ${c.name}!`);
    notice(g, `${c.emoji} Challenge complete!`, `You completed the "${c.name}" challenge: ${c.desc}`);
  }
}

export function trackMilestones(g: GameState): void {
  const nw = netWorth(g);
  g.milestones.maxNetWorth = Math.max(g.milestones.maxNetWorth ?? 0, nw);
  g.milestones.maxSpouses = Math.max(g.milestones.maxSpouses ?? 0, spouses(g).length);
  if (g.military?.medals.includes('Medal of Valor')) g.milestones.valor = 1;
}
