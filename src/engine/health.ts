import { adjust, clamp, diminish, fullName, money, playerAge, player, relation, say, spend } from './core';
import { createPerson } from './family';
import { religionById } from './faiths';
import { perfMult } from './minigames';
import { ask, defineHandler } from './prompts';
import { chance, int, pick, random, uid } from './rng';
import type { GameState, Illness } from './types';
import { reshapeFeature } from './appearance';

const ILLNESSES: { name: string; severity: number; chronic: boolean; minAge: number; weight: number }[] = [
  { name: 'the flu', severity: 4, chronic: false, minAge: 0, weight: 10 },
  { name: 'pneumonia', severity: 10, chronic: false, minAge: 0, weight: 3 },
  { name: 'a broken arm', severity: 5, chronic: false, minAge: 4, weight: 4 },
  { name: 'migraines', severity: 3, chronic: true, minAge: 12, weight: 4 },
  { name: 'depression', severity: 4, chronic: true, minAge: 13, weight: 4 },
  { name: 'anxiety', severity: 3, chronic: true, minAge: 12, weight: 4 },
  { name: 'asthma', severity: 3, chronic: true, minAge: 0, weight: 3 },
  { name: 'high blood pressure', severity: 4, chronic: true, minAge: 35, weight: 5 },
  { name: 'type 2 diabetes', severity: 5, chronic: true, minAge: 35, weight: 4 },
  { name: 'heart disease', severity: 9, chronic: true, minAge: 45, weight: 3 },
  { name: 'cancer', severity: 15, chronic: false, minAge: 30, weight: 2 },
  { name: 'arthritis', severity: 3, chronic: true, minAge: 50, weight: 4 },
  { name: 'kidney stones', severity: 4, chronic: false, minAge: 20, weight: 3 },
  { name: 'a slipped disc', severity: 5, chronic: false, minAge: 25, weight: 3 },
];

export function illnessYear(g: GameState): void {
  const me = player(g);
  const age = playerAge(g);
  // Untreated illnesses damage health.
  for (const ill of g.illnesses) {
    if (g.yearFlags[`treated:${ill.id}`]) continue;
    const hit = ill.chronic ? (chance(0.6) ? Math.ceil(ill.severity / 3) : 0) : ill.severity;
    adjust(g, { health: -hit, happiness: -Math.ceil(ill.severity / 3) });
  }
  // Non-chronic illnesses can clear up by themselves.
  g.illnesses = g.illnesses.filter((ill) => {
    if (!ill.chronic && ill.name !== 'cancer' && chance(0.45)) {
      say(g, `🩺 You recovered from ${ill.name}.`);
      return false;
    }
    return true;
  });
  const p = 0.05 + Math.max(0, age - 40) * 0.004 + (60 - me.stats.health) / 400;
  if (chance(clamp(p, 0.02, 0.4))) {
    const pool = ILLNESSES.filter((i) => age >= i.minAge && !g.illnesses.some((x) => x.name === i.name));
    if (!pool.length) return;
    const total = pool.reduce((s, i) => s + i.weight, 0);
    let r = random() * total;
    const pickI = pool.find((i) => (r -= i.weight) <= 0) ?? pool[0];
    const ill: Illness = { id: uid('i'), name: pickI.name, severity: pickI.severity, chronic: pickI.chronic, diagnosedYear: g.year };
    g.illnesses.push(ill);
    say(g, `🤒 You were diagnosed with ${ill.name}.`);
  }
}

export function visitDoctor(g: GameState): void {
  if (!g.illnesses.length) {
    if (!spend(g, 150, 'a checkup')) return;
    adjust(g, { health: diminish(g, 'checkup', 1) ? 2 : 0 });
    say(g, `🩺 The doctor gave you a clean bill of health.`);
    return;
  }
  const ill = g.illnesses[0];
  const cost = ill.severity * (ill.name === 'cancer' ? 9000 : 400);
  if (!spend(g, cost, `treatment for ${ill.name}`)) return;
  g.yearFlags[`treated:${ill.id}`] = 1;
  const success = chance(ill.chronic ? 0.25 : ill.name === 'cancer' ? 0.5 : 0.8);
  if (success) {
    g.illnesses = g.illnesses.filter((x) => x.id !== ill.id);
    say(g, `💊 The doctor ${ill.chronic ? 'got' : 'cured'} your ${ill.name}${ill.chronic ? ' under control for good' : ''}.`);
    adjust(g, { health: 5, happiness: 4 });
  } else {
    say(g, `💊 Treatment for ${ill.name} helped a little this year, but it isn't gone.`);
    adjust(g, { health: 2 });
  }
}

