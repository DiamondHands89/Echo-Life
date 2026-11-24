// Politics: activism from 16, voting at the national voting age, then an
// office ladder with country-specific minimum ages, campaigns and elections.

import { adjust, clamp, diminish, isAlive, money, playerAge, player, say, spend } from './core';
import { arrest } from './crime';
import { familyOf } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, normal, pick, shuffle } from './rng';
import type { GameState } from './types';
import { currentCountry, laws, type Country, type OfficeKey } from './world';

export const ACTIVISM_MIN_AGE = 16;

export const PARTIES = [
  { id: 'progressive', label: 'Progressive Alliance', emoji: '🌹' },
  { id: 'conservative', label: 'Heritage Party', emoji: '🦁' },
  { id: 'green', label: 'Green Future', emoji: '🌿' },
  { id: 'liberty', label: 'Liberty Union', emoji: '🗽' },
  { id: 'centrist', label: 'Common Ground', emoji: '⚖️' },
];

export interface Office {
  id: string;
  title: (c: Country) => string;
  level: number;
  term: number;
  salary: number;
  termLimit?: number;
  minAge: (c: Country) => number;
}

export const OFFICES: Office[] = [
  { id: 'council', title: () => 'City Council Member', level: 1, term: 2, salary: 32000, minAge: () => 18 },
  { id: 'schoolboard', title: () => 'School Board Member', level: 1, term: 4, salary: 15000, minAge: () => 18 },
  { id: 'mayor', title: () => 'Mayor', level: 2, term: 4, salary: 95000, minAge: (c) => (c.government === 'republic' ? 25 : 21) },
  { id: 'regional', title: () => 'Regional Legislator', level: 2, term: 2, salary: 62000, minAge: () => 21 },
  { id: 'national', title: (c) => (c.government === 'republic' ? 'Congressional Representative' : 'Member of Parliament'), level: 3, term: 4, salary: 175000, minAge: (c) => (c.government === 'republic' ? 25 : 21) },
  { id: 'governor', title: () => 'Governor', level: 3, term: 4, salary: 150000, minAge: () => 30 },
  { id: 'senator', title: () => 'Senator', level: 4, term: 6, salary: 190000, minAge: () => 30 },
  { id: 'leader', title: (c) => c.leaderTitle, level: 5, term: 4, salary: 400000, termLimit: 2, minAge: (c) => (c.government === 'republic' ? 35 : 25) },
];

export const officeById = (id: string) => OFFICES.find((o) => o.id === id)!;
/** Office title in a country (real countries use their own names). */
export function titleIn(c: Country, o: Office): string {
  return c.officeTitles?.[o.id as OfficeKey] ?? (o.id === 'leader' ? c.leaderTitle : o.title(c));
}

/** Minimum age for an office in a country; null when no such elected office exists. */
export function minAgeIn(c: Country, o: Office): number | null {
  const v = c.officeAges?.[o.id as OfficeKey];
  return v === undefined ? o.minAge(c) : v;
}

export const officeTitle = (g: GameState, id: string) => titleIn(currentCountry(g), officeById(id));

function heldLevel(g: GameState): number {
  const h = g.politics.highestOffice;
  return h ? officeById(h).level : 0;
}

export function officeEligibility(g: GameState, o: Office): string | null {
  const c = currentCountry(g);
  const age = playerAge(g);
  const min = minAgeIn(c, o);
  if (min === null) return `${c.name} has no elected office like this`;
  if (age < min) return `Minimum age in ${c.name}: ${min}`;
  if (o.level === 1 && g.politics.activism < 20 && !g.politics.party) return 'Join a party or build activism (20+) first';
  // The rung below is the highest level that exists in this country.
  const below = Math.max(0, ...OFFICES.filter((x) => x.level < o.level && minAgeIn(c, x) !== null).map((x) => x.level));
  if (o.level > 1 && heldLevel(g) < below) return 'Hold a lower office first';
  if (g.crime.prison) return 'Not while in prison';
  if (g.politics.office?.id === o.id) return 'You hold this office';
  if (g.politics.campaign) return 'Already campaigning';
  if (o.id === 'leader' && (g.milestones.leaderTerms ?? 0) >= (o.termLimit ?? 99)) return 'Term limit reached';
  return null;
}

