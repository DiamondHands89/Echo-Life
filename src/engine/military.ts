// Military career: enlistment or officer commission, deployments, medals,
// promotions, discharge benefits, and conscription.

import { adjust, bump, clamp, diminish, money, playerAge, player, say } from './core';
import { arrest } from './crime';
import { hasCompleted } from './education';
import { familyOf } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, pick } from './rng';
import type { GameState, MilitaryState } from './types';
import { currentCountry } from './world';

export const BRANCHES = [
  { id: 'army', label: 'Army', emoji: '🪖' },
  { id: 'navy', label: 'Navy', emoji: '⚓' },
  { id: 'airforce', label: 'Air Force', emoji: '✈️' },
  { id: 'marines', label: 'Marines', emoji: '🦅' },
  { id: 'coastguard', label: 'Coast Guard', emoji: '🛟' },
] as const;

const ENLISTED = ['Private', 'Private First Class', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Master Sergeant', 'Sergeant Major'];
const OFFICER = ['Second Lieutenant', 'First Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel', 'Brigadier General', 'Major General', 'General'];
const NAVY_ENLISTED = ['Seaman Recruit', 'Seaman', 'Petty Officer 3rd Class', 'Petty Officer 1st Class', 'Chief Petty Officer', 'Senior Chief', 'Master Chief'];
const NAVY_OFFICER = ['Ensign', 'Lieutenant (JG)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain', 'Rear Admiral', 'Vice Admiral', 'Admiral'];

export function ranksFor(m: MilitaryState): string[] {
  const naval = m.branch === 'navy' || m.branch === 'coastguard';
  if (m.officer) return naval ? NAVY_OFFICER : OFFICER;
  return naval ? NAVY_ENLISTED : ENLISTED;
}

export const rankName = (m: MilitaryState) => ranksFor(m)[Math.min(m.rank, ranksFor(m).length - 1)];
export const branchLabel = (id: string) => BRANCHES.find((b) => b.id === id)?.label ?? id;

export function salaryFor(m: MilitaryState): number {
  const base = m.officer ? 48000 : 26000;
  return Math.round(base * Math.pow(1.22, m.rank) * (1 + m.years * 0.02));
}

export function militaryEligibility(g: GameState, officer: boolean): string | null {
  const age = playerAge(g);
  const me = player(g);
  if (age < 18) return 'Must be 18+';
  if (age > 39) return 'Must be under 40';
  if (me.stats.health < 45) return 'Needs 45+ health';
  if (g.crime.record.some((r) => r.sentence > 0)) return 'Disqualified by a felony record';
  if (g.military) return 'Already serving';
  if (officer && !hasCompleted(g, 'uni:*')) return "Officers need a bachelor's degree";
  return null;
}

export function enlist(g: GameState, branch: string, officer: boolean, conscript = false): void {
  const why = conscript ? null : militaryEligibility(g, officer);
  if (why) {
    say(g, `You can't join: ${why}.`);
    return;
  }
  if (g.job) {
    say(g, `You left your job as ${g.job.jobId} to serve.`);
    g.job = null;
  }
  if (g.luxury && ['athlete', 'fighter', 'movie', 'music'].includes(g.luxury.pathId)) g.luxury = null;
  g.military = { branch, rank: 0, officer, years: 0, deployments: 0, medals: [], conscript };
  g.retired = false;
  const b = BRANCHES.find((x) => x.id === branch)!;
  say(g, `${b.emoji} You ${officer ? 'were commissioned' : conscript ? 'reported for national service' : 'enlisted'} in the ${b.label} as a ${rankName(g.military)}.`);
  for (const f of familyOf(g, g.playerId)) if (f.degree <= 2) bump(g, f.id, int(0, 4));
}

function promote(g: GameState, why: string): void {
  const m = g.military!;
  if (m.rank >= ranksFor(m).length - 1) return;
  m.rank++;
  g.milestones.militaryRank = Math.max(g.milestones.militaryRank ?? 0, m.rank + (m.officer ? 10 : 0));
  say(g, `🎖️ ${why} You were promoted to ${rankName(m)}.`);
  adjust(g, { happiness: 6 });
}

export function train(g: GameState): void {
  const k = diminish(g, 'mil:train', 3);
  if (!k) return say(g, `Your drill sergeant says you've trained enough this year.`);
  adjust(g, { health: Math.round(4 * k), smarts: Math.round(1 * k) });
  g.yearFlags.milMerit = (g.yearFlags.milMerit ?? 0) + 1;
  say(g, `🏃 You pushed yourself through extra training.`);
}

export function requestDeployment(g: GameState): void {
  if (!g.military) return;
  if (g.yearFlags.deployed) return say(g, `You're already deployed this year.`);
  ask(g, 'mil.deploy', 'Deployment', 'Choose an assignment:', [
    'Humanitarian relief (low risk)',
    'Peacekeeping mission (medium risk)',
    'Combat deployment (high risk)',
    'Stay stateside',
  ]);
}

defineHandler('mil.deploy', (g, c) => {
  const m = g.military;
  if (!m || c > 2) return;
  g.yearFlags.deployed = 1;
  m.deployments++;
  const where = pick(['overseas', 'across the ocean', 'in a disaster zone', 'at a remote outpost', 'aboard a carrier group']);
  const risk = [0.05, 0.15, 0.32][c];
  if (chance(risk)) {
    if (c === 2 && chance(0.12)) {
      g.deathCause = 'wounds sustained in combat';
      player(g).stats.health = 0;
      say(g, `🪖 You were deployed ${where} and did not come home.`);
      return;
    }
    adjust(g, { health: -int(10, 30), happiness: -10 });
    say(g, `🩹 You were wounded while deployed ${where}.`);
    if (!m.medals.includes('Purple Heart')) m.medals.push('Purple Heart');
    if (c === 2 && chance(0.35)) {
      g.illnesses.push({ id: `ptsd${g.year}`, name: 'PTSD', severity: 4, chronic: true, diagnosedYear: g.year });
      say(g, `🧠 You came home with PTSD.`);
    }
  } else {
    say(g, `🌍 You completed a ${['humanitarian', 'peacekeeping', 'combat'][c]} deployment ${where}.`);
    adjust(g, { happiness: c === 0 ? 4 : 1 });
  }
  g.yearFlags.milMerit = (g.yearFlags.milMerit ?? 0) + [1, 2, 3][c];
  const medal = [['Humanitarian Service Medal'], ['Peacekeeping Medal', 'Commendation Medal'], ['Bronze Star', 'Silver Star', 'Medal of Valor']][c];
  if (chance([0.3, 0.3, 0.25][c])) {
    const name = c === 2 ? (chance(0.15) ? 'Medal of Valor' : chance(0.4) ? 'Silver Star' : 'Bronze Star') : pick(medal);
    if (!m.medals.includes(name)) {
      m.medals.push(name);
      g.fame.fame = clamp(g.fame.fame + (name === 'Medal of Valor' ? 15 : 2));
      say(g, `🏅 You were awarded the ${name}.`);
    }
  }
  g.money += [2000, 5000, 12000][c];
});

export function requestPromotion(g: GameState): void {
  const m = g.military;
  if (!m) return;
  if (!diminish(g, 'mil:promo', 1)) return say(g, `You already went before the promotion board this year.`);
  const merit = (g.yearFlags.milMerit ?? 0) + m.deployments * 0.5 + m.medals.length;
  const p = 0.15 + merit * 0.08 + (player(g).stats.smarts - 50) / 300 - m.rank * 0.04;
  if (m.years >= 1 && chance(clamp(p, 0.05, 0.85))) promote(g, `The promotion board was impressed.`);
  else say(g, `📋 The promotion board passed you over this time.`);
}

export function officerSchool(g: GameState): void {
  const m = g.military;
  if (!m || m.officer) return;
  if (!hasCompleted(g, 'uni:*')) return say(g, `Officer candidate school requires a bachelor's degree.`);
  if (chance(0.6 + (player(g).stats.smarts - 50) / 200)) {
    m.officer = true;
    m.rank = 0;
    say(g, `🎓 You graduated from officer candidate school and were commissioned as a ${rankName(m)}.`);
  } else say(g, `You washed out of officer candidate school.`);
}

export function discharge(g: GameState): void {
  const m = g.military;
  if (!m) return;
  const minYears = m.conscript ? (currentCountry(g).conscription || 1) : 4;
  if (m.years < minYears) {
    ask(g, 'mil.earlyOut', 'Leave early?', `Your service commitment is ${minYears} years and you've served ${m.years}. Leaving now means deserting.`, ['Desert', 'Stay in']);
    return;
  }
  finishService(g, 'honorable');
}

defineHandler('mil.earlyOut', (g, c) => {
  if (c !== 0 || !g.military) return;
  const m = g.military;
  g.military = null;
  say(g, `🏃 You deserted the ${branchLabel(m.branch)}.`);
  g.karma = clamp(g.karma - 10);
  if (chance(0.5)) arrest(g, 'desertion', [1, 5]);
});

function finishService(g: GameState, kind: 'honorable' | 'medical'): void {
  const m = g.military;
  if (!m) return;
  g.military = null;
  const veteran = m.years >= 4;
  say(g, `🎖️ You received an ${kind === 'honorable' ? 'honorable' : 'honorable medical'} discharge as a ${rankName(m)} after ${m.years} year${m.years === 1 ? '' : 's'}.`);
  if (veteran) {
    g.milestones.veteran = 1;
    if (g.education.studentLoans > 0) {
      say(g, `🎓 Veterans' benefits paid off your ${money(g.education.studentLoans)} in student loans.`);
      g.education.studentLoans = 0;
    }
    g.yearFlags.vetBenefit = 1;
    if (m.years >= 20) {
      g.pension = Math.max(g.pension, Math.round(salaryFor(m) * 0.5));
      g.retired = true;
      say(g, `🏖️ After 20+ years you retired with a military pension of ${money(g.pension)}/yr.`);
    }
  }
}

/** Yearly service: pay, auto-promotions for time in service, and conscripts finishing. */
export function militaryYear(g: GameState): number {
  const m = g.military;
  if (!m) return 0;
  if (g.crime.prison) {
    say(g, `You were dishonorably discharged from the ${branchLabel(m.branch)}.`);
    g.military = null;
    return 0;
  }
  m.years++;
  const pay = salaryFor(m);
  if (m.conscript && m.years >= Math.max(1, currentCountry(g).conscription)) {
    say(g, `🎖️ You completed your national service.`);
    ask(g, 'mil.stayOn', 'National service complete', `Stay on as a career ${branchLabel(m.branch)} member?`, ['Re-enlist', 'Return to civilian life']);
    return pay;
  }
  if (m.years % 2 === 0 && chance(0.45 + (g.yearFlags.milMerit ?? 0) * 0.05)) promote(g, `Time in service paid off.`);
  if (player(g).stats.health < 20) finishService(g, 'medical');
  else if (playerAge(g) >= 62) finishService(g, 'honorable');
  return pay;
}

defineHandler('mil.stayOn', (g, c) => {
  if (!g.military) return;
  if (c === 0) {
    g.military.conscript = false;
    say(g, `You re-enlisted for a full career.`);
  } else finishService(g, 'honorable');
});

// The conscription notice is raised from world.ts at 18.
defineHandler('world.conscription', (g, c) => {
  if (c === 0) enlist(g, pick(['army', 'navy', 'airforce']), false, true);
  else if (c === 1) {
    say(g, `🏥 You completed alternative civilian service at a hospital.`);
    g.karma = clamp(g.karma + 4);
    adjust(g, { happiness: -2 });
  } else if (chance(0.5)) {
    say(g, `🚓 Authorities caught you dodging the draft.`);
    arrest(g, 'draft evasion', [0, 2]);
  } else {
    say(g, `🫥 You successfully dodged the draft.`);
    g.karma = clamp(g.karma - 5);
  }
});
