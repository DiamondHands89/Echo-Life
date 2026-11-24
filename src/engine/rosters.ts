// The people at your school and workplace: classmates and teachers,
// coworkers and bosses. Generated when you start a school stage or a job,
// so you can see who's there before you interact with anyone.

import { adjust, bump, clamp, diminish, fullName, isAlive, playerAge, say } from './core';
import { programById } from './education';
import { createPerson } from './family';
import { chance, int, shuffle } from './rng';
import type { GameState, Roster, RosterRole } from './types';

const SCHOOL_SUBJECTS = ['Math', 'English', 'Science', 'History', 'Art', 'Music', 'PE', 'Spanish', 'Computer Science', 'Geography'];
const COLLEGE_SUBJECTS = ['Statistics', 'Writing', 'Economics', 'Philosophy', 'Biology', 'Psychology', 'Calculus', 'Chemistry'];

export const TEACHING_ROLES: RosterRole[] = ['teacher', 'principal', 'professor', 'instructor'];

function make(g: GameState, age: number, role: RosterRole, subject?: string) {
  const p = createPerson(g, { birthYear: g.year - clamp(age, 4, 90), origin: 'met' });
  p.country = g.country;
  if (TEACHING_ROLES.includes(role)) p.occupation = role === 'principal' ? 'principal' : role === 'professor' ? 'professor' : role === 'instructor' ? 'instructor' : 'teacher';
  return { id: p.id, role, subject };
}

function buildSchool(g: GameState, programId: string, previous?: Roster): Roster {
  const prog = programById(programId);
  const age = playerAge(g);
  const kind = prog?.kind ?? 'school';
  const members: Roster['members'] = [];
  if (kind === 'school') {
    // Many classmates move up with you from the previous stage.
    const carried = (previous?.members ?? []).filter((m) => m.role === 'classmate' && g.people[m.id] && isAlive(g.people[m.id]))
      .filter((m) => g.relations[m.id]?.social === 'friend' || g.relations[m.id]?.social === 'bestfriend' || chance(0.5));
    members.push(...carried.slice(0, 6));
    while (members.length < 9) members.push(make(g, age + int(-1, 0), 'classmate'));
    for (const s of shuffle(SCHOOL_SUBJECTS).slice(0, 3)) members.push(make(g, int(25, 63), 'teacher', s));
    members.push(make(g, int(40, 64), 'principal'));
  } else {
    for (let i = 0; i < 8; i++) members.push(make(g, clamp(age + int(-2, 6), 18, 70), 'classmate'));
    if (kind === 'trade' || kind === 'online') for (let i = 0; i < 2; i++) members.push(make(g, int(30, 64), 'instructor'));
    else for (const s of shuffle(COLLEGE_SUBJECTS).slice(0, 3)) members.push(make(g, int(32, 70), 'professor', s));
  }
  return { key: programId, members };
}

function buildWork(g: GameState, jobId: string): Roster {
  const age = playerAge(g);
  const partTime = jobId.startsWith('pt:');
  const members: Roster['members'] = [];
  const n = partTime ? 4 : 6;
  for (let i = 0; i < n; i++) members.push(make(g, clamp(age + int(-6, 12), partTime ? 15 : 18, 67), 'coworker'));
  members.push(make(g, clamp(age + int(3, 15), 22, 66), 'manager'));
  if (!partTime) members.push(make(g, int(42, 66), 'executive'));
  return { key: jobId, members };
}

/** Keep the school/work rosters in sync with enrollment and employment. */
export function ensureRosters(g: GameState): void {
  if (!g.alive) return;
  const e = g.education.enrolled;
  if (!e) delete g.school;
  else if (g.school?.key !== e.programId) g.school = buildSchool(g, e.programId, g.school);
  const job = g.job;
  if (!job) delete g.work;
  else if (g.work?.key !== job.jobId) g.work = buildWork(g, job.jobId);
}

export function rosterEntry(g: GameState, id: string): Roster['members'][number] | undefined {
  return g.school?.members.find((m) => m.id === id) ?? g.work?.members.find((m) => m.id === id);
}

export function roleLabel(g: GameState, role: RosterRole, subject?: string): string {
  switch (role) {
    case 'classmate': return g.education.enrolled && programById(g.education.enrolled.programId)?.kind === 'school' ? 'Classmate' : 'Fellow student';
    case 'teacher': return `${subject ?? ''} Teacher`.trim();
    case 'principal': return 'Principal';
    case 'professor': return subject ? `Professor of ${subject}` : 'Professor';
    case 'instructor': return 'Instructor';
    case 'coworker': return 'Coworker';
    case 'manager': return g.job?.jobId.startsWith('pt:') ? 'Shift Manager' : 'Manager';
    case 'executive': return 'Director';
  }
}

export function rosterLabel(g: GameState, id: string): string | undefined {
  const m = rosterEntry(g, id);
  return m ? roleLabel(g, m.role, m.subject) : undefined;
}

