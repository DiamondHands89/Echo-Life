import { adjust, bump, clamp, diminish, isAlive, money, playerAge, player, say, spend } from './core';
import { familyOf } from './family';
import { perfMult } from './minigames';
import { chance, int } from './rng';
import type { GameState } from './types';

export type ProgramKind = 'school' | 'university' | 'college' | 'trade' | 'online' | 'graduate';

export interface Program {
  id: string;
  name: string;
  kind: ProgramKind;
  years: number;
  /** Tuition per year. */
  cost: number;
  requires?: string[]; // any-of completed program ids (prefix match with '*')
  minSmarts?: number;
  minAge?: number;
  desc?: string;
}

const UNI_MAJORS = [
  ['cs', 'Computer Science'], ['business', 'Business'], ['nursing', 'Nursing'], ['biology', 'Biology'],
  ['engineering', 'Engineering'], ['english', 'English'], ['psychology', 'Psychology'], ['arts', 'Fine Arts'],
  ['criminal', 'Criminal Justice'], ['education', 'Education'], ['economics', 'Economics'],
  ['polisci', 'Political Science'], ['communications', 'Communications'], ['kinesiology', 'Kinesiology'],
  ['music', 'Music'], ['film', 'Film & Theater'],
] as const;

const TRADES = [
  ['electrician', 'Electrician Apprenticeship', 2], ['plumbing', 'Plumbing Program', 2], ['welding', 'Welding Certificate', 1],
  ['hvac', 'HVAC Technician Program', 1], ['cosmetology', 'Cosmetology School', 1], ['culinary', 'Culinary Institute', 2],
  ['automotive', 'Automotive Technology', 2], ['carpentry', 'Carpentry Apprenticeship', 2], ['dental', 'Dental Hygiene Program', 2],
  ['aviation', 'Aviation Maintenance', 2],
] as const;

const ONLINE = [
  ['it', 'IT Support Certificate', 1200], ['bootcamp', 'Coding Bootcamp', 9000], ['marketing', 'Digital Marketing Certificate', 900],
  ['pm', 'Project Management Certification', 1500], ['data', 'Data Analytics Certificate', 1800],
  ['trainer', 'Personal Trainer Certification', 700], ['realestate', 'Real Estate License', 1100],
  ['cna', 'Certified Nursing Assistant', 1400], ['paralegal', 'Paralegal Certificate', 2500],
  ['cdl', "Commercial Driver's License", 4000], ['ux', 'UX Design Certificate', 2200], ['cyber', 'Cybersecurity Certificate', 3000],
] as const;

export const PROGRAMS: Program[] = [
  { id: 'elementary', name: 'Elementary School', kind: 'school', years: 6, cost: 0 },
  { id: 'middle', name: 'Middle School', kind: 'school', years: 3, cost: 0 },
  { id: 'high', name: 'High School', kind: 'school', years: 4, cost: 0 },
  { id: 'ged', name: 'GED Program', kind: 'online', years: 1, cost: 150, minAge: 16, desc: 'Earn a high school equivalency.' },
  ...UNI_MAJORS.map(([id, name]): Program => ({
    id: `uni:${id}`, name: `University — ${name}`, kind: 'university', years: 4, cost: 18000, requires: ['high', 'ged'], minSmarts: 35,
  })),
  ...UNI_MAJORS.slice(0, 10).map(([id, name]): Program => ({
    id: `cc:${id}`, name: `Community College — ${name}`, kind: 'college', years: 2, cost: 4000, requires: ['high', 'ged'],
    desc: 'Associate degree. Credits transfer: university takes 2 years after this.',
  })),
  ...TRADES.map(([id, name, years]): Program => ({
    id: `trade:${id}`, name, kind: 'trade', years, cost: 6000, requires: ['high', 'ged', 'middle'],
  })),
  ...ONLINE.map(([id, name, cost]): Program => ({
    id: `cert:${id}`, name, kind: 'online', years: 1, cost, minAge: 16, desc: 'Part-time & online — can be done while working or in school.',
  })),
  { id: 'grad:law', name: 'Law School', kind: 'graduate', years: 3, cost: 45000, requires: ['uni:*'], minSmarts: 65 },
  { id: 'grad:med', name: 'Medical School', kind: 'graduate', years: 4, cost: 55000, requires: ['uni:biology', 'uni:nursing', 'uni:kinesiology', 'uni:psychology'], minSmarts: 75 },
  { id: 'grad:mba', name: 'MBA', kind: 'graduate', years: 2, cost: 60000, requires: ['uni:*'], minSmarts: 55 },
  { id: 'grad:phd', name: 'PhD Program', kind: 'graduate', years: 5, cost: 0, requires: ['uni:*'], minSmarts: 75, desc: 'Funded with a small stipend.' },
  { id: 'grad:masters', name: "Master's Degree", kind: 'graduate', years: 2, cost: 30000, requires: ['uni:*'], minSmarts: 50 },
  { id: 'grad:pharm', name: 'Pharmacy School', kind: 'graduate', years: 4, cost: 40000, requires: ['uni:biology', 'uni:nursing'], minSmarts: 65 },
  { id: 'grad:vet', name: 'Veterinary School', kind: 'graduate', years: 4, cost: 45000, requires: ['uni:biology'], minSmarts: 70 },
];

