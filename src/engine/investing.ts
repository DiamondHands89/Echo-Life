// Stock market, funds, crypto and rental real estate.

import { clamp, money, playerAge, say } from './core';
import { chance, int, normal, pick } from './rng';
import type { GameState } from './types';

export interface Security {
  id: string;
  name: string;
  kind: 'stock' | 'fund' | 'bond' | 'crypto';
  start: number;
  drift: number;
  vol: number;
  /** Sensitivity to the overall market. */
  beta: number;
  desc: string;
}

export const SECURITIES: Security[] = [
  { id: 'IDX', name: 'Global Index Fund', kind: 'fund', start: 100, drift: 0.07, vol: 0.04, beta: 1, desc: 'The whole market in one fund. Steady growth.' },
  { id: 'BND', name: 'Government Bonds', kind: 'bond', start: 100, drift: 0.035, vol: 0.02, beta: 0.1, desc: 'Low risk, low return.' },
  { id: 'NOVA', name: 'Nova Technologies', kind: 'stock', start: 140, drift: 0.1, vol: 0.28, beta: 1.4, desc: 'Big tech. Big swings.' },
  { id: 'HRBR', name: 'Harbor Bank', kind: 'stock', start: 55, drift: 0.06, vol: 0.15, beta: 1.2, desc: 'A large regional bank.' },
  { id: 'GRID', name: 'GreenGrid Energy', kind: 'stock', start: 38, drift: 0.09, vol: 0.3, beta: 1.1, desc: 'Renewable power producer.' },
  { id: 'MDX', name: 'Medix Biotech', kind: 'stock', start: 22, drift: 0.08, vol: 0.45, beta: 0.9, desc: 'Drug trials can make or break it.' },
  { id: 'ATLS', name: 'Atlas Motors', kind: 'stock', start: 75, drift: 0.05, vol: 0.25, beta: 1.3, desc: 'Carmaker betting on electric.' },
  { id: 'LUMN', name: 'Lumen Retail', kind: 'stock', start: 30, drift: 0.03, vol: 0.2, beta: 1, desc: 'Department stores and e-commerce.' },
  { id: 'SKY', name: 'Skyward Airlines', kind: 'stock', start: 18, drift: 0.04, vol: 0.32, beta: 1.5, desc: 'Flies high in good years.' },
  { id: 'ECHO', name: 'EchoCoin', kind: 'crypto', start: 12, drift: 0.12, vol: 0.85, beta: 0.6, desc: 'Extremely volatile cryptocurrency.' },
];

export const securityById = (id: string) => SECURITIES.find((s) => s.id === id);

export const INVEST_MIN_AGE = 14;

export function ensureMarket(g: GameState): void {
  for (const s of SECURITIES) {
    if (g.market[s.id] === undefined) g.market[s.id] = s.start;
    if (g.marketChange[s.id] === undefined) g.marketChange[s.id] = 0;
  }
}

export function portfolioValue(g: GameState): number {
  return Object.entries(g.portfolio).reduce((sum, [id, h]) => sum + h.shares * (g.market[id] ?? 0), 0);
}

export function buySecurity(g: GameState, id: string, amount: number): void {
  const s = securityById(id);
  if (!s) return;
  if (playerAge(g) < INVEST_MIN_AGE) {
    say(g, `You need to be ${INVEST_MIN_AGE} to open an investment account.`);
    return;
  }
  amount = Math.min(amount, g.money);
  if (amount < 10) {
    say(g, `You don't have enough money to invest.`);
    return;
  }
  const price = g.market[id];
  const shares = amount / price;
  const h = (g.portfolio[id] ??= { shares: 0, cost: 0 });
  h.shares += shares;
  h.cost += amount;
  g.money -= amount;
  say(g, `📈 You invested ${money(amount)} in ${s.name}${playerAge(g) < 18 ? ' (custodial account)' : ''}.`);
}