interface Activity {
  id: string;
  label: string;
  emoji: string;
  minAge: number;
  cost?: number;
  /** Mini-game key (see minigames.ts); its score scales the boost. */
  game?: string;
  run: (g: GameState, perf?: number) => void;
}

const simple = (key: string, text: string, eff: Parameters<typeof adjust>[1], max = 3) => (g: GameState, perf?: number) => {
  const k = diminish(g, key, max) * (perf === undefined ? 1 : perfMult(perf));
  if (!k) {
    say(g, `You've done enough of that this year.`);
    return;
  }
  const scaled = Object.fromEntries(Object.entries(eff).map(([s, v]) => [s, Math.round((v as number) * k)]));
  adjust(g, scaled);
  say(g, text);
};

function meetSomeone(g: GameState, context: string, romantic: boolean): void {
  const age = playerAge(g);
  const p = createPerson(g, { birthYear: g.year - clamp(age + int(-6, 6), 18, 80), origin: 'met' });
  const r = relation(g, p.id);
  r.context = context;
  r.closeness = int(25, 55);
  if (romantic) {
    r.romance = 'fling';
    r.knows = false;
    r.accepts = chance(p.openness / 100);
    say(g, `💋 You hooked up with ${fullName(p)} at the ${context}.`);
    adjust(g, { happiness: 6 });
  } else {
    r.social = 'acquaintance';
    say(g, `👋 You met ${fullName(p)} at the ${context}.`);
  }
}

export const ACTIVITIES: Activity[] = [
  { id: 'gym', label: 'Go to the gym', emoji: '🏋️', minAge: 12, game: 'activity:gym', run: simple('gym', '🏋️ You had a great workout.', { health: 5, looks: 2, happiness: 1 }) },
  { id: 'run', label: 'Go for a run', emoji: '🏃', minAge: 8, game: 'activity:run', run: simple('run', '🏃 You went for a long run.', { health: 4, happiness: 2 }) },
  { id: 'meditate', label: 'Meditate', emoji: '🧘', minAge: 8, game: 'activity:meditate', run: simple('meditate', '🧘 You meditated and felt centered.', { happiness: 5, health: 1 }) },
  { id: 'library', label: 'Visit the library', emoji: '📖', minAge: 6, game: 'activity:library', run: simple('library', '📖 You read a stack of books.', { smarts: 4, happiness: 1 }) },
  {
    id: 'doctor', label: 'See a doctor', emoji: '🩺', minAge: 0, run: visitDoctor,
  },
  {
    id: 'therapy', label: 'See a therapist', emoji: '🛋️', minAge: 12, cost: 200, game: 'activity:therapy',
    run: (g, perf) => {
      if (!spend(g, 200, 'therapy')) return;
      simple('therapy', '🛋️ Therapy helped you work through some things.', { happiness: 9 }, 2)(g, perf);
      const dep = g.illnesses.find((i) => ['depression', 'anxiety'].includes(i.name));
      if (dep && chance(0.3)) {
        g.illnesses = g.illnesses.filter((i) => i !== dep);
        say(g, `Your ${dep.name} has improved dramatically.`);
      }
    },
  },
  {
    id: 'spa', label: 'Spa day', emoji: '💆', minAge: 16, cost: 400,
    run: (g) => spend(g, 400, 'a spa day') && simple('spa', '💆 You enjoyed a relaxing spa day.', { happiness: 6, looks: 2 }, 2)(g),
  },
  {
    id: 'vacation', label: 'Take a vacation', emoji: '✈️', minAge: 18, cost: 4000,
    run: (g) => {
      if (!spend(g, 4000, 'a vacation')) return;
      simple('vacation', `✈️ You took a vacation to ${pick(['the coast', 'the mountains', 'a tropical island', 'a historic city', 'a desert resort'])}.`, { happiness: 14, health: 2 }, 2)(g);
      if (chance(0.25)) meetSomeone(g, 'resort', chance(0.5));
    },
  },
  {
    id: 'nightclub', label: 'Go clubbing', emoji: '🪩', minAge: 18, game: 'activity:nightclub',
    run: (g, perf) => {
      simple('club', '🪩 You danced the night away.', { happiness: 6, health: -1 }, 3)(g, perf);
      if (chance(0.35)) meetSomeone(g, 'nightclub', chance(0.6));
      else if (chance(0.06)) {
        say(g, `🍸 Someone spiked your drink. You woke up feeling awful.`);
        adjust(g, { health: -8, happiness: -6 });
      }
    },
  },
  {
    id: 'volunteer', label: 'Volunteer', emoji: '🤲', minAge: 10, game: 'activity:volunteer',
    run: (g, perf) => {
      simple('volunteer', '🤲 You volunteered in your community.', { happiness: 5 }, 2)(g, perf);
      g.karma = clamp(g.karma + 4);
    },
  },
  {
    id: 'worship', label: 'Attend a place of worship', emoji: '🕊️', minAge: 0, game: 'activity:worship',
    run: (g, perf) => {
      const faith = religionById(g.religion);
      simple('worship', faith ? `${faith.emoji} You attended ${faith.place} and felt at peace.` : '🕊️ You visited a quiet sanctuary and felt at peace.', { happiness: 4 }, 2)(g, perf);
      g.karma = clamp(g.karma + 2);
    },
  },
  {
    id: 'surgery', label: 'Plastic surgery', emoji: '💉', minAge: 18, cost: 9000,
    run: (g) => {
      if (!spend(g, 9000, 'plastic surgery')) return;
      if (chance(0.15)) {
        say(g, `😱 Your plastic surgery was botched!`);
        adjust(g, { looks: -15, happiness: -12, health: -5 });
      } else {
        const part = reshapeFeature(player(g));
        say(g, `✨ Your plastic surgery was a success${part ? `: you now have a ${part}` : ''}.`);
        adjust(g, { looks: int(8, 16), happiness: 6 });
      }
    },
  },
  {
    id: 'diet', label: 'Choose a diet', emoji: '🥗', minAge: 12,
    run: (g) => ask(g, 'health.diet', 'Diet', 'Pick a diet for this year.', ['Mediterranean', 'Vegan', 'Keto', 'Fast food everything', 'Never mind']),
  },
  {
    id: 'lottery', label: 'Buy a lottery ticket', emoji: '🎟️', minAge: 18, cost: 10,
    run: (g) => {
      if (!spend(g, 10, 'a lottery ticket')) return;
      playLottery(g);
    },
  },
  {
    id: 'casino', label: 'Visit the casino', emoji: '🎰', minAge: 21,
    run: (g) => ask(g, 'health.casino', 'Casino', `How much will you bet? You have ${money(g.money)}.`, ['$100', '$1,000', '$10,000', '$100,000', 'Leave']),
  },
];

