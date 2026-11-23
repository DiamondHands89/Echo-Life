import { adjust, clamp, diminish, fullName, money, playerAge, player, relation, say } from './core';
import { meetsRequires, programById } from './education';
import { createPerson } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, pick, random, shuffle } from './rng';
import type { GameState } from './types';

export interface JobDef {
  id: string;
  title: string;
  field: string;
  levels: string[];
  salary: number;
  requires?: string[];
  minSmarts?: number;
  minLooks?: number;
  minHealth?: number;
  minAge?: number;
  maxAge?: number;
  skill?: { hobby: string; min: number };
  partTime?: boolean;
  fame?: number;
  noRecord?: boolean;
}

const L = (...x: string[]) => x;

export const JOBS: JobDef[] = [
  // Part-time (teens & students)
  { id: 'pt:fastfood', title: 'Fast Food Crew', field: 'Part-time', levels: L('Crew Member', 'Shift Lead'), salary: 9000, partTime: true, minAge: 14 },
  { id: 'pt:cashier', title: 'Grocery Cashier', field: 'Part-time', levels: L('Cashier', 'Head Cashier'), salary: 9500, partTime: true, minAge: 15 },
  { id: 'pt:lifeguard', title: 'Lifeguard', field: 'Part-time', levels: L('Lifeguard', 'Head Lifeguard'), salary: 10000, partTime: true, minAge: 15, minHealth: 55 },
  { id: 'pt:babysitter', title: 'Babysitter', field: 'Part-time', levels: L('Babysitter'), salary: 6000, partTime: true, minAge: 13 },
  { id: 'pt:barista', title: 'Barista', field: 'Part-time', levels: L('Barista', 'Senior Barista'), salary: 10500, partTime: true, minAge: 16 },
  { id: 'pt:tutor', title: 'Tutor', field: 'Part-time', levels: L('Tutor', 'Lead Tutor'), salary: 11000, partTime: true, minAge: 16, minSmarts: 65 },
  { id: 'pt:rideshare', title: 'Rideshare Driver', field: 'Part-time', levels: L('Driver'), salary: 14000, partTime: true, minAge: 21 },
  // Entry level
  { id: 'janitor', title: 'Janitor', field: 'Services', levels: L('Janitor', 'Head Custodian', 'Facilities Manager'), salary: 26000 },
  { id: 'retail', title: 'Retail Associate', field: 'Retail', levels: L('Sales Associate', 'Key Holder', 'Assistant Manager', 'Store Manager', 'District Manager'), salary: 27000 },
  { id: 'warehouse', title: 'Warehouse Worker', field: 'Logistics', levels: L('Picker', 'Forklift Operator', 'Shift Supervisor', 'Warehouse Manager'), salary: 31000, minHealth: 40 },
  { id: 'delivery', title: 'Delivery Driver', field: 'Logistics', levels: L('Driver', 'Senior Driver', 'Route Manager'), salary: 33000 },
  { id: 'truck', title: 'Truck Driver', field: 'Logistics', levels: L('Driver', 'Owner-Operator', 'Fleet Manager'), salary: 52000, requires: ['cert:cdl'] },
  { id: 'reception', title: 'Receptionist', field: 'Office', levels: L('Receptionist', 'Office Coordinator', 'Office Manager'), salary: 32000, requires: ['high', 'ged'] },
  { id: 'teller', title: 'Bank Teller', field: 'Finance', levels: L('Teller', 'Head Teller', 'Branch Manager'), salary: 34000, requires: ['high', 'ged'] },
  { id: 'soldier', title: 'Soldier', field: 'Military', levels: L('Private', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'General'), salary: 30000, minHealth: 60, maxAge: 40, noRecord: true },
  { id: 'police', title: 'Police Officer', field: 'Public Safety', levels: L('Officer', 'Detective', 'Sergeant', 'Lieutenant', 'Captain', 'Chief'), salary: 52000, requires: ['high', 'ged'], minHealth: 55, noRecord: true },
  { id: 'firefighter', title: 'Firefighter', field: 'Public Safety', levels: L('Firefighter', 'Engineer', 'Captain', 'Battalion Chief', 'Fire Chief'), salary: 50000, requires: ['high', 'ged'], minHealth: 65, noRecord: true },
  // Trades
  { id: 'electrician', title: 'Electrician', field: 'Trades', levels: L('Apprentice', 'Journeyman', 'Master Electrician', 'Contractor'), salary: 48000, requires: ['trade:electrician'] },
  { id: 'plumber', title: 'Plumber', field: 'Trades', levels: L('Apprentice', 'Journeyman', 'Master Plumber', 'Contractor'), salary: 47000, requires: ['trade:plumbing'] },
  { id: 'welder', title: 'Welder', field: 'Trades', levels: L('Welder', 'Certified Welder', 'Welding Supervisor'), salary: 45000, requires: ['trade:welding'] },
  { id: 'hvac', title: 'HVAC Technician', field: 'Trades', levels: L('Technician', 'Senior Technician', 'Service Manager'), salary: 46000, requires: ['trade:hvac'] },
  { id: 'stylist', title: 'Hairstylist', field: 'Beauty', levels: L('Junior Stylist', 'Stylist', 'Senior Stylist', 'Salon Owner'), salary: 30000, requires: ['trade:cosmetology'] },
  { id: 'chef', title: 'Chef', field: 'Culinary', levels: L('Line Cook', 'Sous Chef', 'Head Chef', 'Executive Chef'), salary: 34000, requires: ['trade:culinary'] },
  { id: 'mechanic', title: 'Auto Mechanic', field: 'Trades', levels: L('Lube Tech', 'Mechanic', 'Master Mechanic', 'Shop Foreman'), salary: 40000, requires: ['trade:automotive'] },
  { id: 'carpenter', title: 'Carpenter', field: 'Trades', levels: L('Apprentice', 'Carpenter', 'Foreman', 'Contractor'), salary: 42000, requires: ['trade:carpentry'] },
  { id: 'hygienist', title: 'Dental Hygienist', field: 'Healthcare', levels: L('Hygienist', 'Senior Hygienist'), salary: 70000, requires: ['trade:dental'] },
  { id: 'aircraft', title: 'Aircraft Mechanic', field: 'Aviation', levels: L('Mechanic', 'Lead Mechanic', 'Maintenance Director'), salary: 60000, requires: ['trade:aviation'] },
  // Certifications
  { id: 'itsupport', title: 'IT Support Specialist', field: 'Technology', levels: L('Help Desk', 'IT Specialist', 'Systems Administrator', 'IT Manager'), salary: 45000, requires: ['cert:it', 'cert:cyber', 'uni:cs', 'cc:cs'] },
  { id: 'security', title: 'Security Analyst', field: 'Technology', levels: L('Analyst', 'Senior Analyst', 'Security Architect', 'CISO'), salary: 75000, requires: ['cert:cyber', 'uni:cs'], noRecord: true },
  { id: 'marketer', title: 'Marketing Specialist', field: 'Marketing', levels: L('Coordinator', 'Specialist', 'Marketing Manager', 'Marketing Director', 'CMO'), salary: 48000, requires: ['cert:marketing', 'uni:business', 'uni:communications'] },
  { id: 'pm', title: 'Project Manager', field: 'Business', levels: L('Project Coordinator', 'Project Manager', 'Senior PM', 'Program Director'), salary: 65000, requires: ['cert:pm', 'grad:mba'] },
  { id: 'analyst', title: 'Data Analyst', field: 'Technology', levels: L('Junior Analyst', 'Data Analyst', 'Senior Analyst', 'Analytics Manager'), salary: 60000, requires: ['cert:data', 'uni:economics', 'uni:cs', 'uni:engineering'] },
  { id: 'trainer', title: 'Personal Trainer', field: 'Fitness', levels: L('Trainer', 'Senior Trainer', 'Head Coach'), salary: 36000, requires: ['cert:trainer', 'uni:kinesiology'], minHealth: 60 },
  { id: 'realtor', title: 'Real Estate Agent', field: 'Real Estate', levels: L('Agent', 'Senior Agent', 'Broker'), salary: 45000, requires: ['cert:realestate'] },
  { id: 'cna', title: 'Nursing Assistant', field: 'Healthcare', levels: L('CNA', 'Senior CNA'), salary: 33000, requires: ['cert:cna'] },
  { id: 'paralegal', title: 'Paralegal', field: 'Legal', levels: L('Paralegal', 'Senior Paralegal'), salary: 50000, requires: ['cert:paralegal'] },
  { id: 'ux', title: 'UX Designer', field: 'Technology', levels: L('Junior Designer', 'UX Designer', 'Senior Designer', 'Design Director'), salary: 68000, requires: ['cert:ux', 'uni:arts'] },
  // Degree careers
  { id: 'dev', title: 'Software Developer', field: 'Technology', levels: L('Junior Developer', 'Developer', 'Senior Developer', 'Staff Engineer', 'CTO'), salary: 82000, requires: ['uni:cs', 'cert:bootcamp', 'cc:cs'], minSmarts: 55 },
  { id: 'nurse', title: 'Registered Nurse', field: 'Healthcare', levels: L('Nurse', 'Charge Nurse', 'Nurse Manager', 'Director of Nursing'), salary: 72000, requires: ['uni:nursing'] },
  { id: 'teacher', title: 'Teacher', field: 'Education', levels: L('Teacher', 'Department Head', 'Vice Principal', 'Principal'), salary: 46000, requires: ['uni:education', 'uni:english', 'uni:biology'], noRecord: true },
  { id: 'accountant', title: 'Accountant', field: 'Finance', levels: L('Staff Accountant', 'Senior Accountant', 'Controller', 'CFO'), salary: 58000, requires: ['uni:business', 'uni:economics'] },
  { id: 'engineer', title: 'Engineer', field: 'Engineering', levels: L('Engineer I', 'Engineer II', 'Senior Engineer', 'Principal Engineer', 'VP Engineering'), salary: 78000, requires: ['uni:engineering'] },
  { id: 'journalist', title: 'Journalist', field: 'Media', levels: L('Reporter', 'Correspondent', 'Senior Editor', 'Editor-in-Chief'), salary: 42000, requires: ['uni:english', 'uni:communications', 'uni:polisci'], fame: 1 },
  { id: 'designer', title: 'Graphic Designer', field: 'Arts', levels: L('Junior Designer', 'Designer', 'Art Director', 'Creative Director'), salary: 44000, requires: ['uni:arts', 'cert:ux'] },
  { id: 'psych', title: 'Counselor', field: 'Healthcare', levels: L('Counselor', 'Senior Counselor', 'Clinical Director'), salary: 52000, requires: ['uni:psychology'] },
  { id: 'detective', title: 'Detective', field: 'Public Safety', levels: L('Detective', 'Senior Detective', 'Lieutenant'), salary: 65000, requires: ['uni:criminal'], noRecord: true },
  { id: 'banker', title: 'Investment Banker', field: 'Finance', levels: L('Analyst', 'Associate', 'Vice President', 'Managing Director'), salary: 110000, requires: ['uni:economics', 'uni:business', 'grad:mba'], minSmarts: 70 },
  { id: 'aide', title: 'Political Aide', field: 'Politics', levels: L('Staffer', 'Aide', 'Chief of Staff', 'City Council Member', 'Mayor'), salary: 45000, requires: ['uni:polisci', 'uni:communications'], fame: 2, noRecord: true },
  // Graduate careers
  { id: 'lawyer', title: 'Lawyer', field: 'Legal', levels: L('Associate', 'Senior Associate', 'Partner', 'Managing Partner', 'Judge'), salary: 95000, requires: ['grad:law'], noRecord: true },
  { id: 'doctor', title: 'Doctor', field: 'Healthcare', levels: L('Resident', 'Attending Physician', 'Specialist', 'Chief of Medicine'), salary: 65000, requires: ['grad:med'] },
  { id: 'pharmacist', title: 'Pharmacist', field: 'Healthcare', levels: L('Pharmacist', 'Lead Pharmacist', 'Pharmacy Director'), salary: 120000, requires: ['grad:pharm'] },
  { id: 'vet', title: 'Veterinarian', field: 'Healthcare', levels: L('Associate Vet', 'Senior Vet', 'Clinic Owner'), salary: 95000, requires: ['grad:vet'] },
  { id: 'professor', title: 'Professor', field: 'Academia', levels: L('Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor', 'Dean'), salary: 70000, requires: ['grad:phd'] },
  { id: 'scientist', title: 'Research Scientist', field: 'Science', levels: L('Researcher', 'Scientist', 'Senior Scientist', 'Lab Director'), salary: 85000, requires: ['grad:phd', 'grad:masters'] },
  { id: 'exec', title: 'Corporate Executive', field: 'Business', levels: L('Manager', 'Director', 'Vice President', 'COO', 'CEO'), salary: 120000, requires: ['grad:mba'], minSmarts: 60 },
  // Talent-based
  { id: 'actor', title: 'Actor', field: 'Entertainment', levels: L('Extra', 'Bit Part Actor', 'Supporting Actor', 'Lead Actor', 'Movie Star'), salary: 20000, minLooks: 60, fame: 4, requires: ['uni:film', 'high', 'ged'] },
  { id: 'musician', title: 'Musician', field: 'Entertainment', levels: L('Busker', 'Session Musician', 'Touring Musician', 'Recording Artist', 'Superstar'), salary: 15000, skill: { hobby: 'guitar|piano|singing', min: 50 }, fame: 4 },
  { id: 'model', title: 'Model', field: 'Entertainment', levels: L('Catalog Model', 'Runway Model', 'Supermodel'), salary: 30000, minLooks: 80, fame: 3, maxAge: 40 },
  { id: 'writer', title: 'Author', field: 'Arts', levels: L('Freelance Writer', 'Published Author', 'Bestselling Author'), salary: 25000, skill: { hobby: 'writing', min: 45 }, fame: 2 },
];

