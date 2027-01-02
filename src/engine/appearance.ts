// Appearance: what people look like, how children inherit it, and how it changes over a life.
//
// The option lists mirror Diamond Engine's character tables (figure.ts), which draws the 3D figures.
// This module is pure data and game logic: it never touches three.js. `portraitOf` turns a person into
// the plain JSON the Diamond Engine viewer renders, and is read-only (it never draws from the game RNG),
// so looking at somebody can't change the course of a life.

import { clamp, isAlive, player, say, spend } from './core';
import { chance, normal, pick, random } from './rng';
import type { GameState, Gender, Person } from './types';

export interface Opt { id: string; label: string }

/* ---------- Diamond Engine option tables ---------- */
/** Physiques, with the numbers Diamond Engine uses for them (aging and lifestyle move `mus` and `soft`; `bust` and `hips` are a feminine figure's defaults). */
export const BODIES = [
  { id: 'slender', label: 'Slender', mus: 0.25, soft: 0, bust: 0.32, hips: 0.34 },
  { id: 'lean', label: 'Lean', mus: 0.6, soft: 0, bust: 0.42, hips: 0.42 },
  { id: 'athletic', label: 'Athletic', mus: 0.9, soft: 0, bust: 0.5, hips: 0.5 },
  { id: 'muscular', label: 'Muscular', mus: 1.15, soft: 0, bust: 0.5, hips: 0.55 },
  { id: 'mighty', label: 'Mighty', mus: 1.4, soft: 0.05, bust: 0.48, hips: 0.56 },
  { id: 'stocky', label: 'Stocky', mus: 0.8, soft: 0.4, bust: 0.5, hips: 0.5 },
  { id: 'full', label: 'Full', mus: 0.35, soft: 0.45, bust: 0.78, hips: 0.8 },
  { id: 'heavy', label: 'Heavy', mus: 0.45, soft: 1, bust: 0.66, hips: 0.66 },
] as const;
export const FACES: Opt[] = [
  { id: 'oval', label: 'Oval' }, { id: 'round', label: 'Round' }, { id: 'square', label: 'Square' }, { id: 'heart', label: 'Heart' },
  { id: 'long', label: 'Long' }, { id: 'diamond', label: 'Angular' }, { id: 'broad', label: 'Broad' }, { id: 'gaunt', label: 'Gaunt' },
];
export const NOSES: Opt[] = [
  { id: 'straight', label: 'Straight' }, { id: 'button', label: 'Button' }, { id: 'broad', label: 'Broad' }, { id: 'arched', label: 'Arched' },
  { id: 'low', label: 'Low bridge' }, { id: 'sharp', label: 'Sharp' }, { id: 'hooked', label: 'Hooked' }, { id: 'snub', label: 'Upturned' },
];
export const EYE_SHAPES: Opt[] = [
  { id: 'almond', label: 'Almond' }, { id: 'round', label: 'Round' }, { id: 'narrow', label: 'Narrow' },
  { id: 'hooded', label: 'Hooded' }, { id: 'sharp', label: 'Upturned' }, { id: 'gentle', label: 'Downturned' },
];
export const LIPS: Opt[] = [
  { id: 'thin', label: 'Thin' }, { id: 'even', label: 'Even' }, { id: 'full', label: 'Full' },
  { id: 'bow', label: 'Bow' }, { id: 'pout', label: 'Pout' }, { id: 'wide', label: 'Wide' },
];
export const BROWS: Opt[] = [{ id: 'soft', label: 'Soft' }, { id: 'straight', label: 'Straight' }, { id: 'arched', label: 'Arched' }, { id: 'thick', label: 'Heavy' }, { id: 'stern', label: 'Stern' }];
/** Face marks a player can choose. ('lines' comes with age and 'paint' is for warriors, so neither is listed.) */
export const MARKS: Opt[] = [
  { id: 'none', label: 'None' }, { id: 'freckles', label: 'Freckles' }, { id: 'mole', label: 'Beauty mark' }, { id: 'scar', label: 'Cheek scar' },
  { id: 'eyescar', label: 'Scar over the eye' }, { id: 'lipscar', label: 'Split lip' }, { id: 'vitiligo', label: 'Vitiligo' },
];
export const TEXTURES: Opt[] = [{ id: 'straight', label: 'Straight' }, { id: 'wavy', label: 'Wavy' }, { id: 'curly', label: 'Curly' }, { id: 'coily', label: 'Coily' }];
export type HairKind = 'loose' | 'short' | 'tied' | 'afro' | 'locs' | 'braids';
export const HAIR_KINDS: { id: HairKind; label: string }[] = [
  { id: 'loose', label: 'Loose' }, { id: 'short', label: 'Short' }, { id: 'tied', label: 'Tied up' }, { id: 'afro', label: 'Afro' }, { id: 'locs', label: 'Locs' }, { id: 'braids', label: 'Braids' },
];
export const HAIRSTYLES: (Opt & { kind: HairKind })[] = [
  ...(['long:Long', 'waist:To the waist', 'shoulder:Shoulder', 'side:Over one shoulder', 'half:Half up', 'bob:Bob', 'curtain:Curtains', 'wolf:Wolf cut', 'mane:Mane', 'hime:Blunt cut'] as const).map((s) => hs(s, 'loose')),
  ...(['short:Short', 'messy:Messy', 'spiky:Spiky', 'under:Undercut', 'swept:Swept back', 'crop:Buzz cut', 'waves:Waves and fade', 'mohawk:Crest', 'thin:Balding', 'bald:Bald'] as const).map((s) => hs(s, 'short')),
  ...(['tail:High tail', 'lowtail:Low tail', 'twin:Two tails', 'bun:Bun', 'topknot:Topknot', 'buns:Two buns'] as const).map((s) => hs(s, 'tied')),
  ...(['coils:Short coils', 'afro:Afro', 'bigafro:Big afro', 'puff:High puff', 'puffs:Two puffs', 'hightop:High top', 'frohawk:Frohawk', 'twists:Twists', 'bantu:Bantu knots'] as const).map((s) => hs(s, 'afro')),
  ...(['locs:Shoulder locs', 'longlocs:Long locs', 'shortlocs:Short locs', 'lochalf:Half-up locs', 'loctail:Loc tail', 'locbun:Loc bun', 'freeform:Freeform locs', 'locfade:Locs and fade'] as const).map((s) => hs(s, 'locs')),
  ...(['braid:One braid', 'twobraids:Two braids', 'crown:Crown braid', 'box:Box braids', 'boxbun:Box braid bun', 'rows:Cornrows', 'rowtail:Cornrows to a tail', 'raider:Raider’s braids'] as const).map((s) => hs(s, 'braids')),
];
function hs(s: string, kind: HairKind) {
  const [id, label] = s.split(':');
  return { id, label, kind };
}
export const BEARDS: Opt[] = [
  { id: 'none', label: 'None' }, { id: 'stubble', label: 'Stubble' }, { id: 'moustache', label: 'Moustache' }, { id: 'handlebar', label: 'Handlebar' },
  { id: 'goatee', label: 'Goatee' }, { id: 'circle', label: 'Circle beard' }, { id: 'chops', label: 'Sideburns' }, { id: 'boxed', label: 'Short beard' },
  { id: 'full', label: 'Full beard' }, { id: 'long', label: 'Long beard' }, { id: 'plaited', label: 'Braided beard' },
];
/** The parts of a face that can be moved by hand, −1 to 1 (Diamond Engine's `mold`). */
export const SLIDERS: { group: string; keys: [string, string][] }[] = [
  { group: 'Face', keys: [['jaw', 'Jaw width'], ['chin', 'Chin length'], ['cw', 'Chin width'], ['bone', 'Cheekbones'], ['fat', 'Full cheeks']] },
  { group: 'Eyes', keys: [['es', 'Size'], ['eg', 'Distance'], ['et', 'Tilt']] },
  { group: 'Brows', keys: [['bh', 'Height'], ['bw', 'Weight']] },
  { group: 'Nose', keys: [['nl', 'Length'], ['nw', 'Width'], ['nh', 'Depth'], ['nb', 'Bridge'], ['nt', 'Upturned']] },
  { group: 'Lips', keys: [['mw', 'Width'], ['mu', 'Upper lip'], ['ml', 'Lower lip'], ['mc', 'Corners'], ['my', 'Height']] },
];
export const MOLD_KEYS = SLIDERS.flatMap((s) => s.keys.map((k) => k[0]));

