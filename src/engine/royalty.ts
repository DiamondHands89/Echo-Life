// Royalty: being born into a monarchy's royal house. The line of succession
// runs through the family tree (eldest-first, gender-neutral primogeniture).

import { adjust, clamp, diminish, fullName, isAlive, money, playerAge, player, say } from './core';
import { kinLabel } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, pick } from './rng';
import type { GameState, Person } from './types';
import { countryById } from './world';

/** Living descendants of the monarch in order of succession. */
export function successionLine(g: GameState): string[] {
  const r = g.royal;
  if (!r) return [];
  const out: string[] = [];
  const walk = (id: string) => {
    const p = g.people[id];
    if (!p) return;
    const kids = p.childIds.map((c) => g.people[c]).filter(Boolean).sort((a, b) => a.birthYear - b.birthYear);
    for (const k of kids) {
      if (isAlive(k)) out.push(k.id);
      walk(k.id);
    }
  };
  walk(r.monarchId);
  return out;
}

export function isMonarch(g: GameState): boolean {
  return g.royal?.monarchId === g.playerId;
}

export function royalTitle(g: GameState, p: Person = player(g)): string {
  const r = g.royal;
  if (!r) return '';
  const gx = (m: string, f: string, n: string) => (p.gender === 'male' ? m : p.gender === 'female' ? f : n);
  if (r.monarchId === p.id) return gx('King', 'Queen', 'Sovereign');
  const line = successionLine(g);
  const idx = line.indexOf(p.id);
  if (idx === 0) return gx('Crown Prince', 'Crown Princess', 'Crown Heir');
  const monarch = g.people[r.monarchId];
  const closeDescendant = monarch && (monarch.childIds.includes(p.id) || monarch.childIds.some((c) => g.people[c]?.childIds.includes(p.id)));
  if (closeDescendant) return gx('Prince', 'Princess', 'Royal Highness');
  if (idx > 0) return gx('Duke', 'Duchess', 'Peer');
  return gx('Lord', 'Lady', 'Noble');
}

export function lineIndex(g: GameState): number {
  return successionLine(g).indexOf(g.playerId);
}

/** Make the player's family a royal house. The monarch is an elder relative. */
export function makeRoyal(g: GameState, monarch: Person, countryId: string): void {
  g.royal = { house: `House of ${monarch.last}`, monarchId: monarch.id, country: countryId, approval: 60 };
  const allMembers = [monarch.id, ...successionLine(g)];
  for (const id of allMembers) {
    const p = g.people[id];
    if (p) p.wealth = Math.max(p.wealth, int(2, 20) * 1_000_000);
  }
  g.fame.fame = Math.max(g.fame.fame, 35);
}

export function royalAllowance(g: GameState): number {
  if (!g.royal) return 0;
  const idx = lineIndex(g);
  const base = isMonarch(g) ? 2_500_000 : idx === 0 ? 800_000 : idx > 0 && idx < 5 ? 300_000 : idx >= 0 ? 90_000 : 40_000;
  return Math.round(base * (0.5 + g.royal.approval / 100));
}

