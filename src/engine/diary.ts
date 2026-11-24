// The life diary: every year gets an entry. When nothing notable happened,
// a short line fitting the player's situation records the quiet year.

import { ageOf, isAlive, playerAge, say } from './core';
import { jobTitle } from './careers';
import { programById } from './education';
import { relatives } from './events';
import { partners } from './relationships';
import { pick } from './rng';
import type { GameState } from './types';

function hasEntryThisYear(g: GameState): boolean {
  const e = g.log[g.log.length - 1];
  return !!e && e.year === g.year && e.lines.length > 0;
}

/** A context-aware line describing an uneventful year. */
export function quietYearLine(g: GameState): string {
  const age = playerAge(g);
  const where = g.city ? ` in ${g.city}` : '';
  const elders = relatives(g, (f) => f.group === 'grandparents' || f.group === 'parents');
  const elder = elders.length ? pick(elders) : undefined;
  const cousins = relatives(g, (f, p) => /Cousin|Brother|Sister|Sibling/.test(f.label) && Math.abs(ageOf(g, p) - age) <= 5);
  const cousin = cousins.length ? pick(cousins) : undefined;
  const partner = partners(g)[0];
  const kids = relatives(g, (f, p) => /^(Son|Daughter|Child)$/.test(f.label) && ageOf(g, p) < 18);
  const grandkids = relatives(g, (f) => /Grand(son|daughter|child)/.test(f.label));
  const program = g.education.enrolled ? programById(g.education.enrolled.programId)?.name : undefined;
  const job = jobTitle(g);

  const options: string[] = [];
  if (g.crime.prison) {
    options.push('Another long year behind bars. You counted the days.', 'Prison routine: meals, yard time, lights out. Repeat.', 'You kept your head down and waited out another year inside.');
    return `📔 ${pick(options)}`;
  }
  if (age <= 1) options.push('A year of naps, milk and discovering your own feet.', `You spent the year being passed from one relative's arms to the next.`);
  else if (age <= 4) {
    options.push('You spent the year playing pretend and asking "why?" about everything.', 'A quiet year of crayons, cartoons and scraped knees.');
    if (elder) options.push(`Your ${elder.f.label.toLowerCase()} ${elder.p.first} read you a bedtime story almost every night.`);
  } else if (age <= 12) {
    options.push(`School, homework and recess filled the year${where}.`, 'A quiet year. You rode your bike until the streetlights came on.');
    if (cousin) options.push(`You spent most weekends running around with your ${cousin.f.label.toLowerCase()} ${cousin.p.first}.`);
    if (elder) options.push(`You spent the summer at your ${elder.f.label.toLowerCase()} ${elder.p.first}'s place.`);
  } else if (age <= 17) {
    options.push('A quiet year of classes, group chats and figuring yourself out.', 'Nothing dramatic happened. You grew two inches and got a little moodier.');
    if (cousin) options.push(`You and your ${cousin.f.label.toLowerCase()} ${cousin.p.first} stayed up late talking about the future.`);
  } else {
    if (program) options.push(`Lectures, deadlines and late nights at ${program} filled the year.`);
    if (job) options.push(`Work as a ${job} kept you busy. The days blurred together.`, `Another steady year as a ${job}.`);
    if (g.military) options.push('Drills, inspections and long days in uniform filled the year.');
    if (g.politics.office) options.push('Committee meetings and constituent calls filled the year.');
    if (!job && !program && !g.retired && age < 65) options.push('You spent the year figuring out what comes next.', 'A slow year. You took stock of your life.');
    if (g.retired) options.push('Retirement suited you: slow mornings and long walks.', 'You filled your retirement with crosswords, gardening and phone calls with family.');
    if (partner) options.push(`You and ${partner.first} settled into a comfortable routine${where}.`);
    if (kids.length) options.push(`Raising ${kids.length === 1 ? kids[0].p.first : 'the kids'} took up most of your time and energy.`);
    if (grandkids.length && age >= 55) options.push(`You spent as much time as you could with the grandkids.`);
    if (age >= 75) options.push('You spent the year telling old stories to anyone who would listen.', 'A gentle, quiet year. You were grateful for every day.');
    if (!options.length) options.push(`A quiet year${where}.`);
  }
  return `📔 ${pick(options)}`;
}

/** Make sure the year has a diary entry, even if nothing else happened. */
export function diaryYear(g: GameState): void {
  if (!g.alive || !isAlive(g.people[g.playerId])) return;
  if (hasEntryThisYear(g) || g.pending.length) return;
  say(g, quietYearLine(g));
}