// --------------------------------------------------------------- activism

export function joinParty(g: GameState): void {
  if (playerAge(g) < ACTIVISM_MIN_AGE) return say(g, `You must be ${ACTIVISM_MIN_AGE} to get involved in politics.`);
  ask(g, 'pol.party', 'Join a party', 'Which party fits your values?', [...PARTIES.map((p) => `${p.emoji} ${p.label}`), 'Stay independent']);
}

defineHandler('pol.party', (g, c) => {
  const p = PARTIES[c];
  if (!p) {
    g.politics.party = undefined;
    return say(g, `You decided to stay independent.`);
  }
  const switched = g.politics.party && g.politics.party !== p.id;
  g.politics.party = p.id;
  g.politics.activism = clamp(g.politics.activism + (switched ? -10 : 8));
  say(g, `${p.emoji} You ${switched ? 'switched to' : 'joined'} the ${p.label}.`);
  // Political views ripple through a big family.
  const fam = familyOf(g, g.playerId).filter((f) => f.degree <= 2 && isAlive(g.people[f.id]));
  if (fam.length && chance(0.4)) {
    const f = pick(fam);
    say(g, `🗣️ Your ${f.label.toLowerCase()} ${g.people[f.id].first} ${chance(0.5) ? 'proudly joined you at a party meeting' : 'refuses to talk politics with you at dinner now'}.`);
  }
});

export const ACTIVISM_ACTIONS: { id: string; label: string; emoji: string; run: (g: GameState) => void }[] = [
  {
    id: 'volunteer', label: 'Volunteer for a campaign', emoji: '📋',
    run: (g) => {
      const k = diminish(g, 'pol:vol', 3);
      g.politics.activism = clamp(g.politics.activism + Math.round(8 * k));
      say(g, `📋 You knocked on doors for a local candidate.`);
    },
  },
  {
    id: 'protest', label: 'Attend a protest', emoji: '✊',
    run: (g) => {
      const k = diminish(g, 'pol:protest', 2);
      g.politics.activism = clamp(g.politics.activism + Math.round(10 * k));
      g.karma = clamp(g.karma + 1);
      say(g, `✊ You marched for ${pick(['climate action', 'workers\' rights', 'lower taxes', 'housing', 'free speech', 'healthcare'])}.`);
      if (playerAge(g) >= 18 && chance(0.05)) {
        say(g, `🚓 The protest turned chaotic and you were arrested.`);
        arrest(g, 'disorderly conduct', [0, 0]);
      }
    },
  },
  {
    id: 'oped', label: 'Write an op-ed', emoji: '📰',
    run: (g) => {
      if (!diminish(g, 'pol:oped', 1)) return say(g, `The paper won't run another piece from you this year.`);
      const good = chance(0.3 + player(g).stats.smarts / 200);
      g.politics.activism = clamp(g.politics.activism + (good ? 12 : 3));
      if (good) g.fame.fame = clamp(g.fame.fame + 2);
      say(g, good ? `📰 Your op-ed was widely shared.` : `📰 Your op-ed barely got noticed.`);
    },
  },
  {
    id: 'vote', label: 'Vote in the election', emoji: '🗳️',
    run: (g) => {
      const L = laws(g);
      if (playerAge(g) < L.votingAge) return say(g, `The voting age in ${L.region?.name ?? L.country.name} is ${L.votingAge}.`);
      if (g.year % 2 !== 0) return say(g, `There's no election this year.`);
      if (!diminish(g, 'pol:vote', 1)) return say(g, `You already voted this year.`);
      g.politics.activism = clamp(g.politics.activism + 2);
      g.karma = clamp(g.karma + 1);
      g.milestones.votes = (g.milestones.votes ?? 0) + 1;
      say(g, `🗳️ You voted${g.politics.party ? ` for the ${PARTIES.find((p) => p.id === g.politics.party)!.label}` : ''}.`);
    },
  },
];

// ------------------------------------------------------------- campaigns