export const ROYAL_ACTIONS: { id: string; label: string; emoji: string; monarchOnly?: boolean; run: (g: GameState) => void }[] = [
  {
    id: 'charity', label: 'Become patron of a charity', emoji: '🎗️',
    run: (g) => {
      const k = diminish(g, 'royal:charity', 2);
      g.royal!.approval = clamp(g.royal!.approval + Math.round(6 * k));
      g.karma = clamp(g.karma + Math.round(4 * k));
      say(g, `🎗️ You became royal patron of ${pick(['a children\'s hospital', 'a wildlife trust', 'a veterans\' charity', 'a literacy foundation', 'a mental health charity'])}.`);
    },
  },
  {
    id: 'appearance', label: 'Make a public appearance', emoji: '👋',
    run: (g) => {
      const k = diminish(g, 'royal:appear', 3);
      const good = chance(0.75);
      g.royal!.approval = clamp(g.royal!.approval + (good ? Math.round(4 * k) : -4));
      g.fame.fame = clamp(g.fame.fame + 2 * k);
      say(g, good ? `👋 Crowds cheered at your public appearance.` : `😬 You were photographed looking bored at a ribbon-cutting.`);
    },
  },
  {
    id: 'tour', label: 'Go on a royal tour', emoji: '🛳️',
    run: (g) => {
      if (!diminish(g, 'royal:tour', 1)) return say(g, `You already toured this year.`);
      g.royal!.approval = clamp(g.royal!.approval + int(3, 9));
      g.fame.fame = clamp(g.fame.fame + 5);
      adjust(g, { happiness: 6 });
      say(g, `🛳️ Your royal tour of ${pick(['the provinces', 'the commonwealth realms', 'neighboring kingdoms', 'the islands'])} was a triumph.`);
    },
  },
  {
    id: 'party', label: 'Sneak out to party', emoji: '🥂',
    run: (g) => {
      adjust(g, { happiness: 8 });
      if (chance(0.35)) {
        g.royal!.approval = clamp(g.royal!.approval - int(6, 15));
        say(g, `📸 Tabloids caught you partying. The palace is not amused.`);
      } else say(g, `🥂 You partied incognito and nobody noticed.`);
    },
  },
  {
    id: 'speech', label: 'Address the nation', emoji: '📜', monarchOnly: true,
    run: (g) => {
      if (!diminish(g, 'royal:speech', 1)) return say(g, `You already addressed the nation this year.`);
      g.royal!.approval = clamp(g.royal!.approval + (chance(0.7) ? int(3, 8) : -int(2, 6)));
      say(g, `📜 You addressed the nation. Approval: ${g.royal!.approval}%.`);
    },
  },
  {
    id: 'abdicate', label: 'Abdicate the throne', emoji: '🚪', monarchOnly: true,
    run: (g) => ask(g, 'royal.abdicate', 'Abdicate?', 'Give up the crown? The next in line will become monarch.', ['Abdicate', 'Keep the crown']),
  },
  {
    id: 'renounce', label: 'Renounce your title', emoji: '🙅',
    run: (g) => ask(g, 'royal.renounce', 'Renounce your title?', 'You will leave royal life, lose your allowance and your place in the line of succession.', ['Renounce', 'Stay royal']),
  },
];

defineHandler('royal.abdicate', (g, c) => {
  if (c !== 0 || !g.royal) return;
  const next = successionLine(g).find((id) => id !== g.playerId);
  if (!next) return say(g, `There is no heir to take the throne.`);
  g.royal.monarchId = next;
  say(g, `👑 You abdicated. ${fullName(g.people[next])} is now the monarch.`);
});

defineHandler('royal.renounce', (g, c) => {
  if (c !== 0 || !g.royal) return;
  say(g, `🙅 You renounced your royal title and left the ${g.royal.house}.`);
  g.royal = null;
  g.milestones.renouncedRoyal = 1;
});

export function royaltyYear(g: GameState): number {
  const r = g.royal;
  if (!r) return 0;
  const monarch = g.people[r.monarchId];
  if (!monarch || !isAlive(monarch)) {
    const line = successionLine(g);
    const next = line[0];
    if (!next) {
      say(g, `👑 The ${r.house} has no heirs left. The monarchy passes to another family.`);
      g.royal = null;
      return 0;
    }
    r.monarchId = next;
    if (next === g.playerId) {
      g.milestones.monarch = 1;
      g.fame.fame = Math.max(g.fame.fame, 80);
      say(g, `👑 Long live the ${royalTitle(g)}! You were crowned monarch of ${countryById(r.country).name}.`);
      adjust(g, { happiness: 15 });
    } else {
      const label = kinLabel(g, next);
      say(g, `👑 Your ${label ? label.toLowerCase() : 'relative'} ${fullName(g.people[next])} ascended to the throne. You are now #${lineIndex(g) + 1} in line.`);
    }
  }
  r.approval = clamp(r.approval + int(-3, 2));
  if (g.crime.prison) r.approval = clamp(r.approval - 20);
  if (r.approval < 15 && chance(0.2)) {
    say(g, `📰 Public pressure forced the palace to strip your royal duties.`);
    g.royal = null;
    return 0;
  }
  g.fame.fame = Math.max(g.fame.fame, isMonarch(g) ? 75 : 30);
  const pay = royalAllowance(g);
  if (playerAge(g) >= 18) say(g, `👑 Your royal allowance this year: ${money(pay)}.`);
  return playerAge(g) >= 18 ? pay : 0;
}
