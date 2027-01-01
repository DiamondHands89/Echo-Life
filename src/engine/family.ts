// Extended family generation, kinship labels and the yearly family simulation.

import { ageOf, bump, clamp, fullName, isAlive, money, player, relation, say } from './core';
import { firstName, lastName, randomGender } from './names';
import { randomReligion } from './faiths';
import { giveLook } from './appearance';
import { chance, int, normal, pick, random, uid } from './rng';
import type { GameState, Gender, Person } from './types';

export const NPC_OCCUPATIONS = [
  'nurse', 'teacher', 'electrician', 'accountant', 'chef', 'mechanic', 'software developer', 'farmer',
  'bus driver', 'shop owner', 'police officer', 'pharmacist', 'carpenter', 'real estate agent', 'artist',
  'lawyer', 'doctor', 'cashier', 'engineer', 'hairdresser', 'social worker', 'plumber', 'musician', 'pastor',
  'warehouse worker', 'journalist', 'dentist', 'tailor', 'truck driver', 'librarian',
];

export interface PersonOpts {
  gender?: Gender;
  first?: string;
  last?: string;
  birthYear: number;
  parentIds?: string[];
  origin?: Person['origin'];
  wealthy?: number; // multiplier
}

export function createPerson(g: GameState, o: PersonOpts): Person {
  const gender = o.gender ?? randomGender();
  const age = g.year - o.birthYear;
  const p: Person = {
    id: uid('p'),
    first: o.first ?? firstName(gender),
    last: o.last ?? lastName(),
    gender,
    birthYear: o.birthYear,
    stats: {
      happiness: Math.round(normal(60, 18, 5, 100)),
      health: Math.round(normal(age > 60 ? 55 : 72, 15, 10, 100)),
      smarts: Math.round(normal(55, 18, 5, 100)),
      looks: Math.round(normal(55, 18, 5, 100)),
    },
    parentIds: o.parentIds ? [...o.parentIds] : [],
    childIds: [],
    spouseIds: [],
    wealth: 0,
    openness: Math.round(normal(38, 25, 0, 100)),
    origin: o.origin ?? 'family',
  };
  p.religion = randomReligion();
  p.devout = Math.round(normal(p.religion ? 45 : 15, 22, 0, 100));
  if (age >= 20) {
    p.occupation = age >= 67 ? 'retired' : pick(NPC_OCCUPATIONS);
    const base = Math.min(age - 18, 45) * normal(2500, 1500, 200, 12000) * (o.wealthy ?? 1);
    p.wealth = Math.max(0, Math.round(base));
  }
  g.people[p.id] = p;
  for (const pid of p.parentIds) g.people[pid]?.childIds.push(p.id);
  giveLook(g, p);
  return p;
}

export function marry(a: Person, b: Person): void {
  if (a.first === b.first && b.origin === 'family' && !b.wasPlayer) b.first = firstName(b.gender);
  if (!a.spouseIds.includes(b.id)) a.spouseIds.push(b.id);
  if (!b.spouseIds.includes(a.id)) b.spouseIds.push(a.id);
}

export function unmarry(a: Person, b: Person): void {
  a.spouseIds = a.spouseIds.filter((x) => x !== b.id);
  b.spouseIds = b.spouseIds.filter((x) => x !== a.id);
}

/** Annual probability of death from natural causes. */
export function mortality(age: number, health: number): number {
  let p: number;
  if (age < 1) p = 0.004;
  else if (age < 30) p = 0.0006;
  else p = 0.0005 * Math.exp(0.085 * (age - 30));
  const healthMod = Math.max(0.65, 1 + (50 - health) / 60);
  return Math.min(0.95, p * healthMod);
}

const OLD_AGE_CAUSES = ['heart failure', 'a stroke', 'pneumonia', 'old age', 'cancer', "Alzheimer's complications", 'kidney failure'];
const YOUNG_CAUSES = ['a car accident', 'an aneurysm', 'a sudden illness', 'an accident at home', 'a heart condition'];

export function causeOfDeath(age: number): string {
  return age >= 60 ? pick(OLD_AGE_CAUSES) : pick(YOUNG_CAUSES);
}

