// Moral dilemmas: choices without a clean right answer, across every stage
// of life. Some choices have consequences that surface years later.

import { adjust, ageOf, bump, clamp, isAlive, money, playerAge, say, spend } from './core';
import { arrest } from './crime';
import { registerEvents, relatives, type LifeEvent } from './events';
import { createPerson } from './family';
import type { Ctx } from './prompts';
import { partners } from './relationships';
import { chance, int, pick } from './rng';
import type { GameState, Person } from './types';

// ---------------------------------------------------------- consequences

type Consequence = (g: GameState, ctx: Ctx) => void;
const CONSEQUENCES = new Map<string, Consequence>();

function consequence(id: string, fn: Consequence): string {
  CONSEQUENCES.set(id, fn);
  return id;
}

/** Schedule a consequence `years` from now. */
export function later(g: GameState, years: number, id: string, ctx: Ctx = {}): void {
  (g.consequences ??= []).push({ year: g.year + years, id, ctx });
}

/** Resolve consequences that have come due. Called once per year. */
export function consequencesYear(g: GameState): void {
  const due = (g.consequences ?? []).filter((c) => c.year <= g.year);
  if (!due.length) return;
  g.consequences = (g.consequences ?? []).filter((c) => c.year > g.year);
  for (const c of due) CONSEQUENCES.get(c.id)?.(g, c.ctx);
}

// ---------------------------------------------------------------- helpers

const karma = (g: GameState, d: number) => (g.karma = clamp(g.karma + d));
const P = (g: GameState, ctx: Ctx, key = 'id') => g.people[ctx[key] as string] as Person | undefined;
const alive = (p?: Person) => !!p && isAlive(p);
const first = (p?: Person) => p?.first ?? 'they';
const lc = (s: string) => s.toLowerCase();

function someone(g: GameState, minAge = 18, maxAge = 80): Person {
  const age = clamp(playerAge(g) + int(-5, 5), minAge, maxAge);
  return createPerson(g, { birthYear: g.year - age, origin: 'met' });
}

/** Pick a living relative matching a label pattern. */
function kin(g: GameState, re: RegExp, test: (p: Person) => boolean = () => true) {
  const list = relatives(g, (f, p) => re.test(f.label) && test(p));
  return list.length ? pick(list) : undefined;
}

/** Dilemmas default to a 6-year cooldown and weight 3. */
const D = (e: Omit<LifeEvent, 'weight'> & { weight?: number }): LifeEvent => ({ cooldown: 6, ...e, weight: e.weight ?? 3 });

// ------------------------------------------------------------- dilemmas