export function sellSecurity(g: GameState, id: string, fraction = 1): void {
  const h = g.portfolio[id];
  const s = securityById(id);
  if (!h || !s) return;
  const shares = h.shares * fraction;
  const proceeds = Math.round(shares * g.market[id]);
  const costPart = h.cost * fraction;
  h.shares -= shares;
  h.cost -= costPart;
  if (h.shares < 1e-6) delete g.portfolio[id];
  g.money += proceeds;
  const gain = proceeds - costPart;
  say(g, `💹 You sold ${fraction === 1 ? 'all' : 'half'} of your ${s.name} for ${money(proceeds)} (${gain >= 0 ? 'gain' : 'loss'} of ${money(Math.abs(gain))}).`);
  if (gain > 1e6) g.milestones.bigWin = 1;
}

/** Yearly market movement. Returns nothing; holdings revalue automatically. */
export function marketYear(g: GameState): void {
  ensureMarket(g);
  let market = normal(0.06, 0.14);
  let headline = '';
  if (chance(0.06)) {
    market = -normal(0.3, 0.08, 0.15, 0.5);
    headline = `📉 The stock market crashed this year.`;
  } else if (market > 0.22) headline = `📈 The stock market boomed this year.`;
  for (const s of SECURITIES) {
    const before = g.market[s.id];
    let r = s.drift - 0.06 * s.beta + s.beta * market + normal(0, s.vol);
    if (s.kind === 'crypto' && chance(0.08)) r = pick([2.5, 4, -0.7, -0.85]);
    if (s.id === 'MDX' && chance(0.1)) r += pick([1.2, -0.6]);
    const after = Math.max(0.05, before * (1 + clamp(r, -0.95, 6, )));
    g.market[s.id] = Math.round(after * 100) / 100;
    g.marketChange[s.id] = before ? (after - before) / before : 0;
  }
  if (headline && (Object.keys(g.portfolio).length || playerAge(g) >= 18)) say(g, headline);
  const value = portfolioValue(g);
  if (value > 0) {
    g.milestones.maxPortfolio = Math.max(g.milestones.maxPortfolio ?? 0, value);
    const bonds = g.portfolio.BND;
    if (bonds) {
      const coupon = Math.round(bonds.shares * g.market.BND * 0.02);
      g.money += coupon;
    }
  }
}

// ------------------------------------------------------------------ rentals

export function canRent(g: GameState, assetId: string): boolean {
  const a = g.assets.find((x) => x.id === assetId);
  return !!a && a.kind === 'house';
}

export function toggleRental(g: GameState, assetId: string): void {
  const a = g.assets.find((x) => x.id === assetId);
  if (!a || a.kind !== 'house') return;
  a.rented = !a.rented;
  say(g, a.rented ? `🔑 You listed your ${a.name} for rent.` : `🏠 You stopped renting out your ${a.name}.`);
}

/** Yearly rental income (net of vacancies and tenant trouble). */
export function rentalYear(g: GameState): number {
  let income = 0;
  for (const a of g.assets) {
    if (!a.rented) continue;
    if (chance(0.1)) {
      say(g, `🏚️ Your ${a.name} sat empty for most of the year.`);
      continue;
    }
    let rent = Math.round(a.value * normal(0.06, 0.01, 0.03, 0.09) * (a.condition / 100));
    if (chance(0.08)) {
      const damage = Math.round(a.value * 0.02);
      rent -= damage;
      a.condition = clamp(a.condition - int(10, 25));
      say(g, `😤 Tenants damaged your ${a.name}. Repairs ate ${money(damage)} of the rent.`);
    }
    income += rent;
  }
  if (income > 0) {
    say(g, `🏘️ Your rental properties brought in ${money(income)}.`);
    g.milestones.rentalIncome = (g.milestones.rentalIncome ?? 0) + income;
  }
  return income;
}

export function marketMood(g: GameState): string {
  const c = g.marketChange.IDX ?? 0;
  if (c > 0.15) return 'Bull market 🐂';
  if (c < -0.1) return 'Bear market 🐻';
  return 'Steady';
}

