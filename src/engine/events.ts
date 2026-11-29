// Random yearly life events with choices. Many draw on the extended family.

import { adjust, ageOf, bump, clamp, fullName, isAlive, money, playerAge, player, relation, say } from './core';
import { createPerson, familyOf, type FamilyMember } from './family';
import { adoptPet } from './lifestyle';
import { candidateGender } from './identity';
import { hasEntitlement } from './entitlements';
import { partners } from './relationships';
import { ask, defineHandler, type Ctx } from './prompts';
import { chance, int, pick, pickWeighted, random } from './rng';
import type { GameState, Person } from './types';

export interface Built {
  title: string;
  body: string;
  choices: string[];
  ctx?: Ctx;
}

export interface LifeEvent {
  id: string;
  minAge: number;
  maxAge: number;
  weight: number;
  /** Years before this event can happen again (default 4). */
  cooldown?: number;
  /** Only ever happens once per life. */
  once?: boolean;
  build: (g: GameState) => Built | null;
  resolve: (g: GameState, choice: number, ctx: Ctx) => void;
}

const living = (g: GameState, f: FamilyMember) => isAlive(g.people[f.id]);

export function relatives(g: GameState, test: (f: FamilyMember, p: Person) => boolean): { f: FamilyMember; p: Person }[] {
  return familyOf(g, g.playerId)
    .filter((f) => living(g, f))
    .map((f) => ({ f, p: g.people[f.id] }))
    .filter(({ f, p }) => test(f, p));
}

const P = (g: GameState, ctx: Ctx) => g.people[ctx.id as string];