export const jobById = (id: string) => JOBS.find((j) => j.id === id);

export function jobTitle(g: GameState): string | null {
  if (!g.job) return null;
  const j = jobById(g.job.jobId);
  return j ? j.levels[Math.min(g.job.level, j.levels.length - 1)] + (j.levels.length > 1 ? ` (${j.title})` : '') : null;
}

function skillOk(g: GameState, s?: JobDef['skill']): boolean {
  if (!s) return true;
  return s.hobby.split('|').some((h) => (g.hobbies[h] ?? 0) >= s.min);
}

export function jobEligibility(g: GameState, j: JobDef): string | null {
  const age = playerAge(g);
  const st = player(g).stats;
  if (age < (j.minAge ?? 18)) return `Must be ${j.minAge ?? 18}+`;
  if (j.maxAge && age > j.maxAge) return `Must be under ${j.maxAge}`;
  if (!meetsRequires(g, j.requires)) {
    const names = (j.requires ?? []).map((r) => (r === 'high' ? 'High School' : r === 'ged' ? 'GED' : programById(r)?.name ?? r));
    return `Requires: ${names.slice(0, 3).join(' / ')}`;
  }
  if (j.minSmarts && st.smarts < j.minSmarts) return `Needs ${j.minSmarts}+ smarts`;
  if (j.minLooks && st.looks < j.minLooks) return `Needs ${j.minLooks}+ looks`;
  if (j.minHealth && st.health < j.minHealth) return `Needs ${j.minHealth}+ health`;
  if (!skillOk(g, j.skill)) return `Needs ${j.skill!.hobby.replace(/\|/g, '/')} skill ${j.skill!.min}+`;
  if (j.noRecord && g.crime.record.length) return 'No criminal record allowed';
  if (g.job?.jobId === j.id) return 'Current job';
  return null;
}

