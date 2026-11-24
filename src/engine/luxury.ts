// Premium "luxury" side careers: business owner, organized crime, spy,
// assassin, pro athlete, pro fighter, movie star and music superstar. Each
// career is its own paid unlock (or part of the Careers bundle).

import { adjust, clamp, diminish, isAlive, money, playerAge, player, say, spend } from './core';
import { arrest } from './crime';
import { familyOf } from './family';
import { CITIES } from './names';
import { perfMult } from './minigames';
import { hobbyById } from './lifestyle';
import { ask, defineHandler } from './prompts';
import { chance, int, normal, pick } from './rng';
import type { GameState, LuxuryState } from './types';
import { careerEntitlement, hasEntitlement, PRODUCTS, setEntitlement } from './entitlements';

// ------------------------------------------------------------- entitlement

/** Grant or revoke every luxury career (used by tests and tooling). */
export function setPremium(v: boolean): void {
  PRODUCTS.filter((p) => p.category === 'careers').forEach((p) => setEntitlement(p.id, v));
}

export function ownsCareer(pathId: string): boolean {
  return hasEntitlement(careerEntitlement(pathId));
}

// ------------------------------------------------------------------ model

export interface LuxuryAction {
  id: string;
  label: string;
  /** Mini-game key; its score is passed as `perf`. */
  game?: string;
  run: (g: GameState, ls: LuxuryState, perf?: number) => void;
}

export interface LuxuryPath {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  variants: { id: string; label: string; cost?: number }[];
  ranks: string[];
  requirement: (g: GameState, variant?: string) => string | null;
  start: (g: GameState, ls: LuxuryState) => boolean;
  actions: (g: GameState, ls: LuxuryState) => LuxuryAction[];
  year: (g: GameState, ls: LuxuryState) => number;
  status: (g: GameState, ls: LuxuryState) => string[];
}

const XP_PER_RANK = 100;

function gainXp(g: GameState, ls: LuxuryState, xp: number): void {
  const path = pathById(ls.pathId)!;
  ls.xp += Math.round(xp);
  while (ls.rank < path.ranks.length - 1 && ls.xp >= (ls.rank + 1) * XP_PER_RANK) {
    ls.rank++;
    say(g, `⭐ You rose to ${path.ranks[ls.rank]}!`);
    adjust(g, { happiness: 8 });
  }
}

function endPath(g: GameState, why: string): void {
  if (!g.luxury) return;
  const path = pathById(g.luxury.pathId);
  say(g, `${path?.emoji ?? ''} ${why}`);
  g.luxury = null;
}

const rankName = (ls: LuxuryState) => pathById(ls.pathId)!.ranks[ls.rank];

// --------------------------------------------------------------- business

const BUSINESSES = [
  { id: 'foodtruck', label: 'Food Truck', cost: 40000, vol: 0.15 },
  { id: 'restaurant', label: 'Restaurant', cost: 150000, vol: 0.2 },
  { id: 'gym', label: 'Fitness Gym', cost: 120000, vol: 0.12 },
  { id: 'fashion', label: 'Fashion Brand', cost: 90000, vol: 0.3 },
  { id: 'nightclub', label: 'Nightclub', cost: 250000, vol: 0.25 },
  { id: 'realestate', label: 'Real Estate Firm', cost: 300000, vol: 0.15 },
  { id: 'dealership', label: 'Car Dealership', cost: 500000, vol: 0.12 },
  { id: 'label', label: 'Record Label', cost: 200000, vol: 0.35 },
  { id: 'tech', label: 'Tech Startup', cost: 100000, vol: 0.5 },
];

