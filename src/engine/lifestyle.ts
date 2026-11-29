// Fame & social media, hobbies, and pets.

import { adjust, clamp, diminish, money, playerAge, player, say, spend, floorCloseness } from './core';
import { PET_NAMES } from './names';
import { perfMult } from './minigames';
import { ask, defineHandler } from './prompts';
import { chance, int, pick, random, uid } from './rng';
import type { GameState, Pet } from './types';

// ------------------------------------------------------------ social media

export function fameTier(f: number): string {
  if (f >= 90) return 'Global icon';
  if (f >= 70) return 'Celebrity';
  if (f >= 50) return 'Famous';
  if (f >= 30) return 'Well-known';
  if (f >= 10) return 'Locally known';
  return 'Unknown';
}

export function formatFollowers(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${n}`;
}

export function createAccount(g: GameState): void {
  if (playerAge(g) < 13) {
    say(g, `You must be 13 to join Echo social.`);
    return;
  }
  g.fame.hasAccount = true;
  g.fame.followers = int(5, 60);
  say(g, `📱 You created a social media account.`);
}

const POST_TYPES = ['a selfie', 'a thirst trap', 'a hot take', 'a cooking video', 'a dance trend', 'a family photo', 'a life update', 'a meme', 'a workout reel'];

export function post(g: GameState, kind?: number): void {
  if (!g.fame.hasAccount) return;
  const k = diminish(g, 'post', 6);
  if (!k) {
    say(g, `Your followers are getting tired of your posts this year.`);
    return;
  }
  const st = player(g).stats;
  const talent = Math.max(0, ...Object.values(g.hobbies));
  const base = 10 + st.looks / 4 + talent / 5 + g.fame.fame;
  let gained = Math.round(base * (1 + g.fame.followers / 20000) * k * (0.5 + random()));
  const what = kind !== undefined ? POST_TYPES[kind] : pick(POST_TYPES);
  if (chance(0.05)) {
    gained = Math.round(gained * int(30, 200) + 2000);
    say(g, `🔥 Your post (${what}) went viral! +${formatFollowers(gained)} followers.`);
    g.fame.fame = clamp(g.fame.fame + 6);
  } else if (chance(0.06)) {
    gained = -Math.round(g.fame.followers * 0.05);
    say(g, `😬 Your post (${what}) got ratioed. You lost ${formatFollowers(-gained)} followers.`);
    adjust(g, { happiness: -4 });
  } else say(g, `📱 You posted ${what}. +${formatFollowers(gained)} followers.`);
  g.fame.followers = Math.max(0, g.fame.followers + gained);
  g.fame.postsThisYear++;
}

export function fameYear(g: GameState): number {
  const f = g.fame;
  let income = 0;
  if (f.hasAccount) {
    if (!f.postsThisYear) f.followers = Math.round(f.followers * 0.95);
    if (f.followers >= 10_000) {
      income = Math.round(f.followers * 0.02 * (1 + f.fame / 50));
      say(g, `🤳 You earned ${money(income)} from sponsorships and creator payouts.`);
    }
    if (!f.verified && f.followers >= 500_000) {
      f.verified = true;
      say(g, `✅ Your account was verified!`);
    }
    const fromFollowers = Math.log10(Math.max(1, f.followers)) * 9 - 18;
    if (fromFollowers > f.fame) f.fame = clamp(f.fame + (fromFollowers - f.fame) * 0.4);
  }
  f.postsThisYear = 0;
  f.fame = clamp(f.fame - (f.fame > 20 ? 1 : 0.5));
  if (f.fame >= 40 && chance(f.fame / 300)) {
    say(g, pick([
      `📸 Paparazzi followed you all week.`,
      `🌟 A fan recognized you at the grocery store.`,
      `🗞️ A tabloid published a rumor about you.`,
      `🎟️ You were invited to an exclusive gala.`,
    ]));
  }
  return income;
}

// ---------------------------------------------------------------- hobbies

export const HOBBIES = [
  { id: 'guitar', label: 'Guitar', emoji: '🎸', minAge: 7 },
  { id: 'piano', label: 'Piano', emoji: '🎹', minAge: 5 },
  { id: 'singing', label: 'Singing', emoji: '🎤', minAge: 5 },
  { id: 'painting', label: 'Painting', emoji: '🎨', minAge: 4 },
  { id: 'writing', label: 'Writing', emoji: '✍️', minAge: 8 },
  { id: 'chess', label: 'Chess', emoji: '♟️', minAge: 6 },
  { id: 'coding', label: 'Coding', emoji: '💻', minAge: 9 },
  { id: 'photography', label: 'Photography', emoji: '📷', minAge: 10 },
  { id: 'dance', label: 'Dance', emoji: '💃', minAge: 4 },
  { id: 'cooking', label: 'Cooking', emoji: '🍳', minAge: 8 },
  { id: 'basketball', label: 'Basketball', emoji: '🏀', minAge: 6 },
  { id: 'soccer', label: 'Football (Soccer)', emoji: '⚽', minAge: 5 },
  { id: 'football', label: 'American Football', emoji: '🏈', minAge: 7 },
  { id: 'baseball', label: 'Baseball', emoji: '⚾', minAge: 6 },
  { id: 'tennis', label: 'Tennis', emoji: '🎾', minAge: 6 },
  { id: 'hockey', label: 'Hockey', emoji: '🏒', minAge: 6 },
  { id: 'swimming', label: 'Swimming', emoji: '🏊', minAge: 4 },
  { id: 'boxing', label: 'Boxing', emoji: '🥊', minAge: 10 },
  { id: 'martialarts', label: 'Martial Arts', emoji: '🥋', minAge: 6 },
  { id: 'gardening', label: 'Gardening', emoji: '🌱', minAge: 6 },
] as const;

export const hobbyById = (id: string) => HOBBIES.find((h) => h.id === id);

export function skillLabel(n: number): string {
  if (n >= 90) return 'Master';
  if (n >= 70) return 'Expert';
  if (n >= 50) return 'Skilled';
  if (n >= 25) return 'Intermediate';
  return 'Beginner';
}

/** Practice a hobby; `perf` is the mini-game score (0..1) that scales the gain. */
export function practice(g: GameState, id: string, perf?: number): void {
  const h = hobbyById(id);
  if (!h) return;
  const k = diminish(g, `hobby:${id}`, 3);
  if (!k) {
    say(g, `You've practiced ${h.label.toLowerCase()} plenty this year.`);
    return;
  }
  const cur = g.hobbies[id] ?? 0;
  const youth = playerAge(g) < 25 ? 1.3 : 1;
  const gain = Math.round((4 + random() * 6) * k * youth * (cur < 50 ? 1 : 0.6) * perfMult(perf));
  if (g.hobbies[id] === undefined) say(g, `${h.emoji} You took up ${h.label.toLowerCase()}!`);
  g.hobbies[id] = clamp(cur + gain);
  adjust(g, { happiness: 2, ...(['basketball', 'soccer', 'football', 'baseball', 'tennis', 'hockey', 'swimming', 'boxing', 'martialarts', 'dance'].includes(id) ? { health: 2 } : { smarts: 1 }) });
  say(g, `${h.emoji} You practiced ${h.label.toLowerCase()}. Skill: ${g.hobbies[id]}.`);
}

