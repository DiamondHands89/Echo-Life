import { careerYear, JOBS, jobEligibility } from './careers';
import { adjust, ageOf, clamp, fullName, isAlive, money, netWorth, playerAge, player, relation, say } from './core';
import { prisonYear } from './crime';
import { educationYear, PROGRAMS } from './education';
import { randomEvents } from './events';
import { causeOfDeath, describeHousehold, familyOf, generateFamilyAndPlayer, kinLabel, mortality, simulateFamilyYear } from './family';
import { financesYear } from './assets';
import { illnessYear } from './health';
import { fameYear, hobbiesYear, petsYear } from './lifestyle';
import { luxuryYear } from './luxury';
import { CITIES } from './names';
import { romanceYear } from './relationships';
import { chance, int, pick } from './rng';
import type { GameState, Gender } from './types';

export interface NewLifeOptions {
  first?: string;
  last?: string;
  gender?: Gender;
  startYear?: number;
}

export function emptyState(year: number): GameState {
  return {
    version: 1,
    year,
    playerId: '',
    generation: 1,
    people: {},
    relations: {},
    money: 0,
    education: { enrolled: null, online: null, completed: [], studentLoans: 0 },
    job: null,
    retired: false,
    pension: 0,
    luxury: null,
    assets: [],
    pets: [],
    hobbies: {},
    illnesses: [],
    crime: { record: [], prison: null, notoriety: 0 },
    fame: { fame: 0, followers: 0, hasAccount: false, verified: false, postsThisYear: 0 },
    karma: 50,
    livesWithFamily: true,
    pregnancies: [],
    log: [],
    pending: [],
    yearFlags: {},
    eventHistory: {},
    alive: true,
    lineage: [],
  };
}

export function newGame(opts: NewLifeOptions = {}): GameState {
  const g = emptyState(opts.startYear ?? new Date().getFullYear());
  const me = generateFamilyAndPlayer(g, opts);
  introduce(g, `You were born ${me.gender === 'male' ? 'a boy' : me.gender === 'female' ? 'a girl' : ''} in ${pick(CITIES)}. Your name is ${fullName(me)}.`.replace('born  in', 'born in'));
  return g;
}