const business: LuxuryPath = {
  id: 'business',
  name: 'Business Owner',
  emoji: '🏢',
  desc: 'Start a company, grow it, and build an empire your family can inherit.',
  variants: BUSINESSES.map((b) => ({ id: b.id, label: b.label, cost: b.cost })),
  ranks: ['Small Business Owner', 'Entrepreneur', 'Mogul', 'Tycoon', 'Billionaire'],
  requirement: (g) => (playerAge(g) < 18 ? 'Must be 18+' : null),
  start: (g, ls) => {
    const b = BUSINESSES.find((x) => x.id === ls.variant)!;
    if (g.money >= b.cost) g.money -= b.cost;
    else {
      // The extended family can chip in as investors.
      const investors = familyOf(g, g.playerId)
        .map((f) => g.people[f.id])
        .filter((p) => isAlive(p) && p.wealth > 10000 && (g.relations[p.id]?.closeness ?? 0) >= 55);
      const shortfall = b.cost - Math.max(0, g.money);
      let raised = 0;
      for (const inv of investors) {
        if (raised >= shortfall) break;
        const amt = Math.min(inv.wealth * 0.4, shortfall - raised);
        inv.wealth -= amt;
        raised += amt;
        say(g, `🤝 ${inv.first} invested ${money(amt)} in your ${b.label.toLowerCase()}.`);
      }
      if (raised < shortfall) {
        say(g, `You couldn't raise the ${money(b.cost)} needed to open a ${b.label.toLowerCase()}.`);
        return false;
      }
      g.money = Math.min(0, g.money);
    }
    ls.name = `${pick([player(g).last, pick(CITIES), pick(['Golden', 'Summit', 'Blue Fern', 'Nova', 'Ember', 'Atlas'])])} ${b.label}`;
    ls.data = { businessValue: b.cost, employees: 2, vol: b.vol, lastProfit: 0 };
    ls.rep = 40;
    say(g, `🏢 You opened ${ls.name}!`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'marketing', label: 'Run a marketing campaign',
      run: () => {
        const cost = Math.round(Math.max(2000, ls.data.businessValue * 0.05));
        if (!spend(g, cost, 'a marketing campaign')) return;
        const k = diminish(g, 'biz:mkt', 2);
        ls.rep = clamp(ls.rep + Math.round(int(5, 12) * (k || 0.2)));
        say(g, `📣 You spent ${money(cost)} on marketing. Reputation: ${ls.rep}.`);
      },
    },
    {
      id: 'hire', label: 'Hire more staff',
      run: () => {
        const cost = 30000;
        if (!spend(g, cost, 'new hires')) return;
        ls.data.employees += int(1, 4);
        ls.data.businessValue += cost * 0.8;
        ls.rep = clamp(ls.rep + 2);
        say(g, `🧑‍💼 You hired more staff. You now employ ${ls.data.employees} people.`);
      },
    },
    {
      id: 'family', label: 'Hire a relative',
      run: () => {
        const rel = familyOf(g, g.playerId).map((f) => ({ f, p: g.people[f.id] })).filter(({ p }) => isAlive(p) && g.year - p.birthYear >= 18 && g.year - p.birthYear < 70);
        if (!rel.length) return say(g, `No relatives are available to hire.`);
        const { f, p } = pick(rel);
        ls.data.employees += 1;
        p.occupation = `works at ${ls.name}`;
        const r = g.relations[p.id];
        if (r) r.closeness = clamp(r.closeness + 10);
        if (chance(0.3)) {
          ls.rep = clamp(ls.rep - 4);
          say(g, `👪 You hired your ${f.label.toLowerCase()} ${p.first}. ${p.first} is... not great at the job.`);
        } else {
          ls.rep = clamp(ls.rep + 3);
          say(g, `👪 You hired your ${f.label.toLowerCase()} ${p.first}, who turned out to be a great employee.`);
        }
      },
    },
    {
      id: 'expand', label: 'Expand (new location)',
      run: () => {
        const cost = Math.round(ls.data.businessValue * 0.4);
        if (!diminish(g, 'biz:expand', 1)) return say(g, `You already expanded this year.`);
        if (!spend(g, cost, 'an expansion')) return;
        if (chance(0.45 + ls.rep / 200)) {
          ls.data.businessValue = Math.round(ls.data.businessValue * 1.6 + cost);
          gainXp(g, ls, 40);
          say(g, `🏗️ The expansion was a hit! ${ls.name} is now worth ${money(ls.data.businessValue)}.`);
        } else {
          ls.data.businessValue = Math.round(ls.data.businessValue * 1.05);
          ls.rep = clamp(ls.rep - 8);
          say(g, `🏚️ The new location flopped and lost money.`);
        }
      },
    },
    {
      id: 'dividend', label: 'Take a payout',
      run: () => {
        if (!diminish(g, 'biz:div', 1)) return say(g, `You already took a payout this year.`);
        const amt = Math.round(ls.data.businessValue * 0.1);
        ls.data.businessValue -= amt;
        g.money += amt;
        say(g, `💸 You paid yourself ${money(amt)} from the business.`);
      },
    },
    ...(ls.data.businessValue >= 50_000_000
      ? [{
          id: 'ipo', label: 'Take the company public (IPO)',
          run: () => {
            const cash = Math.round(ls.data.businessValue * 0.6);
            g.money += cash;
            g.fame.fame = clamp(g.fame.fame + 15);
            endPath(g, `🔔 ${ls.name} went public! You cashed out ${money(cash)}.`);
          },
        }]
      : []),
    {
      id: 'sell', label: 'Sell the business',
      run: () => {
        const price = Math.round(ls.data.businessValue * (0.8 + ls.rep / 250));
        g.money += price;
        endPath(g, `🤝 You sold ${ls.name} for ${money(price)}.`);
      },
    },
  ],
  year: (g, ls) => {
    const d = ls.data;
    const growth = normal(0.06 + (ls.rep - 50) / 400 + (player(g).stats.smarts - 50) / 800, d.vol);
    d.businessValue = Math.round(d.businessValue * (1 + growth));
    const profit = Math.round(d.businessValue * normal(0.08 + (ls.rep - 50) / 600, d.vol / 2));
    d.lastProfit = profit;
    ls.rep = clamp(ls.rep + int(-4, 3));
    if (d.businessValue < 5000) {
      endPath(g, `📉 ${ls.name} went bankrupt and closed its doors.`);
      adjust(g, { happiness: -15 });
      return 0;
    }
    if (chance(0.06)) {
      const r = pick([
        { t: `⭐ A famous critic raved about ${ls.name}.`, rep: 10 },
        { t: `📰 A scandal hit ${ls.name}.`, rep: -12 },
        { t: `🏆 ${ls.name} won a local business award.`, rep: 6 },
      ]);
      ls.rep = clamp(ls.rep + r.rep);
      say(g, r.t);
    }
    const tier = d.businessValue >= 1e9 ? 4 : d.businessValue >= 1e8 ? 3 : d.businessValue >= 1e7 ? 2 : d.businessValue >= 1e6 ? 1 : 0;
    if (tier > ls.rank) {
      ls.rank = tier;
      say(g, `⭐ You're now considered a ${business.ranks[tier]}!`);
    }
    if (d.businessValue > 1e7) g.fame.fame = clamp(g.fame.fame + 1);
    say(g, `🏢 ${ls.name} ${profit >= 0 ? 'made' : 'lost'} ${money(Math.abs(profit))} this year. Valuation: ${money(d.businessValue)}.`);
    return profit;
  },
  status: (_g, ls) => [
    `${ls.name}`,
    `Valuation: ${money(ls.data.businessValue)}`,
    `Last year's profit: ${money(ls.data.lastProfit)}`,
    `Employees: ${ls.data.employees} · Reputation: ${ls.rep}`,
  ],
};

// ------------------------------------------------------- organized crime