/** Roll whether an NPC generated in the past would already have died. */
function maybeAlreadyDead(g: GameState, p: Person): void {
  const age = g.year - p.birthYear;
  for (let a = Math.max(40, 0); a < age; a++) {
    if (random() < mortality(a, p.stats.health)) {
      p.deathYear = p.birthYear + a;
      p.causeOfDeath = causeOfDeath(a);
      return;
    }
  }
}

function makeChildren(g: GameState, a: Person, b: Person | null, count: number, last: string, maxBirth: number): Person[] {
  const kids: Person[] = [];
  const momAge = Math.min(...[a, b].filter(Boolean).map((x) => x!.birthYear));
  const youngest = Math.max(...[a, b].filter(Boolean).map((x) => x!.birthYear));
  for (let i = 0; i < count; i++) {
    const by = int(youngest + 19, Math.min(youngest + 42, maxBirth));
    if (by > maxBirth || by < momAge + 16) continue;
    const parents = b ? [a.id, b.id] : [a.id];
    kids.push(createPerson(g, { birthYear: by, parentIds: parents, last }));
  }
  return kids;
}

function makeCouple(g: GameState, centerBirth: number, last: string, wealthy = 1): [Person, Person] {
  const a = createPerson(g, { birthYear: centerBirth + int(-3, 3), gender: chance(0.92) ? 'male' : pick<Gender>(['female', 'nonbinary']), last, wealthy });
  const b = createPerson(g, { birthYear: centerBirth + int(-4, 4), gender: a.gender === 'male' ? (chance(0.94) ? 'female' : 'male') : 'female', last: chance(0.6) ? last : lastName(), wealthy });
  marry(a, b);
  return [a, b];
}

/**
 * Builds the player's extended family: great-grandparents (sometimes), four
 * grandparents, two parents, aunts/uncles and their spouses, cousins, and
 * older siblings. Returns the newly born player.
 */