export const programById = (id: string) => PROGRAMS.find((p) => p.id === id);

export function hasCompleted(g: GameState, req: string): boolean {
  if (req.endsWith('*')) return g.education.completed.some((c) => c.startsWith(req.slice(0, -1)));
  return g.education.completed.includes(req);
}

export function meetsRequires(g: GameState, reqs?: string[]): boolean {
  if (!reqs || !reqs.length) return true;
  return reqs.some((r) => hasCompleted(g, r));
}

export function highestEducation(g: GameState): string {
  const c = g.education.completed;
  const grad = c.filter((x) => x.startsWith('grad:')).map((x) => programById(x)?.name);
  if (grad.length) return grad[grad.length - 1]!;
  const uni = c.find((x) => x.startsWith('uni:'));
  if (uni) return `Bachelor's (${programById(uni)?.name.split('— ')[1]})`;
  const cc = c.find((x) => x.startsWith('cc:'));
  if (cc) return 'Associate degree';
  const tr = c.find((x) => x.startsWith('trade:'));
  if (tr) return programById(tr)!.name;
  if (c.includes('high')) return 'High school diploma';
  if (c.includes('ged')) return 'GED';
  if (c.includes('middle')) return 'Middle school';
  if (c.includes('elementary')) return 'Elementary school';
  return 'None';
}

export function availablePrograms(g: GameState): { program: Program; ok: boolean; reason?: string }[] {
  const age = playerAge(g);
  const smarts = player(g).stats.smarts;
  return PROGRAMS.filter((p) => p.kind !== 'school' && !g.education.completed.includes(p.id)).map((program) => {
    if (program.id === 'ged' && (hasCompleted(g, 'high') || g.education.enrolled?.programId === 'high')) return { program, ok: false, reason: 'You already have a diploma path' };
    if (program.minAge && age < program.minAge) return { program, ok: false, reason: `Must be ${program.minAge}+` };
    if (program.kind !== 'online' && age < 17) return { program, ok: false, reason: 'Finish school first' };
    if (!meetsRequires(g, program.requires)) return { program, ok: false, reason: 'Missing prerequisite' };
    if (program.minSmarts && smarts < program.minSmarts) return { program, ok: false, reason: `Needs ${program.minSmarts}+ smarts` };
    if (program.kind === 'online' ? g.education.online : g.education.enrolled) return { program, ok: false, reason: 'Already enrolled' };
    return { program, ok: true };
  });
}

export function enroll(g: GameState, programId: string, payWith: 'cash' | 'loans' | 'family' = 'cash'): void {
  const p = programById(programId);
  if (!p) return;
  const total = p.cost * yearsFor(g, p);
  if (payWith === 'cash' && !spend(g, total, `tuition for ${p.name}`)) return;
  if (payWith === 'loans') g.education.studentLoans += total;
  if (payWith === 'family' && total > 0) {
    // The extended family pools resources: the best-placed relative may pay.
    const backers = familyOf(g, g.playerId)
      .filter((f) => f.group !== 'inlaws' && isAlive(g.people[f.id]) && g.people[f.id].wealth >= total)
      .map((f) => ({ f, score: (g.relations[f.id]?.closeness ?? 30) + (f.degree === 1 ? 20 : 0) }))
      .sort((a, b) => b.score - a.score);
    const best = backers[0];
    if (!best || !chance(best.score / 110)) {
      say(g, `🙅 Nobody in your family could (or would) pay for ${p.name}.`);
      return;
    }
    const who = g.people[best.f.id];
    who.wealth -= total;
    bump(g, who.id, 5);
    say(g, `🤝 Your ${best.f.label.toLowerCase()} ${who.first} offered to pay your tuition!`);
  }
  const e = { programId, yearsLeft: yearsFor(g, p), grades: int(45, 75) };
  if (p.kind === 'online') g.education.online = e;
  else {
    g.education.enrolled = e;
    if (g.job && !g.job.jobId.startsWith('pt:')) say(g, `You'll have to balance your job with studying.`);
  }
  say(g, `🎓 You enrolled in ${p.name}${total ? ` (${money(total)} ${payWith === 'loans' ? 'in student loans' : payWith === 'family' ? 'covered by family' : 'paid'})` : ''}.`);
}