export function startCampaign(g: GameState, officeId: string): void {
  const o = officeById(officeId);
  const why = officeEligibility(g, o);
  if (why) return say(g, `You can't run for ${titleIn(currentCountry(g), o)}: ${why}.`);
  const fee = o.level * 1500;
  if (!spend(g, fee, 'the filing fee')) return;
  const base = 28 + g.politics.activism / 5 + g.fame.fame / 4 + (g.politics.party ? 6 : -4) + heldLevel(g) * 2;
  g.politics.campaign = { officeId, support: Math.round(clamp(base + normal(0, 4), 5, 70)), funds: 0 };
  say(g, `📣 You announced your run for ${titleIn(currentCountry(g), o)}! The election is at the end of this year.`);
}

export const CAMPAIGN_ACTIONS: { id: string; label: string; run: (g: GameState) => void }[] = [
  {
    id: 'rally', label: 'Hold a rally',
    run: (g) => {
      const c = g.politics.campaign!;
      const k = diminish(g, 'cmp:rally', 3);
      c.support = clamp(c.support + Math.round(int(2, 5) * k));
      adjust(g, { health: -1 });
      say(g, `🎤 You held a rally. Polling at ${c.support}%.`);
    },
  },
  {
    id: 'fundraise', label: 'Host a fundraiser',
    run: (g) => {
      const c = g.politics.campaign!;
      if (!diminish(g, 'cmp:fund', 2)) return say(g, `Donors are tapped out.`);
      const raised = Math.round(int(5, 25) * 1000 * (1 + g.fame.fame / 30) * officeById(c.officeId).level);
      c.funds += raised;
      say(g, `💵 You raised ${money(raised)} for your campaign.`);
    },
  },
  {
    id: 'ads', label: 'Run ads (spend campaign funds)',
    run: (g) => {
      const c = g.politics.campaign!;
      if (c.funds < 2000) return say(g, `You need campaign funds to run ads. Host a fundraiser.`);
      const gain = Math.min(10, Math.round(c.funds / (8000 * officeById(c.officeId).level)) + 1);
      c.funds = 0;
      c.support = clamp(c.support + gain);
      say(g, `📺 Your ad blitz moved the polls. Now at ${c.support}%.`);
    },
  },
  {
    id: 'family', label: 'Get the family out canvassing',
    run: (g) => {
      const c = g.politics.campaign!;
      if (!diminish(g, 'cmp:family', 1)) return say(g, `Your family already hit every door in town.`);
      const helpers = familyOf(g, g.playerId).filter((f) => isAlive(g.people[f.id]) && (g.relations[f.id]?.closeness ?? 0) > 45 && g.year - g.people[f.id].birthYear >= 14);
      const gain = Math.min(8, Math.round(helpers.length * 0.4));
      c.support = clamp(c.support + gain);
      say(g, `👪 ${helpers.length} relatives knocked on doors for you. +${gain}% support.`);
    },
  },
  {
    id: 'debate', label: 'Debate your opponent',
    run: (g) => {
      if (!diminish(g, 'cmp:debate', 1)) return say(g, `There's only one debate per campaign season.`);
      const q = pick([
        { q: 'How will you fix housing costs?', a: ['Build more homes and cut red tape.', 'Rent control for everyone!', 'Housing is fine as it is.'] },
        { q: 'Your opponent says you lack experience.', a: ['Fresh eyes solve old problems.', "My opponent's experience is in failure.", '...No comment.'] },
        { q: 'What will you do about crime?', a: ['Invest in prevention and community policing.', 'Lock them all up.', 'Crime is overrated as an issue.'] },
      ]);
      const order = shuffle([0, 1, 2]);
      ask(g, 'pol.debate', 'Debate', `The moderator asks: "${q.q}"`, order.map((i) => q.a[i]), { order });
    },
  },
  {
    id: 'attack', label: 'Run an attack ad',
    run: (g) => {
      const c = g.politics.campaign!;
      if (!diminish(g, 'cmp:attack', 1)) return say(g, `Your team won't approve another attack ad.`);
      if (chance(0.55)) {
        c.support = clamp(c.support + int(3, 6));
        say(g, `💥 Your attack ad landed. Polling at ${c.support}%.`);
      } else {
        c.support = clamp(c.support - int(2, 5));
        g.karma = clamp(g.karma - 3);
        say(g, `🙃 Your attack ad backfired. Polling at ${c.support}%.`);
      }
    },
  },
  {
    id: 'drop', label: 'Drop out of the race',
    run: (g) => {
      say(g, `You dropped out of the race.`);
      g.politics.campaign = undefined;
    },
  },
];