export function compete(g: GameState, id: string): void {
  const h = hobbyById(id);
  const skill = g.hobbies[id] ?? 0;
  if (!h || skill < 25) return;
  if (!diminish(g, `compete:${id}`, 1)) {
    say(g, `You already competed in ${h.label.toLowerCase()} this year.`);
    return;
  }
  const p = (skill - 20) / 100;
  if (chance(p)) {
    const prize = Math.round(skill * skill * (0.5 + random()));
    g.money += prize;
    g.fame.fame = clamp(g.fame.fame + skill / 40);
    say(g, `🏆 You won a ${h.label.toLowerCase()} competition and ${money(prize)}!`);
    adjust(g, { happiness: 8 });
  } else {
    say(g, `${h.emoji} You placed ${pick(['4th', '7th', '12th', 'near the bottom'])} in a ${h.label.toLowerCase()} competition.`);
    adjust(g, { happiness: -2 });
  }
}

export function hobbiesYear(g: GameState): void {
  for (const id of Object.keys(g.hobbies)) {
    if (!g.yearFlags[`hobby:${id}`]) g.hobbies[id] = clamp(g.hobbies[id] - 1);
  }
}

// ------------------------------------------------------------------- pets

export const SPECIES: { name: string; emoji: string; lifespan: [number, number]; price: number }[] = [
  { name: 'Dog', emoji: '🐕', lifespan: [10, 15], price: 1200 },
  { name: 'Cat', emoji: '🐈', lifespan: [12, 18], price: 800 },
  { name: 'Rabbit', emoji: '🐇', lifespan: [7, 11], price: 150 },
  { name: 'Parrot', emoji: '🦜', lifespan: [20, 50], price: 1500 },
  { name: 'Hamster', emoji: '🐹', lifespan: [2, 3], price: 40 },
  { name: 'Horse', emoji: '🐎', lifespan: [25, 32], price: 9000 },
  { name: 'Turtle', emoji: '🐢', lifespan: [30, 60], price: 100 },
  { name: 'Lizard', emoji: '🦎', lifespan: [8, 15], price: 250 },
];