/* ---------- Colours ---------- */
export const SKINS = [0xf7dcc8, 0xf0cdb0, 0xe8b894, 0xd8a47c, 0xc99a76, 0xb9825a, 0xa8714a, 0x8f5c3c, 0x7a4a30, 0x633a26, 0x4c2c1e, 0x3a2219];
/** The first eleven are natural hair colours; the rest only come out of a bottle. */
export const HAIRS = [0x15110f, 0x2a2220, 0x4a3022, 0x6a4326, 0x8f5a2c, 0xb0723a, 0xd8b070, 0xf0dca8, 0xa8321e, 0xd0582a, 0x8a8884, 0xe8e4ea, 0x3c5a9a, 0x5a3a8a, 0x2f7a6a, 0xc85a86];
export const NATURAL_HAIRS = HAIRS.slice(0, 10);
export const IRISES = [0x4a2c1a, 0x7a4a22, 0xb8782a, 0x4a9a5a, 0x3a7ac8, 0x6a8a9a, 0x3aa0a0, 0x7a4ab0, 0xc03a3a, 0xe0b040];
/** Eye colours that occur naturally (the rest are for God Mode and fantasy). */
export const NATURAL_IRISES = IRISES.slice(0, 7);
export const OUTFIT_COLOURS = [0x2f5a7a, 0x7a3a2a, 0x3a6a4a, 0x6a4a7a, 0xb08a3a, 0x8a2f34, 0x3a4a5a, 0xd8c8a0, 0x2a2c34, 0xc85a86, 0x4a9aa8, 0xe8e4dc];