function playLottery(g: GameState): void {
  const r = random();
  if (r < 0.00002) {
    const prize = int(5, 80) * 1_000_000;
    g.money += prize;
    say(g, `🤑 YOU WON THE LOTTERY! ${money(prize)}!`);
    adjust(g, { happiness: 40 });
    g.fame.fame = clamp(g.fame.fame + 10);
  } else if (r < 0.01) {
    const prize = int(1, 20) * 100;
    g.money += prize;
    say(g, `🎟️ You won ${money(prize)} on a lottery ticket.`);
  } else say(g, `🎟️ Your lottery ticket was a dud.`);
}

defineHandler('health.diet', (g, c) => {
  const diets: [string, Parameters<typeof adjust>[1]][] = [
    ['Mediterranean', { health: 6, happiness: 2 }],
    ['vegan', { health: 5, looks: 1 }],
    ['keto', { health: 2, looks: 3, happiness: -2 }],
    ['all-fast-food', { health: -8, happiness: 5, looks: -3 }],
  ];
  if (c >= diets.length) return;
  if (!diminish(g, 'diet', 1)) {
    say(g, `You already changed your diet this year.`);
    return;
  }
  adjust(g, diets[c][1]);
  say(g, `🥗 You went on a ${diets[c][0]} diet.`);
});

defineHandler('health.casino', (g, c) => {
  const bets = [100, 1000, 10000, 100000];
  if (c >= bets.length) return;
  const bet = bets[c];
  if (g.money < bet) {
    say(g, `The casino won't take a bet you can't cover.`);
    return;
  }
  if (chance(0.46)) {
    g.money += bet;
    g.addictions.gambling = clamp((g.addictions.gambling ?? 0) + 7);
    say(g, `🎰 You won ${money(bet)} at the casino!`);
    adjust(g, { happiness: 6 });
  } else {
    g.money -= bet;
    g.addictions.gambling = clamp((g.addictions.gambling ?? 0) + 7);
    say(g, `🎰 You lost ${money(bet)} at the casino.`);
    adjust(g, { happiness: -5 });
  }
});

export function activitiesFor(g: GameState): Activity[] {
  const age = playerAge(g);
  return ACTIVITIES.filter((a) => age >= a.minAge);
}