/** A rotating set of open positions for this year. */
export function jobListings(g: GameState): JobDef[] {
  const eligible = JOBS.filter((j) => !jobEligibility(g, j));
  const others = JOBS.filter((j) => jobEligibility(g, j) && j.id !== g.job?.jobId);
  const n = Math.min(eligible.length, 8 + Math.floor(eligible.length / 3));
  return [...shuffle(eligible).slice(0, n), ...others];
}

const QUESTIONS: { q: string; a: string[] }[] = [
  { q: 'Why do you want this job?', a: ['I love what this company does.', 'I need the money.', "Honestly, I'm not sure."] },
  { q: 'What is your greatest weakness?', a: ['I care too much.', "I'm working on delegating more.", 'Mornings. And people.'] },
  { q: 'Where do you see yourself in five years?', a: ['Leading a team here.', 'In your chair.', 'On a beach somewhere.'] },
  { q: 'Tell me about a time you handled conflict.', a: ['I listened first, then found a compromise.', 'I won the argument.', 'I avoid conflict entirely.'] },
  { q: 'Why should we hire you over other candidates?', a: ['My experience fits this role perfectly.', "I'm the best. Period.", "You probably shouldn't."] },
];

export function applyForJob(g: GameState, jobId: string): void {
  const j = jobById(jobId);
  if (!j) return;
  const why = jobEligibility(g, j);
  if (why) {
    say(g, `You aren't qualified to be a ${j.title}: ${why}.`);
    return;
  }
  if (j.partTime) {
    hire(g, j, chance(0.75));
    return;
  }
  const q = pick(QUESTIONS);
  const order = shuffle([0, 1, 2]);
  ask(g, 'job.interview', `Interview: ${j.title}`, `The hiring manager leans forward: "${q.q}"`, order.map((i) => q.a[i]), { jobId, order });
}