const mob: LuxuryPath = {
  id: 'mob',
  name: 'Organized Crime',
  emoji: '🕴️',
  desc: 'Join a gang or crime family and climb the ranks. Big money, bigger risks.',
  variants: [
    { id: 'crew', label: 'Street Crew' },
    { id: 'family', label: 'Crime Family' },
    { id: 'syndicate', label: 'Smuggling Syndicate' },
    { id: 'biker', label: 'Outlaw Biker Club' },
  ],
  ranks: ['Associate', 'Soldier', 'Enforcer', 'Lieutenant', 'Underboss', 'Boss'],
  requirement: (g) => (playerAge(g) < 16 ? 'Must be 16+' : g.crime.prison ? 'Not while in prison' : null),
  start: (g, ls) => {
    const v = mob.variants.find((x) => x.id === ls.variant)!;
    ls.name = `The ${pick(CITIES)} ${pick(['Vipers', 'Saints', 'Ravens', 'Kings', 'Wolves', 'Syndicate', 'Brotherhood', 'Outfit'])}`;
    ls.data = { loyalty: 50 };
    ls.heat = 10;
    say(g, `🕴️ You were initiated into ${ls.name} (${v.label.toLowerCase()}).`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'job', label: 'Run a job',
      run: () => {
        const k = diminish(g, 'mob:job', 4);
        const scale = Math.pow(3, ls.rank);
        if (chance(clamp(0.75 - ls.heat / 250 - (k ? 0 : 0.2)))) {
          const take = Math.round(int(2000, 8000) * scale);
          g.money += take;
          ls.heat = clamp(ls.heat + int(4, 10));
          ls.data.loyalty = clamp(ls.data.loyalty + 3);
          gainXp(g, ls, 25);
          say(g, `💼 The job went smoothly. Your cut: ${money(take)}.`);
        } else {
          ls.heat = clamp(ls.heat + 15);
          say(g, `🚨 The job went sideways.`);
          if (chance(0.5)) arrest(g, 'racketeering', [2, 8 + ls.rank * 2]);
          else adjust(g, { health: -int(5, 20) });
        }
      },
    },
    {
      id: 'extort', label: 'Collect protection money',
      run: () => {
        if (!diminish(g, 'mob:extort', 2)) return say(g, `Local businesses are tapped out this year.`);
        const amt = Math.round(int(1000, 5000) * (ls.rank + 1));
        g.money += amt;
        ls.heat = clamp(ls.heat + 5);
        gainXp(g, ls, 15);
        g.karma = clamp(g.karma - 3);
        say(g, `💰 You collected ${money(amt)} in protection money.`);
      },
    },
    {
      id: 'turf', label: 'Fight a rival crew',
      run: () => {
        if (!diminish(g, 'mob:turf', 1)) return say(g, `Things are tense enough with rivals this year.`);
        if (chance(0.5 + (player(g).stats.health - 50) / 200)) {
          ls.rep = clamp(ls.rep + 12);
          gainXp(g, ls, 45);
          say(g, `⚔️ Your crew won a turf war. Respect earned.`);
        } else {
          adjust(g, { health: -int(10, 35) });
          ls.rep = clamp(ls.rep - 8);
          say(g, `🩸 You were badly hurt in a turf war.`);
        }
        ls.heat = clamp(ls.heat + 10);
      },
    },
    {
      id: 'bribe', label: 'Bribe a cop ($20,000)',
      run: () => {
        if (!spend(g, 20000, 'a bribe')) return;
        ls.heat = clamp(ls.heat - int(15, 30));
        say(g, `🤫 A friendly detective looked the other way. Heat: ${ls.heat}.`);
      },
    },
    {
      id: 'laylow', label: 'Lay low',
      run: () => {
        ls.heat = clamp(ls.heat - Math.round(12 * diminish(g, 'mob:low', 2)));
        say(g, `🕶️ You laid low for a while.`);
      },
    },
    {
      id: 'leave', label: 'Leave the life (witness protection)',
      run: () => {
        if (chance(0.7)) {
          g.crime.notoriety = 0;
          endPath(g, `🛡️ You testified and entered witness protection. Your old crew wants you dead.`);
        } else {
          adjust(g, { health: -40 });
          endPath(g, `🩸 Your old crew found out and tried to take you out. You barely survived.`);
        }
      },
    },
  ],
  year: (g, ls) => {
    const tribute = ls.rank >= 2 ? Math.round(int(5000, 15000) * Math.pow(2.2, ls.rank)) : 0;
    ls.heat = clamp(ls.heat + int(-3, 5));
    if (chance(ls.heat / 250)) {
      say(g, `🚔 The feds raided ${ls.name}'s operations.`);
      arrest(g, 'organized crime', [3, 10 + ls.rank * 3]);
    }
    if (chance(0.03 + ls.rank * 0.01)) {
      if (chance(0.7)) {
        adjust(g, { health: -int(10, 30) });
        say(g, `🔫 A rival crew tried to take you out. You survived.`);
      } else {
        g.deathCause = 'a gangland ambush';
        player(g).stats.health = 0;
        say(g, `🔫 A rival crew ambushed you.`);
      }
    }
    if (tribute) say(g, `💼 Your share of ${ls.name}'s earnings: ${money(tribute)}.`);
    g.crime.notoriety = clamp(g.crime.notoriety + 2);
    return tribute;
  },
  status: (_g, ls) => [`${ls.name}`, `Rank: ${rankName(ls)}`, `Respect: ${ls.rep} · Heat: ${ls.heat}`, `Loyalty: ${ls.data.loyalty}`],
};

// -------------------------------------------------------------------- spy

