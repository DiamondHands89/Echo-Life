import { adjust, clamp, diminish, money, playerAge, player, say } from './core';
import { familyOf } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int } from './rng';
import type { GameState } from './types';

export interface CrimeDef {
  id: string;
  label: string;
  emoji: string;
  minAge: number;
  success: number; // base success probability
  reward: [number, number];
  sentence: [number, number]; // years if convicted as an adult
  needsJob?: boolean;
}

export const CRIMES: CrimeDef[] = [
  { id: 'shoplift', label: 'Shoplift', emoji: '🛒', minAge: 10, success: 0.7, reward: [20, 300], sentence: [0, 1] },
  { id: 'pickpocket', label: 'Pickpocket', emoji: '👛', minAge: 12, success: 0.6, reward: [20, 600], sentence: [0, 1] },
  { id: 'vandalism', label: 'Vandalize property', emoji: '🎨', minAge: 10, success: 0.75, reward: [0, 0], sentence: [0, 1] },
  { id: 'scam', label: 'Run an online scam', emoji: '💻', minAge: 16, success: 0.55, reward: [1000, 40000], sentence: [1, 5] },
  { id: 'burglary', label: 'Burglary', emoji: '🏚️', minAge: 15, success: 0.55, reward: [500, 18000], sentence: [1, 4] },
  { id: 'gta', label: 'Grand theft auto', emoji: '🚗', minAge: 15, success: 0.5, reward: [3000, 45000], sentence: [2, 6] },
  { id: 'embezzle', label: 'Embezzle from work', emoji: '🧾', minAge: 18, success: 0.5, reward: [5000, 250000], sentence: [3, 10], needsJob: true },
  { id: 'bank', label: 'Rob a bank', emoji: '🏦', minAge: 18, success: 0.25, reward: [20000, 600000], sentence: [8, 20] },
];

export function crimesFor(g: GameState): CrimeDef[] {
  return CRIMES.filter((c) => playerAge(g) >= c.minAge && (!c.needsJob || g.job));
}

export function commitCrime(g: GameState, id: string): void {
  const c = CRIMES.find((x) => x.id === id);
  if (!c || g.crime.prison) return;
  const k = diminish(g, `crime:${id}`, 3);
  const st = player(g).stats;
  const p = c.success + (st.smarts - 50) / 300 + (g.crime.notoriety > 50 ? -0.1 : 0) - (k === 0 ? 0.25 : 0) + (g.luxury?.pathId === 'mob' ? 0.1 : 0);
  if (chance(clamp(p, 0.05, 0.95))) {
    const loot = int(c.reward[0], c.reward[1]);
    g.money += loot;
    g.crime.notoriety = clamp(g.crime.notoriety + 3);
    g.karma = clamp(g.karma - 4);
    say(g, `${c.emoji} You pulled off the ${c.label.toLowerCase()}${loot ? ` and got away with ${money(loot)}` : ''}.`);
    adjust(g, { happiness: 3 });
    return;
  }
  g.karma = clamp(g.karma - 6);
  say(g, `🚓 You were caught attempting to ${c.label.toLowerCase()}!`);
  arrest(g, c.label.toLowerCase(), c.sentence);
}

/** Begin a trial for a crime. */
export function arrest(g: GameState, crime: string, sentence: [number, number]): void {
  const minor = playerAge(g) < 18;
  const max = minor ? Math.min(2, sentence[1]) : sentence[1];
  const years = int(sentence[0], Math.max(sentence[0], max));
  ask(g, 'crime.trial', 'Arrested', `You were charged with ${crime}. You face up to ${max} year${max === 1 ? '' : 's'}${minor ? ' in juvenile detention' : ' in prison'}.`, [
    'Use a public defender',
    'Hire a top lawyer ($25,000)',
    'Ask family to pay for a lawyer',
    'Plead guilty for a lighter sentence',
  ], { crime, years });
}

defineHandler('crime.trial', (g, c, ctx) => {
  let years = ctx.years as number;
  const crime = ctx.crime as string;
  let acquit = 0.2;
  if (c === 1) {
    if (g.money >= 25000) {
      g.money -= 25000;
      acquit = 0.55;
    } else say(g, `You couldn't afford a top lawyer, so you got a public defender.`);
  } else if (c === 2) {
    const backer = familyOf(g, g.playerId)
      .map((f) => g.people[f.id])
      .filter((p) => !p.deathYear && p.wealth >= 25000 && (g.relations[p.id]?.closeness ?? 0) > 50)
      .sort((a, b) => b.wealth - a.wealth)[0];
    if (backer && chance(0.7)) {
      backer.wealth -= 25000;
      acquit = 0.55;
      say(g, `🤝 ${backer.first} paid for a lawyer to defend you.`);
    } else say(g, `Nobody in your family would pay for your lawyer.`);
  } else if (c === 3) {
    acquit = 0;
    years = Math.max(0, Math.floor(years * 0.5));
  }
  if (chance(acquit)) {
    say(g, `⚖️ You were found not guilty of ${crime}!`);
    adjust(g, { happiness: 10 });
    return;
  }
  g.crime.record.push({ year: g.year, crime, sentence: years });
  g.crime.notoriety = clamp(g.crime.notoriety + 8);
  if (years <= 0) {
    const fine = int(200, 2500);
    g.money -= fine;
    say(g, `⚖️ You were convicted of ${crime} and fined ${money(fine)}.`);
    return;
  }
  sendToPrison(g, crime, years);
});