export const speciesEmoji = (s: string) => SPECIES.find((x) => x.name === s)?.emoji ?? '🐾';

export function adoptPet(g: GameState, from: 'shelter' | number): void {
  if (g.pets.filter((p) => p.alive).length >= 6) {
    say(g, `You have enough pets for now.`);
    return;
  }
  const sp = from === 'shelter' ? pick(SPECIES.filter((s) => s.price < 2000)) : SPECIES[from];
  const cost = from === 'shelter' ? 100 : sp.price;
  if (!spend(g, cost, `a ${sp.name.toLowerCase()}`)) return;
  const pet: Pet = {
    id: uid('pet'),
    name: pick(PET_NAMES),
    species: sp.name,
    birthYear: g.year - (from === 'shelter' ? int(0, Math.floor(sp.lifespan[0] / 2)) : 0),
    lifespan: int(sp.lifespan[0], sp.lifespan[1]),
    closeness: int(50, 80),
    alive: true,
  };
  g.pets.push(pet);
  adjust(g, { happiness: 8 });
  say(g, `${sp.emoji} You adopted a ${sp.name.toLowerCase()} named ${pet.name}${from === 'shelter' ? ' from the shelter' : ''}.`);
}

export function petInteract(g: GameState, petId: string, action: 'play' | 'walk' | 'vet' | 'rehome'): void {
  const pet = g.pets.find((p) => p.id === petId && p.alive);
  if (!pet) return;
  if (action === 'rehome') {
    pet.alive = false;
    g.pets = g.pets.filter((p) => p !== pet);
    say(g, `You rehomed ${pet.name}.`);
    adjust(g, { happiness: -5 });
    return;
  }
  const k = diminish(g, `pet:${action}:${petId}`, 2);
  if (action === 'vet') {
    if (!spend(g, 250, 'a vet visit')) return;
    pet.lifespan += k ? 1 : 0;
    say(g, `🩺 You took ${pet.name} to the vet. ${pet.name} is in good health.`);
    return;
  }
  pet.closeness = clamp(pet.closeness + Math.round(8 * k));
  if (action === 'walk') adjust(g, { health: Math.round(2 * k), happiness: Math.round(2 * k) });
  else adjust(g, { happiness: Math.round(3 * k) });
  say(g, `${speciesEmoji(pet.species)} You ${action === 'walk' ? 'took ' + pet.name + ' for a walk' : 'played with ' + pet.name}.`);
}

export function petsYear(g: GameState): void {
  for (const pet of g.pets) {
    if (!pet.alive) continue;
    const age = g.year - pet.birthYear;
    pet.closeness = floorCloseness(pet.closeness, clamp(pet.closeness - int(0, 4)));
    if (age >= pet.lifespan || (age > pet.lifespan * 0.7 && chance(0.15))) {
      pet.alive = false;
      say(g, `🌈 Your ${pet.species.toLowerCase()} ${pet.name} passed away at age ${age}.`);
      adjust(g, { happiness: -Math.round(pet.closeness / 8) });
    } else if (pet.closeness > 60) adjust(g, { happiness: 1 });
  }
  g.pets = g.pets.filter((p) => p.alive);
}

defineHandler('pet.breeder', (g, c) => {
  if (c < SPECIES.length) adoptPet(g, c);
});

export function visitBreeder(g: GameState): void {
  ask(g, 'pet.breeder', 'Pet store & breeders', 'Which animal would you like?', [
    ...SPECIES.map((s) => `${s.emoji} ${s.name} — ${money(s.price)}`),
    'Never mind',
  ]);
}