const spy: LuxuryPath = {
  id: 'spy',
  name: 'Secret Agent',
  emoji: '🕵️',
  desc: 'Serve in a clandestine agency. Missions, double lives, and the occasional tuxedo.',
  variants: [
    { id: 'foreign', label: 'Foreign Intelligence' },
    { id: 'counter', label: 'Counterintelligence' },
    { id: 'cyber', label: 'Cyber Operations' },
  ],
  ranks: ['Recruit', 'Field Agent', 'Senior Agent', 'Handler', 'Station Chief', 'Director'],
  requirement: (g) => {
    if (playerAge(g) < 21) return 'Must be 21+';
    if (player(g).stats.smarts < 60) return 'Needs 60+ smarts';
    if (g.crime.record.length) return 'No criminal record allowed';
    return null;
  },
  start: (g, ls) => {
    ls.name = `Agent ${pick(['Nightjar', 'Kestrel', 'Lantern', 'Cipher', 'Juniper', 'Onyx', 'Halcyon'])}`;
    ls.data = { missions: 0, failures: 0 };
    say(g, `🕵️ You were recruited by the agency. Your codename: ${ls.name}.`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'mission', label: 'Take a mission',
      run: () => ask(g, 'lux.spyMission', 'Mission briefing', 'Choose a mission:', [
        'Surveillance (low risk)',
        'Infiltrate an embassy gala (medium risk)',
        'Extract a defector (high risk)',
        'Not now',
      ]),
    },
    {
      id: 'train', label: 'Train at the Farm',
      run: () => {
        const k = diminish(g, 'spy:train', 2);
        adjust(g, { smarts: Math.round(3 * k), health: Math.round(3 * k) });
        gainXp(g, ls, 10 * k);
        say(g, `🎯 You trained in tradecraft.`);
      },
    },
    {
      id: 'asset', label: 'Recruit an informant',
      run: () => {
        if (!diminish(g, 'spy:asset', 1)) return say(g, `You've already recruited an asset this year.`);
        if (chance(0.6)) {
          gainXp(g, ls, 20);
          say(g, `🤝 You turned a foreign official into an informant.`);
        } else {
          ls.heat = clamp(ls.heat + 15);
          say(g, `⚠️ Your would-be informant reported you.`);
        }
      },
    },
    {
      id: 'quit', label: 'Resign from the agency',
      run: () => endPath(g, `🕵️ You quietly resigned from the agency. Officially, you were never there.`),
    },
  ],
  year: (g, ls) => {
    const salary = [65000, 85000, 110000, 140000, 190000, 260000][ls.rank];
    ls.heat = clamp(ls.heat - 4);
    if (chance(ls.heat / 300)) {
      say(g, `🚨 Your cover was blown!`);
      adjust(g, { health: -int(10, 30), happiness: -10 });
      ls.heat = 0;
      if (chance(0.3)) endPath(g, `The agency pulled you out of the field for good.`);
    }
    return salary;
  },
  status: (_g, ls) => [`Codename: ${ls.name}`, `Rank: ${rankName(ls)}`, `Missions: ${ls.data.missions} · Failed: ${ls.data.failures}`, `Exposure: ${ls.heat}`],
};

defineHandler('lux.spyMission', (g, c) => {
  const ls = g.luxury;
  if (!ls || ls.pathId !== 'spy' || c > 2) return;
  if (!diminish(g, 'spy:mission', 3)) return say(g, `Headquarters has no more missions for you this year.`);
  const st = player(g).stats;
  const p = [0.85, 0.65, 0.45][c] + (st.smarts - 60) / 200 + (st.health - 60) / 300 + ls.rank * 0.03;
  ls.data.missions++;
  if (chance(clamp(p, 0.05, 0.97))) {
    const bonus = [5000, 20000, 60000][c];
    g.money += bonus;
    gainXp(g, ls, [15, 35, 70][c]);
    say(g, `🕵️ Mission accomplished. You earned a ${money(bonus)} bonus.`);
  } else {
    ls.data.failures++;
    ls.heat = clamp(ls.heat + [5, 15, 30][c]);
    adjust(g, { health: -int(5, 10 + c * 10) });
    say(g, `💥 The mission failed and you barely made it out.`);
  }
});

// --------------------------------------------------------------- assassin

const assassin: LuxuryPath = {
  id: 'assassin',
  name: 'Assassin',
  emoji: '🗡️',
  desc: 'Take contracts in the shadows. Every job is a gamble with your freedom.',
  variants: [
    { id: 'freelance', label: 'Freelancer' },
    { id: 'guild', label: 'Guild Contractor' },
  ],
  ranks: ['Novice', 'Operative', 'Professional', 'Elite', 'Legend'],
  requirement: (g) => (playerAge(g) < 18 ? 'Must be 18+' : g.crime.prison ? 'Not while in prison' : null),
  start: (g, ls) => {
    ls.name = pick(['The Ghost', 'Whisper', 'The Tailor', 'Moth', 'Silhouette', 'The Clockmaker']);
    ls.data = { contracts: 0, marksmanship: 30 };
    say(g, `🗡️ You entered the shadow world under the alias "${ls.name}".`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'contract', label: 'Take a contract',
      run: () => ask(g, 'lux.contract', 'Contracts', 'A message arrives with three offers:', [
        'Corrupt official — $25,000',
        'Crime boss — $150,000',
        'High-profile target — $1,000,000',
        'Decline all',
      ]),
    },
    {
      id: 'train', label: 'Train marksmanship',
      run: () => {
        const k = diminish(g, 'ass:train', 3);
        ls.data.marksmanship = clamp(ls.data.marksmanship + Math.round(8 * k));
        gainXp(g, ls, 5 * k);
        say(g, `🎯 Your marksmanship is now ${ls.data.marksmanship}.`);
      },
    },
    {
      id: 'laylow', label: 'Lay low',
      run: () => {
        ls.heat = clamp(ls.heat - Math.round(15 * diminish(g, 'ass:low', 2)));
        say(g, `🌫️ You disappeared for a while.`);
      },
    },
    { id: 'retire', label: 'Retire from the trade', run: () => endPath(g, `🗡️ ${ls.name} vanished from the underworld for good.`) },
  ],
  year: (g, ls) => {
    ls.heat = clamp(ls.heat - 3);
    if (chance(ls.heat / 220)) {
      say(g, `🚔 Investigators linked you to an old contract.`);
      arrest(g, 'murder for hire', [15, 40]);
    }
    return 0;
  },
  status: (_g, ls) => [`Alias: ${ls.name}`, `Rank: ${rankName(ls)}`, `Contracts: ${ls.data.contracts} · Marksmanship: ${ls.data.marksmanship}`, `Heat: ${ls.heat}`],
};