defineHandler('pol.debate', (g, c, ctx) => {
  const camp = g.politics.campaign;
  if (!camp) return;
  const answer = (ctx.order as number[])[c];
  const delta = answer === 0 ? int(3, 7) : answer === 1 ? int(-2, 4) : -int(3, 7);
  camp.support = clamp(camp.support + delta);
  say(g, delta > 0 ? `🎙️ Pundits say you won the debate. Polling at ${camp.support}%.` : `🎙️ The debate didn't go your way. Polling at ${camp.support}%.`);
});

function takeOffice(g: GameState, officeId: string, reelected = false): void {
  const o = officeById(officeId);
  const prev = g.politics.office;
  if (prev && !reelected && prev.id !== officeId) say(g, `You left your seat as ${officeTitle(g, prev.id)}.`);
  g.politics.office = { id: officeId, termLeft: o.term, terms: reelected && prev ? prev.terms + 1 : 1, approval: reelected && prev ? prev.approval : 55 };
  if (heldLevel(g) <= o.level) g.politics.highestOffice = officeId;
  g.milestones.officeLevel = Math.max(g.milestones.officeLevel ?? 0, o.level);
  if (officeId === 'leader') {
    g.milestones.leaderTerms = (g.milestones.leaderTerms ?? 0) + 1;
    g.fame.fame = clamp(g.fame.fame + 25);
  } else g.fame.fame = clamp(g.fame.fame + o.level * 2);
}

/** Resolve a pending election at year end. */
function holdElection(g: GameState): void {
  const c = g.politics.campaign;
  if (!c) return;
  g.politics.campaign = undefined;
  const opp = normal(47, 5, 30, 65);
  const title = officeTitle(g, c.officeId);
  const share = clamp(c.support + normal(0, 4), 1, 99);
  const yours = Math.round((share / (share + opp)) * 1000) / 10;
  if (yours > 50) {
    takeOffice(g, c.officeId);
    say(g, `🗳️ You won the election for ${title} with ${yours}% of the vote!`);
    adjust(g, { happiness: 15 });
  } else {
    say(g, `🗳️ You lost the race for ${title}, ${yours}% to ${Math.round((100 - yours) * 10) / 10}%.`);
    adjust(g, { happiness: -8 });
    g.politics.activism = clamp(g.politics.activism + 5);
  }
}

// ------------------------------------------------------------- in office

const POLICIES = [
  { label: 'Raise the minimum wage', approval: [6, -6] },
  { label: 'Cut income taxes', approval: [7, -8] },
  { label: 'Build new public transit', approval: [5, -4] },
  { label: 'Expand public healthcare', approval: [6, -5] },
  { label: 'Hire more police officers', approval: [4, -6] },
  { label: 'Legalize plural marriage', approval: [5, -7] },
  { label: 'Fund family caregivers', approval: [7, -3] },
  { label: 'Ban single-use plastics', approval: [4, -4] },
  { label: 'Build affordable housing', approval: [6, -4] },
];