export function generateFamilyAndPlayer(
  g: GameState,
  opts: { first?: string; gender?: Gender; last?: string; wealth?: 'poor' | 'average' | 'rich'; size?: 'small' | 'average' | 'huge' },
): Person {
  const size = opts.size ?? 'average';
  const auntCount = () => (size === 'small' ? int(0, 1) : size === 'huge' ? int(3, 6) : int(0, 4));
  const cousinCount = () => (size === 'small' ? int(0, 1) : size === 'huge' ? int(2, 4) : int(0, 3));
  const birthYear = g.year;
  const fatherLast = opts.last ?? lastName();
  const motherLast = lastName();
  const p1Birth = birthYear - int(19, 40);
  const p2Birth = p1Birth + int(-6, 6);

  // Grandparents — wealth tier is shared by the whole family.
  const tier = opts.wealth === 'poor' ? 0.2 : opts.wealth === 'rich' ? pick([4, 6, 9]) : opts.wealth === 'average' ? 1 : pick([0.4, 0.7, 1, 1, 1.3, 2, 3.5]);
  const [gpa1, gpa2] = makeCouple(g, p1Birth - int(21, 36), fatherLast, tier * 1.3);
  const [gpb1, gpb2] = makeCouple(g, p2Birth - int(21, 36), motherLast, tier * 1.3);

  // Occasionally a great-grandparent is still around.
  if (chance(0.35)) {
    const gp = pick([gpa1, gpa2, gpb1, gpb2]);
    const ggp = createPerson(g, { birthYear: gp.birthYear - int(19, 30), last: gp.last, wealthy: tier });
    ggp.childIds.push(gp.id);
    gp.parentIds.push(ggp.id);
  }

  const parent1 = createPerson(g, { birthYear: p1Birth, parentIds: [gpa1.id, gpa2.id], last: fatherLast, gender: chance(0.9) ? 'male' : 'female', wealthy: tier });
  const parent2 = createPerson(g, { birthYear: p2Birth, parentIds: [gpb1.id, gpb2.id], last: motherLast, gender: parent1.gender === 'male' ? (chance(0.93) ? 'female' : 'male') : 'female', wealthy: tier });
  const parentsMarried = chance(0.8);
  if (parentsMarried) marry(parent1, parent2);
  if (parentsMarried && chance(0.6)) parent2.last = fatherLast;

  // Aunts & uncles on both sides, with spouses and cousins.
  for (const [ga, gb, parent] of [[gpa1, gpa2, parent1], [gpb1, gpb2, parent2]] as const) {
    const sibs = makeChildren(g, ga, gb, auntCount(), ga.last, g.year - 1);
    for (const s of sibs) {
      if (s.id === parent.id) continue;
      const sAge = g.year - s.birthYear;
      if (sAge >= 22 && chance(0.7)) {
        const sp = createPerson(g, { birthYear: s.birthYear + int(-5, 5), last: chance(0.5) ? s.last : lastName(), wealthy: tier });
        marry(s, sp);
        makeChildren(g, s, sp, cousinCount(), s.last, g.year);
      } else if (sAge >= 24 && chance(0.25)) {
        makeChildren(g, s, null, int(1, 2), s.last, g.year);
      }
    }
  }

  // Older siblings.
  const nSibs = size === 'small' ? 0 : size === 'huge' ? int(3, 5) : pick([0, 0, 1, 1, 1, 2, 2, 3]);
  makeChildren(g, parent1, parent2, nSibs, fatherLast, birthYear - 1);

  const pl = createPerson(g, {
    birthYear,
    parentIds: [parent1.id, parent2.id],
    last: fatherLast,
    gender: opts.gender,
    first: opts.first,
  });
  pl.wealth = 0;
  pl.occupation = undefined;
  pl.origin = 'family';
  pl.stats = {
    happiness: Math.round(normal(75, 12, 30, 100)),
    health: Math.round(normal(80, 12, 30, 100)),
    smarts: Math.round(normal(55, 20, 5, 100)),
    looks: Math.round(normal(55, 20, 5, 100)),
  };
  g.playerId = pl.id;

  // Older relatives may already have passed away.
  for (const p of Object.values(g.people)) {
    if (p.id !== pl.id && p.id !== parent1.id && p.id !== parent2.id && g.year - p.birthYear > 45) maybeAlreadyDead(g, p);
  }

  // Multi-generational household: parents plus often grandparents and an aunt/uncle's family.
  const household = new Set<string>([parent1.id, parent2.id]);
  if (chance(0.55)) {
    const side = pick([[gpa1, gpa2], [gpb1, gpb2]]);
    side.filter(isAlive).forEach((x) => household.add(x.id));
  }
  if (chance(0.3)) {
    const aunts = familyOf(g, pl.id).filter((f) => f.group === 'extended' && f.label.match(/aunt|uncle|sibling/i) && isAlive(g.people[f.id]));
    if (aunts.length) {
      const a = g.people[pick(aunts).id];
      household.add(a.id);
      a.spouseIds.forEach((s) => household.add(s));
      a.childIds.filter((c) => g.year - g.people[c].birthYear < 18).forEach((c) => household.add(c));
    }
  }
  for (const f of familyOf(g, pl.id)) {
    if (!isAlive(g.people[f.id])) continue;
    const r = relation(g, f.id);
    const base = f.group === 'parents' ? 80 : f.group === 'siblings' ? 65 : f.group === 'grandparents' ? 60 : 45;
    r.closeness = Math.round(normal(base, 12, 5, 100));
    r.metYear = g.year;
    if (household.has(f.id)) {
      r.household = true;
      r.closeness = clamp(r.closeness + 15);
    }
  }
  g.livesWithFamily = true;
  // Each side of the family has its own faith; marry-ins bring theirs.
  const rel1 = randomReligion();
  const rel2 = chance(0.6) ? rel1 : randomReligion();
  const side = (root: Person[], rel: string | undefined) => {
    const stack = [...root];
    const seen = new Set<string>();
    while (stack.length) {
      const p = stack.pop()!;
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      p.religion = rel;
      p.devout = Math.round(normal(rel ? 50 : 20, 22, 0, 100));
      for (const c of p.childIds) if (g.people[c]) stack.push(g.people[c]);
    }
  };
  side([gpa1, gpa2], rel1);
  side([gpb1, gpb2], rel2);
  pl.religion = chance(0.5) ? parent1.religion : parent2.religion;
  return pl;
}

// ---------------------------------------------------------------- kinship