const EVENTS: LifeEvent[] = [
  {
    id: 'firstword', minAge: 1, maxAge: 2, weight: 4, once: true,
    build: (g) => {
      const rel = relatives(g, (f) => f.degree <= 2 && f.group !== 'inlaws');
      if (!rel.length) return null;
      const { f, p } = pick(rel);
      return { title: 'First word', body: `Everyone is waiting for your first word. Your ${f.label.toLowerCase()} ${p.first} is leaning in close.`, choices: [`Say "${p.first}"`, 'Say "No!"', 'Blow a raspberry'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      if (c === 0) {
        bump(g, ctx.id as string, 15);
        say(g, `🍼 Your first word was "${P(g, ctx).first}". They cried happy tears.`);
      } else say(g, c === 1 ? `🍼 Your first word was "No!" — a sign of things to come.` : `🍼 You blew a raspberry. The family laughed.`);
    },
  },
  {
    id: 'grandstory', minAge: 4, maxAge: 16, weight: 5,
    build: (g) => {
      const gp = relatives(g, (f) => f.group === 'grandparents');
      if (!gp.length) return null;
      const { f, p } = pick(gp);
      const topic = pick(['how they met', 'growing up with nothing', 'the family\'s old homeland', 'a scandal from decades ago', 'the war years']);
      return { title: 'Story time', body: `Your ${f.label.toLowerCase()} ${p.first} wants to tell you a story about ${topic}.`, choices: ['Listen closely', 'Ask for a snack instead', 'Run off to play'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        bump(g, p.id, 10);
        adjust(g, { smarts: 2, happiness: 2 });
        say(g, `📖 You listened to ${p.first}'s story. You learned something about your family.`);
      } else if (c === 1) {
        bump(g, p.id, 3);
        say(g, `🍪 ${p.first} laughed and gave you a cookie.`);
      } else {
        bump(g, p.id, -4);
        say(g, `You ran off before ${p.first} could finish.`);
      }
    },
  },
  {
    id: 'cousinfight', minAge: 5, maxAge: 14, weight: 5,
    build: (g) => {
      const cs = relatives(g, (f, p) => /Cousin|Nephew|Niece|Brother|Sister|Sibling/.test(f.label) && Math.abs(ageOf(g, p) - playerAge(g)) < 6);
      if (!cs.length) return null;
      const { f, p } = pick(cs);
      return { title: 'Family squabble', body: `Your ${f.label.toLowerCase()} ${p.first} broke your favorite toy during a family visit.`, choices: ['Forgive them', 'Tell a grown-up', 'Push them'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        bump(g, p.id, 8);
        g.karma = clamp(g.karma + 3);
        say(g, `🧸 You forgave ${p.first}. You two played together all afternoon.`);
      } else if (c === 1) {
        bump(g, p.id, -5);
        say(g, `👵 ${p.first} got scolded by the grown-ups.`);
      } else {
        bump(g, p.id, -12);
        say(g, `😤 You pushed ${p.first}. Now you're both in trouble.`);
      }
    },
  },
  {
    id: 'bully', minAge: 6, maxAge: 16, weight: 5,
    build: (g) => {
      if (!g.education.enrolled) return null;
      const helper = relatives(g, (f, p) => /Cousin|Brother|Sister|Sibling|Uncle|Aunt/.test(f.label) && ageOf(g, p) > playerAge(g) + 2);
      const choices = ['Stand up to them', 'Tell a teacher', 'Ignore it'];
      const ctx: Ctx = {};
      if (helper.length) {
        const h = pick(helper);
        choices.push(`Ask your ${h.f.label.toLowerCase()} ${h.p.first} for help`);
        ctx.id = h.p.id;
      }
      return { title: 'Bully', body: `A kid named ${pick(['Brock', 'Tiffany', 'Kyle', 'Madison', 'Trent', 'Becca'])} keeps picking on you at school.`, choices, ctx };
    },
    resolve: (g, c, ctx) => {
      if (c === 0) {
        if (chance(0.55)) {
          adjust(g, { happiness: 6 });
          say(g, `💪 You stood up to the bully. They backed off.`);
        } else {
          adjust(g, { health: -6, happiness: -4 });
          say(g, `🤕 You stood up to the bully and got a black eye.`);
        }
      } else if (c === 1) say(g, `🧑‍🏫 You told a teacher. The bullying slowed down.`);
      else if (c === 2) {
        adjust(g, { happiness: -5 });
        say(g, `😞 You ignored the bully. It kept happening.`);
      } else {
        const p = P(g, ctx);
        bump(g, p.id, 8);
        adjust(g, { happiness: 6 });
        say(g, `🛡️ ${p.first} had a "talk" with the bully. Nobody bothers you anymore.`);
      }
    },
  },
  {
    id: 'wallet', minAge: 8, maxAge: 90, weight: 3, cooldown: 8,
    build: () => {
      const amt = int(40, 400);
      return { title: 'Found wallet', body: `You found a wallet on the sidewalk with ${money(amt)} inside.`, choices: ['Return it', 'Keep the cash', 'Leave it'], ctx: { amt } };
    },
    resolve: (g, c, ctx) => {
      if (c === 0) {
        g.karma = clamp(g.karma + 8);
        adjust(g, { happiness: 4 });
        say(g, `👛 You returned the wallet. The owner was so grateful.`);
      } else if (c === 1) {
        g.money += ctx.amt as number;
        g.karma = clamp(g.karma - 6);
        say(g, `💵 You kept ${money(ctx.amt as number)} from a lost wallet.`);
      } else say(g, `You left the wallet where it was.`);
    },
  },
  {
    id: 'talentshow', minAge: 7, maxAge: 17, weight: 3, cooldown: 3,
    build: () => ({ title: 'Talent show', body: 'Your school is holding a talent show.', choices: ['Sing', 'Do a comedy routine', 'Skip it'] }),
    resolve: (g, c) => {
      if (c === 2) return say(g, `You skipped the talent show.`);
      const skill = c === 0 ? g.hobbies.singing ?? 0 : player(g).stats.smarts / 2;
      if (chance(0.25 + skill / 120)) {
        adjust(g, { happiness: 10 });
        say(g, `🌟 You crushed it at the talent show! The family was cheering in the front row.`);
      } else {
        adjust(g, { happiness: -6 });
        say(g, `😳 You bombed at the talent show.`);
      }
    },
  },
  {
    id: 'party', minAge: 14, maxAge: 20, weight: 5,
    build: () => ({ title: 'Party invite', body: 'A popular classmate invited you to a party while their parents are away.', choices: ['Go and drink', 'Go but stay sober', 'Stay home'] }),
    resolve: (g, c) => {
      if (c === 0) {
        adjust(g, { happiness: 8, health: -3 });
        if (chance(0.25)) {
          say(g, `🚔 The party got busted. Your family found out.`);
          for (const f of familyOf(g, g.playerId)) if (f.group === 'parents' || f.group === 'grandparents') bump(g, f.id, -6);
        } else say(g, `🍻 You had a wild night at the party.`);
      } else if (c === 1) {
        adjust(g, { happiness: 5 });
        say(g, `🎉 You had fun at the party and kept a clear head.`);
      } else say(g, `🏠 You stayed home.`);
    },
  },
  {
    id: 'cheat', minAge: 11, maxAge: 30, weight: 4,
    build: (g) => (g.education.enrolled ? { title: 'Big exam', body: 'A classmate offers you the answers to tomorrow\'s exam.', choices: ['Use the answers', 'Study honestly', 'Report them'] } : null),
    resolve: (g, c) => {
      const e = g.education.enrolled;
      if (!e) return;
      if (c === 0) {
        if (chance(0.3)) {
          e.grades = clamp(e.grades - 20);
          say(g, `🚫 You got caught cheating and received a zero.`);
        } else {
          e.grades = clamp(e.grades + 10);
          g.karma = clamp(g.karma - 3);
          say(g, `✏️ You aced the exam... dishonestly.`);
        }
      } else if (c === 1) {
        e.grades = clamp(e.grades + 4);
        adjust(g, { smarts: 2 });
        say(g, `📚 You studied honestly for the exam.`);
      } else {
        g.karma = clamp(g.karma + 3);
        say(g, `🧑‍🏫 You reported the cheating ring.`);
      }
    },
  },
  {
    id: 'crush', minAge: 13, maxAge: 17, weight: 4,
    build: (g) => {
      if (partners(g).length && !hasEntitlement('lovers')) return null;
      const gender = candidateGender(g);
      const c = createPerson(g, { birthYear: player(g).birthYear + int(-1, 1), gender, origin: 'met' });
      return { title: 'Crush', body: `You have a huge crush on ${c.first} from school.`, choices: ['Confess your feelings', 'Keep it to yourself'], ctx: { id: c.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 1) {
        delete g.people[p.id];
        return say(g, `You kept your crush a secret.`);
      }
      const r = relation(g, p.id);
      r.context = 'school';
      if (chance(0.3 + (player(g).stats.looks - 50) / 150)) {
        r.romance = 'partner';
        r.knows = true;
        r.accepts = false;
        r.closeness = int(55, 75);
        adjust(g, { happiness: 10 });
        say(g, `💘 ${p.first} likes you too! You're dating.`);
      } else {
        r.social = 'acquaintance';
        r.closeness = 35;
        adjust(g, { happiness: -8 });
        say(g, `💔 ${p.first} just wants to be friends.`);
      }
    },
  },
  {
    id: 'babysit', minAge: 12, maxAge: 19, weight: 4,
    build: (g) => {
      const parents = relatives(g, (f, p) => /Aunt|Uncle|Brother|Sister|Sibling|Cousin/.test(f.label) && p.childIds.some((k) => g.people[k] && ageOf(g, g.people[k]) < 10));
      if (!parents.length) return null;
      const { f, p } = pick(parents);
      return { title: 'Babysitting', body: `Your ${f.label.toLowerCase()} ${p.first} asks you to babysit the little ones this weekend for ${money(60)}.`, choices: ['Sure!', 'Do it for free', 'No thanks'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        g.money += 60;
        bump(g, p.id, 5);
        say(g, `🧸 You babysat for ${p.first} and earned ${money(60)}.`);
      } else if (c === 1) {
        bump(g, p.id, 12);
        g.karma = clamp(g.karma + 2);
        say(g, `🧸 You babysat for ${p.first} for free. They won't forget it.`);
      } else {
        bump(g, p.id, -3);
        say(g, `You turned down babysitting for ${p.first}.`);
      }
    },
  },
  {
    id: 'wedding', minAge: 10, maxAge: 85, weight: 4,
    build: (g) => {
      const rel = relatives(g, (f, p) => f.group !== 'parents' && f.group !== 'grandparents' && ageOf(g, p) >= 21 && ageOf(g, p) < 50 && f.degree <= 3);
      if (!rel.length) return null;
      const { f, p } = pick(rel);
      return { title: 'Family wedding', body: `Your ${f.label.toLowerCase()} ${p.first} is getting married and invited you.`, choices: ['Attend with a nice gift', 'Attend', 'Skip it'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c < 2 && !p.spouseIds.length) {
        const sp = createPerson(g, { birthYear: p.birthYear + int(-4, 4) });
        p.spouseIds.push(sp.id);
        sp.spouseIds.push(p.id);
      }
      if (c === 0) {
        const cost = playerAge(g) < 18 ? 0 : 200;
        g.money -= cost;
        bump(g, p.id, 12);
        adjust(g, { happiness: 6 });
        say(g, `💒 You celebrated ${p.first}'s wedding${cost ? ' and gave a generous gift' : ''}.`);
      } else if (c === 1) {
        bump(g, p.id, 5);
        adjust(g, { happiness: 5 });
        say(g, `💒 You danced at ${p.first}'s wedding.`);
      } else {
        bump(g, p.id, -10);
        say(g, `You skipped ${p.first}'s wedding. People noticed.`);
      }
    },
  },
  {
    id: 'loan', minAge: 22, maxAge: 90, weight: 4,
    build: (g) => {
      if (g.money < 3000) return null;
      const rel = relatives(g, (_f, p) => ageOf(g, p) >= 20);
      if (!rel.length) return null;
      const { f, p } = pick(rel);
      const amt = Math.round(Math.min(g.money * 0.2, int(5, 50) * 100));
      return { title: 'Family loan', body: `Your ${f.label.toLowerCase()} ${p.first} is struggling and asks to borrow ${money(amt)}.`, choices: ['Lend it', 'Give it as a gift', 'Say no'], ctx: { id: p.id, amt } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      const amt = ctx.amt as number;
      if (c === 2) {
        bump(g, p.id, -10);
        return say(g, `You told ${p.first} you couldn't help.`);
      }
      g.money -= amt;
      bump(g, p.id, c === 1 ? 18 : 10);
      g.karma = clamp(g.karma + 4);
      if (c === 0 && chance(0.6)) {
        g.money += amt;
        say(g, `🤝 You lent ${p.first} ${money(amt)}. They paid you back in full.`);
      } else say(g, `🤝 You gave ${p.first} ${money(amt)}${c === 0 ? '. You never saw it again' : ' as a gift'}.`);
    },
  },
  {
    id: 'dispute', minAge: 18, maxAge: 90, weight: 3,
    build: (g) => {
      const rel = relatives(g, (f) => /Uncle|Aunt|Brother|Sister|Sibling|Cousin/.test(f.label));
      if (rel.length < 2) return null;
      const [a, b] = [pick(rel), pick(rel)];
      if (a.p.id === b.p.id) return null;
      return { title: 'Family feud', body: `${a.p.first} and ${b.p.first} are feuding over ${pick(['grandma\'s house', 'an old debt', 'who hosts the holidays', 'a family heirloom', 'the family business'])}. Both want you on their side.`, choices: [`Side with ${a.p.first}`, `Side with ${b.p.first}`, 'Stay neutral', 'Try to mediate'], ctx: { a: a.p.id, b: b.p.id } };
    },
    resolve: (g, c, ctx) => {
      const a = ctx.a as string;
      const b = ctx.b as string;
      if (c === 0) {
        bump(g, a, 10);
        bump(g, b, -15);
      } else if (c === 1) {
        bump(g, b, 10);
        bump(g, a, -15);
      } else if (c === 2) {
        bump(g, a, -2);
        bump(g, b, -2);
      } else if (chance(0.4 + player(g).stats.smarts / 250)) {
        bump(g, a, 8);
        bump(g, b, 8);
        adjust(g, { happiness: 6 });
        return say(g, `🕊️ You brought ${g.people[a].first} and ${g.people[b].first} back together.`);
      } else {
        bump(g, a, -6);
        bump(g, b, -6);
        return say(g, `😬 Your mediation made things worse.`);
      }
      say(g, `⚖️ You ${c === 2 ? 'stayed out of' : 'took a side in'} the family feud.`);
    },
  },
  {
    id: 'stranger', minAge: 16, maxAge: 90, weight: 3, cooldown: 6,
    build: () => ({ title: 'A stranger', body: 'A stranger on the street asks you for $20 to get a bus ticket home.', choices: ['Give $20', 'Buy them a meal instead', 'Walk away'] }),
    resolve: (g, c) => {
      if (c === 0) {
        g.money -= 20;
        g.karma = clamp(g.karma + 4);
        say(g, `🚌 You gave a stranger $20.`);
      } else if (c === 1) {
        g.money -= 15;
        g.karma = clamp(g.karma + 5);
        adjust(g, { happiness: 3 });
        say(g, `🥪 You bought a stranger lunch. They told you their life story.`);
      } else say(g, `You walked away.`);
    },
  },
  {
    id: 'tip', minAge: 21, maxAge: 80, weight: 3, cooldown: 6,
    build: (g) => (g.money >= 5000 ? { title: 'Hot tip', body: 'Someone swears a new cryptocurrency is about to explode. Invest $5,000?', choices: ['Invest $5,000', 'Pass'] } : null),
    resolve: (g, c) => {
      if (c === 1) return say(g, `You passed on the crypto tip.`);
      g.money -= 5000;
      const r = random();
      if (r < 0.1) {
        const win = int(20, 80) * 1000;
        g.money += win;
        say(g, `🚀 The coin mooned! You cashed out ${money(win)}.`);
      } else if (r < 0.4) {
        g.money += 6000;
        say(g, `📈 You made a small profit on the coin.`);
      } else say(g, `📉 The coin collapsed. You lost $5,000.`);
    },
  },
  {
    id: 'jury', minAge: 18, maxAge: 75, weight: 2, cooldown: 8,
    build: () => ({ title: 'Jury duty', body: 'You\'ve been summoned for jury duty.', choices: ['Serve', 'Try to get out of it'] }),
    resolve: (g, c) => {
      if (c === 0) {
        g.karma = clamp(g.karma + 2);
        say(g, `⚖️ You served on a jury in a ${pick(['robbery', 'fraud', 'custody', 'arson'])} case.`);
      } else say(g, chance(0.5) ? `You got out of jury duty.` : `The judge wasn't buying it. You served anyway.`);
    },
  },
  {
    id: 'movein', minAge: 25, maxAge: 80, weight: 3,
    build: (g) => {
      const old = relatives(g, (f, p) => (f.group === 'grandparents' || f.group === 'parents' || /Aunt|Uncle/.test(f.label)) && ageOf(g, p) >= 70 && !g.relations[p.id]?.household);
      if (!old.length) return null;
      const { f, p } = pick(old);
      return { title: 'A place to stay', body: `Your ${f.label.toLowerCase()} ${p.first} (${ageOf(g, p)}) can no longer live alone. The family is asking who will take ${p.gender === 'male' ? 'him' : p.gender === 'female' ? 'her' : 'them'} in.`, choices: ['Take them in', 'Help pay for a care home ($8,000)', 'Let someone else handle it'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        relation(g, p.id).household = true;
        bump(g, p.id, 15);
        g.karma = clamp(g.karma + 5);
        for (const f of familyOf(g, g.playerId)) if (f.degree <= 2) bump(g, f.id, 3);
        say(g, `🏡 ${p.first} moved in with you. The whole family is grateful.`);
      } else if (c === 1) {
        g.money -= 8000;
        bump(g, p.id, 5);
        say(g, `🏥 You helped pay for ${p.first}'s care home.`);
      } else {
        bump(g, p.id, -8);
        say(g, `You left ${p.first}'s care to other relatives.`);
      }
    },
  },
  {
    id: 'holiday', minAge: 20, maxAge: 95, weight: 4,
    build: () => ({ title: 'Holidays', body: 'It\'s your turn to host the extended family for the holidays.', choices: ['Host a huge feast ($1,500)', 'Host a potluck', 'Make an excuse'] }),
    resolve: (g, c) => {
      const fam = familyOf(g, g.playerId).filter((f) => isAlive(g.people[f.id]) && f.degree <= 3);
      if (c === 0) {
        g.money -= 1500;
        fam.forEach((f) => bump(g, f.id, int(3, 8)));
        adjust(g, { happiness: 6 });
        say(g, `🦃 You hosted an unforgettable holiday feast for ${fam.length} relatives.`);
      } else if (c === 1) {
        fam.forEach((f) => bump(g, f.id, int(1, 4)));
        adjust(g, { happiness: 4 });
        say(g, `🥘 You hosted a cozy holiday potluck.`);
      } else {
        fam.forEach((f) => bump(g, f.id, -int(1, 4)));
        say(g, `You skipped hosting. Your relatives grumbled.`);
      }
    },
  },
  {
    id: 'midlife', minAge: 40, maxAge: 55, weight: 2, once: true,
    build: () => ({ title: 'Midlife crisis', body: 'You wake up wondering what you\'ve done with your life.', choices: ['Buy something fast and red', 'Get a tattoo', 'Take up meditation', 'Shrug it off'] }),
    resolve: (g, c) => {
      if (c === 0) {
        g.money -= 60000;
        g.assets.push({ id: `a${g.year}mid`, kind: 'car', name: 'Red Convertible', value: 60000, purchasePrice: 60000, upkeep: 3000, condition: 100, boughtYear: g.year });
        adjust(g, { happiness: 10 });
        say(g, `🏎️ You bought a red convertible. You feel 25 again.`);
      } else if (c === 1) {
        adjust(g, { happiness: 6, looks: chance(0.5) ? 2 : -2 });
        say(g, `🖋️ You got a ${pick(['dragon', 'koi fish', 'family crest', 'rose'])} tattoo.`);
      } else if (c === 2) {
        adjust(g, { happiness: 8 });
        say(g, `🧘 You found inner peace through meditation.`);
      } else say(g, `You shrugged off the existential dread.`);
    },
  },
  {
    id: 'mugging', minAge: 16, maxAge: 90, weight: 2, cooldown: 8,
    build: () => ({ title: 'Mugged!', body: 'A mugger corners you in an alley and demands your wallet.', choices: ['Hand it over', 'Fight back', 'Run'] }),
    resolve: (g, c) => {
      if (c === 0) {
        const amt = Math.min(Math.max(0, g.money), int(20, 300));
        g.money -= amt;
        say(g, `🦹 You handed over your wallet${amt ? ` and lost ${money(amt)}` : ''}.`);
      } else if (c === 1) {
        if (chance(0.45 + (player(g).stats.health - 50) / 200)) {
          adjust(g, { happiness: 6 });
          say(g, `👊 You fought off the mugger!`);
        } else {
          adjust(g, { health: -int(8, 20) });
          say(g, `🤕 The mugger hurt you badly.`);
        }
      } else say(g, chance(0.7) ? `🏃 You got away.` : `🏃 You tripped while running and scraped your knees.`);
    },
  },
  {
    id: 'stray', minAge: 6, maxAge: 90, weight: 2,
    build: (g) => (g.pets.length < 4 ? { title: 'Stray animal', body: `A scruffy ${pick(['dog', 'cat'])} follows you home.`, choices: ['Keep it', 'Take it to a shelter'] } : null),
    resolve: (g, c) => {
      if (c === 0) {
        const m = g.money;
        adoptPet(g, 'shelter');
        g.money = m;
      } else say(g, `🐾 You took the stray to a shelter.`);
    },
  },
  {
    id: 'dna', minAge: 18, maxAge: 80, weight: 2, once: true,
    build: () => ({ title: 'DNA test', body: 'You got an ancestry DNA kit as a gift. Send it in?', choices: ['Send it in', 'Toss it'] }),
    resolve: (g, c) => {
      if (c === 1) return say(g, `You tossed the DNA kit.`);
      const me = player(g);
      const parent = me.parentIds.map((id) => g.people[id]).find(Boolean);
      if (parent && chance(0.35)) {
        const sib = createPerson(g, { birthYear: me.birthYear + int(-12, 12), parentIds: [parent.id] });
        if (sib.birthYear > g.year) sib.birthYear = g.year - 1;
        const r = relation(g, sib.id);
        r.closeness = 30;
        say(g, `🧬 Your DNA results revealed a half-sibling you never knew about: ${fullName(sib)}! It seems your ${parent.gender === 'male' ? 'father' : parent.gender === 'female' ? 'mother' : 'parent'} ${parent.first} has some explaining to do.`);
        bump(g, parent.id, -10);
      } else say(g, `🧬 Your DNA results came back: ${int(20, 60)}% ${pick(['Iberian', 'West African', 'Scandinavian', 'East Asian', 'Levantine', 'Celtic', 'Slavic', 'South Asian'])}, plus a long tail of surprises.`);
    },
  },
  {
    id: 'grandkids', minAge: 55, maxAge: 100, weight: 4,
    build: (g) => {
      const gk = relatives(g, (f, p) => /Grandson|Granddaughter|Grandchild|Nephew|Niece|Nibling/.test(f.label) && ageOf(g, p) < 16);
      if (!gk.length) return null;
      const { f, p } = pick(gk);
      return { title: 'Summer visit', body: `Your ${f.label.toLowerCase()} ${p.first} wants to spend the summer with you.`, choices: ['Spoil them rotten', 'Teach them a family tradition', 'Not this year'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      if (c === 0) {
        g.money -= 500;
        bump(g, p.id, 15);
        say(g, `🍦 You spoiled ${p.first} all summer.`);
      } else if (c === 1) {
        bump(g, p.id, 12);
        adjust(g, { happiness: 6 });
        say(g, `🪡 You taught ${p.first} ${pick(['the family recipe', 'how to fish', 'an old folk song', 'to sew', 'how to play cards'])}.`);
      } else {
        bump(g, p.id, -8);
        say(g, `You told ${p.first} maybe next year.`);
      }
    },
  },
  {
    id: 'carehome', minAge: 78, maxAge: 120, weight: 3, cooldown: 6,
    build: (g) => {
      const kids = relatives(g, (f, p) => f.group === 'children' && ageOf(g, p) >= 30);
      return { title: 'Getting older', body: 'Your family thinks you shouldn\'t live on your own anymore.', choices: ['Move into a retirement home', ...(kids.length ? [`Move in with ${kids[0].p.first}`] : []), 'Refuse — I\'m fine!'], ctx: { id: kids[0]?.p.id ?? '' } };
    },
    resolve: (g, c, ctx) => {
      const hasKid = !!ctx.id;
      if (c === 0) {
        adjust(g, { health: 4, happiness: -2 });
        g.livesWithFamily = false;
        say(g, `🏥 You moved into a retirement home.`);
      } else if (c === 1 && hasKid) {
        relation(g, ctx.id as string).household = true;
        g.livesWithFamily = true;
        adjust(g, { happiness: 6 });
        say(g, `🏡 You moved in with ${P(g, ctx).first}'s family.`);
      } else {
        adjust(g, { happiness: 3, health: -3 });
        say(g, `You insisted on staying independent.`);
      }
    },
  },
  {
    id: 'headhunter', minAge: 24, maxAge: 64, weight: 2,
    build: (g) => (g.job ? { title: 'Headhunter', body: 'A competitor wants to poach you with a 25% raise.', choices: ['Take the offer', 'Use it to negotiate', 'Stay loyal'] } : null),
    resolve: (g, c) => {
      const job = g.job;
      if (!job) return;
      if (c === 0) {
        job.salary = Math.round(job.salary * 1.25);
        job.performance = 55;
        job.yearsInRole = 0;
        say(g, `💼 You jumped ship for a ${money(job.salary)} salary.`);
      } else if (c === 1) {
        if (chance(0.6)) {
          job.salary = Math.round(job.salary * 1.12);
          say(g, `💵 Your boss matched part of the offer. New salary: ${money(job.salary)}.`);
        } else {
          job.performance = clamp(job.performance - 10);
          say(g, `😬 Your boss called your bluff.`);
        }
      } else {
        job.performance = clamp(job.performance + 8);
        say(g, `🤝 You stayed loyal. Your boss noticed.`);
      }
    },
  },
  {
    id: 'secret', minAge: 16, maxAge: 90, weight: 2, cooldown: 10,
    build: (g) => {
      const elders = relatives(g, (f) => f.group === 'grandparents' || /Great-/.test(f.label));
      if (!elders.length) return null;
      const { f, p } = pick(elders);
      return { title: 'Family secret', body: `While cleaning the attic, you find a box of letters belonging to your ${f.label.toLowerCase()} ${p.first}.`, choices: ['Read them', 'Ask them about it', 'Put the box back'], ctx: { id: p.id } };
    },
    resolve: (g, c, ctx) => {
      const p = P(g, ctx);
      const secrets = [`${p.first} was once engaged to someone else entirely`, `${p.first} was a celebrated jazz singer in their youth`, `${p.first} quietly paid for a cousin's surgery decades ago`, `${p.first} had a twin who was given up for adoption`, `${p.first} won and lost a fortune at cards`];
      if (c === 0) {
        if (chance(0.3)) bump(g, p.id, -8);
        say(g, `✉️ You learned that ${pick(secrets)}.`);
      } else if (c === 1) {
        bump(g, p.id, 10);
        say(g, `☕ ${p.first} told you the whole story over tea: ${pick(secrets).replace(p.first, 'they')}.`);
      } else say(g, `You put the box back unopened.`);
    },
  },
];

for (const e of EVENTS) defineHandler(`ev.${e.id}`, e.resolve);

/** Add more random events (e.g. the moral dilemmas in dilemmas.ts). */
export function registerEvents(list: LifeEvent[]): void {
  for (const e of list) {
    if (EVENTS.some((x) => x.id === e.id)) continue;
    EVENTS.push(e);
    defineHandler(`ev.${e.id}`, e.resolve);
  }
}

export function randomEvents(g: GameState): void {
  if (g.crime.prison) return;
  const age = playerAge(g);
  let n = chance(0.75) ? 1 : 0;
  if (chance(0.2)) n++;
  const used = new Set<string>();
  for (let i = 0; i < n; i++) {
    const hist = (g.eventHistory ??= {});
    const pool = EVENTS.filter((e) => {
      if (age < e.minAge || age > e.maxAge || used.has(e.id)) return false;
      const last = hist[e.id];
      if (last === undefined) return true;
      return !e.once && g.year - last >= (e.cooldown ?? 4);
    });
    for (let tries = 0; tries < 8; tries++) {
      const e = pickWeighted(pool, (x) => x.weight);
      if (!e) break;
      used.add(e.id);
      const b = e.build(g);
      if (!b) continue;
      hist[e.id] = g.year;
      ask(g, `ev.${e.id}`, b.title, b.body, b.choices, b.ctx ?? {});
      break;
    }
  }
}

export const eventCount = () => EVENTS.length;