function introduce(g: GameState, opening: string): void {
  const me = player(g);
  say(g, `👶 ${opening}`);
  const parents = me.parentIds.map((id) => g.people[id]).filter(Boolean);
  for (const p of parents) {
    const l = kinLabel(g, p.id) ?? 'Parent';
    say(g, isAlive(p) ? `${l}: ${fullName(p)} (${ageOf(g, p)}), ${p.occupation ?? 'unemployed'}` : `${l}: ${fullName(p)} (deceased)`);
  }
  const fam = familyOf(g, me.id);
  const count = (re: RegExp) => fam.filter((f) => re.test(f.label) && isAlive(g.people[f.id])).length;
  const bits = [
    [count(/^Grand(father|mother|parent)$/), 'grandparent'],
    [count(/^Great-grand/), 'great-grandparent'],
    [count(/Brother|Sister|Sibling/), 'sibling'],
    [count(/^(Aunt|Uncle|Parent's sibling)/), 'aunt or uncle'],
    [count(/^Cousin$/), 'cousin'],
  ] as const;
  const plural = (n: number, w: string) => (n === 1 ? `1 ${w}` : `${n} ${w === 'aunt or uncle' ? 'aunts & uncles' : `${w}s`}`);
  const desc = bits.filter(([n]) => n > 0).map(([n, w]) => plural(n, w));
  if (desc.length) say(g, `👪 Your extended family includes ${desc.join(', ')}.`);
  say(g, `🏠 ${describeHousehold(g)}`);
}

/** Guarantee a minor always has a guardian; the extended family steps in. */
function ensureGuardian(g: GameState): void {
  if (playerAge(g) >= 18) return;
  const adults = Object.entries(g.relations).filter(([id, r]) => r.household && g.people[id] && isAlive(g.people[id]) && ageOf(g, g.people[id]) >= 21);
  if (adults.length) return;
  const candidates = familyOf(g, g.playerId)
    .filter((f) => isAlive(g.people[f.id]) && ageOf(g, g.people[f.id]) >= 21 && ageOf(g, g.people[f.id]) < 80)
    .sort((a, b) => a.degree - b.degree || (g.relations[b.id]?.closeness ?? 0) - (g.relations[a.id]?.closeness ?? 0));
  const guardian = candidates[0];
  if (!guardian) {
    say(g, `🏚️ With no family able to take you in, you were placed in foster care.`);
    adjust(g, { happiness: -15 });
    return;
  }
  const gp = g.people[guardian.id];
  const r = relation(g, gp.id);
  r.household = true;
  r.closeness = clamp(r.closeness + 10);
  for (const s of gp.spouseIds) if (g.relations[s] && g.people[s] && isAlive(g.people[s])) g.relations[s].household = true;
  g.livesWithFamily = true;
  say(g, `🏡 Your ${guardian.label.toLowerCase()} ${gp.first} took you in to raise you.`);
}

function agePlayerStats(g: GameState): void {
  const age = playerAge(g);
  const d: Parameters<typeof adjust>[1] = { happiness: Math.round((55 - player(g).stats.happiness) * 0.08) + int(-3, 3) };
  if (age > 45) d.health = -int(0, Math.min(6, Math.floor((age - 40) / 8) + 1));
  else d.health = int(-2, 2);
  if (age < 18) d.smarts = int(0, 2);
  if (age > 35) d.looks = -int(0, 2);
  else if (age >= 12 && age <= 20) d.looks = int(-2, 3);
  adjust(g, d);
  if (g.karma > 75 && chance(0.1)) adjust(g, { happiness: 3 });
}

export function ageUp(g: GameState): void {
  if (!g.alive || g.pending.length) return;
  g.year += 1;
  g.yearFlags = {};
  const age = playerAge(g);
  if (age === 18) say(g, `🎂 You're 18 — officially an adult.`);
  agePlayerStats(g);
  educationYear(g);
  const income = careerYear(g) + luxuryYear(g) + fameYear(g);
  financesYear(g, income);
  illnessYear(g);
  prisonYear(g);
  simulateFamilyYear(g);
  romanceYear(g);
  petsYear(g);
  hobbiesYear(g);
  ensureGuardian(g);
  randomEvents(g);
  checkDeath(g);
}

export function checkDeath(g: GameState): void {
  const me = player(g);
  const age = playerAge(g);
  const healthDeath = me.stats.health <= 0;
  if (!healthDeath && !chance(mortality(age, me.stats.health))) return;
  let cause = g.deathCause;
  if (!cause) {
    const worst = [...g.illnesses].filter((i) => i.severity >= 8).sort((a, b) => b.severity - a.severity)[0];
    cause = worst && (healthDeath || chance(0.5)) ? worst.name : healthDeath && age < 60 ? 'poor health' : causeOfDeath(age);
  }
  die(g, cause);
}

export function die(g: GameState, cause: string): void {
  const me = player(g);
  me.deathYear = g.year;
  me.causeOfDeath = cause;
  g.alive = false;
  g.pending = [];
  const worth = netWorth(g);
  g.lineage.push({ id: me.id, name: fullName(me), born: me.birthYear, died: g.year, netWorth: worth });
  say(g, `⚰️ You died of ${cause} at age ${playerAge(g)}. Net worth: ${money(worth)}.`);
}

/** Living relatives who can carry on the family line. */
export function heirOptions(g: GameState): { id: string; label: string; age: number }[] {
  return familyOf(g, g.playerId)
    .filter((f) => isAlive(g.people[f.id]) && f.group !== 'inlaws' && !/Step|by marriage|in-law/i.test(f.label))
    .filter((f) => ageOf(g, g.people[f.id]) < 75)
    .sort((a, b) => {
      const pri = (x: typeof a) => (x.group === 'children' ? 0 : x.group === 'siblings' ? 1 : x.label.match(/Niece|Nephew|Nibling/) ? 2 : x.label === 'Cousin' ? 3 : 4);
      return pri(a) - pri(b) || a.degree - b.degree;
    })
    .map((f) => ({ id: f.id, label: f.label, age: ageOf(g, g.people[f.id]) }));
}

/** Generational play: continue the family as a living relative. */
export function continueAs(g: GameState, heirId: string): void {
  const old = player(g);
  const heir = g.people[heirId];
  if (!heir || !isAlive(heir) || g.alive) return;
  const heirLabel = kinLabel(g, heirId) ?? 'relative';

  // Settle the estate: spouses, then children; a chosen non-child heir inherits a share too.
  const estate = Math.max(0, netWorth(g));
  const livingSpouses = old.spouseIds.filter((s) => g.people[s] && isAlive(g.people[s]));
  const livingKids = old.childIds.filter((c) => g.people[c] && isAlive(g.people[c]));
  let pool = estate;
  if (livingSpouses.length) {
    const spouseShare = livingKids.length ? estate / 3 : estate;
    livingSpouses.forEach((s) => (g.people[s].wealth += spouseShare / livingSpouses.length));
    pool -= spouseShare;
  }
  let heirShare = 0;
  if (livingKids.length) {
    const each = pool / livingKids.length;
    livingKids.forEach((k) => {
      if (k === heirId) heirShare += each;
      else g.people[k].wealth += each;
    });
  }
  if (!livingKids.includes(heirId)) {
    const bonus = livingKids.length ? 0 : pool * ((g.relations[heirId]?.closeness ?? 0) >= 60 ? 0.5 : 0.25);
    heirShare += bonus;
  }

  const ng = emptyState(g.year);
  ng.people = g.people;
  ng.playerId = heirId;
  ng.generation = g.generation + 1;
  ng.lineage = g.lineage;
  ng.money = Math.round(heir.wealth + heirShare);
  heir.wealth = 0;
  heir.wasPlayer = true;
  old.wasPlayer = true;
  ng.pets = heir.parentIds.includes(old.id) ? g.pets : [];
  ng.fame.fame = Math.round(g.fame.fame * 0.3);
  ng.karma = 50;

  const age = ageOf(g, heir);
  // Reconstruct relationships from the family tree.
  for (const f of familyOf(ng, heirId)) {
    if (!isAlive(ng.people[f.id])) continue;
    const r = relation(ng, f.id);
    r.closeness = clamp((f.degree === 1 ? 70 : f.degree === 2 ? 55 : 40) + int(-15, 15));
  }
  for (const s of heir.spouseIds) {
    if (ng.people[s] && isAlive(ng.people[s])) {
      const r = relation(ng, s);
      r.romance = 'spouse';
      r.closeness = int(55, 85);
      r.knows = true;
      r.accepts = heir.spouseIds.length > 1;
      r.household = true;
    }
  }
  // Education and work for an adult heir.
  const ed = ng.education;
  if (age >= 11) ed.completed.push('elementary');
  if (age >= 14) ed.completed.push('middle');
  if (age >= 18) ed.completed.push('high');
  if (age >= 5 && age < 11) ed.enrolled = { programId: 'elementary', yearsLeft: 11 - age, grades: int(50, 80) };
  else if (age >= 11 && age < 14) ed.enrolled = { programId: 'middle', yearsLeft: 14 - age, grades: int(50, 80) };
  else if (age >= 14 && age < 18) ed.enrolled = { programId: 'high', yearsLeft: 18 - age, grades: int(50, 80) };
  if (age >= 22 && chance(0.45)) ed.completed.push(pick(PROGRAMS.filter((p) => p.kind === 'university' || p.kind === 'trade')).id);
  if (age >= 18 && age < 65) {
    const ok = JOBS.filter((j) => !j.partTime && !jobEligibility(ng, j) && !j.minLooks && !j.skill);
    const j = ok.length ? pick(ok) : undefined;
    if (j) {
      const level = Math.min(j.levels.length - 1, Math.floor((age - 22) / 8));
      ng.job = { jobId: j.id, level: Math.max(0, level), performance: 55, yearsInRole: 1, salary: Math.round(j.salary * Math.pow(1.25, Math.max(0, level))), yearsTotal: Math.max(0, age - 22) };
    }
  }
  if (age >= 65) ng.retired = true;

  // Household.
  if (age < 18) {
    ng.livesWithFamily = true;
    for (const pid of heir.parentIds) if (ng.relations[pid] && isAlive(ng.people[pid])) ng.relations[pid].household = true;
    for (const s of heir.parentIds.flatMap((p) => ng.people[p]?.childIds ?? [])) {
      if (s !== heirId && ng.relations[s] && ageOf(ng, ng.people[s]) < 18) ng.relations[s].household = true;
    }
  } else {
    ng.livesWithFamily = false;
    for (const k of heir.childIds) if (ng.relations[k] && isAlive(ng.people[k]) && ageOf(ng, ng.people[k]) < 18) ng.relations[k].household = true;
  }

  say(ng, `🌱 Generation ${ng.generation}: You continue the family story as ${fullName(heir)}, age ${age} — the ${heirLabel.toLowerCase()} of ${fullName(old)}.`);
  if (heirShare > 0) say(ng, `💰 You inherited ${money(Math.round(heirShare))} from ${old.first}'s estate.`);
  ensureGuardian(ng);
  if (age > 0) say(ng, `🏠 ${describeHousehold(ng)}`);
  Object.assign(g, ng);
  delete g.deathCause;
}
