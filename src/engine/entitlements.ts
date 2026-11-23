// Paid unlocks. The app sets these from the purchase layer on launch.

export type Entitlement = 'premium' | 'timeMachine' | 'godMode';

const owned = new Set<Entitlement>();

export function setEntitlement(e: Entitlement, on: boolean): void {
  if (on) owned.add(e);
  else owned.delete(e);
}

export function hasEntitlement(e: Entitlement): boolean {
  return owned.has(e);
}

export const PRODUCTS: { id: Entitlement; name: string; emoji: string; price: string; desc: string }[] = [
  { id: 'premium', name: 'Echo Life Premium', emoji: '👑', price: '$4.99', desc: 'Every luxury career: business owner, organized crime, spy, assassin, pro athlete, pro fighter, movie star and music superstar.' },
  { id: 'timeMachine', name: 'Time Machine', emoji: '⏳', price: '$2.99', desc: 'When you die, travel back up to 5 years and try again.' },
  { id: 'godMode', name: 'God Mode', emoji: '✨', price: '$3.99', desc: 'Edit your stats, cure illnesses and addictions, and reshape any relationship.' },
];