defineHandler('lux.contract', (g, c) => {
  const ls = g.luxury;
  if (!ls || ls.pathId !== 'assassin' || c > 2) return;
  if (!diminish(g, 'ass:contract', 3)) return say(g, `Your handler has no more contracts this year.`);
  const p = [0.8, 0.6, 0.4][c] + (ls.data.marksmanship - 50) / 150 + ls.rank * 0.04 - ls.heat / 400;
  g.karma = clamp(g.karma - 15);
  if (chance(clamp(p, 0.05, 0.95))) {
    const pay = [25000, 150000, 1000000][c];
    g.money += pay;
    ls.data.contracts++;
    ls.heat = clamp(ls.heat + [5, 12, 25][c]);
    gainXp(g, ls, [20, 45, 90][c]);
    say(g, `🗡️ Contract complete. ${money(pay)} was wired to your account.`);
  } else if (chance(0.5)) {
    say(g, `🚨 The contract went wrong and police were waiting.`);
    arrest(g, 'attempted murder', [8, 25]);
  } else {
    adjust(g, { health: -int(15, 40) });
    ls.heat = clamp(ls.heat + 20);
    say(g, `🩸 The target's security fought back. You escaped, wounded.`);
  }
});

// ---------------------------------------------------------------- athlete

const SPORTS = [
  { id: 'soccer', label: 'Pro Football (Soccer)' },
  { id: 'basketball', label: 'Pro Basketball' },
  { id: 'football', label: 'Pro American Football' },
  { id: 'baseball', label: 'Pro Baseball' },
  { id: 'tennis', label: 'Pro Tennis' },
  { id: 'hockey', label: 'Pro Hockey' },
];

const athlete: LuxuryPath = {
  id: 'athlete',
  name: 'Pro Athlete',
  emoji: '🏅',
  desc: 'Go pro in your sport. Train hard, sign contracts, chase championships.',
  variants: SPORTS,
  ranks: ['Prospect', 'Rookie', 'Starter', 'Star', 'All-Star', 'Legend'],
  requirement: (g, v) => {
    const age = playerAge(g);
    if (age < 17 || age > 30) return 'Must be 17–30 to go pro';
    if (player(g).stats.health < 60) return 'Needs 60+ health';
    if (v && (g.hobbies[v] ?? 0) < 40) return `Needs ${hobbyById(v)?.label ?? v} skill 40+ (practice it in Hobbies)`;
    return null;
  },
  start: (g, ls) => {
    const team = `${pick(CITIES)} ${pick(['Comets', 'Titans', 'Hawks', 'United', 'Stallions', 'Tides', 'Foxes'])}`;
    ls.name = ls.variant === 'tennis' ? 'Pro Tour' : team;
    ls.data = { contract: 60000, titles: 0, injured: 0 };
    say(g, `🏅 You signed with the ${ls.name} for ${money(60000)}/yr!`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'train', label: 'Train', game: `hobby:${ls.variant}`,
      run: (_g, _ls, perf) => {
        const k = diminish(g, 'ath:train', 3) * perfMult(perf);
        g.hobbies[ls.variant] = clamp((g.hobbies[ls.variant] ?? 0) + Math.round(5 * k));
        adjust(g, { health: Math.round(2 * k) });
        say(g, `🏋️ You trained hard. Skill: ${g.hobbies[ls.variant]}.`);
      },
    },
    {
      id: 'contract', label: 'Negotiate a new contract',
      run: () => {
        if (!diminish(g, 'ath:contract', 1)) return say(g, `Your agent says to wait until next season.`);
        const worth = Math.round(60000 * Math.pow(2.6, ls.rank) * (0.7 + (g.hobbies[ls.variant] ?? 0) / 150));
        if (worth > ls.data.contract && chance(0.6)) {
          ls.data.contract = worth;
          say(g, `✍️ You signed a new deal worth ${money(worth)}/yr.`);
        } else say(g, `The team wouldn't budge on your contract.`);
      },
    },
    {
      id: 'endorse', label: 'Sign an endorsement',
      run: () => {
        if (g.fame.fame < 20) return say(g, `Brands aren't interested yet — build your fame.`);
        if (!diminish(g, 'ath:endorse', 1)) return say(g, `You already signed an endorsement this year.`);
        const amt = Math.round(g.fame.fame * g.fame.fame * 150);
        g.money += amt;
        say(g, `👟 You signed an endorsement deal for ${money(amt)}.`);
      },
    },
    { id: 'retire', label: 'Retire from sports', run: () => endPath(g, `🏅 You retired from ${SPORTS.find((s) => s.id === ls.variant)!.label.toLowerCase()} after ${ls.yearsActive} seasons.`) },
  ],
  year: (g, ls) => {
    const age = playerAge(g);
    const skill = g.hobbies[ls.variant] ?? 0;
    if (age > 30) g.hobbies[ls.variant] = clamp(skill - int(1, 4));
    if (ls.data.injured > 0) {
      ls.data.injured--;
      say(g, `🩼 You missed the season recovering from injury.`);
      return Math.round(ls.data.contract * 0.5);
    }
    const perf = skill * 0.6 + player(g).stats.health * 0.4 + normal(0, 12);
    gainXp(g, ls, perf / 2.5);
    g.fame.fame = clamp(g.fame.fame + perf / 25 + ls.rank);
    if (perf > 85 && chance(0.25)) {
      ls.data.titles++;
      say(g, `🏆 You won the championship with the ${ls.name}!`);
      adjust(g, { happiness: 15 });
    } else say(g, `🏟️ You had a ${perf > 75 ? 'stellar' : perf > 55 ? 'solid' : 'rough'} season.`);
    if (chance(0.08 + Math.max(0, age - 28) * 0.02)) {
      ls.data.injured = int(1, 2);
      adjust(g, { health: -int(5, 15) });
      say(g, `🤕 You suffered a serious injury.`);
    }
    if (age >= 39) endPath(g, `🏅 Age caught up with you. You retired as a ${rankName(ls)}.`);
    return ls.data.contract;
  },
  status: (g, ls) => [`${SPORTS.find((s) => s.id === ls.variant)!.label} — ${ls.name}`, `Status: ${rankName(ls)}`, `Contract: ${money(ls.data.contract)}/yr · Titles: ${ls.data.titles}`, `Skill: ${g.hobbies[ls.variant] ?? 0}`],
};

// ---------------------------------------------------------------- fighter

