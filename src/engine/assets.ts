import { adjust, clamp, isAlive, money, playerAge, say, spend } from './core';
import { kinLabel } from './family';
import { currentCountry } from './world';
import { chance, int, normal, pick, uid } from './rng';
import type { Asset, GameState } from './types';

export interface ShopItem {
  kind: Asset['kind'];
  name: string;
  price: number;
  upkeep: number;
  /** Expected annual value change (e.g. 0.03 = +3%). */
  drift: number;
  happiness: number;
  minAge?: number;
}

export const SHOP: ShopItem[] = [
  // Houses
  { kind: 'house', name: 'Studio Apartment', price: 95000, upkeep: 2500, drift: 0.03, happiness: 6 },
  { kind: 'house', name: 'Two-Bedroom Condo', price: 185000, upkeep: 4000, drift: 0.03, happiness: 8 },
  { kind: 'house', name: 'Townhouse', price: 260000, upkeep: 5000, drift: 0.035, happiness: 10 },
  { kind: 'house', name: 'Family Home', price: 380000, upkeep: 7000, drift: 0.035, happiness: 12 },
  { kind: 'house', name: 'Multigenerational Home', price: 520000, upkeep: 9500, drift: 0.035, happiness: 14 },
  { kind: 'house', name: 'Lake House', price: 750000, upkeep: 14000, drift: 0.04, happiness: 15 },
  { kind: 'house', name: 'City Penthouse', price: 2400000, upkeep: 45000, drift: 0.04, happiness: 20 },
  { kind: 'house', name: 'Hillside Mansion', price: 6500000, upkeep: 120000, drift: 0.045, happiness: 25 },
  { kind: 'house', name: 'Private Island Estate', price: 28000000, upkeep: 600000, drift: 0.05, happiness: 30 },
  // Cars
  { kind: 'car', name: 'Used Hatchback', price: 6000, upkeep: 900, drift: -0.12, happiness: 3, minAge: 16 },
  { kind: 'car', name: 'Compact Sedan', price: 24000, upkeep: 1200, drift: -0.13, happiness: 5, minAge: 16 },
  { kind: 'car', name: 'Pickup Truck', price: 42000, upkeep: 1800, drift: -0.11, happiness: 6, minAge: 16 },
  { kind: 'car', name: 'Family Minivan', price: 38000, upkeep: 1600, drift: -0.13, happiness: 4, minAge: 16 },
  { kind: 'car', name: 'Electric Crossover', price: 52000, upkeep: 900, drift: -0.14, happiness: 7, minAge: 16 },
  { kind: 'car', name: 'Luxury Sedan', price: 95000, upkeep: 4000, drift: -0.15, happiness: 9, minAge: 16 },
  { kind: 'car', name: 'Sports Car', price: 140000, upkeep: 6500, drift: -0.12, happiness: 12, minAge: 16 },
  { kind: 'car', name: 'Hypercar', price: 2100000, upkeep: 60000, drift: -0.05, happiness: 18, minAge: 16 },
  // Items
  { kind: 'item', name: 'Gaming Console', price: 500, upkeep: 0, drift: -0.3, happiness: 4 },
  { kind: 'item', name: 'Designer Watch', price: 12000, upkeep: 0, drift: 0.01, happiness: 5 },
  { kind: 'item', name: 'Diamond Necklace', price: 35000, upkeep: 0, drift: 0.02, happiness: 6 },
  { kind: 'item', name: 'Grand Piano', price: 60000, upkeep: 500, drift: -0.02, happiness: 6 },
  { kind: 'item', name: 'Speedboat', price: 85000, upkeep: 5000, drift: -0.08, happiness: 9, minAge: 18 },
  { kind: 'item', name: 'Fine Art Painting', price: 250000, upkeep: 2000, drift: 0.05, happiness: 6, minAge: 18 },
  { kind: 'item', name: 'Superyacht', price: 15000000, upkeep: 900000, drift: -0.04, happiness: 22, minAge: 18 },
  { kind: 'item', name: 'Private Jet', price: 22000000, upkeep: 1500000, drift: -0.06, happiness: 24, minAge: 18 },
];

const driftFor = (a: Asset) => SHOP.find((s) => s.name === a.name)?.drift ?? 0;

export function canMortgage(item: ShopItem): boolean {
  return item.kind === 'house' || item.kind === 'car';
}