defineHandler('job.interview', (g, choice, ctx) => {
  const j = jobById(ctx.jobId as string)!;
  const answer = (ctx.order as number[])[choice]; // 0 is best
  const st = player(g).stats;
  let p = 0.35 + (st.smarts - 50) / 200 + (st.looks - 50) / 300 + (answer === 0 ? 0.3 : answer === 1 ? 0.05 : -0.25);
  if (g.crime.record.length) p -= 0.15;
  hire(g, j, chance(clamp(p, 0.05, 0.95)));
});

function hire(g: GameState, j: JobDef, ok: boolean): void {
  if (!ok) {
    say(g, `📭 You weren't offered the ${j.title} job.`);
    adjust(g, { happiness: -3 });
    return;
  }
  if (g.job) say(g, `You quit your job as ${jobTitle(g)}.`);
  g.job = { jobId: j.id, level: 0, performance: 55, yearsInRole: 0, salary: j.salary, yearsTotal: 0 };
  g.retired = false;
  say(g, `💼 You were hired as a ${j.levels[0]}${j.levels[0] !== j.title ? ` (${j.title})` : ''} — ${money(j.salary)}/yr.`);
  adjust(g, { happiness: 6 });
}

export function workHarder(g: GameState): void {
  if (!g.job) return;
  const k = diminish(g, 'workHard', 3);
  if (!k) {
    say(g, `You're already exhausted from work.`);
    adjust(g, { health: -2, happiness: -3 });
    return;
  }
  g.job.performance = clamp(g.job.performance + Math.round(int(6, 14) * k));
  adjust(g, { happiness: -2, health: -1 });
  say(g, `💪 You worked harder at your job.`);
}