function yearsFor(g: GameState, p: Program): number {
  // Community college credits shorten university.
  if (p.kind === 'university' && g.education.completed.some((c) => c.startsWith('cc:'))) return 2;
  return p.years;
}

/** Study; `perf` is the mini-game score (0..1) that scales the gain. */
export function studyHarder(g: GameState, perf?: number): void {
  const e = g.education.enrolled ?? g.education.online;
  if (!e) return;
  const k = diminish(g, 'study', 3) * (perf === undefined ? 1 : perfMult(perf));
  if (!k) {
    say(g, `You're burnt out from studying this year.`);
    adjust(g, { happiness: -3 });
    return;
  }
  e.grades = clamp(e.grades + Math.round(int(6, 14) * k));
  adjust(g, { smarts: Math.round(3 * k), happiness: -2 });
  say(g, `📚 You studied hard. Your grades improved.`);
}

export function slackOff(g: GameState): void {
  const e = g.education.enrolled;
  if (!e) return;
  e.grades = clamp(e.grades - int(5, 15));
  adjust(g, { happiness: 4 });
  say(g, `😎 You slacked off at school this year.`);
}

export function dropOut(g: GameState): void {
  const e = g.education.enrolled;
  if (!e) return;
  const p = programById(e.programId)!;
  if (p.kind === 'school' && playerAge(g) < 16) {
    say(g, `You're too young to drop out of school.`);
    return;
  }
  g.education.dropout = e.programId;
  g.education.enrolled = null;
  say(g, `🚪 You dropped out of ${p.name}.`);
  adjust(g, { happiness: 3 });
}

export function gradeLabel(n: number): string {
  if (n >= 90) return 'A+';
  if (n >= 80) return 'A';
  if (n >= 70) return 'B';
  if (n >= 60) return 'C';
  if (n >= 45) return 'D';
  return 'F';
}

/** Yearly progression: auto-enroll in school stages, graduate, etc. */
export function educationYear(g: GameState): void {
  const age = playerAge(g);
  const ed = g.education;
  const smarts = player(g).stats.smarts;
  if (!g.crime.prison) {
    if (age === 5 && !ed.enrolled && !ed.completed.includes('elementary')) {
      ed.enrolled = { programId: 'elementary', yearsLeft: 6, grades: int(45, 80) };
      say(g, `🏫 You started elementary school.`);
    }
  }
  for (const slot of ['enrolled', 'online'] as const) {
    const e = ed[slot];
    if (!e) continue;
    if (g.crime.prison && slot === 'enrolled') {
      say(g, `You were expelled from ${programById(e.programId)?.name} because you're in prison.`);
      ed.enrolled = null;
      continue;
    }
    const p = programById(e.programId)!;
    // Grades drift toward smarts.
    e.grades = clamp(Math.round(e.grades + (smarts - e.grades) * 0.2 + int(-6, 6)));
    adjust(g, { smarts: p.kind === 'school' ? int(1, 3) : int(1, 4) });
    e.yearsLeft -= 1;
    if (e.yearsLeft > 0) continue;
    if (e.grades < 35 && p.kind !== 'school' && chance(0.6)) {
      say(g, `❌ You failed to graduate from ${p.name} with ${gradeLabel(e.grades)} grades. You'll need another year.`);
      e.yearsLeft = 1;
      continue;
    }
    ed.completed.push(p.id);
    ed[slot] = null;
    say(g, `🎓 You graduated from ${p.name} with ${gradeLabel(e.grades)} grades!`);
    adjust(g, { happiness: 8 });
    if (p.id === 'elementary') {
      ed.enrolled = { programId: 'middle', yearsLeft: 3, grades: e.grades };
      say(g, `🏫 You started middle school.`);
    } else if (p.id === 'middle') {
      ed.enrolled = { programId: 'high', yearsLeft: 4, grades: e.grades };
      say(g, `🏫 You started high school.`);
    } else if (p.id === 'grad:phd') g.money += 20000;
  }
  // Student loan payments.
  if (ed.studentLoans > 0 && !ed.enrolled && age >= 18) {
    const pay = Math.min(ed.studentLoans, Math.max(1500, Math.round(ed.studentLoans * 0.08)));
    g.money -= pay;
    ed.studentLoans -= pay;
    if (ed.studentLoans === 0) say(g, `🎉 You paid off your student loans!`);
  }
}