export function buy(g: GameState, item: ShopItem, financed = false): void {
  if (item.minAge && playerAge(g) < item.minAge) {
    say(g, `You're too young to buy a ${item.name}.`);
    return;
  }
  if (playerAge(g) < 18 && item.kind === 'house') {
    say(g, `You need to be 18 to buy property.`);
    return;
  }
  const down = financed ? Math.round(item.price * 0.2) : item.price;
  if (financed && (!g.job || g.job.salary * 5 < item.price - down)) {
    say(g, `🏦 The bank denied your loan for the ${item.name}. You need more income.`);
    return;
  }
  if (playerAge(g) < 18) {
    if (financed) {
      say(g, `You're too young to take out a loan.`);
      return;
    }
    // A parent or guardian decides whether to buy it for you.
    if (!spend(g, item.price, `a ${item.name}`)) return;
  } else {
    if (g.money < down) {
      say(g, `You can't afford the ${item.name} (${money(down)} needed).`);
      return;
    }
    g.money -= down;
  }
  const a: Asset = {
    id: uid('a'),
    kind: item.kind,
    name: item.name,
    value: item.price,
    purchasePrice: item.price,
    upkeep: item.upkeep,
    condition: 100,
    boughtYear: g.year,
    loan: financed ? item.price - down : undefined,
  };
  g.assets.push(a);
  adjust(g, { happiness: item.happiness });
  say(g, `🛍️ You bought a ${item.name} for ${money(item.price)}${financed ? ` with a ${money(a.loan!)} loan` : ''}.`);
  if (item.kind === 'house' && g.livesWithFamily) {
    say(g, `You can move into your new place from the Assets screen, or invite family to live with you.`);
  }
}

export function sell(g: GameState, assetId: string): void {
  const a = g.assets.find((x) => x.id === assetId);
  if (!a) return;
  const proceeds = Math.round(a.value * (0.85 + a.condition / 1000)) - (a.loan ?? 0);
  g.money += proceeds;
  g.assets = g.assets.filter((x) => x.id !== assetId);
  say(g, `🏷️ You sold your ${a.name} and netted ${money(proceeds)}.`);
}

export function repair(g: GameState, assetId: string): void {
  const a = g.assets.find((x) => x.id === assetId);
  if (!a) return;
  const cost = Math.round(a.value * (100 - a.condition) * 0.002) + 100;
  if (g.money < cost) {
    say(g, `Repairs on the ${a.name} cost ${money(cost)} — you can't afford it.`);
    return;
  }
  g.money -= cost;
  a.condition = 100;
  say(g, `🔧 You repaired your ${a.name} for ${money(cost)}.`);
}

export function ownsHome(g: GameState): boolean {
  return g.assets.some((a) => a.kind === 'house' && !a.rented);
}

/** Moving out of / back into the extended family household. */
export function moveOut(g: GameState): void {
  if (playerAge(g) < 18) {
    say(g, `You're too young to move out.`);
    return;
  }
  if (!g.livesWithFamily) return;
  g.livesWithFamily = false;
  for (const [id, r] of Object.entries(g.relations)) {
    const label = kinLabel(g, id);
    if (r.household && label && !['Son', 'Daughter', 'Child'].includes(label)) r.household = false;
  }
  say(g, ownsHome(g) ? `🏠 You moved into your own home.` : `🏠 You moved out and started renting a place.`);
  adjust(g, { happiness: 5 });
}

export function moveInWith(g: GameState, personId: string): void {
  const p = g.people[personId];
  if (!p || !isAlive(p)) return;
  const label = kinLabel(g, personId);
  const r = g.relations[personId];
  const accept = (r?.closeness ?? 0) / 100 + (label ? 0.25 : 0);
  if (!chance(clamp(accept, 0, 1) * 0.95)) {
    say(g, `${p.first} didn't want you moving in.`);
    return;
  }
  g.livesWithFamily = !!label;
  r.household = true;
  // Their household comes with them: spouses and minor children.
  for (const s of [...p.spouseIds, ...p.childIds]) {
    const sp = g.people[s];
    if (s !== g.playerId && sp && isAlive(sp) && (p.spouseIds.includes(s) || g.year - sp.birthYear < 18)) {
      const rr = g.relations[s];
      if (rr) rr.household = true;
    }
  }
  say(g, `🏡 You moved in with ${label ? `your ${label.toLowerCase()} ` : ''}${p.first}.`);
}

