// Sexuality, religion, and coming out to an extended family.

import { adjust, adorable, bump, clamp, isAlive, playerAge, player, say } from './core';
import { familyOf } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, pickWeighted } from './rng';
import type { GameState, Gender, Person, Sexuality } from './types';
import { religionById, religionLabel } from './faiths';

export const SEXUALITIES: { id: Sexuality; label: string }[] = [
  { id: 'straight', label: 'Straight' },
  { id: 'gay', label: 'Gay / Lesbian' },
  { id: 'bisexual', label: 'Bisexual' },
  { id: 'pansexual', label: 'Pansexual' },
  { id: 'asexual', label: 'Asexual' },
];

export const sexualityLabel = (s: Sexuality) => SEXUALITIES.find((x) => x.id === s)?.label ?? s;

export function randomSexuality(): Sexuality {
  return pickWeighted(SEXUALITIES, (s) => ({ straight: 86, gay: 5, bisexual: 6, pansexual: 1.5, asexual: 1.5 })[s.id])!.id;
}

/** Genders the player is attracted to. */
export function attractedTo(g: GameState): Gender[] {
  const me = player(g).gender;
  switch (g.sexuality) {
    case 'straight':
      return me === 'male' ? ['female'] : me === 'female' ? ['male'] : ['male', 'female'];
    case 'gay':
      return me === 'nonbinary' ? ['nonbinary', 'male', 'female'] : [me, 'nonbinary'].filter((x, i, a) => a.indexOf(x) === i) as Gender[];
    default:
      return ['male', 'female', 'nonbinary'];
  }
}

/** Gender for a generated romantic candidate, weighted toward men/women. */
export function candidateGender(g: GameState): Gender {
  const opts = attractedTo(g);
  return pickWeighted(opts, (x) => (x === 'nonbinary' ? 0.15 : 1))!;
}

export function setSexuality(g: GameState, s: Sexuality): void {
  const prev = g.sexuality;
  g.sexuality = s;
  if (prev !== s) say(g, `🏳️‍🌈 You now identify as ${sexualityLabel(s).toLowerCase()}.`);
  if (s === 'straight') g.out = false;
}

// ---------------------------------------------------------------- religion

export { RELIGIONS, religionById, religionLabel, randomReligion } from './faiths';

function reactingFamily(g: GameState): { p: Person; label: string; degree: number }[] {
  return familyOf(g, g.playerId)
    .filter((f) => f.group !== 'inlaws' && f.degree <= 3 && isAlive(g.people[f.id]) && g.year - g.people[f.id].birthYear >= 12)
    .map((f) => ({ p: g.people[f.id], label: f.label, degree: f.degree }));
}

export function changeReligion(g: GameState, id: string | undefined): void {
  if (playerAge(g) < 13) {
    say(g, `You're too young to choose your own religion.`);
    return;
  }
  const prev = g.religion;
  if (prev === id) return;
  g.religion = id;
  player(g).religion = id;
  say(g, id ? `${religionById(id)!.emoji} You embraced ${religionLabel(id)}.` : `You left ${religionLabel(prev)} behind.`);
  // Devout relatives of the old faith take it hard.
  const upset: string[] = [];
  for (const { p, label } of reactingFamily(g)) {
    if (prev && p.religion === prev && (p.devout ?? 40) > 55 && chance(0.6)) {
      bump(g, p.id, -int(6, 15));
      if (upset.length < 3) upset.push(`your ${label.toLowerCase()} ${p.first}`);
    } else if (id && p.religion === id) bump(g, p.id, int(2, 6));
  }
  if (upset.length) say(g, `😔 ${upset.join(', ')} ${upset.length > 1 ? 'were' : 'was'} upset by your choice.`);
}

// ------------------------------------------------------------- coming out

/** Optional prompt for non-straight teens; also available as an action. */
export function comingOutCheck(g: GameState): void {
  const age = playerAge(g);
  if (g.sexuality === 'straight' || g.out || age < 13 || age > 25 || g.yearFlags.comingOutAsked) return;
  if (!chance(age === 13 ? 1 : 0.25)) return;
  g.yearFlags.comingOutAsked = 1;
  ask(g, 'identity.comeOut', 'Coming out', `You've realized you're ${sexualityLabel(g.sexuality).toLowerCase()}. Do you want to tell your family?`, [
    'Tell the whole extended family',
    'Tell only my parents and siblings',
    'Not yet',
  ]);
}

export function comeOut(g: GameState, scope: 'all' | 'close'): void {
  if (g.sexuality === 'straight') return;
  const fam = reactingFamily(g).filter((f) => scope === 'all' || f.degree === 1);
  const accepted: string[] = [];
  const rejected: string[] = [];
  for (const { p, label } of fam) {
    const pAccept = clamp(0.55 + (p.openness - 40) / 150 - ((p.devout ?? 40) - 40) / 160 + ((g.relations[p.id]?.closeness ?? 50) - 50) / 200 - (g.year - p.birthYear > 70 ? 0.1 : 0), 0.1, 0.97);
    if (adorable(g) || chance(pAccept)) {
      bump(g, p.id, int(3, 10));
      accepted.push(`${label.toLowerCase()} ${p.first}`);
    } else {
      bump(g, p.id, -int(10, 25));
      rejected.push(`${label.toLowerCase()} ${p.first}`);
    }
  }
  g.out = true;
  const list = (xs: string[]) => (xs.length > 4 ? `${xs.slice(0, 4).join(', ')} and ${xs.length - 4} others` : xs.join(', '));
  say(g, `🏳️‍🌈 You came out as ${sexualityLabel(g.sexuality).toLowerCase()} to ${scope === 'all' ? 'your whole extended family' : 'your closest family'}.`);
  if (accepted.length) say(g, `🤗 Supportive: your ${list(accepted)}.`);
  if (rejected.length) say(g, `💔 Struggled to accept it: your ${list(rejected)}.`);
  adjust(g, { happiness: rejected.length > accepted.length ? -6 : 10 });
}

defineHandler('identity.comeOut', (g, c) => {
  if (c === 0) comeOut(g, 'all');
  else if (c === 1) comeOut(g, 'close');
  else say(g, `You decided to wait before coming out.`);
});
