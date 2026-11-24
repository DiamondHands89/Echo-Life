// Paid unlocks: individually priced features, bundles by category, and gems.
// The app sets owned entitlements from the purchase layer on launch.

export type CareerId = 'business' | 'mob' | 'spy' | 'assassin' | 'athlete' | 'fighter' | 'movie' | 'music';

export type Entitlement =
  | `career:${CareerId}`
  | 'lovers'
  | 'tooAdorable'
  | 'timeMachine'
  | 'godMode'
  | 'realWorld';

export type Category = 'careers' | 'relationships' | 'abilities' | 'world';

export interface Product {
  id: Entitlement;
  name: string;
  emoji: string;
  price: string;
  category: Category;
  desc: string;
}

export interface Bundle {
  id: string;
  name: string;
  emoji: string;
  price: string;
  /** Omitted for the cross-category Everything Bundle. */
  category?: Category;
  items: Entitlement[];
  /** Gems included with the bundle. */
  gems?: number;
  desc: string;
}

export interface GemPack {
  id: string;
  gems: number;
  price: string;
  label: string;
}

export const CATEGORIES: { id: Category; label: string; emoji: string }[] = [
  { id: 'careers', label: 'Careers', emoji: '💼' },
  { id: 'relationships', label: 'Relationships', emoji: '💞' },
  { id: 'abilities', label: 'Abilities', emoji: '✨' },
  { id: 'world', label: 'World', emoji: '🌍' },
];

export const PRODUCTS: Product[] = [
  // Careers
  { id: 'career:business', name: 'Business Owner', emoji: '🏢', price: '$2.99', category: 'careers', desc: 'Open 9 kinds of businesses, expand, hire family, go public.' },
  { id: 'career:mob', name: 'Organized Crime', emoji: '🕴️', price: '$2.99', category: 'careers', desc: 'Join a crew or crime family and rise to Boss.' },
  { id: 'career:spy', name: 'Secret Agent', emoji: '🕵️', price: '$2.99', category: 'careers', desc: 'Missions, informants and a cover that might get blown.' },
  { id: 'career:assassin', name: 'Assassin', emoji: '🗡️', price: '$2.99', category: 'careers', desc: 'Take contracts in the shadows.' },
  { id: 'career:athlete', name: 'Pro Athlete', emoji: '🏅', price: '$1.99', category: 'careers', desc: 'Go pro in football (soccer), American football, basketball, baseball, tennis or hockey.' },
  { id: 'career:fighter', name: 'Pro Fighter', emoji: '🥊', price: '$1.99', category: 'careers', desc: 'Boxing, MMA or kickboxing — chase the title belt.' },
  { id: 'career:movie', name: 'Movie Star', emoji: '🎬', price: '$2.99', category: 'careers', desc: 'Audition, land leads, win awards.' },
  { id: 'career:music', name: 'Music Superstar', emoji: '🎤', price: '$2.99', category: 'careers', desc: 'Write songs, drop albums, sell out stadiums.' },
  // Relationships
  { id: 'lovers', name: 'The Lovers', emoji: '💞', price: '$3.99', category: 'relationships', desc: 'Date, partner and marry more than one person at a time, with consent, jealousy and all.' },
  { id: 'tooAdorable', name: 'Too Adorable', emoji: '🥰', price: '$2.99', category: 'relationships', desc: 'Relationships never fall below good standing: no one breaks up with you, divorces you or becomes your enemy. Can be switched off.' },
  // Abilities
  { id: 'timeMachine', name: 'Time Machine', emoji: '⏳', price: '$3.99', category: 'abilities', desc: 'When you die, travel back up to 5 years and try again.' },
  { id: 'godMode', name: 'God Mode', emoji: '🪄', price: '$4.99', category: 'abilities', desc: 'Edit your stats, cure illnesses and addictions, and reshape any relationship.' },
  // World
  { id: 'realWorld', name: 'The Real World', emoji: '🗺️', price: '$4.99', category: 'world', desc: 'Live in 19 real countries, their states and cities, under real laws: marriage, voting, drinking, cannabis, conscription and who can run for office. Can be switched off.' },
];

export const BUNDLES: Bundle[] = [
  { id: 'bundle:careers', name: 'Careers Bundle', emoji: '💼', price: '$9.99', category: 'careers', items: PRODUCTS.filter((p) => p.category === 'careers').map((p) => p.id), desc: 'All 8 luxury careers.' },
  { id: 'bundle:relationships', name: 'Relationships Bundle', emoji: '💞', price: '$5.99', category: 'relationships', items: ['lovers', 'tooAdorable'], desc: 'The Lovers + Too Adorable.' },
  { id: 'bundle:abilities', name: 'Abilities Bundle', emoji: '✨', price: '$6.99', category: 'abilities', items: ['timeMachine', 'godMode'], desc: 'Time Machine + God Mode.' },
  { id: 'bundle:everything', name: 'Everything Bundle', emoji: '🌟', price: '$19.99', items: PRODUCTS.map((p) => p.id), gems: 100, desc: 'Every career, relationship feature, ability and The Real World, plus 100 gems.' },
];

export const GEM_PACKS: GemPack[] = [
  { id: 'gems:small', gems: 50, price: '$1.99', label: 'Pouch of gems' },
  { id: 'gems:medium', gems: 150, price: '$4.99', label: 'Chest of gems' },
  { id: 'gems:large', gems: 350, price: '$9.99', label: 'Vault of gems' },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);
export const bundleById = (id: string) => BUNDLES.find((b) => b.id === id);
export const careerEntitlement = (pathId: string) => `career:${pathId}` as Entitlement;

/** Approximate saving of a bundle versus buying its items separately. */
export function bundleSavings(b: Bundle): number {
  const num = (p: string) => Number(p.replace(/[^0-9.]/g, ''));
  const sum = b.items.reduce((s, id) => s + num(productById(id)!.price), 0);
  return Math.round((1 - num(b.price) / sum) * 100);
}

// ------------------------------------------------------------------ state

const owned = new Set<Entitlement>();
/** Player-facing on/off switches for features that can be disabled. */
const disabled = new Set<Entitlement>();

export function setEntitlement(e: Entitlement, on: boolean): void {
  if (on) owned.add(e);
  else owned.delete(e);
}

export function setFeatureEnabled(e: Entitlement, on: boolean): void {
  if (on) disabled.delete(e);
  else disabled.add(e);
}

/** Owned (regardless of the on/off switch). */
export function ownsEntitlement(e: Entitlement): boolean {
  return owned.has(e);
}

/** Owned and switched on. */
export function hasEntitlement(e: Entitlement): boolean {
  return owned.has(e) && !disabled.has(e);
}

/** Map entitlements saved by older versions onto the current catalog. */
export function migrateEntitlements(list: string[]): Entitlement[] {
  const out = new Set<Entitlement>();
  for (const id of list) {
    if (id === 'premium') PRODUCTS.filter((p) => p.category === 'careers').forEach((p) => out.add(p.id));
    else if (productById(id)) out.add(id as Entitlement);
  }
  return [...out];
}

// ------------------------------------------------------------------- gems

export const QUICK_REVIVE_BASE_GEMS = 30;
export const AD_REVIVES_PER_LIFE = 1;
/** Gems awarded at the end of each life. */
export const GEMS_PER_LIFE = 5;
export const GEMS_PER_CHALLENGE = 20;