const fighter: LuxuryPath = {
  id: 'fighter',
  name: 'Pro Fighter',
  emoji: '🥊',
  desc: 'Climb the rankings, chase a title belt, and build your legend.',
  variants: [
    { id: 'boxing', label: 'Boxing' },
    { id: 'mma', label: 'Mixed Martial Arts' },
    { id: 'kickboxing', label: 'Kickboxing' },
  ],
  ranks: ['Amateur', 'Pro Debut', 'Contender', 'Top 10', 'Champion', 'Hall of Famer'],
  requirement: (g) => {
    const age = playerAge(g);
    if (age < 18 || age > 32) return 'Must be 18–32 to turn pro';
    if (player(g).stats.health < 60) return 'Needs 60+ health';
    return null;
  },
  start: (g, ls) => {
    ls.name = `"${pick(['The Hammer', 'Lightning', 'Iron', 'The Storm', 'Mamba', 'Bulldozer', 'The Professor'])}"`;
    ls.data = { wins: 0, losses: 0, kos: 0, ranking: 100, belt: 0, skill: Math.max(g.hobbies.boxing ?? 0, g.hobbies.martialarts ?? 0, 20) };
    say(g, `🥊 You turned pro as ${player(g).first} ${ls.name} ${player(g).last}.`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'train', label: 'Train at the gym', game: 'career:fighter',
      run: (_g, _ls, perf) => {
        const k = diminish(g, 'fight:train', 3) * perfMult(perf);
        ls.data.skill = clamp(ls.data.skill + Math.round(6 * k));
        adjust(g, { health: Math.round(3 * k) });
        say(g, `🥊 You trained hard. Fight skill: ${ls.data.skill}.`);
      },
    },
    {
      id: 'fight', label: 'Take a fight',
      run: () => ask(g, 'lux.fight', 'Fight offer', `You're ranked #${ls.data.ranking}. Who will you fight?`, [
        'Tune-up fight (easy)',
        'Ranked opponent',
        ls.data.ranking <= 5 ? 'Title shot!' : 'Title shot (must be top 5)',
        'Not now',
      ]),
    },
    {
      id: 'trash', label: 'Trash talk at a press conference',
      run: () => {
        if (!diminish(g, 'fight:trash', 1)) return say(g, `You've done enough talking this year.`);
        g.fame.fame = clamp(g.fame.fame + int(2, 6));
        say(g, `🎙️ Your trash talk went viral.`);
      },
    },
    { id: 'retire', label: 'Retire', run: () => endPath(g, `🥊 You retired with a record of ${ls.data.wins}-${ls.data.losses}.`) },
  ],
  year: (g, ls) => {
    if (playerAge(g) > 32) ls.data.skill = clamp(ls.data.skill - int(1, 5));
    if (playerAge(g) >= 42) endPath(g, `🥊 Your body told you it was time. Final record: ${ls.data.wins}-${ls.data.losses}.`);
    return ls.data.belt ? 250000 : 0;
  },
  status: (_g, ls) => [`${ls.name} · ${fighter.variants.find((v) => v.id === ls.variant)!.label}`, `Record: ${ls.data.wins}-${ls.data.losses} (${ls.data.kos} KOs)`, `Ranking: #${ls.data.ranking}${ls.data.belt ? ' · 🏆 CHAMPION' : ''}`, `Fight skill: ${ls.data.skill}`],
};

defineHandler('lux.fight', (g, c) => {
  const ls = g.luxury;
  if (!ls || ls.pathId !== 'fighter' || c > 2) return;
  const d = ls.data;
  if (c === 2 && d.ranking > 5) return say(g, `You need to be ranked in the top 5 for a title shot.`);
  if (!diminish(g, 'fight:bout', 3)) return say(g, `Your coach won't let you fight again this year.`);
  const opp = [35, 55 + (100 - d.ranking) / 4, 85][c];
  const p = 0.5 + (d.skill * 0.7 + player(g).stats.health * 0.3 - opp) / 80;
  const purse = Math.round([5000, 40000 + (100 - d.ranking) * 2000, 1500000][c] * (1 + g.fame.fame / 50));
  g.money += Math.round(purse * 0.4);
  if (chance(clamp(p, 0.05, 0.95))) {
    d.wins++;
    const ko = chance(0.4);
    if (ko) d.kos++;
    g.money += Math.round(purse * 0.6);
    d.ranking = Math.max(1, d.ranking - [3, 12, 0][c] - (ko ? 3 : 0));
    if (c === 2) {
      d.belt = 1;
      ls.rank = Math.max(ls.rank, 4);
    }
    gainXp(g, ls, [10, 30, 80][c]);
    g.fame.fame = clamp(g.fame.fame + [1, 3, 12][c]);
    say(g, `🏆 You won ${ko ? 'by knockout' : 'by decision'}${c === 2 ? ' and captured the title belt!' : '!'} Purse: ${money(purse)}.`);
  } else {
    d.losses++;
    d.ranking = Math.min(100, d.ranking + [8, 6, 2][c]);
    if (d.belt && c === 2) d.belt = 0;
    adjust(g, { health: -int(5, 18) });
    say(g, `😵 You lost the fight. You still earned ${money(Math.round(purse * 0.4))}.`);
  }
  if (d.wins + d.losses >= 30 && d.belt && ls.rank < 5) ls.rank = 5;
});

// ------------------------------------------------------------- movie star

const GENRES = [
  { id: 'action', label: 'Action' },
  { id: 'drama', label: 'Drama' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'horror', label: 'Horror' },
  { id: 'scifi', label: 'Sci-Fi' },
];