export function isTeachingStaff(g: GameState, id: string): boolean {
  const m = rosterEntry(g, id);
  return !!m && TEACHING_ROLES.includes(m.role);
}

// ---------------------------------------------------------- interactions

export interface RosterInteraction {
  id: string;
  label: string;
  run: (g: GameState, id: string) => void;
}

const markMet = (g: GameState, id: string, context: string) => {
  const r = g.relations[id];
  if (r && !r.context) r.context = context;
  if (r && !r.social && !r.romance) r.social = 'acquaintance';
};

export function rosterInteractions(g: GameState, id: string): RosterInteraction[] {
  const m = rosterEntry(g, id);
  if (!m) return [];
  const p = g.people[id];
  const enrolled = g.education.enrolled;
  if (TEACHING_ROLES.includes(m.role)) {
    return [
      {
        id: 'extrahelp', label: 'Ask for extra help',
        run: (gg) => {
          markMet(gg, id, 'school');
          const k = diminish(gg, `help:${id}`, 2);
          if (!k || !gg.education.enrolled) return say(gg, `${p.first} doesn't have time for you right now.`);
          gg.education.enrolled.grades = clamp(gg.education.enrolled.grades + Math.round(int(4, 9) * k));
          adjust(gg, { smarts: 1 });
          bump(gg, id, 4);
          say(gg, `📘 ${p.first} stayed after class to help you. Your grades improved.`);
        },
      },
      {
        id: 'suckup', label: 'Get on their good side',
        run: (gg) => {
          markMet(gg, id, 'school');
          bump(gg, id, Math.round(6 * (diminish(gg, `suck:${id}`, 2) || 0.2)));
          if (chance(0.3) && gg.education.enrolled) gg.education.enrolled.grades = clamp(gg.education.enrolled.grades + 3);
          if (chance(0.2)) {
            adjust(gg, { happiness: -2 });
            say(gg, `🍎 You brought ${p.first} an apple. Classmates are calling you a teacher's pet.`);
          } else say(gg, `🍎 You made a good impression on ${p.first}.`);
        },
      },
    ];
  }
  if (m.role === 'classmate' && enrolled) {
    return [{
      id: 'studytogether', label: 'Study together',
      run: (gg) => {
        markMet(gg, id, 'school');
        const k = diminish(gg, `studyw:${id}`, 2);
        if (!k || !gg.education.enrolled) return say(gg, `${p.first} already has study plans.`);
        gg.education.enrolled.grades = clamp(gg.education.enrolled.grades + Math.round(int(2, 6) * k));
        bump(gg, id, 6);
        say(gg, `📚 You and ${p.first} studied together.`);
      },
    }];
  }
  if (m.role === 'coworker' && g.job) {
    return [
      {
        id: 'collab', label: 'Collaborate on a project',
        run: (gg) => {
          markMet(gg, id, 'work');
          const k = diminish(gg, `collab:${id}`, 2);
          if (!gg.job || !k) return say(gg, `${p.first} is swamped right now.`);
          gg.job.performance = clamp(gg.job.performance + Math.round(int(3, 8) * k));
          bump(gg, id, 5);
          say(gg, `🤝 You and ${p.first} nailed a project together.`);
        },
      },
      {
        id: 'gossip', label: 'Gossip about the boss',
        run: (gg) => {
          markMet(gg, id, 'work');
          bump(gg, id, 7);
          const boss = gg.work?.members.find((x) => x.role === 'manager');
          if (boss && chance(0.2)) {
            bump(gg, boss.id, -12);
            say(gg, `😬 Your manager ${gg.people[boss.id]?.first} overheard you gossiping with ${p.first}.`);
          } else say(gg, `☕ You and ${p.first} traded office gossip.`);
        },
      },
    ];
  }
  if ((m.role === 'manager' || m.role === 'executive') && g.job) {
    return [{
      id: 'impress', label: 'Impress your boss',
      run: (gg) => {
        markMet(gg, id, 'work');
        const k = diminish(gg, `impress:${id}`, 2);
        if (!gg.job || !k) return say(gg, `${p.first} has seen enough of your hustle this year.`);
        gg.job.performance = clamp(gg.job.performance + Math.round(int(4, 10) * k));
        bump(gg, id, 5);
        say(gg, `📊 You impressed ${p.first} with your work.`);
      },
    }];
  }
  return [];
}

/** Closeness to your manager nudges promotion odds. */
export function bossFavor(g: GameState): number {
  const boss = g.work?.members.find((m) => m.role === 'manager');
  const c = boss ? g.relations[boss.id]?.closeness : undefined;
  return c === undefined ? 0 : (c - 50) / 250;
}

export function rosterPeople(g: GameState, which: 'school' | 'work') {
  const r = which === 'school' ? g.school : g.work;
  return (r?.members ?? []).filter((m) => g.people[m.id] && isAlive(g.people[m.id])).map((m) => ({ ...m, person: g.people[m.id], name: fullName(g.people[m.id]) }));
}