export function inviteToLive(g: GameState, personId: string): void {
  const p = g.people[personId];
  const r = g.relations[personId];
  if (!p || !r || !isAlive(p)) return;
  if (g.livesWithFamily && !ownsHome(g)) {
    say(g, `You'd need your own place before inviting ${p.first} to live with you.`);
    return;
  }
  if (chance(clamp(r.closeness / 100 + 0.1))) {
    r.household = true;
    say(g, `🏡 ${p.first} moved in with you.`);
    adjust(g, { happiness: 3 });
  } else say(g, `${p.first} politely declined to move in.`);
}

export function taxOn(income: number): number {
  if (income <= 12000) return 0;
  let tax = 0;
  const brackets: [number, number][] = [[45000, 0.12], [100000, 0.22], [250000, 0.3], [Infinity, 0.37]];
  let prev = 12000;
  for (const [cap, rate] of brackets) {
    if (income <= prev) break;
    tax += (Math.min(income, cap) - prev) * rate;
    prev = cap;
  }
  return Math.round(tax);
}

/** Yearly finances: income after tax, expenses, asset value & loans. */
export function financesYear(g: GameState, grossIncome: number): void {
  const age = playerAge(g);
  const country = currentCountry(g);
  const tax = Math.round(taxOn(grossIncome) * country.taxMult);
  let net = grossIncome - tax;

  let expenses = 0;
  const student = !!g.education.enrolled;
  if (age >= 18 && !g.crime.prison) {
    if (g.livesWithFamily) {
      // The extended family carries you when you have no income; otherwise you chip in.
      if (grossIncome > 0) expenses += Math.min(4000, Math.round(grossIncome * 0.1)) + 3000;
    } else {
      if (!ownsHome(g)) expenses += Math.round(normal(student ? 9000 : 14000, 2000, 7000, 24000) * country.costMult);
      expenses += Math.round(5000 * country.costMult); // food, phone, basics
    }
  }
  const dependents = Object.entries(g.relations).filter(([id]) => {
    const p = g.people[id];
    return p && isAlive(p) && p.parentIds.includes(g.playerId) && g.year - p.birthYear < 18;
  }).length;
  expenses += dependents * 5000;
  // Until adulthood the family covers pets and household costs.
  if (age >= 18) for (const pet of g.pets) if (pet.alive) expenses += 800;

  for (const a of g.assets) {
    expenses += a.upkeep;
    const d = driftFor(a);
    a.value = Math.max(100, Math.round(a.value * (1 + normal(d, Math.abs(d) * 0.6 + 0.02))));
    a.condition = clamp(a.condition - int(1, a.kind === 'car' ? 9 : 4));
    if (a.loan && a.loan > 0) {
      const pay = Math.min(a.loan, Math.round(a.purchasePrice * (a.kind === 'house' ? 0.065 : 0.2)));
      a.loan -= pay;
      expenses += pay;
      if (a.loan <= 0) {
        a.loan = undefined;
        say(g, `🏦 You paid off the loan on your ${a.name}.`);
      }
    }
  }
  // Interest on savings / debt.
  if (g.money > 0) net += Math.round(g.money * 0.015);
  else if (g.money < 0) expenses += Math.round(Math.min(-g.money, 200000) * 0.06);

  g.money += net - expenses;
  if (age < 18 && g.money < 0) g.money = 0; // minors can't carry debt; family absorbs it
  if (grossIncome > 0 || expenses > 0) {
    const parts = [];
    if (grossIncome) parts.push(`earned ${money(grossIncome)}${tax ? ` (${money(tax)} tax)` : ''}`);
    if (expenses) parts.push(`spent ${money(expenses)} on living costs`);
    say(g, `🧾 This year you ${parts.join(' and ')}.`);
  }
  if (g.money < -20000 && chance(0.3)) {
    say(g, `📉 Debt collectors keep calling. Your debt is weighing on you.`);
    adjust(g, { happiness: -8 });
  }
  // House events
  const house = g.assets.find((a) => a.kind === 'house' && a.condition < 40);
  if (house && chance(0.3)) {
    const cost = Math.round(house.value * 0.03);
    g.money -= cost;
    say(g, `🚿 ${pick(['A pipe burst', 'The roof leaked', 'Termites were found'])} in your ${house.name}. Repairs cost ${money(cost)}.`);
  }
}