const movie: LuxuryPath = {
  id: 'movie',
  name: 'Movie Star',
  emoji: '🎬',
  desc: 'Audition, land roles, walk red carpets, and chase an award.',
  variants: GENRES,
  ranks: ['Extra', 'Bit Part Actor', 'Supporting Actor', 'Leading Actor', 'A-Lister', 'Hollywood Legend'],
  requirement: (g) => {
    if (playerAge(g) < 16) return 'Must be 16+';
    if (player(g).stats.looks < 45) return 'Needs 45+ looks';
    return null;
  },
  start: (g, ls) => {
    ls.name = `${player(g).first} ${player(g).last}`;
    ls.data = { acting: Math.round(20 + player(g).stats.looks / 5), films: 0, awards: 0, lastPay: 0 };
    say(g, `🎬 You signed with a talent agency, specializing in ${GENRES.find((x) => x.id === ls.variant)!.label.toLowerCase()}.`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'audition', label: 'Audition for a role',
      run: () => ask(g, 'lux.audition', 'Auditions', 'Your agent has three scripts:', [
        'Commercial / bit part',
        'Supporting role in a studio film',
        ls.rank >= 2 ? 'Lead in a blockbuster' : 'Lead in a blockbuster (long shot)',
        'Pass',
      ]),
    },
    {
      id: 'classes', label: 'Take acting classes',
      run: () => {
        const k = diminish(g, 'mov:class', 3);
        if (!k) return say(g, `Your acting coach says you need to rest.`);
        if (!spend(g, 1500, 'acting classes')) return;
        ls.data.acting = clamp(ls.data.acting + Math.round(7 * k));
        say(g, `🎭 Your acting skill is now ${ls.data.acting}.`);
      },
    },
    {
      id: 'carpet', label: 'Walk a red carpet',
      run: () => {
        if (!diminish(g, 'mov:carpet', 2)) return say(g, `You're all red-carpeted out this year.`);
        g.fame.fame = clamp(g.fame.fame + int(2, 5) + ls.rank);
        if (chance(0.12)) {
          adjust(g, { happiness: -4 });
          say(g, `👗 Fashion critics savaged your outfit.`);
        } else say(g, `✨ Cameras flashed as you walked the red carpet.`);
      },
    },
    { id: 'retire', label: 'Retire from acting', run: () => endPath(g, `🎬 You retired from acting after ${ls.data.films} films.`) },
  ],
  year: (g, ls) => {
    const pay = ls.data.lastPay;
    ls.data.lastPay = 0;
    if (ls.data.films > 0 && ls.rank >= 3 && chance(0.04 + ls.data.acting / 1000)) {
      ls.data.awards++;
      g.fame.fame = clamp(g.fame.fame + 10);
      g.milestones.awards = (g.milestones.awards ?? 0) + 1;
      say(g, `🏆 You won Best ${pick(['Actor', 'Performance', 'Leading Role'])} at the Golden Reel Awards!`);
      adjust(g, { happiness: 20 });
    }
    if (g.fame.fame > 50 && chance(0.06)) say(g, pick([`📰 Tabloids invented a feud between you and a co-star.`, `📸 Paparazzi camped outside your home.`]));
    return pay;
  },
  status: (g, ls) => [`${GENRES.find((x) => x.id === ls.variant)!.label} actor`, `Status: ${rankName(ls)}`, `Films: ${ls.data.films} · Awards: ${ls.data.awards}`, `Acting skill: ${ls.data.acting} · Fame: ${Math.round(g.fame.fame)}`],
};

defineHandler('lux.audition', (g, c) => {
  const ls = g.luxury;
  if (!ls || ls.pathId !== 'movie' || c > 2) return;
  if (!diminish(g, 'mov:aud', 3)) return say(g, `Casting directors have seen enough of you this year.`);
  const p = [0.65, 0.4, 0.15][c] + (ls.data.acting - 40) / 150 + (player(g).stats.looks - 50) / 300 + ls.rank * 0.06 + g.fame.fame / 400;
  if (chance(clamp(p, 0.03, 0.95))) {
    const pay = Math.round([8000, 120000, 1500000][c] * (1 + ls.rank * 0.8) * (1 + g.fame.fame / 60));
    ls.data.lastPay += pay;
    ls.data.films++;
    gainXp(g, ls, [15, 40, 90][c]);
    g.fame.fame = clamp(g.fame.fame + [1, 4, 12][c]);
    const title = `${pick(['The Last', 'Midnight', 'Broken', 'Golden', 'Silent', 'Wild'])} ${pick(['Horizon', 'Promise', 'City', 'Heart', 'Signal', 'Kingdom'])}`;
    say(g, `🎬 You were cast in "${title}"! You'll earn ${money(pay)}.`);
    if (c === 2 && chance(0.3)) say(g, `🍿 "${title}" became a box-office smash.`);
  } else {
    say(g, `🙅 You didn't get the part.`);
    adjust(g, { happiness: -3 });
  }
});

// ---------------------------------------------------------- music superstar

const MUSIC_GENRES = [
  { id: 'pop', label: 'Pop' },
  { id: 'hiphop', label: 'Hip-Hop' },
  { id: 'rock', label: 'Rock' },
  { id: 'country', label: 'Country' },
  { id: 'rnb', label: 'R&B' },
  { id: 'edm', label: 'Electronic' },
];