export function askPromotion(g: GameState): void {
  const job = g.job;
  if (!job) return;
  const j = jobById(job.jobId)!;
  if (job.level >= j.levels.length - 1) {
    say(g, `You're already at the top as ${j.levels[job.level]}.`);
    return;
  }
  if (diminish(g, 'promo', 1) === 0) {
    say(g, `Your boss told you to stop asking so often.`);
    job.performance = clamp(job.performance - 5);
    return;
  }
  const p = (job.performance - 40) / 60 + Math.min(job.yearsInRole, 4) * 0.08;
  if (job.yearsInRole >= 1 && chance(clamp(p, 0, 0.9))) promote(g);
  else {
    say(g, `🙅 Your request for a promotion was denied.`);
    job.performance = clamp(job.performance - 3);
    adjust(g, { happiness: -3 });
  }
}

function promote(g: GameState): void {
  const job = g.job!;
  const j = jobById(job.jobId)!;
  job.level++;
  job.yearsInRole = 0;
  job.salary = Math.round(job.salary * (1.18 + random() * 0.15));
  say(g, `📈 You were promoted to ${j.levels[job.level]}! New salary: ${money(job.salary)}.`);
  adjust(g, { happiness: 10 });
}

export function askRaise(g: GameState): void {
  const job = g.job;
  if (!job) return;
  if (diminish(g, 'raise', 1) === 0) {
    say(g, `You already asked for a raise this year.`);
    return;
  }
  if (chance(clamp((job.performance - 35) / 80, 0.05, 0.8))) {
    const amt = Math.round(job.salary * (0.04 + random() * 0.08));
    job.salary += amt;
    say(g, `💵 You got a raise of ${money(amt)}.`);
    adjust(g, { happiness: 5 });
  } else if (job.performance < 30 && chance(0.25)) {
    fire(g, 'after a tense conversation about a raise');
  } else {
    say(g, `Your boss said no to a raise.`);
    adjust(g, { happiness: -2 });
  }
}