const DILEMMAS: LifeEvent[] = [
  // ---------------------------------------------------------- childhood
  D({
    id: 'dl_broken_vase', minAge: 4, maxAge: 10, once: true,
    build: (g) => {
      const elder = kin(g, /^Grand(mother|father|parent)$/);
      const kid = kin(g, /Cousin|Brother|Sister|Sibling/, (p) => Math.abs(ageOf(g, p) - playerAge(g)) <= 4);
      if (!elder || !kid) return null;
      return {
        title: 'The broken vase',
        body: `You knocked over your ${lc(elder.f.label)} ${elder.p.first}'s favorite vase. Your ${lc(kid.f.label)} ${kid.p.first} is standing right next to the pieces.`,
        choices: ['Confess', `Let ${kid.p.first} take the blame`, 'Blame the cat'],
        ctx: { elder: elder.p.id, kid: kid.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const elder = P(g, ctx, 'elder');
      const kid = P(g, ctx, 'kid');
      if (c === 0) {
        if (elder) bump(g, elder.id, 6);
        karma(g, 4);
        say(g, `🏺 You confessed. ${first(elder)} hugged you and said honesty matters more than a vase.`);
      } else if (c === 1) {
        if (kid) bump(g, kid.id, -15);
        karma(g, -6);
        say(g, `🏺 ${first(kid)} got punished for the vase you broke.`);
        if (chance(0.5)) later(g, int(2, 5), 'c_vase_truth', ctx);
      } else {
        karma(g, -2);
        say(g, `🐈 The cat took the blame. It didn't seem to mind.`);
      }
    },
  }),
  D({
    id: 'dl_new_kid', minAge: 6, maxAge: 14,
    build: (g) => g.education.enrolled ? {
      title: 'The new kid',
      body: 'A new kid is eating lunch alone. The popular kids at your table make it clear they think the new kid is weird.',
      choices: ['Go sit with the new kid', 'Stay where you are', 'Laugh along with the popular kids'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        const p = someone(g, 5, 18);
        const r = g.relations[p.id] ?? (g.relations[p.id] = { closeness: 60, metYear: g.year });
        r.social = 'friend';
        r.context = 'school';
        karma(g, 5);
        adjust(g, { happiness: 3 });
        say(g, `🥪 You sat with ${p.first}, the new kid. You've got a new friend.`);
      } else if (c === 1) say(g, `You stayed at your table. The new kid kept eating alone.`);
      else {
        karma(g, -6);
        adjust(g, { happiness: 1 });
        say(g, `😬 You laughed along. It felt good for a second, then it didn't.`);
      }
    },
  }),
  D({
    id: 'dl_copy_homework', minAge: 8, maxAge: 17,
    build: (g) => g.education.enrolled ? {
      title: 'Copy my homework?',
      body: 'Your best friend begs to copy your homework. They forgot it again, and the teacher said one more miss means detention.',
      choices: ['Let them copy', 'Help them do it quickly instead', 'Say no'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, -2);
        if (chance(0.3) && g.education.enrolled) {
          g.education.enrolled.grades = clamp(g.education.enrolled.grades - 10);
          say(g, `📝 The teacher noticed the identical answers. You both got zeros.`);
        } else say(g, `📝 Your friend copied your homework. They owe you one.`);
      } else if (c === 1) {
        karma(g, 3);
        adjust(g, { smarts: 1 });
        say(g, `📝 You talked your friend through the homework at lunch.`);
      } else say(g, `📝 You said no. Your friend sulked through detention.`);
    },
  }),
  D({
    id: 'dl_purse_thief', minAge: 8, maxAge: 18, once: true,
    build: (g) => {
      const elder = kin(g, /^Grand(mother|father|parent)$/);
      const thief = kin(g, /^(Uncle|Aunt|Parent's sibling)|Cousin/, (p) => ageOf(g, p) >= 18);
      if (!elder || !thief) return null;
      return {
        title: 'Caught in the act',
        body: `You see your ${lc(thief.f.label)} ${thief.p.first} quietly taking cash from your ${lc(elder.f.label)} ${elder.p.first}'s purse.`,
        choices: [`Tell ${elder.p.first}`, `Confront ${thief.p.first}`, 'Pretend you saw nothing'],
        ctx: { elder: elder.p.id, thief: thief.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const elder = P(g, ctx, 'elder');
      const thief = P(g, ctx, 'thief');
      if (c === 0) {
        if (elder) bump(g, elder.id, 10);
        if (thief) bump(g, thief.id, -20);
        karma(g, 4);
        say(g, `👛 You told ${first(elder)}. There was a family blow-up, and ${first(thief)} hasn't forgiven you.`);
      } else if (c === 1) {
        if (thief) bump(g, thief.id, chance(0.5) ? 8 : -10);
        karma(g, 3);
        say(g, `👛 You confronted ${first(thief)}, who put the money back and begged you not to tell.`);
      } else {
        say(g, `👛 You kept quiet about the missing money.`);
        if (chance(0.4)) later(g, int(1, 4), 'c_knew_theft', ctx);
      }
    },
  }),
  D({
    id: 'dl_playground_money', minAge: 6, maxAge: 13,
    build: () => ({
      title: 'Money on the playground',
      body: 'You find a $20 bill on the playground. A younger kid nearby is crying and searching the ground.',
      choices: ['Give it to the crying kid', 'Turn it in to a teacher', 'Keep it'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 6);
        adjust(g, { happiness: 3 });
        say(g, `💵 You gave the $20 to the crying kid. Their face lit up.`);
      } else if (c === 1) {
        karma(g, 3);
        say(g, `💵 You turned the money in. A grateful parent picked it up later.`);
      } else {
        g.money += 20;
        karma(g, -5);
        say(g, `💵 You pocketed $20. The kid kept looking for a long time.`);
      }
    },
  }),

  // -------------------------------------------------------------- teens
  D({
    id: 'dl_shoplift_dare', minAge: 13, maxAge: 17,
    build: () => ({
      title: 'The dare',
      body: 'Your friends dare you to steal a candy bar from the corner store. "Everyone does it. The owner never notices."',
      choices: ['Do it', 'Refuse', 'Talk them out of it'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, -5);
        if (chance(0.25)) {
          say(g, `🍫 The owner caught you and called your family.`);
          for (const r of relatives(g, (f) => f.group === 'parents' || f.group === 'grandparents')) bump(g, r.p.id, -8);
        } else {
          adjust(g, { happiness: 2 });
          say(g, `🍫 You got away with it. Your friends cheered.`);
        }
      } else if (c === 1) {
        adjust(g, { happiness: -2 });
        say(g, `🍫 You refused. Your friends called you boring for a week.`);
      } else {
        karma(g, 4);
        say(g, `🍫 You talked everyone out of it. One friend thanked you later.`);
      }
    },
  }),
  D({
    id: 'dl_cover_sibling', minAge: 13, maxAge: 19,
    build: (g) => {
      const sib = kin(g, /Brother|Sister|Sibling|Cousin/, (p) => ageOf(g, p) >= 12 && ageOf(g, p) <= 20);
      const parent = kin(g, /^(Father|Mother|Parent)$/);
      if (!sib || !parent) return null;
      return {
        title: 'Where is your sibling?',
        body: `It's midnight. Your ${lc(parent.f.label)} asks if you know where ${sib.p.first} is. You do: at a party across town, against the rules.`,
        choices: ['Cover for them', 'Tell the truth', 'Go get them yourself'],
        ctx: { sib: sib.p.id, parent: parent.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const sib = P(g, ctx, 'sib');
      const parent = P(g, ctx, 'parent');
      if (c === 0) {
        if (sib) bump(g, sib.id, 10);
        karma(g, -2);
        say(g, `🤫 You covered for ${first(sib)}.`);
        if (chance(0.35)) later(g, 1, 'c_cover_found', ctx);
      } else if (c === 1) {
        if (sib) bump(g, sib.id, -12);
        if (parent) bump(g, parent.id, 6);
        say(g, `📞 You told the truth. ${first(sib)} was grounded for a month and won't speak to you.`);
      } else {
        if (sib) bump(g, sib.id, 5);
        karma(g, 3);
        say(g, `🚗 You went and brought ${first(sib)} home safely before anyone noticed.`);
      }
    },
  }),
  D({
    id: 'dl_rumor', minAge: 13, maxAge: 25,
    build: () => ({
      title: 'The rumor',
      body: 'An embarrassing rumor about a classmate is spreading in a group chat. You know it isn\'t true.',
      choices: ['Share it anyway', 'Post that it\'s false', 'Stay out of it'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, -6);
        g.fame.followers += int(5, 40);
        say(g, `📱 You shared the rumor. It spread like wildfire, and so did the classmate's misery.`);
      } else if (c === 1) {
        karma(g, 5);
        say(g, chance(0.5) ? `📱 You called the rumor out. Others backed you up.` : `📱 You called out the rumor and became the next target for a while.`);
      } else say(g, `📱 You muted the group chat.`);
    },
  }),
  D({
    id: 'dl_drunk_driver', minAge: 16, maxAge: 35,
    build: () => ({
      title: 'Car keys',
      body: 'After a party, your friend, who has clearly been drinking, insists on driving you both home.',
      choices: ['Take their keys', 'Ride with them', 'Call a ride for both of you'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 5);
        say(g, chance(0.7) ? `🔑 You took the keys. Your friend was furious that night and grateful the next morning.` : `🔑 You took the keys and your friend stormed off. You haven't talked since.`);
      } else if (c === 1) {
        if (chance(0.2)) {
          adjust(g, { health: -int(10, 30) });
          say(g, `🚑 The car crashed. You were hurt and your friend was charged with drunk driving.`);
        } else say(g, `🚗 You made it home, but your hands were shaking.`);
      } else {
        karma(g, 3);
        g.money -= 30;
        say(g, `🚕 You called a ride for both of you.`);
      }
    },
  }),
  D({
    id: 'dl_friend_partner_cheating', minAge: 15, maxAge: 45,
    build: () => ({
      title: 'What you saw',
      body: 'You see your close friend\'s partner on a very cozy date with someone else.',
      choices: ['Tell your friend', 'Confront the partner first', 'Stay out of it'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 2);
        say(g, chance(0.6) ? `💔 You told your friend. They were heartbroken, but thankful.` : `💔 You told your friend, who accused you of lying and stopped speaking to you.`);
      } else if (c === 1) say(g, chance(0.5) ? `💬 The partner confessed to your friend before you had to.` : `💬 The partner begged you to keep quiet. It weighed on you.`);
      else {
        say(g, `🤐 You kept what you saw to yourself.`);
        adjust(g, { happiness: -2 });
      }
    },
  }),
  D({
    id: 'dl_answer_seller', minAge: 14, maxAge: 24,
    build: (g) => g.education.enrolled ? {
      title: 'Answers for sale',
      body: 'A classmate is selling stolen answers to the final exam for $50. Half the class has bought them.',
      choices: ['Buy them', 'Report the seller', 'Study on your own'],
    } : null,
    resolve: (g, c) => {
      const e = g.education.enrolled;
      if (c === 0) {
        if (!spend(g, 50, 'the stolen answers', { own: true })) return;
        karma(g, -5);
        if (e) e.grades = clamp(e.grades + 12);
        if (chance(0.3)) later(g, 1, 'c_exam_scandal');
        say(g, `📄 You bought the answers and aced the final.`);
      } else if (c === 1) {
        karma(g, 4);
        say(g, chance(0.6) ? `🧑‍🏫 The exam was rewritten. Most people thanked you — quietly.` : `🧑‍🏫 The exam was rewritten, and word got out that you were the snitch.`);
      } else {
        if (e) e.grades = clamp(e.grades + 4);
        say(g, `📚 You studied honestly while others cheated.`);
      }
    },
  }),

  // ------------------------------------------------------------ adults: work
  D({
    id: 'dl_expense_fraud', minAge: 20, maxAge: 66,
    build: (g) => g.job && !g.job.jobId.startsWith('pt:') ? {
      title: 'Padded expenses',
      body: 'You notice a well-liked coworker has been padding their expense reports. They offer to cut you in if you keep quiet.',
      choices: ['Report them', 'Take the cut', 'Keep quiet, no cut'],
    } : null,
    resolve: (g, c) => {
      const job = g.job;
      if (!job) return;
      if (c === 0) {
        karma(g, 3);
        job.performance = clamp(job.performance + 5);
        say(g, `🧾 You reported the fraud. Management was grateful; your coworkers less so.`);
      } else if (c === 1) {
        const cut = int(2, 8) * 1000;
        g.money += cut;
        karma(g, -8);
        say(g, `🧾 You took a ${money(cut)} cut to stay quiet.`);
        later(g, int(1, 3), 'c_expense_caught');
      } else say(g, `🧾 You kept your head down.`);
    },
  }),
  D({
    id: 'dl_take_credit', minAge: 21, maxAge: 66,
    build: (g) => g.job && !g.job.jobId.startsWith('pt:') ? {
      title: 'Whose idea was it?',
      body: 'Your boss loves an idea you presented — but it was mostly a quieter coworker\'s idea. The boss is hinting at a promotion for you.',
      choices: ['Give your coworker the credit', 'Take the credit', 'Say it was a team effort'],
    } : null,
    resolve: (g, c) => {
      const job = g.job;
      if (!job) return;
      if (c === 0) {
        karma(g, 6);
        job.performance = clamp(job.performance + 2);
        say(g, `💡 You credited your coworker. Your boss respected your honesty.`);
      } else if (c === 1) {
        karma(g, -7);
        job.performance = clamp(job.performance + 15);
        say(g, `💡 You took the credit. Your stock at work went way up.`);
        if (chance(0.3)) later(g, int(1, 2), 'c_credit_exposed');
      } else {
        job.performance = clamp(job.performance + 7);
        say(g, `💡 You called it a team effort. Everyone came out looking good.`);
      }
    },
  }),
  D({
    id: 'dl_layoffs', minAge: 25, maxAge: 66,
    build: (g) => g.job && g.job.level >= 1 ? {
      title: 'Choosing who goes',
      body: 'Budget cuts. You have to pick who on your team gets laid off: Dana, a 20-year veteran supporting three kids, or Sam, a talented new hire who just moved across the country for this job.',
      choices: ['Lay off Dana', 'Lay off Sam', 'Refuse to choose and argue for no cuts'],
    } : null,
    resolve: (g, c) => {
      const job = g.job;
      if (!job) return;
      if (c === 0) {
        karma(g, -3);
        job.performance = clamp(job.performance + 4);
        say(g, `📉 You laid off Dana. The team was shaken.`);
      } else if (c === 1) {
        karma(g, -2);
        say(g, `📉 You laid off Sam, who now has to move back home.`);
      } else if (chance(0.4)) {
        karma(g, 5);
        say(g, `🛡️ You fought the cuts — and found savings elsewhere. Nobody lost their job.`);
      } else {
        job.performance = clamp(job.performance - 15);
        say(g, `🛡️ You refused to choose. Management made the cut anyway and noted your "attitude".`);
      }
    },
  }),
  D({
    id: 'dl_safety', minAge: 20, maxAge: 66,
    build: (g) => g.job && !g.job.jobId.startsWith('pt:') ? {
      title: 'Cutting corners',
      body: 'You discover your company is skipping required safety inspections to save money. Someone could get hurt.',
      choices: ['Blow the whistle to regulators', 'Raise it internally', 'Look the other way'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 10);
        if (chance(0.5)) {
          g.job = null;
          say(g, `📣 You reported the company. You were quietly pushed out, but the inspections resumed.`);
          later(g, int(1, 3), 'c_whistle_payout');
        } else say(g, `📣 You reported the company. Regulators stepped in and you kept your job.`);
      } else if (c === 1) {
        karma(g, 3);
        say(g, chance(0.5) ? `🗣️ Management fixed the problem after you raised it.` : `🗣️ You raised it internally. Nothing changed.`);
      } else {
        karma(g, -5);
        say(g, `🙈 You looked the other way.`);
        if (chance(0.35)) later(g, int(1, 4), 'c_safety_accident');
      }
    },
  }),
  D({
    id: 'dl_jury_bribe', minAge: 21, maxAge: 80, once: true,
    build: () => ({
      title: 'An envelope',
      body: 'You\'re serving on a jury. A stranger slips you an envelope with $10,000 and a note: "Vote not guilty."',
      choices: ['Report it to the judge', 'Take the money', 'Return it and say nothing'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 8);
        say(g, `⚖️ You reported the bribe. The trial was moved and the briber arrested.`);
      } else if (c === 1) {
        g.money += 10000;
        karma(g, -12);
        say(g, `💰 You took the $10,000 and voted not guilty.`);
        later(g, int(1, 5), 'c_jury_caught');
      } else say(g, `✉️ You returned the envelope and kept your vote honest.`);
    },
  }),

  // ------------------------------------------------------------- adults: money
  D({
    id: 'dl_extra_change', minAge: 12, maxAge: 95, cooldown: 10,
    build: () => ({
      title: 'Extra change',
      body: 'A frazzled cashier gives you $100 too much in change. The line behind you is long.',
      choices: ['Point out the mistake', 'Keep it'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 4);
        say(g, `🧾 You handed back the extra $100. The cashier looked hugely relieved.`);
      } else {
        g.money += 100;
        karma(g, -4);
        say(g, `🧾 You kept the extra $100. The cashier's drawer came up short.`);
      }
    },
  }),
  D({
    id: 'dl_parked_car', minAge: 18, maxAge: 90,
    build: (g) => g.assets.some((a) => a.kind === 'car') ? {
      title: 'Fender bender',
      body: 'Backing out of a parking spot, you leave a big dent in an empty parked car. Nobody saw.',
      choices: ['Leave a note with your number', 'Drive away'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        g.money -= 1200;
        karma(g, 5);
        say(g, `🚗 You left a note and paid ${money(1200)} for the repair. The owner sent a thank-you card.`);
      } else {
        karma(g, -6);
        say(g, `🚗 You drove away.`);
        if (chance(0.25)) later(g, 1, 'c_hit_and_run');
      }
    },
  }),
  D({
    id: 'dl_friend_gambling', minAge: 20, maxAge: 85,
    build: (g) => g.money >= 3000 ? {
      title: 'A loan for "medical bills"',
      body: 'An old friend asks to borrow $3,000 for "medical bills". You\'ve heard they\'ve been gambling heavily.',
      choices: ['Lend the money', 'Offer to pay the hospital directly', 'Say no'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        g.money -= 3000;
        karma(g, 1);
        if (chance(0.7)) say(g, `💸 You lent $3,000. Your friend went straight to the casino. You never saw it again.`);
        else {
          g.money += 3000;
          say(g, `💸 You lent $3,000, and your friend paid it back — they really did have medical bills.`);
        }
      } else if (c === 1) {
        karma(g, 4);
        say(g, chance(0.5) ? `🏥 Your friend admitted there were no bills and agreed to get help for the gambling.` : `🏥 Your friend got angry that you didn't trust them.`);
      } else say(g, `🙅 You turned your friend down.`);
    },
  }),
  D({
    id: 'dl_stray_wallet_id', minAge: 16, maxAge: 90,
    build: () => ({
      title: 'A lost dog',
      body: 'You find a lost purebred dog with a collar tag. A neighbor says breeders would pay $2,000 for it, no questions asked.',
      choices: ['Call the number on the tag', 'Sell the dog', 'Keep the dog'],
    }),
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 5);
        const reward = chance(0.5) ? 300 : 0;
        g.money += reward;
        say(g, `🐕 You returned the dog to a tearful family${reward ? ` who insisted you take a $300 reward` : ''}.`);
      } else if (c === 1) {
        g.money += 2000;
        karma(g, -9);
        say(g, `🐕 You sold someone's beloved dog for $2,000.`);
      } else {
        karma(g, -4);
        g.pets.push({ id: `pet${g.year}dog`, name: 'Lucky', species: 'Dog', birthYear: g.year - 3, lifespan: 13, closeness: 60, alive: true });
        say(g, `🐕 You kept the dog and named it Lucky. Missing posters went up all over town.`);
      }
    },
  }),
  D({
    id: 'dl_charity', minAge: 25, maxAge: 95,
    build: (g) => g.money >= 10000 ? {
      title: 'A charity collector',
      body: 'A charity collector at your door says a family fire left children homeless and asks for a large donation. The charity name doesn\'t ring a bell.',
      choices: ['Donate $1,000 on the spot', 'Look up the charity first', 'Close the door'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        g.money -= 1000;
        if (chance(0.5)) {
          karma(g, 6);
          say(g, `🤲 You donated $1,000 and later read about the family's new home.`);
        } else say(g, `🤲 You donated $1,000 — and later saw a news story about a fake charity in your area.`);
      } else if (c === 1) {
        karma(g, 3);
        say(g, `🔎 You checked the charity and gave to a verified fund for the family.`);
        g.money -= 300;
      } else say(g, `🚪 You closed the door.`);
    },
  }),

  // ------------------------------------------------------------ adults: family
  D({
    id: 'dl_forge_will', minAge: 25, maxAge: 80, once: true,
    build: (g) => {
      const elder = kin(g, /^Grand(mother|father|parent)$|^(Father|Mother|Parent)$/, (p) => ageOf(g, p) >= 75);
      const schemer = kin(g, /Uncle|Aunt|Brother|Sister|Sibling|Cousin/, (p) => ageOf(g, p) >= 25);
      if (!elder || !schemer) return null;
      return {
        title: 'Rewriting the will',
        body: `Your ${lc(schemer.f.label)} ${schemer.p.first} wants your help getting your ${lc(elder.f.label)} ${elder.p.first}, who is growing confused, to sign a new will leaving most of the estate to the two of you.`,
        choices: ['Help them', `Warn ${elder.p.first}`, 'Refuse and stay out of it'],
        ctx: { elder: elder.p.id, schemer: schemer.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const elder = P(g, ctx, 'elder');
      const schemer = P(g, ctx, 'schemer');
      if (c === 0) {
        karma(g, -12);
        if (schemer) bump(g, schemer.id, 10);
        if (elder) elder.wealth = Math.round(elder.wealth * 0.5);
        g.money += Math.round((elder?.wealth ?? 0) * 0.3);
        say(g, `✍️ You helped get the new will signed. ${first(elder)}'s money started flowing your way.`);
        later(g, int(1, 4), 'c_will_dispute', ctx);
      } else if (c === 1) {
        karma(g, 6);
        if (elder) bump(g, elder.id, 12);
        if (schemer) bump(g, schemer.id, -25);
        say(g, `🛡️ You warned ${first(elder)}, who locked down their affairs. ${first(schemer)} is furious with you.`);
      } else say(g, `🚫 You refused to get involved.`);
    },
  }),
  D({
    id: 'dl_affair_secret', minAge: 22, maxAge: 75,
    build: (g) => {
      const cheat = kin(g, /Brother|Sister|Sibling|Cousin|Uncle|Aunt/, (p) => p.spouseIds.some((s) => g.people[s] && isAlive(g.people[s])));
      if (!cheat) return null;
      const spouse = g.people[cheat.p.spouseIds.find((s) => g.people[s] && isAlive(g.people[s]))!];
      return {
        title: 'A family secret',
        body: `You find out your ${lc(cheat.f.label)} ${cheat.p.first} is having an affair. ${spouse.first}, their spouse, has always been kind to you.`,
        choices: [`Tell ${spouse.first}`, `Confront ${cheat.p.first}`, 'Keep the secret'],
        ctx: { id: cheat.p.id, spouse: spouse.id },
      };
    },
    resolve: (g, c, ctx) => {
      const cheat = P(g, ctx);
      const spouse = P(g, ctx, 'spouse');
      if (c === 0) {
        if (cheat) bump(g, cheat.id, -25);
        if (spouse) bump(g, spouse.id, 10);
        karma(g, 2);
        if (cheat && spouse && chance(0.5)) {
          cheat.spouseIds = cheat.spouseIds.filter((s) => s !== spouse.id);
          spouse.spouseIds = spouse.spouseIds.filter((s) => s !== cheat.id);
          say(g, `💔 You told ${first(spouse)}. The marriage ended, and the family took sides.`);
        } else say(g, `💔 You told ${first(spouse)}. They're trying to work it out.`);
      } else if (c === 1) {
        if (cheat) bump(g, cheat.id, chance(0.5) ? -10 : 5);
        say(g, `🗣️ You confronted ${first(cheat)}, who promised to end the affair.`);
      } else {
        say(g, `🤐 You kept ${first(cheat)}'s secret.`);
        if (chance(0.4)) later(g, int(1, 3), 'c_knew_affair', ctx);
      }
    },
  }),
  D({
    id: 'dl_adoption_secret', minAge: 16, maxAge: 60, once: true,
    build: (g) => {
      const cousin = kin(g, /Cousin|Brother|Sister|Sibling/, (p) => ageOf(g, p) >= 14);
      if (!cousin) return null;
      return {
        title: 'Adopted?',
        body: `Going through old papers, you discover that your ${lc(cousin.f.label)} ${cousin.p.first} was adopted — and doesn't know. Their parents beg you to keep it quiet.`,
        choices: [`Tell ${cousin.p.first}`, 'Keep the secret', `Urge their parents to tell ${cousin.p.first}`],
        ctx: { id: cousin.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        if (p) bump(g, p.id, chance(0.5) ? 10 : -10);
        for (const r of relatives(g, (f) => /Uncle|Aunt|Father|Mother/.test(f.label))) if (chance(0.3)) bump(g, r.p.id, -6);
        say(g, `📂 You told ${first(p)}. It was a hard conversation, and the family is still processing it.`);
      } else if (c === 1) {
        say(g, `📂 You kept the adoption secret.`);
        if (chance(0.5)) later(g, int(2, 6), 'c_adoption_found', ctx);
      } else {
        karma(g, 4);
        if (p) bump(g, p.id, 4);
        say(g, `📂 You urged the parents to be honest. They finally told ${first(p)} themselves.`);
      }
    },
  }),
  D({
    id: 'dl_caregiver', minAge: 28, maxAge: 66,
    build: (g) => {
      const elder = kin(g, /^(Father|Mother|Parent)$|^Grand(mother|father|parent)$/, (p) => ageOf(g, p) >= 70 && p.stats.health < 50);
      if (!elder || !g.job) return null;
      return {
        title: 'Who will care for them?',
        body: `Your ${lc(elder.f.label)} ${elder.p.first} needs full-time care. At the same time, work is offering you a big opportunity that would keep you very busy.`,
        choices: ['Leave your job to care for them', 'Pay for professional care ($20,000/yr)', 'Focus on your career'],
        ctx: { id: elder.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const elder = P(g, ctx);
      if (c === 0) {
        g.job = null;
        if (elder) bump(g, elder.id, 20);
        karma(g, 8);
        adjust(g, { happiness: -3 });
        say(g, `🤲 You left your job to care for ${first(elder)}. The whole family noticed.`);
        for (const r of relatives(g, (f) => f.degree <= 2)) bump(g, r.p.id, 3);
      } else if (c === 1) {
        g.money -= 20000;
        if (elder) bump(g, elder.id, 5);
        say(g, `🏥 You hired professional care for ${first(elder)}.`);
      } else {
        if (g.job) g.job.performance = clamp(g.job.performance + 10);
        if (elder) bump(g, elder.id, -15);
        say(g, `💼 You threw yourself into work while other relatives cared for ${first(elder)}.`);
      }
    },
  }),
  D({
    id: 'dl_kidney', minAge: 18, maxAge: 65, once: true,
    build: (g) => {
      const sick = kin(g, /Brother|Sister|Sibling|Cousin|Father|Mother|Parent|Uncle|Aunt|Son|Daughter|Child/, (p) => ageOf(g, p) >= 10);
      if (!sick) return null;
      return {
        title: 'A matching donor',
        body: `Your ${lc(sick.f.label)} ${sick.p.first} needs a kidney transplant. You're a match.`,
        choices: ['Donate your kidney', 'Get tested again before deciding', 'Decline'],
        ctx: { id: sick.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        adjust(g, { health: -15 });
        karma(g, 15);
        if (p) {
          bump(g, p.id, 40);
          p.stats.health = clamp(p.stats.health + 30);
        }
        for (const r of relatives(g, (f) => f.degree <= 2)) bump(g, r.p.id, 5);
        say(g, `🫘 You donated a kidney to ${first(p)}. The surgery went well, and your family will never forget it.`);
      } else if (c === 1) say(g, `🧪 More tests showed another relative was a closer match. ${first(p)} got a transplant.`);
      else {
        if (p) bump(g, p.id, -15);
        say(g, `🫘 You declined to donate. ${first(p)} stayed on the waiting list.`);
      }
    },
  }),
  D({
    id: 'dl_favorite_child', minAge: 35, maxAge: 90,
    build: (g) => {
      const kids = relatives(g, (f, p) => /^(Son|Daughter|Child)$/.test(f.label) && ageOf(g, p) >= 18);
      if (kids.length < 2 || g.money < 20000) return null;
      const [a, b] = [kids[0], kids[1]];
      return {
        title: 'Helping your children',
        body: `${a.p.first} asks for $20,000 toward a house. ${b.p.first} is quietly struggling to pay rent and hasn't asked for anything.`,
        choices: [`Give it all to ${a.p.first}`, 'Split it between them', `Help ${b.p.first} instead`],
        ctx: { a: a.p.id, b: b.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const a = P(g, ctx, 'a');
      const b = P(g, ctx, 'b');
      g.money -= 20000;
      if (c === 0) {
        if (a) bump(g, a.id, 15);
        if (b) bump(g, b.id, -12);
        say(g, `🏠 You gave ${first(a)} $20,000. ${first(b)} felt overlooked.`);
      } else if (c === 1) {
        if (a) bump(g, a.id, 5);
        if (b) bump(g, b.id, 8);
        say(g, `🏠 You split the money between ${first(a)} and ${first(b)}.`);
      } else {
        if (a) bump(g, a.id, -10);
        if (b) bump(g, b.id, 18);
        karma(g, 3);
        say(g, `🏠 You helped ${first(b)} get back on their feet. ${first(a)} was hurt.`);
      }
    },
  }),
  D({
    id: 'dl_teen_shoplift', minAge: 32, maxAge: 70,
    build: (g) => {
      const kid = relatives(g, (f, p) => /^(Son|Daughter|Child)$/.test(f.label) && ageOf(g, p) >= 12 && ageOf(g, p) <= 17);
      if (!kid.length) return null;
      const k = pick(kid);
      return {
        title: 'Your child got caught',
        body: `A store owner calls: your ${lc(k.f.label)} ${k.p.first} was caught shoplifting. They'll let it go if you pay $500, otherwise they'll call the police.`,
        choices: ['Pay the $500', 'Let the police handle it', 'Make them apologize and work it off'],
        ctx: { id: k.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const k = P(g, ctx);
      if (c === 0) {
        g.money -= 500;
        if (k) bump(g, k.id, 6);
        say(g, `🛍️ You paid the $500. ${first(k)} learned money can make problems go away.`);
      } else if (c === 1) {
        if (k) bump(g, k.id, -15);
        karma(g, 2);
        say(g, `🚓 ${first(k)} got a juvenile record. It was a hard lesson.`);
      } else {
        if (k) bump(g, k.id, chance(0.6) ? 8 : -5);
        karma(g, 4);
        say(g, `🧹 ${first(k)} apologized and swept the store every weekend for a month.`);
      }
    },
  }),

  // ------------------------------------------------------ relationships
  D({
    id: 'dl_partner_phone', minAge: 18, maxAge: 70,
    build: (g) => {
      const p = partners(g)[0];
      return p ? {
        title: 'An unlocked phone',
        body: `${p.first} left their phone unlocked. A message preview pops up: "Can't stop thinking about last night 😘".`,
        choices: ['Read the whole thread', `Ask ${p.first} about it`, 'Put the phone down'],
        ctx: { id: p.id },
      } : null;
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (!p) return;
      const innocent = chance(0.6);
      if (c === 0) {
        if (innocent) {
          bump(g, p.id, -10);
          say(g, `📱 It was a joke between ${p.first} and a friend. ${p.first} caught you snooping and was hurt.`);
        } else {
          bump(g, p.id, -20);
          say(g, `📱 You read everything. ${p.first} has been seeing someone else.`);
        }
      } else if (c === 1) {
        bump(g, p.id, innocent ? 4 : -8);
        say(g, innocent ? `💬 ${p.first} laughed and showed you — it was an inside joke with a friend.` : `💬 ${p.first} went pale and admitted to an affair.`);
      } else say(g, `📵 You put the phone down and decided to trust ${p.first}.`);
    },
  }),
  D({
    id: 'dl_ex_in_need', minAge: 20, maxAge: 75,
    build: (g) => {
      const ex = Object.entries(g.relations).find(([id, r]) => (r.romance === 'ex' || r.romance === 'exspouse') && alive(g.people[id]));
      if (!ex) return null;
      const p = g.people[ex[0]];
      const cur = partners(g)[0];
      return {
        title: 'An ex in crisis',
        body: `Your ex, ${p.first}, has just been evicted and asks to stay with you for a few weeks.${cur ? ` ${cur.first} won't like it.` : ''}`,
        choices: ['Let them stay', 'Help them find a place instead', 'Say no'],
        ctx: { id: p.id, cur: cur?.id ?? '' },
      };
    },
    resolve: (g, c, ctx) => {
      const ex = P(g, ctx);
      const cur = P(g, ctx, 'cur');
      if (c === 0) {
        if (ex) bump(g, ex.id, 15);
        if (cur) bump(g, cur.id, -15);
        karma(g, 3);
        say(g, `🛏️ ${first(ex)} stayed on your couch for a few weeks.${cur ? ` ${cur.first} was not thrilled.` : ''}`);
      } else if (c === 1) {
        g.money -= 1500;
        if (ex) bump(g, ex.id, 10);
        karma(g, 4);
        say(g, `🔑 You helped ${first(ex)} find and pay a deposit on a new place.`);
      } else say(g, `🙅 You told ${first(ex)} you couldn't help.`);
    },
  }),

  // ----------------------------------------------------- special careers
  D({
    id: 'dl_supplier', minAge: 18, maxAge: 90,
    build: (g) => g.luxury?.pathId === 'business' ? {
      title: 'A cheap supplier',
      body: 'A supplier offers materials at half price. You suspect they come from factories with forced labor.',
      choices: ['Take the deal', 'Investigate first', 'Refuse'],
    } : null,
    resolve: (g, c) => {
      const ls = g.luxury;
      if (!ls) return;
      if (c === 0) {
        ls.data.businessValue = Math.round(ls.data.businessValue * 1.15);
        karma(g, -10);
        say(g, `🏭 You took the cheap materials. Profits jumped.`);
        if (chance(0.4)) later(g, int(1, 3), 'c_supplier_scandal');
      } else if (c === 1) {
        karma(g, 4);
        say(g, `🔎 Your investigation confirmed your fears. You found an ethical supplier.`);
      } else {
        karma(g, 3);
        say(g, `🚫 You refused the deal.`);
      }
    },
  }),
  D({
    id: 'dl_donor_favor', minAge: 18, maxAge: 99,
    build: (g) => g.politics.office ? {
      title: 'A donor\'s favor',
      body: 'Your biggest campaign donor wants you to push through a zoning change that would bulldoze a community garden for their luxury condos.',
      choices: ['Do the favor', 'Refuse', 'Propose a compromise site'],
    } : null,
    resolve: (g, c) => {
      const o = g.politics.office;
      if (!o) return;
      if (c === 0) {
        g.money += 50000;
        karma(g, -8);
        say(g, `🏗️ You pushed the zoning change through. The donor sent a generous "thank you".`);
        if (chance(0.5)) later(g, int(1, 2), 'c_donor_scandal');
      } else if (c === 1) {
        o.approval = clamp(o.approval + 6);
        karma(g, 4);
        say(g, `🌻 You refused. The donor pulled their money, but voters loved it.`);
      } else {
        o.approval = clamp(o.approval + 2);
        say(g, `🤝 You brokered a compromise. Nobody was thrilled, nobody was furious.`);
      }
    },
  }),
  D({
    id: 'dl_cover_up', minAge: 18, maxAge: 62,
    build: (g) => g.military && g.military.deployments > 0 ? {
      title: 'The report',
      body: 'A mistake by your unit hurt civilians. Your commander orders you to leave it out of the official report.',
      choices: ['Follow the order', 'Report it up the chain', 'Refuse to sign the report'],
    } : null,
    resolve: (g, c) => {
      const m = g.military;
      if (!m) return;
      if (c === 0) {
        karma(g, -10);
        say(g, `📋 You left it out of the report.`);
        if (chance(0.3)) later(g, int(1, 4), 'c_coverup_exposed');
      } else if (c === 1) {
        karma(g, 8);
        if (chance(0.5)) say(g, `⚖️ An investigation followed. Your integrity was noted.`);
        else {
          m.rank = Math.max(0, m.rank - 1);
          say(g, `⚖️ You reported it and were quietly demoted for "insubordination".`);
        }
      } else {
        karma(g, 5);
        say(g, `✋ You refused to sign. Someone else did.`);
      }
    },
  }),
  D({
    id: 'dl_tabloid_trade', minAge: 16, maxAge: 99,
    build: (g) => {
      if (!g.royal && g.fame.fame < 50) return null;
      const rel = kin(g, /Cousin|Brother|Sister|Sibling|Uncle|Aunt/);
      if (!rel) return null;
      return {
        title: 'A tabloid offer',
        body: `A tabloid has an embarrassing story about you. They'll kill it — if you give them dirt on your ${lc(rel.f.label)} ${rel.p.first} instead.`,
        choices: [`Give them dirt on ${rel.p.first}`, 'Let them run your story', 'Release the story yourself first'],
        ctx: { id: rel.p.id },
      };
    },
    resolve: (g, c, ctx) => {
      const rel = P(g, ctx);
      if (c === 0) {
        if (rel) bump(g, rel.id, -30);
        karma(g, -8);
        say(g, `📰 The tabloid ran a story about ${first(rel)} instead. ${first(rel)} figured out where it came from.`);
      } else if (c === 1) {
        g.fame.fame = clamp(g.fame.fame - 3);
        if (g.royal) g.royal.approval = clamp(g.royal.approval - 8);
        say(g, `📰 The story about you ran. It stung for a news cycle.`);
      } else {
        karma(g, 3);
        g.fame.fame = clamp(g.fame.fame + 2);
        if (g.royal) g.royal.approval = clamp(g.royal.approval + 3);
        say(g, `🎙️ You got ahead of the story. People respected the honesty.`);
      }
    },
  }),
  D({
    id: 'dl_sketchy_sponsor', minAge: 16, maxAge: 99,
    build: (g) => g.fame.fame >= 30 || g.fame.followers >= 50000 ? {
      title: 'A sponsorship offer',
      body: 'A company offers you $40,000 to promote a "miracle" weight-loss tea to your followers. You\'ve read it can be dangerous.',
      choices: ['Take the deal', 'Decline', 'Expose the product'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        g.money += 40000;
        karma(g, -8);
        say(g, `🍵 You promoted the tea and banked $40,000.`);
        if (chance(0.4)) later(g, 1, 'c_sponsor_backlash');
      } else if (c === 1) say(g, `🙅 You turned down the tea money.`);
      else {
        karma(g, 6);
        g.fame.followers = Math.round(g.fame.followers * 1.1);
        say(g, `📢 You exposed the product. Your followers trusted you even more.`);
      }
    },
  }),

  // ---------------------------------------------------------- late life
  D({
    id: 'dl_old_secret', minAge: 65, maxAge: 110, once: true,
    build: (g) => relatives(g, (f) => f.degree <= 2).length ? {
      title: 'A secret kept for decades',
      body: 'For most of your life you\'ve kept a secret: you once took the blame-free way out of a mistake that cost a relative dearly. Do you tell the family now?',
      choices: ['Confess everything', 'Write it in a letter to be read after you die', 'Take it to the grave'],
    } : null,
    resolve: (g, c) => {
      if (c === 0) {
        karma(g, 8);
        adjust(g, { happiness: 6 });
        for (const r of relatives(g, (f) => f.degree <= 2)) bump(g, r.p.id, chance(0.6) ? 4 : -6);
        say(g, `🕯️ You confessed. Some relatives forgave you on the spot; others need time.`);
      } else if (c === 1) {
        karma(g, 3);
        say(g, `✉️ You wrote it all down in a sealed letter for after you're gone.`);
      } else {
        adjust(g, { happiness: -3 });
        say(g, `🤐 You decided some secrets die with you.`);
      }
    },
  }),
  D({
    id: 'dl_grandkid_money', minAge: 60, maxAge: 110,
    build: (g) => {
      const gk = kin(g, /Grand(son|daughter|child)|Nephew|Niece|Nibling/, (p) => ageOf(g, p) >= 16);
      return gk && g.money >= 5000 ? {
        title: 'Keep it between us',
        body: `Your ${lc(gk.f.label)} ${gk.p.first} asks you for $5,000 — and begs you not to tell their parents what it's for.`,
        choices: ['Give it, no questions asked', 'Ask what it\'s for first', 'Tell their parents'],
        ctx: { id: gk.p.id },
      } : null;
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        g.money -= 5000;
        if (p) bump(g, p.id, 15);
        say(g, chance(0.6) ? `💵 You gave ${first(p)} $5,000. It turned out to be for a surprise trip for their parents.` : `💵 You gave ${first(p)} $5,000. You later learned it paid off a bad debt.`);
      } else if (c === 1) {
        if (p) bump(g, p.id, 4);
        say(g, `💬 ${first(p)} admitted they wanted to pay for therapy without their parents knowing. You helped.`);
        g.money -= 2000;
        karma(g, 3);
      } else {
        if (p) bump(g, p.id, -20);
        say(g, `📞 You told ${first(p)}'s parents. ${first(p)} felt betrayed.`);
      }
    },
  }),
];

// ---------------------------------------------------------- consequences

consequence('c_vase_truth', (g, ctx) => {
  const kid = P(g, ctx, 'kid');
  say(g, `🏺 Years later, ${first(kid)} found out you let them take the blame for the broken vase.`);
  if (kid) bump(g, kid.id, -10);
  for (const r of relatives(g, (f) => f.group === 'parents' || f.group === 'grandparents')) bump(g, r.p.id, -4);
});
consequence('c_knew_theft', (g, ctx) => {
  const elder = P(g, ctx, 'elder');
  if (!alive(elder)) return;
  bump(g, elder!.id, -10);
  say(g, `👛 ${first(elder)} found out about the stolen money — and that you knew all along.`);
});
consequence('c_cover_found', (g, ctx) => {
  const parent = P(g, ctx, 'parent');
  if (parent) bump(g, parent.id, -8);
  say(g, `🤫 Your family found out you'd lied to cover for your sibling.`);
});
consequence('c_exam_scandal', (g) => {
  say(g, `📄 The stolen-answers scandal came to light. Everyone who bought them had their grades reviewed.`);
  karma(g, -2);
  if (g.education.enrolled) g.education.enrolled.grades = clamp(g.education.enrolled.grades - 15);
});
consequence('c_expense_caught', (g) => {
  if (!g.job) return;
  if (chance(0.6)) {
    g.job = null;
    say(g, `🔥 An audit uncovered the expense fraud — and your cut. You were fired.`);
    adjust(g, { happiness: -10 });
  } else say(g, `🧾 An audit caught your coworker's fraud. Somehow your name never came up.`);
});
consequence('c_credit_exposed', (g) => {
  if (!g.job) return;
  g.job.performance = clamp(g.job.performance - 20);
  say(g, `💡 Your boss found out the idea wasn't really yours. Trust took a hit.`);
});
consequence('c_whistle_payout', (g) => {
  const award = int(20, 120) * 1000;
  g.money += award;
  say(g, `⚖️ The whistleblower case was settled. You received ${money(award)}.`);
});
consequence('c_safety_accident', (g) => {
  adjust(g, { happiness: -10 });
  karma(g, -3);
  say(g, `🚑 A worker was badly hurt at your old company after a skipped inspection. You think about it often.`);
});
consequence('c_jury_caught', (g) => {
  if (chance(0.5)) {
    say(g, `🚓 Investigators traced the jury bribe to you.`);
    arrest(g, 'jury tampering', [1, 5]);
  }
});
consequence('c_hit_and_run', (g) => {
  g.money -= 2500;
  g.crime.record.push({ year: g.year, crime: 'hit and run', sentence: 0 });
  say(g, `📹 Security footage caught your hit-and-run. You were fined ${money(2500)}.`);
});
consequence('c_will_dispute', (g, ctx) => {
  const schemer = P(g, ctx, 'schemer');
  say(g, `⚖️ The rest of the family challenged the new will in court.`);
  for (const r of relatives(g, (f) => f.degree <= 3)) if (chance(0.5)) bump(g, r.p.id, -8);
  if (schemer) bump(g, schemer.id, -10);
  if (chance(0.3)) arrest(g, 'fraud', [1, 3]);
});
consequence('c_knew_affair', (g, ctx) => {
  const spouse = P(g, ctx, 'spouse');
  if (!alive(spouse)) return;
  bump(g, spouse!.id, -15);
  say(g, `💔 ${first(spouse)} learned you knew about the affair and said nothing.`);
});
consequence('c_adoption_found', (g, ctx) => {
  const p = P(g, ctx);
  if (!alive(p)) return;
  bump(g, p!.id, -15);
  say(g, `📂 ${first(p)} found out about their adoption — and that you'd known for years.`);
});
consequence('c_supplier_scandal', (g) => {
  if (g.luxury?.pathId !== 'business') return;
  g.luxury.rep = clamp(g.luxury.rep - 25);
  g.luxury.data.businessValue = Math.round(g.luxury.data.businessValue * 0.75);
  say(g, `📰 Journalists exposed the forced labor in your supply chain. Customers boycotted ${g.luxury.name}.`);
});
consequence('c_donor_scandal', (g) => {
  const o = g.politics.office;
  if (!o) return;
  o.approval = clamp(o.approval - 25);
  say(g, `📰 The press uncovered your zoning favor for a donor.`);
  if (chance(0.3)) arrest(g, 'public corruption', [1, 4]);
});
consequence('c_coverup_exposed', (g) => {
  karma(g, -3);
  if (g.military && chance(0.5)) {
    g.military = null;
    say(g, `⚖️ The cover-up was exposed and you were dishonorably discharged.`);
  } else say(g, `⚖️ The cover-up was exposed. Your name appeared in the report.`);
});
consequence('c_sponsor_backlash', (g) => {
  g.fame.followers = Math.round(g.fame.followers * 0.7);
  g.fame.fame = clamp(g.fame.fame - 8);
  say(g, `🍵 People got sick from the tea you promoted. You lost a third of your followers.`);
});

registerEvents(DILEMMAS);

export const DILEMMA_COUNT = DILEMMAS.length;