export const OFFICE_ACTIONS: { id: string; label: string; run: (g: GameState) => void }[] = [
  {
    id: 'policy', label: 'Propose a policy',
    run: (g) => {
      if (!diminish(g, 'off:policy', 2)) return say(g, `Your agenda is already full this year.`);
      const opts = shuffle(POLICIES.map((_, i) => i)).slice(0, 3);
      ask(g, 'pol.policy', 'Policy agenda', 'Which policy will you champion?', [...opts.map((i) => POLICIES[i].label), 'Never mind'], { opts });
    },
  },
  {
    id: 'press', label: 'Hold a press conference',
    run: (g) => {
      const o = g.politics.office!;
      if (!diminish(g, 'off:press', 2)) return say(g, `The press corps is tired of you.`);
      const d = chance(0.6) ? int(1, 4) : -int(1, 4);
      o.approval = clamp(o.approval + d);
      say(g, d > 0 ? `🎙️ Your press conference went well. Approval: ${o.approval}%.` : `🎙️ A gaffe at your press conference went viral. Approval: ${o.approval}%.`);
    },
  },
  {
    id: 'bribe', label: 'Accept a "donation" from a lobbyist',
    run: (g) => {
      const o = g.politics.office!;
      if (!diminish(g, 'off:bribe', 1)) return say(g, `Even you have limits this year.`);
      const amt = officeById(o.id).level * int(20, 80) * 1000;
      g.money += amt;
      g.karma = clamp(g.karma - 10);
      say(g, `💼 You quietly pocketed ${money(amt)} from a lobbyist.`);
      if (chance(0.25)) {
        o.approval = clamp(o.approval - 25);
        say(g, `📰 Journalists exposed the bribe! Your approval collapsed.`);
        if (chance(0.5)) arrest(g, 'public corruption', [2, 8]);
      }
    },
  },
  {
    id: 'resign', label: 'Resign',
    run: (g) => {
      const o = g.politics.office!;
      say(g, `📝 You resigned as ${officeTitle(g, o.id)}.`);
      g.politics.office = undefined;
    },
  },
];

defineHandler('pol.policy', (g, c, ctx) => {
  const o = g.politics.office;
  const idx = (ctx.opts as number[])[c];
  if (!o || idx === undefined) return;
  const p = POLICIES[idx];
  const passes = chance(0.5 + (o.approval - 50) / 150 + officeById(o.id).level * 0.03);
  const d = passes ? int(1, p.approval[0]) : int(p.approval[1], -1);
  o.approval = clamp(o.approval + d);
  say(g, passes ? `✅ Your policy to ${p.label.toLowerCase()} passed! Approval: ${o.approval}%.` : `❌ Your proposal to ${p.label.toLowerCase()} failed. Approval: ${o.approval}%.`);
});

export function politicsYear(g: GameState): number {
  const pol = g.politics;
  if (pol.campaign) holdElection(g);
  const o = pol.office;
  if (!o) {
    pol.activism = clamp(pol.activism - 2);
    return 0;
  }
  if (g.crime.prison) {
    say(g, `You were removed from office as ${officeTitle(g, o.id)}.`);
    pol.office = undefined;
    return 0;
  }
  const off = officeById(o.id);
  o.approval = clamp(o.approval + int(-6, 4));
  if (chance(0.05)) {
    o.approval = clamp(o.approval - 15);
    say(g, `📰 ${pick(['A staffer leaked embarrassing emails.', 'You were caught on a hot mic.', 'Your expense reports drew scrutiny.'])} Approval dropped.`);
  }
  o.termLeft--;
  if (o.termLeft <= 0) {
    const limited = off.termLimit && o.terms >= off.termLimit;
    if (limited) {
      say(g, `🏛️ You served the maximum ${off.termLimit} terms as ${officeTitle(g, o.id)}.`);
      pol.office = undefined;
    } else {
      ask(g, 'pol.reelect', 'Re-election', `Your term as ${officeTitle(g, o.id)} is ending. Approval: ${o.approval}%.`, ['Run for re-election', 'Step down']);
    }
  }
  return Math.round(off.salary * currentCountry(g).salaryMult);
}

defineHandler('pol.reelect', (g, c) => {
  const o = g.politics.office;
  if (!o) return;
  if (c === 1) {
    say(g, `You stepped down as ${officeTitle(g, o.id)}.`);
    g.politics.office = undefined;
    return;
  }
  const p = clamp(0.2 + o.approval / 90 + (g.fame.fame - 30) / 300, 0.05, 0.95);
  if (chance(p)) {
    takeOffice(g, o.id, true);
    say(g, `🗳️ You were re-elected as ${officeTitle(g, o.id)}!`);
  } else {
    say(g, `🗳️ Voters turned you out of office.`);
    g.politics.office = undefined;
    adjust(g, { happiness: -8 });
  }
});