export function meetCoworker(g: GameState): void {
  if (!g.job) return;
  if (diminish(g, 'coworker', 2) === 0) {
    say(g, `You've already socialized plenty at work this year.`);
    return;
  }
  const age = playerAge(g);
  const p = createPerson(g, { birthYear: g.year - clamp(age + int(-8, 8), 18, 70), origin: 'met' });
  const r = relation(g, p.id);
  r.social = 'acquaintance';
  r.context = 'work';
  r.closeness = int(30, 60);
  say(g, `🤝 You got to know your coworker ${fullName(p)}.`);
  if (g.job) g.job.performance = clamp(g.job.performance + 2);
}

export function quitJob(g: GameState): void {
  if (!g.job) return;
  say(g, `👋 You quit your job as ${jobTitle(g)}.`);
  g.job = null;
}

export function retire(g: GameState): void {
  if (!g.job || playerAge(g) < 55) return;
  const j = jobById(g.job.jobId)!;
  g.pension = j.partTime ? 0 : Math.round(g.job.salary * Math.min(0.6, 0.2 + g.job.yearsTotal * 0.012));
  say(g, `🏖️ You retired from your job as ${jobTitle(g)}.${g.pension ? ` Pension: ${money(g.pension)}/yr.` : ''}`);
  g.job = null;
  g.retired = true;
  adjust(g, { happiness: 10 });
}

function fire(g: GameState, why: string): void {
  say(g, `🔥 You were fired ${why}.`);
  g.job = null;
  adjust(g, { happiness: -12 });
}

export function careerYear(g: GameState): number {
  let income = 0;
  if (g.job) {
    const job = g.job;
    const j = jobById(job.jobId)!;
    if (g.crime.prison) {
      fire(g, 'because you are in prison');
      return 0;
    }
    income = job.salary;
    job.yearsInRole++;
    job.yearsTotal++;
    job.performance = clamp(job.performance + int(-6, 4) + (player(g).stats.happiness > 60 ? 1 : -1));
    if (j.fame) g.fame.fame = clamp(g.fame.fame + j.fame * (job.level + 1) * 0.5);
    if (job.performance >= 85 && job.yearsInRole >= 2 && job.level < j.levels.length - 1 && chance(0.4)) promote(g);
    else if (job.performance < 15 && chance(0.5)) fire(g, 'for poor performance');
    else if (chance(0.015)) fire(g, 'in a round of layoffs');
    if (g.job && !j.partTime && chance(0.12)) {
      const bonus = Math.round(job.salary * (0.03 + random() * 0.1));
      income += bonus;
      say(g, `🎁 You received a ${money(bonus)} work bonus.`);
    }
  }
  if (g.retired && g.pension) income += g.pension;
  return income;
}