/* ---------- What a person looks like ---------- */
export interface Appearance {
  /** Feminine or masculine frame (independent of gender, so anyone can choose either). */
  fem: boolean;
  skin: number;
  /** Natural hair colour; `dye` is worn over it. */
  hair: number;
  dye?: number;
  eye: number;
  tex: string;
  style: string;
  /** Hair length or size, 0..1 (0.5 = as drawn). */
  hlen: number;
  beard: string;
  body: string;
  /** Height, 0.9..1.1 (1 = average). */
  tall: number;
  /** Feminine frames only, 0..1: how full the chest is, and the hips, seat and thighs. Unset = the physique's default. */
  bust?: number;
  hips?: number;
  face: string;
  nose: string;
  eyes: string;
  lips: string;
  brows: string;
  marks: string;
  mold: Record<string, number>;
  /** Favourite colour: what they tend to wear. */
  fav: number;
  /** Genes that show with age: when grey starts, and how likely hair loss is (0..1). */
  greyAt: number;
  hairLoss: number;
}

export const styleById = (id: string) => HAIRSTYLES.find((s) => s.id === id);
const FEM_ONLY = new Set(['twin', 'buns', 'puffs', 'waist']);
const NO_FEM = new Set(['bald', 'thin', 'crop']);

/** A hairstyle that suits the texture and frame. */
export function suitableStyles(tex: string, fem: boolean): string[] {
  return HAIRSTYLES.filter((s) => {
    if (s.id === 'thin' || s.id === 'bald') return false;
    if (fem ? NO_FEM.has(s.id) : FEM_ONLY.has(s.id)) return false;
    if (tex === 'coily') return s.kind !== 'loose' || s.id === 'bob';
    return (s.kind !== 'afro' && s.kind !== 'locs') || chance(0.1);
  }).map((s) => s.id);
}

function femFor(gender: Gender): boolean {
  return gender === 'female' ? true : gender === 'male' ? false : chance(0.5);
}

function randomMold(spread = 0.35): Record<string, number> {
  const m: Record<string, number> = {};
  for (const k of MOLD_KEYS) if (chance(0.5)) m[k] = round2(normal(0, spread, -1, 1));
  return m;
}
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Somebody with no known parents. */
export function randomAppearance(gender: Gender): Appearance {
  const fem = femFor(gender);
  const skin = pick(SKINS);
  const deep = SKINS.indexOf(skin) > 6;
  const tex = chance(0.45) ? (deep ? 'coily' : 'straight') : pick(TEXTURES).id;
  return {
    fem,
    skin,
    hair: pick(NATURAL_HAIRS.slice(0, deep ? 5 : 10)),
    eye: pick(NATURAL_IRISES),
    tex,
    style: pick(suitableStyles(tex, fem)),
    hlen: round2(0.3 + random() * 0.4),
    beard: !fem && chance(0.45) ? pick(BEARDS.slice(1, 9)).id : 'none',
    body: randomBody(fem),
    tall: round2(normal(1, 0.035, 0.9, 1.1)),
    face: pick(FACES).id,
    nose: pick(NOSES).id,
    eyes: pick(EYE_SHAPES).id,
    lips: pick(LIPS).id,
    brows: pick(BROWS).id,
    marks: chance(0.12) ? pick(['freckles', 'mole', 'freckles']) : 'none',
    mold: randomMold(),
    fav: pick(OUTFIT_COLOURS),
    greyAt: Math.round(normal(48, 8, 28, 70)),
    hairLoss: round2(random()),
  };
}