const music: LuxuryPath = {
  id: 'music',
  name: 'Music Superstar',
  emoji: '🎤',
  desc: 'Write songs, drop albums, sell out stadiums.',
  variants: MUSIC_GENRES,
  ranks: ['Open-Mic Hopeful', 'Indie Artist', 'Signed Artist', 'Chart Topper', 'Headliner', 'Icon'],
  requirement: (g) => {
    if (playerAge(g) < 14) return 'Must be 14+';
    const skill = Math.max(g.hobbies.singing ?? 0, g.hobbies.guitar ?? 0, g.hobbies.piano ?? 0);
    if (skill < 30) return 'Needs singing, guitar or piano skill 30+ (Hobbies)';
    return null;
  },
  start: (g, ls) => {
    const skill = Math.max(g.hobbies.singing ?? 0, g.hobbies.guitar ?? 0, g.hobbies.piano ?? 0);
    ls.name = `${player(g).first}${chance(0.4) ? ` ${pick(['Nova', 'Blaze', 'Echo', 'Vega', 'Rain'])}` : ''}`;
    ls.data = { talent: skill, songs: 0, albums: 0, hits: 0, label: 0, royalties: 0 };
    say(g, `🎤 You started performing as ${ls.name}.`);
    return true;
  },
  actions: (g, ls) => [
    {
      id: 'write', label: 'Write songs',
      run: () => {
        const k = diminish(g, 'mus:write', 3);
        if (!k) return say(g, `Writer's block. Try again next year.`);
        ls.data.songs += int(1, 4);
        ls.data.talent = clamp(ls.data.talent + Math.round(4 * k));
        say(g, `✍️ You wrote new songs. You have ${ls.data.songs} unreleased tracks.`);
      },
    },
    {
      id: 'single', label: 'Release a single',
      run: () => {
        if (ls.data.songs < 1) return say(g, `Write some songs first.`);
        if (!diminish(g, 'mus:single', 3)) return say(g, `Your label says to space out releases.`);
        ls.data.songs--;
        releaseTrack(g, ls, false);
      },
    },
    {
      id: 'album', label: 'Release an album',
      run: () => {
        if (ls.data.songs < 8) return say(g, `You need at least 8 songs for an album (you have ${ls.data.songs}).`);
        if (!diminish(g, 'mus:album', 1)) return say(g, `One album a year is plenty.`);
        ls.data.songs -= 8;
        ls.data.albums++;
        releaseTrack(g, ls, true);
      },
    },
    {
      id: 'tour', label: 'Go on tour',
      run: () => {
        if (!diminish(g, 'mus:tour', 1)) return say(g, `You're already touring this year.`);
        if (g.fame.fame < 10) return say(g, `Nobody would come yet. Build some fame first.`);
        const take = Math.round(g.fame.fame * g.fame.fame * 120 * (1 + ls.rank));
        g.money += take;
        adjust(g, { health: -4, happiness: 6 });
        gainXp(g, ls, 20);
        say(g, `🎸 Your ${['club', 'theater', 'arena', 'stadium'][Math.min(3, ls.rank)]} tour grossed ${money(take)}.`);
      },
    },
    {
      id: 'sign', label: ls.data.label ? 'Renegotiate your record deal' : 'Pitch to record labels',
      run: () => {
        if (!diminish(g, 'mus:sign', 1)) return say(g, `Labels won't take another meeting this year.`);
        if (chance(clamp(0.2 + ls.data.talent / 200 + g.fame.fame / 150))) {
          const adv = Math.round(25000 * Math.pow(2.5, ls.rank));
          g.money += adv;
          ls.data.label = 1;
          say(g, `✍️ You signed a record deal with a ${money(adv)} advance!`);
        } else say(g, `🙅 The labels passed.`);
      },
    },
    { id: 'retire', label: 'Retire from music', run: () => endPath(g, `🎤 You retired from music after ${ls.data.albums} albums and ${ls.data.hits} hits.`) },
  ],
  year: (g, ls) => {
    const roy = ls.data.royalties;
    ls.data.royalties = Math.round(roy * 0.7);
    if (roy > 0) say(g, `💿 Your music earned ${money(roy)} in royalties and streams.`);
    return roy;
  },
  status: (g, ls) => [`${ls.name} · ${MUSIC_GENRES.find((x) => x.id === ls.variant)!.label}`, `Status: ${rankName(ls)}${ls.data.label ? ' · Signed' : ' · Independent'}`, `Albums: ${ls.data.albums} · Hits: ${ls.data.hits} · Unreleased songs: ${ls.data.songs}`, `Talent: ${ls.data.talent} · Fame: ${Math.round(g.fame.fame)}`],
};

function releaseTrack(g: GameState, ls: LuxuryState, album: boolean): void {
  const quality = ls.data.talent * 0.6 + normal(20, 15) + (ls.data.label ? 10 : 0) + g.fame.fame * 0.2;
  const hit = quality > 70 && chance(0.4);
  const streams = Math.round(Math.max(500, quality * quality * (album ? 900 : 300) * (1 + g.fame.fame / 25)));
  const earn = Math.round(streams * 0.004 * (ls.data.label ? 0.6 : 1));
  ls.data.royalties += earn;
  gainXp(g, ls, album ? 50 : 15);
  g.fame.fame = clamp(g.fame.fame + (hit ? 8 : quality > 50 ? 2 : 0.5) * (album ? 1.5 : 1));
  if (hit) {
    ls.data.hits++;
    g.milestones.hits = (g.milestones.hits ?? 0) + 1;
    say(g, `🔥 Your ${album ? 'album' : 'single'} "${pick(['Neon', 'Velvet', 'Paper', 'Gold', 'Lonely', 'Electric'])} ${pick(['Hearts', 'Summer', 'Ghosts', 'Skyline', 'Lies', 'Dreams'])}" hit #1 on the charts!`);
  } else say(g, `🎧 Your ${album ? 'album' : 'single'} got ${streams.toLocaleString('en-US')} streams.`);
}

// --------------------------------------------------------------- registry

export const LUXURY_PATHS: LuxuryPath[] = [business, mob, spy, assassin, athlete, fighter, movie, music];
export const pathById = (id: string) => LUXURY_PATHS.find((p) => p.id === id);

export function startLuxury(g: GameState, pathId: string, variant: string): void {
  const path = pathById(pathId);
  if (!path) return;
  if (!ownsCareer(pathId)) {
    say(g, `🔒 ${path.name} is a paid career. Unlock it in the Store.`);
    return;
  }
  if (g.luxury) {
    say(g, `You'd have to leave your current side career first.`);
    return;
  }
  const why = path.requirement(g, variant);
  if (why) {
    say(g, `You can't become a ${path.name}: ${why}.`);
    return;
  }
  const ls: LuxuryState = { pathId, variant, rank: 0, xp: 0, rep: 30, heat: 0, yearsActive: 0, data: {} };
  if (path.start(g, ls)) g.luxury = ls;
}

export function luxuryYear(g: GameState): number {
  const ls = g.luxury;
  if (!ls) return 0;
  const path = pathById(ls.pathId)!;
  if (g.crime.prison && ls.pathId !== 'mob' && ls.pathId !== 'business') {
    endPath(g, `Your ${path.name.toLowerCase()} career ended when you went to prison.`);
    return 0;
  }
  ls.yearsActive++;
  return path.year(g, ls);
}

export function luxuryFameBonus(g: GameState): void {
  if (g.luxury && ['athlete', 'fighter'].includes(g.luxury.pathId) && g.fame.fame > 60 && chance(0.1)) {
    say(g, `📺 You appeared on a late-night talk show.`);
  }
}