export type FamilyGroup = 'parents' | 'grandparents' | 'siblings' | 'children' | 'extended' | 'inlaws';

export interface FamilyMember {
  id: string;
  label: string;
  group: FamilyGroup;
  /** Rough distance: 1 = immediate, 2 = close, 3+ = extended. */
  degree: number;
}

function g3(p: Person, m: string, f: string, n: string): string {
  return p.gender === 'male' ? m : p.gender === 'female' ? f : n;
}

const kids = (g: GameState, ids: Iterable<string>) => {
  const out = new Set<string>();
  for (const id of ids) g.people[id]?.childIds.forEach((c) => out.add(c));
  return out;
};
const parentsOf = (g: GameState, ids: Iterable<string>) => {
  const out = new Set<string>();
  for (const id of ids) g.people[id]?.parentIds.forEach((c) => out.add(c));
  return out;
};
const spousesOf = (g: GameState, ids: Iterable<string>) => {
  const out = new Set<string>();
  for (const id of ids) g.people[id]?.spouseIds.forEach((c) => out.add(c));
  return out;
};

/** All family members of `pid` with kinship labels. Includes the deceased. */
export function familyOf(g: GameState, pid: string): FamilyMember[] {
  const me = g.people[pid];
  if (!me) return [];
  const out = new Map<string, FamilyMember>();
  const add = (ids: Iterable<string>, group: FamilyGroup, degree: number, label: (p: Person) => string) => {
    for (const id of ids) {
      if (id === pid || out.has(id)) continue;
      const p = g.people[id];
      if (!p) continue;
      out.set(id, { id, group, degree, label: label(p) });
    }
  };

  const P = new Set(me.parentIds);
  const GP = parentsOf(g, P);
  const GGP = parentsOf(g, GP);
  const S = new Set([...kids(g, P)].filter((x) => x !== pid));
  const AU = new Set([...kids(g, GP)].filter((x) => !P.has(x)));
  const GAU = new Set([...kids(g, GGP)].filter((x) => !GP.has(x)));
  const C = kids(g, AU);
  const K = new Set(me.childIds);
  const GK = kids(g, K);
  const GGK = kids(g, GK);
  const N = kids(g, S);
  const GN = kids(g, N);
  const CK = kids(g, C);
  const mySpouses = new Set(me.spouseIds);

  add(P, 'parents', 1, (p) => g3(p, 'Father', 'Mother', 'Parent'));
  add(S, 'siblings', 1, (p) => {
    const shared = p.parentIds.filter((x) => P.has(x)).length;
    const half = shared < Math.min(P.size, p.parentIds.length) ? 'Half-' : '';
    return half + g3(p, half ? 'brother' : 'Brother', half ? 'sister' : 'Sister', half ? 'sibling' : 'Sibling');
  });
  add(K, 'children', 1, (p) => g3(p, 'Son', 'Daughter', 'Child'));
  add(GP, 'grandparents', 2, (p) => g3(p, 'Grandfather', 'Grandmother', 'Grandparent'));
  add(GK, 'children', 2, (p) => g3(p, 'Grandson', 'Granddaughter', 'Grandchild'));
  add(GGP, 'grandparents', 3, (p) => g3(p, 'Great-grandfather', 'Great-grandmother', 'Great-grandparent'));
  add(GGK, 'children', 3, (p) => g3(p, 'Great-grandson', 'Great-granddaughter', 'Great-grandchild'));
  add(AU, 'extended', 2, (p) => g3(p, 'Uncle', 'Aunt', "Parent's sibling"));
  add(N, 'extended', 2, (p) => g3(p, 'Nephew', 'Niece', 'Nibling'));
  add(C, 'extended', 3, () => 'Cousin');
  add(GAU, 'extended', 3, (p) => g3(p, 'Great-uncle', 'Great-aunt', "Grandparent's sibling"));
  add(GN, 'extended', 3, (p) => g3(p, 'Grandnephew', 'Grandniece', 'Grandnibling'));
  add(CK, 'extended', 4, () => 'Second cousin');

  // By marriage.
  add([...spousesOf(g, P)].filter((x) => !P.has(x)), 'parents', 2, (p) => g3(p, 'Stepfather', 'Stepmother', 'Stepparent'));
  add([...spousesOf(g, AU)].filter((x) => !P.has(x)), 'extended', 3, (p) => g3(p, 'Uncle (by marriage)', 'Aunt (by marriage)', "Parent's sibling-in-law"));
  add(spousesOf(g, S), 'inlaws', 2, (p) => g3(p, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'));
  add(spousesOf(g, K), 'inlaws', 2, (p) => g3(p, 'Son-in-law', 'Daughter-in-law', 'Child-in-law'));
  add(parentsOf(g, mySpouses), 'inlaws', 2, (p) => g3(p, 'Father-in-law', 'Mother-in-law', 'Parent-in-law'));
  add([...kids(g, parentsOf(g, mySpouses))].filter((x) => !mySpouses.has(x)), 'inlaws', 3, (p) => g3(p, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'));
  add([...kids(g, mySpouses)].filter((x) => !K.has(x)), 'children', 2, (p) => g3(p, 'Stepson', 'Stepdaughter', 'Stepchild'));
  return [...out.values()];
}

export function kinLabel(g: GameState, id: string): string | undefined {
  return familyOf(g, g.playerId).find((f) => f.id === id)?.label;
}

// ------------------------------------------------------- yearly simulation

/** Distribute a deceased person's wealth to heirs, crediting the player's share. */
export function settleEstate(g: GameState, d: Person): void {
  const W = d.wealth;
  d.wealth = 0;
  if (W <= 0) return;
  const living = (ids: Iterable<string>) => [...ids].filter((id) => g.people[id] && isAlive(g.people[id]));
  let pool = W;
  const shares = new Map<string, number>();
  const give = (id: string, amt: number) => shares.set(id, (shares.get(id) ?? 0) + amt);

  // A beloved relative may receive a special bequest.
  const pRel = g.relations[g.playerId === d.id ? '' : d.id];
  const playerClose = pRel?.closeness ?? 0;
  if (playerClose >= 75 && isAlive(player(g))) {
    const gift = Math.round(pool * (0.1 + (playerClose - 75) / 150));
    give(g.playerId, gift);
    pool -= gift;
  }
  const spouses = living(d.spouseIds);
  const children = living(d.childIds);
  let heirs: string[] = [];
  if (spouses.length && children.length) {
    const half = pool / 2;
    spouses.forEach((s) => give(s, half / spouses.length));
    pool -= half;
    heirs = children;
  } else if (spouses.length) heirs = spouses;
  else if (children.length) heirs = children;
  else {
    heirs = living(d.parentIds);
    if (!heirs.length) heirs = living([...kids(g, d.parentIds)].filter((x) => x !== d.id));
    if (!heirs.length) heirs = living(kids(g, kids(g, d.parentIds)));
  }
  if (heirs.length) heirs.forEach((h) => give(h, pool / heirs.length));

  for (const [id, amt] of shares) {
    const a = Math.round(amt);
    if (id === g.playerId) {
      g.money += a;
      say(g, `💰 You inherited ${money(a)} from ${d.first}'s estate.`);
    } else if (g.people[id]) g.people[id].wealth += a;
  }
}

function relativeDies(g: GameState, p: Person, cause?: string): void {
  const age = ageOf(g, p);
  p.deathYear = g.year;
  p.causeOfDeath = cause ?? causeOfDeath(age);
  const label = kinLabel(g, p.id);
  const r = g.relations[p.id];
  if (label || (r && r.closeness > 30)) {
    const who = label ? `Your ${label.toLowerCase()}, ${fullName(p)},` : `${fullName(p)}`;
    say(g, `🕯️ ${who} died of ${p.causeOfDeath} at age ${age}.`);
    const close = r?.closeness ?? 30;
    const pl = player(g);
    pl.stats.happiness = clamp(pl.stats.happiness - Math.round(close / 6));
  }
  if (r?.romance && ['partner', 'fiance', 'spouse'].includes(r.romance)) {
    r.romance = r.romance === 'spouse' ? 'exspouse' : 'ex';
    say(g, `💔 You are grieving the loss of ${p.first}.`);
  }
  if (r) r.household = false;
  // Surviving partners stay listed as spouses for kinship (widowed).
  settleEstate(g, p);
}

/** IDs of people simulated each year: living family plus everyone the player knows. */
export function simulatedIds(g: GameState): Set<string> {
  const ids = new Set<string>();
  for (const f of familyOf(g, g.playerId)) if (isAlive(g.people[f.id])) ids.add(f.id);
  for (const id of Object.keys(g.relations)) if (g.people[id] && isAlive(g.people[id])) ids.add(id);
  ids.delete(g.playerId);
  return ids;
}

export function simulateFamilyYear(g: GameState): void {
  const ids = simulatedIds(g);
  const fam = new Map(familyOf(g, g.playerId).map((f) => [f.id, f]));
  const coupleDone = new Set<string>();

  for (const id of ids) {
    const p = g.people[id];
    if (!p || !isAlive(p)) continue;
    const age = g.year - p.birthYear;

    // Health drift with age.
    if (age > 55) p.stats.health = clamp(p.stats.health - int(0, 3));
    else p.stats.health = clamp(p.stats.health + int(-2, 2));

    if (random() < mortality(age, p.stats.health)) {
      relativeDies(g, p);
      continue;
    }

    // Wealth.
    if (age >= 20 && age < 67) p.wealth += Math.round(normal(3500, 3000, -2000, 20000));
    else if (age >= 67) {
      p.wealth = Math.max(0, p.wealth - Math.round(normal(4000, 2000, 0, 12000)));
      if (p.occupation !== 'retired' && chance(0.5)) p.occupation = 'retired';
    }
    if (age === 20 && !p.occupation) p.occupation = pick(NPC_OCCUPATIONS);

    const f = fam.get(id);
    if (!f || p.origin !== 'family') continue; // only the family tree marries & reproduces automatically

    // Marriage among unmarried adult relatives.
    const livingSpouses = p.spouseIds.filter((s) => g.people[s] && isAlive(g.people[s]));
    if (!livingSpouses.length && age >= 21 && age <= 50 && f.group !== 'inlaws' && chance(0.06)) {
      const sp = createPerson(g, { birthYear: p.birthYear + int(-5, 5), last: chance(0.5) ? p.last : lastName() });
      marry(p, sp);
      relation(g, sp.id).closeness = int(25, 55);
      if (f.degree <= 3) say(g, `💒 Your ${f.label.toLowerCase()} ${p.first} married ${fullName(sp)}.`);
    }

    // Births to couples in the family tree.
    for (const sid of livingSpouses) {
      const key = [id, sid].sort().join(':');
      if (coupleDone.has(key) || sid === g.playerId) continue;
      coupleDone.add(key);
      const s = g.people[sid];
      const younger = Math.max(p.birthYear, s.birthYear);
      const yAge = g.year - younger;
      if (yAge >= 20 && yAge <= 43 && p.childIds.length < 4 && chance(0.11)) {
        const baby = createPerson(g, { birthYear: g.year, parentIds: [p.id, s.id], last: p.last });
        baby.stats.health = int(70, 100);
        const bl = kinLabel(g, baby.id);
        relation(g, baby.id).closeness = int(40, 70);
        if (bl) say(g, `👶 Your ${f.label.toLowerCase()} ${p.first} welcomed a baby — your new ${bl.toLowerCase()}, ${baby.first}.`);
      }
      // Rare divorces.
      if (chance(0.012)) {
        unmarry(p, s);
        if (f.degree <= 2) say(g, `📄 Your ${f.label.toLowerCase()} ${p.first} divorced ${s.first}.`);
      }
    }
  }

  // Natural closeness drift for family not in the household.
  for (const id of ids) {
    const r = g.relations[id];
    if (!r) continue;
    if (r.household) bump(g, id, int(-1, 3));
    else bump(g, id, int(-3, 1));
  }
}

export function describeHousehold(g: GameState): string {
  const members = Object.entries(g.relations)
    .filter(([id, r]) => r.household && g.people[id] && isAlive(g.people[id]))
    .map(([id]) => {
      const l = kinLabel(g, id);
      return l ? `your ${l.toLowerCase()} ${g.people[id].first}` : g.people[id].first;
    });
  if (!members.length) return 'You live on your own.';
  const last = members.pop();
  return `You live with ${members.length ? members.join(', ') + ' and ' : ''}${last}.`;
}