function randomBody(fem: boolean): string {
  const pool = fem ? ['slender', 'lean', 'lean', 'athletic', 'full', 'full', 'stocky', 'heavy'] : ['slender', 'lean', 'lean', 'athletic', 'athletic', 'muscular', 'stocky', 'heavy'];
  return pick(pool);
}

/* ---------- Heredity ---------- */
function rgb(c: number): [number, number, number] {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}
export function mix(a: number, b: number, t: number): number {
  const A = rgb(a), B = rgb(b);
  const [r, g, bl] = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return (r << 16) | (g << 8) | bl;
}
export const lightness = (c: number) => {
  const [r, g, b] = rgb(c);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
/** Darker colours are dominant, most of the time. */
function dominant(a: number, b: number, p = 0.65): number {
  const [dark, light] = lightness(a) <= lightness(b) ? [a, b] : [b, a];
  return chance(p) ? dark : light;
}
const either = <T>(a: T, b: T): T => (chance(0.5) ? a : b);

/** A child of one or two parents. Missing parents are imagined, so single-parent lines still vary. */
export function inheritAppearance(gender: Gender, parents: Appearance[]): Appearance {
  const kid = randomAppearance(gender);
  if (!parents.length) return kid;
  const [a, b] = parents.length > 1 ? [parents[0], parents[1]] : [parents[0], randomAppearance(chance(0.5) ? 'male' : 'female')];
  kid.skin = mix(a.skin, b.skin, 0.3 + random() * 0.4);
  kid.hair = chance(0.12) ? mix(a.hair, b.hair, 0.5) : dominant(a.hair, b.hair, 0.6);
  kid.eye = chance(0.04) ? pick(NATURAL_IRISES) : dominant(a.eye, b.eye);
  kid.tex = a.tex === b.tex || chance(0.7) ? either(a.tex, b.tex) : 'wavy';
  kid.style = pick(suitableStyles(kid.tex, kid.fem));
  for (const k of ['face', 'nose', 'eyes', 'lips', 'brows'] as const) {
    if (chance(0.9)) kid[k] = either(a[k], b[k]);
  }
  const mold: Record<string, number> = {};
  for (const k of MOLD_KEYS) {
    const v = ((a.mold[k] ?? 0) + (b.mold[k] ?? 0)) / 2 + normal(0, 0.22);
    if (Math.abs(v) > 0.04) mold[k] = round2(clamp(v, -1, 1));
  }
  kid.mold = mold;
  kid.tall = round2(clamp((a.tall + b.tall) / 2 + normal(0, 0.025), 0.9, 1.1));
  const inheritMark = [a.marks, b.marks].find((m) => m === 'freckles' || m === 'vitiligo');
  kid.marks = inheritMark && chance(0.5) ? inheritMark : chance(0.06) ? pick(['freckles', 'mole']) : 'none';
  kid.greyAt = Math.round(clamp((a.greyAt + b.greyAt) / 2 + normal(0, 5), 28, 70));
  kid.hairLoss = round2(clamp(either(a.hairLoss, b.hairLoss) * 0.7 + random() * 0.3, 0, 1));
  return kid;
}

/** Give everybody a look: parents before children, so families resemble each other. Safe to call repeatedly. */
export function ensureLooks(g: GameState): void {
  const people = Object.values(g.people).sort((x, y) => x.birthYear - y.birthYear);
  for (const p of people) if (!p.look) giveLook(g, p);
}

/** Set a person's look from their parents (or at random). Called when a person is created. */
export function giveLook(g: GameState, p: Person): void {
  const parents = p.parentIds.map((id) => g.people[id]?.look).filter((l): l is Appearance => !!l);
  p.look = inheritAppearance(p.gender, parents);
}

/**
 * The player designed their own look: keep it, and make the family believable around it.
 * Parents drift toward it (skin, hair, eyes, texture), then siblings are re-drawn from those parents.
 */
export function applyDesignedLook(g: GameState, me: Person, look: Appearance): void {
  me.look = { ...look, mold: { ...look.mold } };
  const parents = me.parentIds.map((id) => g.people[id]).filter((p): p is Person => !!p?.look);
  parents.forEach((par, i) => {
    const l = par.look!;
    l.skin = mix(l.skin, look.skin, 0.75);
    l.tex = chance(0.7) ? look.tex : l.tex;
    if (i === 0) l.hair = look.hair;
    if (i === parents.length - 1) l.eye = look.eye;
    for (const k of ['face', 'nose', 'eyes', 'lips'] as const) if (chance(0.5)) l[k] = look[k];
    for (const k of MOLD_KEYS) if (look.mold[k] !== undefined && chance(0.5)) l.mold[k] = round2((look.mold[k] + (l.mold[k] ?? 0)) / 2);
  });
  const sibs = new Set(parents.flatMap((p) => p.childIds).filter((id) => id !== me.id));
  for (const id of sibs) {
    const s = g.people[id];
    if (s) giveLook(g, s);
  }
}

/** Who a trait came from, for the Appearance screen ("your mother's eyes"). */
export function resemblance(g: GameState, p: Person): string[] {
  const out: string[] = [];
  const me = p.look;
  if (!me) return out;
  const parents = p.parentIds.map((id) => g.people[id]).filter((q): q is Person => !!q?.look);
  const who = (q: Person) => (q.gender === 'male' ? 'father' : q.gender === 'female' ? 'mother' : 'parent');
  const checks: [keyof Appearance, string][] = [['eye', 'eye colour'], ['eyes', 'eyes'], ['nose', 'nose'], ['face', 'face shape'], ['lips', 'smile'], ['hair', 'hair colour'], ['tex', 'hair texture']];
  for (const [k, label] of checks) {
    const from = parents.filter((q) => q.look![k] === me[k]);
    if (from.length === 1) out.push(`Your ${who(from[0])}'s ${label}`);
  }
  return out.slice(0, 4);
}

/* ---------- Looking at someone ---------- */
/** What the Diamond Engine viewer draws: its `Person` fields, plus age, clothes and size. */
export interface Portrait {
  skin: number;
  hair: number;
  hairStyle: string;
  fem: boolean;
  build: number;
  eye: number;
  body: string;
  tall: number;
  mus?: number;
  soft?: number;
  bust?: number;
  hips?: number;
  face: string;
  nose: string;
  eyes: string;
  lips: string;
  brows: string;
  mold: Record<string, number>;
  marks: string;
  tex: string;
  hlen: number;
  beard?: string;
  /** Children are drawn smaller than 0.8, which Diamond Engine reads as a child's body. */
  scale?: number;
  cloth: number;
  cloth2: number;
  sleeve: number;
  wear?: Record<string, [string, number, number?]>;
  crown?: number;
  age: number;
}

/** A small deterministic hash so a person's clothes don't change each time they are looked at. */
function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A look, as it is at a given age. Pure: it draws no random numbers. */
export function lookAtAge(l: Appearance, age: number, o: { health?: number; seed?: string } = {}): Portrait {
  const h = hashOf(o.seed ?? 'x');
  const B = BODIES.find((b) => b.id === l.body) ?? BODIES[2];
  let hair = l.dye ?? l.hair;
  if (age >= l.greyAt && l.dye === undefined) hair = mix(l.hair, 0xc8c4bc, clamp((age - l.greyAt) / 22, 0, 0.92));
  let style = l.style;
  let hlen = l.hlen;
  if (age < 2) {
    style = 'short';
    hlen = 0.05;
  } else if (age < 6 && ['waist', 'mane', 'bigafro', 'longlocs', 'locfade', 'waves', 'under', 'mohawk', 'frohawk', 'raider'].includes(style)) {
    style = l.fem ? 'bob' : l.tex === 'coily' ? 'coils' : 'short';
  }
  // Hair loss: it shows in the thirties for those who carry it, and it is the player's call to shave it all.
  const loss = !l.fem && age >= 30 && style !== 'bald' ? clamp((l.hairLoss - 0.55) * 2.2 + (age - 30) / 60, 0, 1) : 0;
  if (loss > 0.55 && styleById(style)?.kind === 'short') style = 'thin';
  else if (loss > 0.85) style = 'thin';
  const portrait: Portrait = {
    skin: l.skin,
    hair,
    hairStyle: style,
    fem: l.fem,
    build: 1,
    eye: l.eye,
    body: l.body,
    tall: l.tall,
    face: l.face,
    nose: l.nose,
    eyes: l.eyes,
    lips: l.lips,
    brows: l.brows,
    mold: l.mold,
    marks: age >= 62 && (l.marks === 'none' || l.marks === 'lines') ? 'lines' : l.marks,
    tex: l.tex,
    hlen,
    beard: l.beard !== 'none' && age >= 17 ? l.beard : l.beard !== 'none' && age >= 15 ? 'stubble' : undefined,
    cloth: l.fav,
    cloth2: OUTFIT_COLOURS[h % OUTFIT_COLOURS.length],
    sleeve: h % 3,
    age,
  };
  // Bust and hips are an adult's; a teenager grows into them.
  if (l.fem && age >= 13) {
    const grown = age >= 18 ? 1 : 0.55 + ((age - 13) / 5) * 0.45;
    portrait.bust = round2((l.bust ?? B.bust) * grown);
    portrait.hips = round2((l.hips ?? B.hips) * grown);
  }
  if (age < 13) portrait.scale = round2(0.5 + age * 0.022);
  else if (age < 18) portrait.scale = round2((0.82 + (age - 13) * 0.034) * l.tall);
  // Middle age softens and old age thins the muscle; poor health shows too.
  const sick = o.health !== undefined && o.health < 30 ? (30 - o.health) / 60 : 0;
  if (age > 40 || sick) {
    portrait.soft = round2(clamp(B.soft + Math.max(0, Math.min(age, 70) - 40) * 0.008 + sick * 0.3, 0, 1));
    portrait.mus = round2(Math.max(0.2, B.mus - Math.max(0, age - 60) * 0.02 - sick * 0.4));
  }
  return portrait;
}

/** Clothes for who somebody is: their job, school, the army, prison or a crown. */
function dress(p: Portrait, role: string, age: number, fem: boolean): void {
  const r = role.toLowerCase();
  const w: Portrait['wear'] = {};
  const is = (...k: string[]) => k.some((x) => r.includes(x));
  if (is('prison', 'inmate')) {
    p.cloth = 0xd86a20;
    p.cloth2 = 0xd86a20;
    p.sleeve = 1;
  } else if (is('soldier', 'military', 'army', 'navy', 'marine', 'air force')) {
    p.cloth = 0x4a5a3a;
    p.cloth2 = 0x3a4430;
    p.sleeve = 2;
    w.hat = ['beret', 0x3a4430];
  } else if (is('monarch', 'king', 'queen', 'royal')) {
    p.cloth = 0x5a2a6a;
    p.cloth2 = 0xd8b040;
    p.sleeve = 2;
    w.neck = ['fur', 0xe8e4dc, 0x2a2220];
    w.hem = ['train', 0x5a2a6a, 0xd8b040];
    p.crown = 0xd8b040;
  } else if (is('doctor', 'surgeon', 'pharmacist', 'dentist', 'scientist', 'vet')) {
    p.cloth2 = 0x4a9aa8;
    w.hem = ['coat', 0xeef0f2, 0xd8dcdf];
    p.sleeve = 2;
  } else if (is('nurse', 'cna', 'hygienist', 'aide', 'caregiver')) {
    p.cloth = 0x3a8a8a;
    p.cloth2 = 0x3a8a8a;
    p.sleeve = 1;
  } else if (is('police', 'security', 'officer', 'guard')) {
    p.cloth = 0x2a3a5a;
    p.cloth2 = 0x1e2636;
    p.sleeve = 2;
    w.hat = ['cap', 0x1e2636, 0xd8b040];
  } else if (is('detective')) {
    w.hem = ['coat', 0x7a5a3a, 0x5a4028];
    w.hat = ['felt', 0x4a3a2a];
  } else if (is('firefighter')) {
    p.cloth = 0x8a2a20;
    p.cloth2 = 0xd8b040;
    p.sleeve = 2;
  } else if (is('chef', 'cook', 'fast food')) {
    p.cloth = 0xeeeae2;
    w.hat = ['toque', 0xf4f2ee];
    w.hem = ['apron', 0xf4f2ee];
  } else if (is('farmer')) {
    p.cloth = 0x6a7a4a;
    w.hat = ['straw', 0xd8b878, 0x7a3a2a];
  } else if (is('electrician', 'plumber', 'welder', 'hvac', 'carpenter', 'mechanic', 'warehouse', 'janitor', 'truck', 'delivery', 'construction')) {
    p.cloth = 0x3a5a8a;
    p.cloth2 = 0xd88a2a;
    p.sleeve = 1;
    w.hat = ['cap', 0x3a5a8a];
  } else if (is('exec', 'ceo', 'banker', 'lawyer', 'accountant', 'analyst', 'manager', 'realtor', 'real estate', 'politic', 'paralegal', 'marketer', 'teller')) {
    p.cloth = 0x2a2c34;
    p.cloth2 = 0xe8e4dc;
    p.sleeve = 2;
    w.neck = ['jacket', 0x2a2c34, 0xe8e4dc];
  } else if (is('professor', 'teacher', 'librarian', 'writer', 'journalist', 'tutor')) {
    p.sleeve = 2;
    w.neck = ['scarf', p.cloth2];
    if (is('professor', 'librarian')) w.back = ['books', 0x7a3a2a, 0xd8c8a0];
  } else if (is('artist', 'designer', 'stylist', 'hairdresser', 'tailor')) {
    w.hat = ['beret', p.cloth2];
  } else if (is('musician')) {
    w.back = ['lute', 0x8a5a2c, 0x2a2220];
  } else if (is('pastor', 'priest', 'clergy')) {
    p.cloth = 0x1e1e24;
    p.sleeve = 2;
    w.hem = ['long', 0x1e1e24];
  } else if (is('student', 'school')) {
    w.back = ['satchel', 0x7a5a3a, p.cloth2];
  } else if (is('retired')) {
    p.sleeve = 2;
    w.neck = [fem ? 'shawl' : 'vest', p.cloth2];
  } else if (is('lifeguard')) {
    p.cloth = 0xc8302a;
    p.sleeve = 0;
  }
  if (age < 3) {
    p.cloth = [0xbfd8ee, 0xf0c8d8, 0xf0e0a8, 0xc8e8c8][hashOf(role) % 4];
    p.cloth2 = 0xf4f2ee;
    return;
  }
  if (Object.keys(w).length) p.wear = w;
}

/** What somebody is doing with their life, in words `dress` understands. */
function roleOf(g: GameState, q: Person, age: number): string {
  if (q.id === g.playerId) {
    if (g.crime.prison) return 'prison';
    if (g.military) return 'military';
    if (g.royal?.monarchId === q.id) return 'monarch';
    if (g.job) return g.job.jobId;
    if (g.school || (age >= 5 && age < 18)) return 'student';
  }
  if (g.royal?.monarchId === q.id) return 'monarch';
  if (q.occupation) return q.occupation;
  if (age >= 5 && age < 18) return 'student';
  if (age >= 67) return 'retired';
  return '';
}

/** How a person looks right now (or as they were when they died), dressed for their life. */
export function portraitOf(g: GameState, q: Person, atAge?: number): Portrait {
  const l = q.look ?? fallbackLook(q);
  const age = atAge ?? ((isAlive(q) ? g.year : (q.deathYear ?? g.year)) - q.birthYear);
  const health = q.id === g.playerId ? player(g).stats.health : q.stats.health;
  const p = lookAtAge(l, age, { health, seed: q.id });
  dress(p, roleOf(g, q, age), age, l.fem);
  return p;
}

/** For people who somehow have no look yet (the UI must never crash): derived from their id. */
function fallbackLook(q: Person): Appearance {
  const h = hashOf(q.id);
  const at = <T>(a: readonly T[], k: number) => a[(h >>> k) % a.length];
  const fem = q.gender === 'female';
  return {
    fem, skin: at(SKINS, 1), hair: at(NATURAL_HAIRS, 3), eye: at(NATURAL_IRISES, 5), tex: 'straight', style: fem ? 'long' : 'short', hlen: 0.5,
    beard: 'none', body: 'lean', tall: 1, face: at(FACES, 7).id, nose: at(NOSES, 9).id, eyes: at(EYE_SHAPES, 11).id, lips: at(LIPS, 13).id,
    brows: at(BROWS, 15).id, marks: 'none', mold: {}, fav: at(OUTFIT_COLOURS, 17), greyAt: 50, hairLoss: 0.3,
  };
}

/* ---------- Changing your look ---------- */
export interface Restyle {
  style?: string;
  hlen?: number;
  /** A colour, or null to go back to natural. */
  dye?: number | null;
  beard?: string;
  fav?: number;
  marks?: string;
}

export const RESTYLE_COSTS = { haircut: 45, dye: 95, tattooRemoval: 0 };

/** Can the player change their hair/beard right now? Returns a reason when not. */
export function restyleBlock(g: GameState, change: Restyle): string | null {
  const me = player(g);
  const age = g.year - me.birthYear;
  if (g.crime.prison && (change.dye !== undefined || change.style)) return 'There is no salon in prison.';
  if (age < 4) return 'You are too little to choose your own hair.';
  if (change.dye !== undefined && change.dye !== null && age < 13) return 'Your parents say no hair dye until you are 13.';
  if (change.beard && change.beard !== 'none' && age < 16) return 'You can’t grow a beard yet.';
  if (change.marks !== undefined && !['none', 'freckles', 'mole', 'vitiligo', 'scar', 'eyescar', 'lipscar'].includes(change.marks)) return 'Not a mark you can choose.';
  return null;
}

/** Change your hairstyle, colour, beard or favourite colour. Salon visits cost money (parents pay for kids). */
export function restyle(g: GameState, change: Restyle): boolean {
  const me = player(g);
  ensureLooks(g);
  const l = me.look!;
  const why = restyleBlock(g, change);
  if (why) {
    say(g, `✂️ ${why}`);
    return false;
  }
  const bits: string[] = [];
  let cost = 0;
  if ((change.style && change.style !== l.style) || (change.hlen !== undefined && Math.abs(change.hlen - l.hlen) > 0.02)) {
    cost += RESTYLE_COSTS.haircut;
    bits.push(change.style && change.style !== l.style ? `a new ${styleById(change.style)?.label.toLowerCase() ?? 'style'}` : 'a trim');
  }
  if (change.dye !== undefined && change.dye !== (l.dye ?? null)) {
    if (change.dye !== null) cost += RESTYLE_COSTS.dye;
    bits.push(change.dye === null ? 'your natural colour back' : 'a fresh colour');
  }
  if (cost > 0 && !spend(g, cost, 'a salon visit')) return false;
  if (change.style) l.style = change.style;
  if (change.hlen !== undefined) l.hlen = round2(clamp(change.hlen, 0, 1));
  if (change.dye !== undefined) l.dye = change.dye === null ? undefined : change.dye;
  if (change.beard !== undefined && change.beard !== l.beard) {
    bits.push(change.beard === 'none' ? 'a clean shave' : `a ${BEARDS.find((b) => b.id === change.beard)?.label.toLowerCase() ?? 'beard'}`);
    l.beard = change.beard;
  }
  if (change.fav !== undefined && change.fav !== l.fav) {
    l.fav = change.fav;
    bits.push('a new wardrobe colour');
  }
  if (change.marks !== undefined && change.marks !== l.marks) l.marks = change.marks;
  if (bits.length) say(g, `💇 You went for ${bits.join(', ')}. ${cost ? 'Looking good!' : ''}`.trim());
  return true;
}

/** Cosmetic surgery (see health.ts) reshapes one feature. */
export function reshapeFeature(me: Person): string | null {
  const l = me.look;
  if (!l) return null;
  const k = pick(['nose', 'lips', 'face', 'eyes'] as const);
  const list = k === 'nose' ? NOSES : k === 'lips' ? LIPS : k === 'face' ? FACES : EYE_SHAPES;
  const next = pick(list.filter((o) => o.id !== l[k]));
  l[k] = next.id;
  return `${next.label.toLowerCase()} ${k === 'face' ? 'face' : k}`;
}