export function sendToPrison(g: GameState, crime: string, years: number): void {
  g.crime.prison = { yearsLeft: years, totalSentence: years, crime, behavior: 50, escapedAttempts: 0 };
  g.crime.fugitive = false;
  say(g, `⛓️ You were sentenced to ${years} year${years === 1 ? '' : 's'} ${playerAge(g) < 18 ? 'in juvenile detention' : 'in prison'} for ${crime}.`);
  adjust(g, { happiness: -20 });
  for (const f of familyOf(g, g.playerId)) {
    const r = g.relations[f.id];
    if (r && f.degree <= 2) r.closeness = clamp(r.closeness - int(3, 10));
  }
}

// --------------------------------------------------------------- in prison

export interface PrisonAction {
  id: string;
  label: string;
  run: (g: GameState) => void;
}

export const PRISON_ACTIONS: PrisonAction[] = [
  {
    id: 'behave', label: 'Keep your head down',
    run: (g) => {
      const pr = g.crime.prison!;
      pr.behavior = clamp(pr.behavior + Math.round(10 * diminish(g, 'behave', 3)));
      say(g, `😇 You kept out of trouble and followed the rules.`);
    },
  },
  {
    id: 'workout', label: 'Work out in the yard',
    run: (g) => {
      const k = diminish(g, 'yard', 3);
      adjust(g, { health: Math.round(5 * k), looks: Math.round(2 * k) });
      say(g, `🏋️ You worked out in the prison yard.`);
    },
  },
  {
    id: 'library', label: 'Study in the prison library',
    run: (g) => {
      adjust(g, { smarts: Math.round(4 * diminish(g, 'plib', 3)) });
      say(g, `📚 You spent hours in the prison library.`);
    },
  },
  {
    id: 'gang', label: 'Join a prison gang',
    run: (g) => {
      const pr = g.crime.prison!;
      if (pr.gang) {
        say(g, `You're already in a prison gang.`);
        return;
      }
      if (chance(0.6)) {
        pr.gang = true;
        pr.behavior = clamp(pr.behavior - 15);
        say(g, `🦂 You were jumped into a prison gang. You feel safer — and more watched.`);
      } else {
        adjust(g, { health: -12 });
        say(g, `🤕 The gang rejected you and roughed you up.`);
      }
    },
  },
  {
    id: 'appeal', label: 'File an appeal',
    run: (g) => {
      const pr = g.crime.prison!;
      if (!diminish(g, 'appeal', 1)) {
        say(g, `Your appeal is still being reviewed.`);
        return;
      }
      if (g.money < 5000) {
        say(g, `You can't afford an appeal lawyer (${money(5000)}).`);
        return;
      }
      g.money -= 5000;
      if (chance(0.15)) {
        const cut = Math.max(1, Math.floor(pr.yearsLeft / 2));
        pr.yearsLeft -= cut;
        say(g, `⚖️ Your appeal succeeded! ${cut} year${cut === 1 ? '' : 's'} were cut from your sentence.`);
        if (pr.yearsLeft <= 0) release(g, 'after a successful appeal');
      } else say(g, `⚖️ Your appeal was denied.`);
    },
  },
  {
    id: 'riot', label: 'Start a riot',
    run: (g) => {
      const pr = g.crime.prison!;
      pr.behavior = clamp(pr.behavior - 30);
      if (chance(0.3)) adjust(g, { health: -int(10, 25) });
      pr.yearsLeft += int(1, 3);
      say(g, `🔥 You started a riot. Guards added time to your sentence.`);
    },
  },
  {
    id: 'escape', label: 'Attempt to escape',
    run: (g) => {
      const pr = g.crime.prison!;
      pr.escapedAttempts++;
      const p = 0.12 + (player(g).stats.smarts - 50) / 400 + (pr.gang ? 0.05 : 0);
      if (chance(clamp(p, 0.03, 0.3))) {
        g.crime.prison = null;
        g.crime.fugitive = true;
        g.crime.notoriety = clamp(g.crime.notoriety + 20);
        say(g, `🏃 You escaped from prison! You're now a fugitive.`);
        adjust(g, { happiness: 15 });
      } else {
        pr.yearsLeft += int(2, 5);
        pr.behavior = clamp(pr.behavior - 25);
        say(g, `🚨 Your escape attempt failed. Years were added to your sentence.`);
      }
    },
  },
];

function release(g: GameState, how: string): void {
  g.crime.prison = null;
  say(g, `🔓 You were released from prison ${how}.`);
  adjust(g, { happiness: 15 });
}

export function prisonYear(g: GameState): void {
  if (g.crime.fugitive && chance(0.25)) {
    say(g, `🚔 Police tracked you down. You're going back to prison.`);
    sendToPrison(g, 'escaping custody', int(3, 8));
    return;
  }
  const pr = g.crime.prison;
  if (!pr) return;
  pr.yearsLeft--;
  adjust(g, { happiness: -4 });
  if (chance(pr.gang ? 0.1 : 0.2)) {
    say(g, `🔪 You were attacked by another inmate.`);
    adjust(g, { health: -int(5, 20) });
  }
  if (pr.yearsLeft <= 0) {
    release(g, 'after serving your sentence');
    return;
  }
  const served = pr.totalSentence - pr.yearsLeft;
  if (served >= pr.totalSentence / 2 && pr.behavior >= 70 && chance(0.35)) {
    release(g, 'on parole for good behavior');
    return;
  }
  // Family visits from the extended family.
  const visitor = familyOf(g, g.playerId).map((f) => g.people[f.id]).find((p) => !p.deathYear && (g.relations[p.id]?.closeness ?? 0) > 70);
  if (visitor && chance(0.5)) {
    say(g, `👪 ${visitor.first} came to visit you in prison.`);
    adjust(g, { happiness: 4 });
  }
}
