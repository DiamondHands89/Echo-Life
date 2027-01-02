// Relationships: family, friends, enemies, flings and multiple partners/spouses.
//
// Multi-partner model (consent-based):
//  - `knows`   – the partner is aware of all your other current partners.
//  - `accepts` – the partner has agreed to a non-exclusive relationship.
// Partners who know and accept live in harmony. Partners who know but don't
// accept get jealous. Partners who don't know may discover the secret.

import { adjust, adorable, ageOf, bump, cap, clamp, diminish, fullName, isAlive, money, playerAge, player, pronoun, relation, say, spend } from './core';
import { createPerson, familyOf, kinLabel, marry, unmarry } from './family';
import { ask, defineHandler } from './prompts';
import { chance, int, pick } from './rng';
import type { GameState, Person, Relation } from './types';
import { candidateGender } from './identity';
import { hasEntitlement } from './entitlements';
import { laws } from './world';
import { isTeachingStaff, rosterEntry, rosterInteractions, rosterLabel } from './rosters';

export const ACTIVE_ROMANCE = ['partner', 'fiance', 'spouse'] as const;

export function isActiveRomance(r?: Relation): boolean {
  return !!r?.romance && (ACTIVE_ROMANCE as readonly string[]).includes(r.romance);
}

const alive = (g: GameState, id: string) => !!g.people[id] && isAlive(g.people[id]);

export function partners(g: GameState): Person[] {
  return Object.entries(g.relations)
    .filter(([id, r]) => isActiveRomance(r) && alive(g, id))
    .map(([id]) => g.people[id]);
}

export function flings(g: GameState): Person[] {
  return Object.entries(g.relations)
    .filter(([id, r]) => r.romance === 'fling' && alive(g, id))
    .map(([id]) => g.people[id]);
}

export function spouses(g: GameState): Person[] {
  return partners(g).filter((p) => g.relations[p.id].romance === 'spouse');
}

export function romanceLabel(r: Relation): string {
  switch (r.romance) {
    case 'fling': return 'Fling';
    case 'partner': return 'Partner';
    case 'fiance': return 'Fiancé(e)';
    case 'spouse': return 'Spouse';
    case 'ex': return 'Ex';
    case 'exspouse': return 'Ex-spouse';
    default: return '';
  }
}

export function socialLabel(r: Relation): string {
  switch (r.social) {
    case 'bestfriend': return 'Best Friend';
    case 'friend': return 'Friend';
    case 'enemy': return 'Enemy';
    case 'acquaintance': return 'Acquaintance';
    default: return '';
  }
}

/** Human label for anyone the player knows. */
export function labelFor(g: GameState, id: string): string {
  const r = g.relations[id];
  const parts: string[] = [];
  const kin = kinLabel(g, id);
  if (r?.romance) parts.push(romanceLabel(r));
  if (kin && r?.romance !== 'spouse') parts.push(kin);
  if (r?.social && !kin) parts.push(socialLabel(r));
  const role = rosterLabel(g, id);
  if (role && !kin && !r?.romance) parts.unshift(role);
  if (!parts.length && r?.context) parts.push(cap(r.context));
  return parts.join(' · ') || 'Acquaintance';
}

/** Partners who would be hurt by `newId` joining: everyone not already okay with it. */
function otherPartners(g: GameState, exceptId?: string): Person[] {
  return partners(g).filter((p) => p.id !== exceptId);
}

function consentChance(g: GameState, p: Person): number {
  const r = g.relations[p.id];
  return clamp(p.openness / 100 * 0.75 + (r?.closeness ?? 50) / 100 * 0.3 - 0.05, 0.02, 0.95);
}

// ------------------------------------------------------------- interactions

export interface Interaction {
  id: string;
  label: string;
  run: (g: GameState, id: string) => void;
}

function spendTime(g: GameState, id: string): void {
  const p = g.people[id];
  const k = diminish(g, `time:${id}`, 3);
  if (!k) {
    say(g, `${p.first} needs a little space — you've seen a lot of each other this year.`);
    return;
  }
  const r = relation(g, id);
  const ideas = r.romance ? ['went on a romantic date', 'cooked dinner together', 'took a weekend trip', 'stayed in and watched movies']
    : kinLabel(g, id) ? ['shared a long family dinner', 'went for a walk together', 'looked through old family photos', 'played board games', 'cooked a family recipe together']
    : ['grabbed coffee', 'went to a concert', 'played video games', 'went hiking'];
  bump(g, id, Math.round(int(5, 12) * k));
  adjust(g, { happiness: Math.round(4 * k) });
  say(g, `❤️ You and ${p.first} ${pick(ideas)}.`);
}

function conversation(g: GameState, id: string): void {
  const p = g.people[id];
  const k = diminish(g, `talk:${id}`, 3);
  if (chance(0.15)) {
    bump(g, id, -5);
    say(g, `💬 Your conversation with ${p.first} turned into an argument about ${pick(['politics', 'money', 'old family drama', 'chores', 'nothing in particular'])}.`);
    return;
  }
  bump(g, id, Math.round(int(2, 7) * k));
  say(g, `💬 You had a nice conversation with ${p.first}.`);
}

function compliment(g: GameState, id: string): void {
  const p = g.people[id];
  bump(g, id, Math.round(int(1, 5) * diminish(g, `comp:${id}`, 3)));
  say(g, `😊 You complimented ${p.first}'s ${pick(['style', 'cooking', 'laugh', 'kindness', 'smile', 'taste in music'])}.`);
}

function gift(g: GameState, id: string): void {
  const p = g.people[id];
  const cost = playerAge(g) < 16 ? 25 : 150;
  if (!spend(g, cost, 'a gift')) return;
  bump(g, id, Math.round(int(6, 12) * diminish(g, `gift:${id}`, 2)));
  say(g, `🎁 You gave ${p.first} ${pick(['a thoughtful card', 'flowers', 'a book', 'concert tickets', 'a homemade gift', 'a cozy sweater'])}.`);
}

function askForMoney(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (!diminish(g, `money:${id}`, 1)) {
    say(g, `${p.first} said you already asked this year.`);
    bump(g, id, -4);
    return;
  }
  const kin = kinLabel(g, id);
  const generosity = r.closeness / 100 + (kin ? 0.15 : -0.1);
  if (p.wealth > 200 && chance(clamp(generosity, 0.05, 0.9))) {
    const amt = Math.round(Math.min(p.wealth * 0.05, int(50, 400) * (playerAge(g) < 18 ? 0.5 : 10)));
    const a = Math.max(20, amt);
    p.wealth -= a;
    g.money += a;
    say(g, `💵 ${p.first} gave you ${money(a)}.`);
  } else {
    bump(g, id, -3);
    say(g, `🙅 ${p.first} refused to give you money.`);
  }
}

function argue(g: GameState, id: string): void {
  const p = g.people[id];
  bump(g, id, -int(6, 14));
  adjust(g, { happiness: -2 });
  say(g, `😤 You argued with ${p.first} about ${pick(['respect', 'money', 'the past', 'family obligations', 'their partner', 'your choices'])}.`);
}

function insult(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  bump(g, id, -int(10, 20));
  say(g, `🗯️ You called ${p.first} ${pick(['a clown', 'a disappointment', 'boring', 'a snake', 'shallow'])}.`);
  if (r.closeness < 20 && !adorable(g) && !kinLabel(g, id) && !r.romance && r.social !== 'enemy') {
    r.social = 'enemy';
    say(g, `${p.first} is now your enemy.`);
  }
}

function fight(g: GameState, id: string): void {
  const p = g.people[id];
  const me = player(g);
  const win = chance(clamp(0.5 + (me.stats.health - p.stats.health) / 150 + ((g.hobbies.boxing ?? 0) + (g.hobbies.martialarts ?? 0)) / 300));
  bump(g, id, -25);
  if (win) {
    say(g, `👊 You beat up ${p.first}.`);
    p.stats.health = clamp(p.stats.health - int(10, 25));
    adjust(g, { happiness: 3 });
  } else {
    say(g, `🤕 ${p.first} beat you up.`);
    adjust(g, { health: -int(8, 18), happiness: -5 });
  }
  if (playerAge(g) >= 18 && chance(0.15)) {
    say(g, `🚓 Someone called the police.`);
    g.crime.record.push({ year: g.year, crime: 'assault', sentence: 0 });
    g.money -= 1500;
    say(g, `You were fined ${money(1500)} for assault.`);
  }
}

function reconcile(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (chance(0.4 + r.closeness / 200)) {
    r.social = 'acquaintance';
    bump(g, id, 15);
    say(g, `🕊️ You and ${p.first} buried the hatchet.`);
  } else say(g, `${p.first} isn't ready to forgive you.`);
}

function befriend(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (r.social === 'friend' && r.closeness >= 75) {
    r.social = 'bestfriend';
    say(g, `🫶 You and ${p.first} are now best friends!`);
    return;
  }
  if (chance(clamp(r.closeness / 100 + 0.25))) {
    r.social = 'friend';
    bump(g, id, 8);
    say(g, `🤗 You and ${p.first} became friends.`);
  } else {
    bump(g, id, -3);
    say(g, `${p.first} wasn't interested in being friends.`);
  }
}

function adviceFromElder(g: GameState, id: string): void {
  const p = g.people[id];
  if (!diminish(g, `advice:${id}`, 1)) {
    say(g, `${p.first} already shared plenty of wisdom this year.`);
    return;
  }
  const tips = [
    `"Never spend money you haven't earned yet."`,
    `"Family is the net that catches you."`,
    `"Learn a trade, and no one can take it from you."`,
    `"Marry someone who makes you laugh."`,
    `"The past is a story, not a cage."`,
  ];
  bump(g, id, 6);
  adjust(g, { smarts: 2, happiness: 3 });
  say(g, `👵 ${p.first} told you: ${pick(tips)}`);
}

export function familyReunion(g: GameState): void {
  if (!diminish(g, 'reunion', 1)) {
    say(g, `You already had a family reunion this year.`);
    return;
  }
  const fam = familyOf(g, g.playerId).filter((f) => alive(g, f.id));
  if (fam.length < 3) {
    say(g, `There aren't enough relatives around for a reunion.`);
    return;
  }
  for (const f of fam) bump(g, f.id, int(1, 6));
  adjust(g, { happiness: 6 });
  say(g, `🎉 You attended a big family reunion with ${fam.length} relatives.`);
  const a = g.people[pick(fam).id];
  const b = g.people[pick(fam).id];
  const roll = int(0, 4);
  if (roll === 0 && a.id !== b.id) say(g, `🍗 ${a.first} and ${b.first} got into a shouting match over the last plate of food.`);
  else if (roll === 1) say(g, `📸 ${a.first} organized a giant family photo.`);
  else if (roll === 2 && a.wealth > 5000) {
    const amt = Math.round(Math.min(a.wealth * 0.02, 2000));
    a.wealth -= amt;
    g.money += amt;
    say(g, `💸 ${a.first} slipped you ${money(amt)} at the reunion.`);
  } else if (roll === 3) say(g, `🥧 ${a.first} finally shared the secret family recipe with you.`);
  else say(g, `🎶 The whole family sang until midnight.`);
}

export function interactionsFor(g: GameState, id: string): Interaction[] {
  const p = g.people[id];
  if (!p || !isAlive(p)) return [];
  const r = relation(g, id);
  const myAge = playerAge(g);
  const theirAge = ageOf(g, p);
  const kin = kinLabel(g, id);
  const list: Interaction[] = [
    { id: 'time', label: 'Spend time', run: spendTime },
    { id: 'talk', label: 'Have a conversation', run: conversation },
    { id: 'compliment', label: 'Compliment', run: compliment },
    { id: 'gift', label: 'Give a gift', run: gift },
  ];
  list.push(...rosterInteractions(g, id));
  if (theirAge >= 18 && p.wealth > 0) list.push({ id: 'money', label: 'Ask for money', run: askForMoney });
  if (kin && theirAge >= 60) list.push({ id: 'advice', label: 'Ask for life advice', run: adviceFromElder });
  if (r.social === 'enemy') list.push({ id: 'reconcile', label: 'Try to reconcile', run: reconcile });
  if (!kin && !r.romance && r.social !== 'bestfriend' && r.social !== 'enemy') list.push({ id: 'befriend', label: r.social === 'friend' ? 'Become best friends' : 'Befriend', run: befriend });
  list.push({ id: 'argue', label: 'Argue', run: argue });
  list.push({ id: 'insult', label: 'Insult', run: insult });
  if (myAge >= 8) list.push({ id: 'fight', label: 'Start a fight', run: fight });

  // Romance
  const canRomance = !kin && !isTeachingStaff(g, id) && myAge >= 14 && theirAge >= 14 && Math.abs(theirAge - myAge) <= Math.max(4, myAge / 3) && (myAge >= 18) === (theirAge >= 18);
  if (canRomance && !r.romance) list.push({ id: 'askout', label: 'Ask out on a date', run: (gg, pid) => askOut(gg, pid) });
  if (canRomance && r.romance === 'ex') list.push({ id: 'rekindle', label: 'Try to rekindle', run: (gg, pid) => askOut(gg, pid) });
  if (r.romance === 'fling') {
    list.push({ id: 'official', label: 'Make it official', run: (gg, pid) => askOut(gg, pid) });
    list.push({ id: 'endfling', label: 'End the fling', run: endRelationship });
  }
  if (isActiveRomance(r)) {
    if (hasEntitlement('lovers') && (!r.accepts || !r.knows)) list.push({ id: 'open', label: otherPartners(g, id).length ? 'Talk about your other partners' : 'Ask about an open relationship', run: askToOpen });
    if (r.romance === 'partner' && myAge >= 18) list.push({ id: 'propose', label: 'Propose 💍', run: propose });
    if (r.romance === 'fiance') list.push({ id: 'wedding', label: 'Plan the wedding', run: planWedding });
    if (r.romance === 'fiance' && myAge >= 25 && !r.prenup) list.push({ id: 'prenup', label: 'Ask for a prenup', run: askPrenup });
    if (!r.household) list.push({ id: 'movein', label: 'Move in together', run: moveInTogether });
    list.push({ id: 'end', label: r.romance === 'spouse' ? 'Divorce' : 'Break up', run: endRelationship });
  }
  if ((isActiveRomance(r) || r.romance === 'fling') && myAge >= 18) list.push({ id: 'baby', label: 'Try for a baby', run: tryForBaby });
  if (canForget(g, id)) list.push({ id: 'forget', label: 'Remove from contacts', run: forgetContact });
  return list;
}

/** Somebody you can drop from your contacts: not family, not a partner, not somebody you live with, and not a classmate or
 * coworker (school and work keep them in your life). */
export function canForget(g: GameState, id: string): boolean {
  const r = g.relations[id], p = g.people[id];
  if (!r || !p || id === g.playerId || r.household || kinLabel(g, id) || rosterEntry(g, id)) return false;
  if (r.romance && r.romance !== 'ex') return false;
  return !player(g).spouseIds.includes(id) && !player(g).childIds.includes(id) && !player(g).parentIds.includes(id);
}

/** Drops somebody from your contacts. They still exist, and you could meet them again. */
export function forgetContact(g: GameState, id: string): void {
  if (!canForget(g, id)) return;
  delete g.relations[id];
  say(g, `🗑️ You deleted ${fullName(g.people[id])}'s number.`);
}

// ------------------------------------------------------------------ dating

export function askOut(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  const others = otherPartners(g, id);
  if (!others.length) return finishAskOut(g, id, 'none');
  const names = others.map((o) => o.first).join(', ');
  if (!hasEntitlement('lovers')) {
    say(g, `🔒 You're already with ${names}. Unlock The Lovers to date more than one person at a time, or end things with ${names} first.`);
    return;
  }
  ask(
    g,
    'rel.disclose',
    'Already taken',
    `You're already in a relationship with ${names}. How do you want to handle things with ${p.first}?`,
    ['Be honest and ask for everyone\'s blessing', 'Keep it a secret', 'Never mind'],
    { id, wasFling: r.romance === 'fling' },
  );
}

defineHandler('rel.disclose', (g, c, ctx) => {
  const id = ctx.id as string;
  if (c === 2) return;
  if (c === 1) return finishAskOut(g, id, 'secret');
  // Ask each partner who hasn't already consented.
  const objectors: string[] = [];
  for (const o of otherPartners(g, id)) {
    const ro = g.relations[o.id];
    ro.knows = true;
    if (ro.accepts) {
      say(g, `🫂 ${o.first} gave you their blessing.`);
      continue;
    }
    if (chance(consentChance(g, o))) {
      ro.accepts = true;
      bump(g, o.id, 2);
      say(g, `🫂 ${o.first} agreed to an open relationship.`);
    } else {
      objectors.push(o.id);
      bump(g, o.id, -8);
      say(g, `😟 ${o.first} isn't comfortable with you seeing someone else.`);
    }
  }
  if (objectors.length) {
    const names = objectors.map((x) => g.people[x].first).join(' and ');
    ask(g, 'rel.objection', 'Objection', `${names} said no. What now?`, ['Go ahead anyway', 'Respect their wishes'], { id, objectors });
  } else finishAskOut(g, id, 'open');
});

defineHandler('rel.objection', (g, c, ctx) => {
  if (c === 1) {
    say(g, `You decided not to pursue ${g.people[ctx.id as string].first}.`);
    for (const o of ctx.objectors as string[]) bump(g, o, 6);
    return;
  }
  for (const o of ctx.objectors as string[]) bump(g, o, -15);
  finishAskOut(g, ctx.id as string, 'open');
});

function finishAskOut(g: GameState, id: string, mode: 'none' | 'open' | 'secret'): void {
  const p = g.people[id];
  const r = relation(g, id);
  const me = player(g);
  let pAccept = 0.35 + (me.stats.looks - p.stats.looks) / 150 + (r.closeness - 50) / 200 + (me.stats.happiness - 50) / 400;
  if (r.romance === 'fling') pAccept += 0.25;
  if (r.romance === 'ex') pAccept -= 0.2;
  if (mode === 'open') pAccept = pAccept * (0.4 + p.openness / 100);
  if (!chance(clamp(pAccept, 0.05, 0.92))) {
    say(g, `💔 ${p.first} turned you down.`);
    adjust(g, { happiness: -4 });
    bump(g, id, -3);
    return;
  }
  r.romance = 'partner';
  g.milestones.partnersEver = (g.milestones.partnersEver ?? 0) + 1;
  g.milestones.maxPartners = Math.max(g.milestones.maxPartners ?? 0, partners(g).length + 1);
  r.knows = mode !== 'secret';
  r.accepts = mode === 'open' ? true : chance(p.openness / 100);
  r.social = undefined;
  bump(g, id, 10);
  adjust(g, { happiness: 8 });
  if (mode === 'secret') for (const o of otherPartners(g, id)) g.relations[o.id].knows = false;
  say(g, `💞 ${p.first} said yes! You're now dating${mode === 'open' ? ' — and everyone is in the loop' : mode === 'secret' ? ' (secretly)' : ''}.`);
}

/** Generate candidates for a dating app / matchmaking. */
export function findDates(g: GameState, source: 'app' | 'family' = 'app'): void {
  const age = playerAge(g);
  if (age < 18) {
    say(g, `You're too young for dating apps.`);
    return;
  }
  if (!diminish(g, `dates:${source}`, 2)) {
    say(g, `You've swiped enough for one year.`);
    return;
  }
  const cands = [0, 1, 2].map(() => {
    const gender = candidateGender(g);
    return createPerson(g, { birthYear: g.year - clamp(age + int(-7, 7), 18, 90), gender, origin: 'met' });
  });
  // Candidates are created up front; any not chosen are removed again.
  const lines = cands.map((c) => `${fullName(c)} (${g.year - c.birthYear}) — ${c.occupation ?? 'student'}, looks ${c.stats.looks}`);
  const intro = source === 'family'
    ? `Your relatives insisted on setting you up. They suggested:`
    : `Some profiles caught your eye:`;
  ask(g, 'rel.pickDate', source === 'family' ? 'Family matchmaking' : 'Dating app', `${intro}\n\n${lines.join('\n')}`, [...cands.map((c) => `Go out with ${c.first}`), 'Nobody'], {
    ids: cands.map((c) => c.id),
    source,
  });
}

defineHandler('rel.pickDate', (g, c, ctx) => {
  const ids = ctx.ids as string[];
  ids.forEach((id, i) => {
    if (i !== c) delete g.people[id];
  });
  const id = ids[c];
  if (!id) return;
  const r = relation(g, id);
  r.context = ctx.source === 'family' ? 'family setup' : 'dating app';
  r.closeness = int(30, 55);
  if (ctx.source === 'family') r.closeness += 10;
  askOut(g, id);
});

export function makeFriends(g: GameState, where: string): void {
  const age = playerAge(g);
  if (!diminish(g, `meet:${where}`, 2)) {
    say(g, `You've met plenty of new people at ${where} this year.`);
    return;
  }
  const p = createPerson(g, { birthYear: g.year - clamp(age + int(-1, 1), 4, 90), origin: 'met' });
  const r = relation(g, p.id);
  r.context = where;
  r.closeness = int(30, 60);
  r.social = 'acquaintance';
  say(g, `👋 You met ${fullName(p)} at ${where}.`);
}

// ------------------------------------------------------ consent & commitment

function askToOpen(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  const others = otherPartners(g, id);
  r.knows = true;
  if (chance(consentChance(g, p))) {
    r.accepts = true;
    bump(g, id, 3);
    say(g, others.length
      ? `🫂 You told ${p.first} about ${others.map((o) => o.first).join(' and ')}. ${cap(pronoun(p))} ${p.gender === 'nonbinary' ? 'are' : 'is'} okay with it.`
      : `🫂 ${p.first} is open to a non-exclusive relationship.`);
  } else {
    r.accepts = false;
    bump(g, id, others.length ? -15 : -5);
    say(g, others.length
      ? `😢 You told ${p.first} about ${others.map((o) => o.first).join(' and ')}. ${cap(pronoun(p))} ${p.gender === 'nonbinary' ? 'are' : 'is'} hurt and wants exclusivity.`
      : `${p.first} wants to stay exclusive.`);
  }
}

function propose(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (!chance(clamp((r.closeness - 30) / 60, 0.05, 0.95))) {
    say(g, `💔 ${p.first} said no to your proposal.`);
    bump(g, id, -10);
    adjust(g, { happiness: -8 });
    return;
  }
  const others = otherPartners(g, id);
  if (others.length && !(r.knows && r.accepts)) {
    ask(g, 'rel.exclusive', 'Only if...', `${p.first} wants to marry you — but only if ${pronoun(p)} will be your one and only.`, ['End my other relationships', 'Withdraw the proposal'], { id });
    return;
  }
  r.romance = 'fiance';
  adjust(g, { happiness: 10 });
  say(g, `💍 ${p.first} said YES! You're engaged.`);
}

defineHandler('rel.exclusive', (g, c, ctx) => {
  const id = ctx.id as string;
  if (c === 1) {
    bump(g, id, -12);
    say(g, `You withdrew your proposal to ${g.people[id].first}.`);
    return;
  }
  for (const o of otherPartners(g, id)) endRelationship(g, o.id, true);
  const r = relation(g, id);
  r.romance = 'fiance';
  r.knows = true;
  adjust(g, { happiness: 8 });
  say(g, `💍 You're engaged to ${g.people[id].first} and exclusive.`);
});

function askPrenup(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (!diminish(g, `prenup:${id}`, 1)) {
    say(g, `You already brought up a prenup with ${p.first} this year.`);
    return;
  }
  const richer = g.money > p.wealth * 2;
  if (chance(clamp(0.35 + r.closeness / 200 + (richer ? 0 : 0.2)))) {
    r.prenup = true;
    say(g, `📜 ${p.first} signed a prenup.`);
  } else {
    bump(g, id, -12);
    say(g, `😤 ${p.first} was offended you asked for a prenup and refused to sign.`);
  }
}

/**
 * Would marrying `partnerId` be legally recognized where the player lives?
 * Checks same-sex marriage and plural marriage (including polygyny-only law).
 */
export function marriageLegality(g: GameState, partnerId: string): { legal: boolean; reason?: string } {
  const L = laws(g);
  const me = player(g);
  const p = g.people[partnerId];
  if (!p) return { legal: false };
  const sameSex = me.gender === p.gender || me.gender === 'nonbinary' || p.gender === 'nonbinary';
  if (sameSex && !L.sameSexMarriage) return { legal: false, reason: `Same-sex marriage isn't legally recognized in ${L.country.name}` };
  const legalSpouses = spouses(g).filter((s) => s.id !== partnerId && g.relations[s.id].legal !== false);
  if (!legalSpouses.length || L.pluralMarriage === 'legal') return { legal: true };
  if (L.pluralMarriage === 'polygyny') {
    if (me.gender === 'male' && p.gender === 'female' && legalSpouses.every((s) => s.gender === 'female')) return { legal: true };
    return { legal: false, reason: `${L.country.name} only recognizes a husband taking more than one wife` };
  }
  return { legal: false, reason: `Plural marriage isn't legal in ${L.country.name}` };
}

function planWedding(g: GameState, id: string): void {
  const p = g.people[id];
  const objecting = spouses(g).filter((s) => !(g.relations[s.id].knows && g.relations[s.id].accepts));
  let warn = objecting.length ? `\n\n⚠️ ${objecting.map((s) => s.first).join(' and ')} hasn't agreed to you taking another spouse.` : '';
  const legality = marriageLegality(g, id);
  if (!legality.legal) warn += `\n\n⚖️ ${legality.reason}, so this will be a commitment ceremony without legal recognition.`;
  if (r_prenupNote(g, id)) warn += `\n\n📜 A prenup is in place.`;
  ask(g, 'rel.wedding', 'Wedding', `How will you marry ${p.first}?${warn}`, ['Courthouse ($150)', 'Backyard family wedding ($6,000)', 'Grand wedding ($45,000)', 'Not yet'], { id });
}

defineHandler('rel.wedding', (g, c, ctx) => {
  const costs = [150, 6000, 45000];
  if (c >= costs.length) return;
  const id = ctx.id as string;
  const p = g.people[id];
  if (!spend(g, costs[c], 'the wedding')) return;
  for (const s of spouses(g)) {
    const rs = g.relations[s.id];
    rs.knows = true;
    if (!rs.accepts) {
      bump(g, s.id, -30);
      say(g, `😡 ${s.first} is furious that you married someone else without their blessing.`);
    }
  }
  const r = relation(g, id);
  r.romance = 'spouse';
  r.legal = marriageLegality(g, id).legal;
  marry(player(g), p);
  g.milestones.maxSpouses = Math.max(g.milestones.maxSpouses ?? 0, spouses(g).length);
  adjust(g, { happiness: [8, 14, 18][c] });
  bump(g, id, 12);
  // The extended family turns out for the wedding.
  const fam = familyOf(g, g.playerId).filter((f) => alive(g, f.id) && f.degree <= 3);
  for (const f of fam) bump(g, f.id, c === 0 ? -2 : int(2, 6));
  say(g, `💒 You ${r.legal ? 'married' : 'had a commitment ceremony with'} ${fullName(p)}${c === 0 ? ' at the courthouse' : c === 1 ? ' in a backyard ceremony' : ' in a lavish ceremony'}.${c > 0 && fam.length ? ` ${fam.length} relatives attended.` : ''}`);
});

function r_prenupNote(g: GameState, id: string): boolean {
  return !!g.relations[id]?.prenup;
}

function moveInTogether(g: GameState, id: string): void {
  const p = g.people[id];
  const r = relation(g, id);
  if (playerAge(g) < 18) {
    say(g, `You're too young to move in with a partner.`);
    return;
  }
  if (chance(clamp(r.closeness / 90))) {
    r.household = true;
    bump(g, id, 5);
    say(g, `🏠 ${p.first} moved in with you.`);
    const housemates = partners(g).filter((o) => o.id !== id && g.relations[o.id].household);
    for (const o of housemates) {
      if (!g.relations[o.id].accepts) {
        bump(g, o.id, -12);
        say(g, `😬 ${o.first} isn't thrilled about sharing a home with ${p.first}.`);
      } else say(g, `🏡 ${o.first} welcomed ${p.first} into your home.`);
    }
  } else say(g, `${p.first} isn't ready to move in yet.`);
}

export function endRelationship(g: GameState, id: string, quiet = false): void {
  const p = g.people[id];
  const r = relation(g, id);
  const wasSpouse = r.romance === 'spouse';
  if (r.romance === 'fling') {
    r.romance = undefined;
    r.social = 'acquaintance';
    if (!quiet) say(g, `You ended things with ${p.first}.`);
    return;
  }
  r.romance = wasSpouse ? 'exspouse' : 'ex';
  r.household = false;
  r.knows = undefined;
  r.accepts = undefined;
  bump(g, id, -30);
  if (wasSpouse) {
    unmarry(player(g), p);
    const settlement = g.money > 0 && !r.prenup && r.legal !== false ? Math.round(g.money * 0.35) : 0;
    if (r.prenup) say(g, `📜 Your prenup protected your money.`);
    g.money -= settlement;
    say(g, `📄 You divorced ${p.first}.${settlement ? ` The settlement cost you ${money(settlement)}.` : ''}`);
    adjust(g, { happiness: -10 });
  } else if (!quiet) {
    say(g, `💔 You broke up with ${p.first}.`);
    adjust(g, { happiness: -5 });
  } else say(g, `You ended your relationship with ${p.first}.`);
}

// ------------------------------------------------------------------ babies

function canConceive(a: Person, b: Person, g: GameState): boolean {
  const bearer = [a, b].find((x) => x.gender !== 'male' && ageOf(g, x) >= 16 && ageOf(g, x) <= 47);
  return !!bearer && (a.gender !== b.gender || a.gender === 'nonbinary');
}

function tryForBaby(g: GameState, id: string): void {
  const p = g.people[id];
  const me = player(g);
  if (g.pregnancies.length) {
    say(g, `A baby is already on the way.`);
    return;
  }
  if (!diminish(g, 'baby', 2)) {
    say(g, `You've been trying a lot this year. Give it time.`);
    return;
  }
  if (!canConceive(me, p, g)) {
    say(g, `You and ${p.first} can't conceive together. You could adopt instead.`);
    return;
  }
  const r = relation(g, id);
  if (r.closeness < 35 && chance(0.6)) {
    say(g, `${p.first} doesn't want a baby with you right now.`);
    return;
  }
  if (chance(0.4)) {
    g.pregnancies.push({ partnerId: id, dueYear: g.year + 1 });
    say(g, `🤰 It's official — you and ${p.first} are expecting a baby!`);
    adjust(g, { happiness: 6 });
  } else say(g, `No baby yet. You and ${p.first} will keep trying.`);
}

export function adopt(g: GameState): void {
  if (playerAge(g) < 21) {
    say(g, `You must be 21 to adopt.`);
    return;
  }
  if (!spend(g, 15000, 'adoption fees')) return;
  const co = partners(g).find((p) => g.relations[p.id].household);
  const child = createPerson(g, { birthYear: g.year - int(0, 8), parentIds: co ? [g.playerId, co.id] : [g.playerId], last: player(g).last });
  const r = relation(g, child.id);
  r.closeness = int(60, 85);
  r.household = true;
  say(g, `👶 You adopted ${child.first}${co ? ` with ${co.first}` : ''}.`);
  adjust(g, { happiness: 12 });
}

function deliver(g: GameState, partnerId: string, method?: string, twin = false): void {
  const partner = g.people[partnerId];
  const parents = partner ? [g.playerId, partnerId] : [g.playerId];
  const child = createPerson(g, { birthYear: g.year, parentIds: parents, last: player(g).last });
  child.stats.health = int(70, 100);
  const r = relation(g, child.id);
  r.closeness = int(80, 100);
  r.household = true;
  adjust(g, { happiness: 15 });
  g.milestones.children = (g.milestones.children ?? 0) + 1;
  const how = method === 'surrogate' ? ' via surrogate' : method === 'ivf' ? ' through IVF' : '';
  say(g, twin
    ? `👶 ...and a twin! Welcome, ${child.first}!`
    : `👶 ${partner ? `You and ${partner.first}` : 'You'} welcomed a baby ${child.gender === 'male' ? 'boy' : child.gender === 'female' ? 'girl' : ''}${how}, ${child.first}!`);
  // Grandparents, aunts and uncles are thrilled.
  for (const f of familyOf(g, g.playerId)) if (f.degree <= 2 && alive(g, f.id)) bump(g, f.id, 3);
}

// ------------------------------------------------------------- yearly sim

export function romanceYear(g: GameState): void {
  for (const preg of [...g.pregnancies]) {
    if (preg.dueYear <= g.year) {
      g.pregnancies = g.pregnancies.filter((x) => x !== preg);
      deliver(g, preg.partnerId, preg.method);
      if (preg.twins) deliver(g, preg.partnerId, preg.method, true);
    }
  }
  const ps = partners(g);
  const multiple = ps.length + flings(g).length > 1;
  let promptBudget = 2; // avoid a flood of popups in one year

  for (const p of ps) {
    const r = g.relations[p.id];
    bump(g, p.id, int(-4, 2) + (r.household ? 1 : 0));
    if (r.romance === 'spouse') adjust(g, { happiness: 1 });
    if (r.closeness < 12 && !adorable(g) && chance(0.5)) {
      say(g, `💔 ${p.first} ended your relationship.`);
      r.romance = r.romance === 'spouse' ? 'exspouse' : 'ex';
      if (r.romance === 'exspouse') unmarry(player(g), p);
      r.household = false;
      adjust(g, { happiness: -8 });
      continue;
    }
    if (!multiple) continue;
    if (!r.knows) {
      if (chance(0.18 + 0.06 * ps.length) && promptBudget-- > 0) {
        const others = ps.filter((o) => o.id !== p.id).concat(flings(g));
        ask(g, 'rel.discovered', 'Busted!', `${p.first} found out about ${others.map((o) => o.first).join(' and ')}.`, [
          'Apologize and ask to open things up',
          'Promise to be exclusive',
          'Deny everything',
        ], { id: p.id });
      }
    } else if (!r.accepts) {
      bump(g, p.id, -6);
      if (chance(0.5) && promptBudget-- > 0) {
        const other = pick(ps.filter((o) => o.id !== p.id).concat(flings(g)));
        if (other) ask(g, 'rel.jealous', 'Jealousy', `${p.first} is jealous of your relationship with ${other.first}.`, [
          `Reassure ${p.first}`,
          `Choose ${p.first} — end things with everyone else`,
          `Let ${p.first} go`,
        ], { id: p.id });
      }
    } else if (chance(0.15)) {
      const other = pick(ps.filter((o) => o.id !== p.id));
      if (other) {
        if (chance(0.7)) say(g, `🫶 ${p.first} and ${other.first} have become close friends.`);
        else {
          say(g, `😬 ${p.first} and ${other.first} clashed over ${pick(['holiday plans', 'chores', 'whose turn it was to see you', 'money'])}.`);
          bump(g, p.id, -4);
        }
      }
    }
  }
  for (const f of flings(g)) {
    bump(g, f.id, -int(2, 8));
    if (chance(0.3)) endRelationship(g, f.id, true);
  }
}

defineHandler('rel.discovered', (g, c, ctx) => {
  const id = ctx.id as string;
  const p = g.people[id];
  const r = relation(g, id);
  r.knows = true;
  if (c === 0) {
    if (chance(consentChance(g, p) * 0.7)) {
      r.accepts = true;
      bump(g, id, -10);
      say(g, `😮‍💨 ${p.first} was hurt you kept it secret, but agreed to an open relationship.`);
    } else {
      bump(g, id, -30);
      say(g, `😡 ${p.first} was devastated by the betrayal.`);
      if (adorable(g)) say(g, `🥰 ...but ${p.first} couldn't stay mad at you for long.`);
      else if (chance(0.5)) endRelationship(g, id);
    }
  } else if (c === 1) {
    for (const o of [...otherPartners(g, id), ...flings(g)]) endRelationship(g, o.id, true);
    bump(g, id, -10);
    r.accepts = false;
    say(g, `You promised ${p.first} you'd be exclusive from now on.`);
  } else {
    if (chance(0.35)) {
      r.knows = false;
      say(g, `🤥 ${p.first} believed your denial... for now.`);
      g.karma = clamp(g.karma - 5);
    } else {
      bump(g, id, -40);
      say(g, `🤥 ${p.first} didn't believe a word of it.`);
      if (adorable(g)) say(g, `🥰 Somehow, ${p.first} forgave you anyway.`);
      else endRelationship(g, id);
    }
  }
});

defineHandler('rel.jealous', (g, c, ctx) => {
  const id = ctx.id as string;
  const p = g.people[id];
  if (c === 0) {
    bump(g, id, 8);
    if (chance(consentChance(g, p) * 0.5)) {
      relation(g, id).accepts = true;
      say(g, `🫂 After a long talk, ${p.first} came around to your open relationship.`);
    } else say(g, `You reassured ${p.first}. ${cap(pronoun(p))} still feels uneasy.`);
  } else if (c === 1) {
    for (const o of [...otherPartners(g, id), ...flings(g)]) endRelationship(g, o.id, true);
    bump(g, id, 15);
    say(g, `You chose ${p.first} and ended your other relationships.`);
  } else endRelationship(g, id);
});

export function datingFromFamily(g: GameState): void {
  findDates(g, 'family');
}


// --------------------------------------------------------------- fertility

export interface FertilityOption {
  id: 'ivf' | 'donor' | 'surrogate';
  label: string;
  cost: number;
  desc: string;
}

export const FERTILITY: FertilityOption[] = [
  { id: 'ivf', label: 'IVF with a partner', cost: 18000, desc: 'Higher odds than trying naturally; 20% chance of twins.' },
  { id: 'donor', label: 'IVF with a donor (solo parent)', cost: 22000, desc: 'Have a child on your own.' },
  { id: 'surrogate', label: 'Surrogacy', cost: 95000, desc: 'A gestational surrogate carries your baby. Works for any couple.' },
];

/** Partners who could be the other parent through the fertility clinic. */
export function fertilityPartners(g: GameState): Person[] {
  return partners(g).concat(flings(g)).filter((p) => ageOf(g, p) >= 18);
}

export function fertilityTreatment(g: GameState, option: FertilityOption['id'], partnerId?: string): void {
  const opt = FERTILITY.find((f) => f.id === option)!;
  const age = playerAge(g);
  if (age < 21) {
    say(g, `Fertility clinics require you to be 21+.`);
    return;
  }
  if (g.pregnancies.length) {
    say(g, `A baby is already on the way.`);
    return;
  }
  if (!diminish(g, 'fertility', 1)) {
    say(g, `The clinic only allows one cycle per year.`);
    return;
  }
  const partner = partnerId ? g.people[partnerId] : undefined;
  if (option === 'ivf') {
    if (!partner) return;
    const me = player(g);
    const someoneCanCarry = [me, partner].some((x) => x.gender !== 'male' && ageOf(g, x) <= 50);
    if (!someoneCanCarry) {
      say(g, `Neither of you can carry a pregnancy. Surrogacy is an option.`);
      return;
    }
  }
  if (!spend(g, opt.cost, opt.label.toLowerCase())) return;
  const ageFactor = option === 'surrogate' ? 0 : Math.max(0, age - 35) * 0.03;
  const p = (option === 'surrogate' ? 0.75 : 0.55) - ageFactor;
  if (chance(clamp(p, 0.1, 0.9))) {
    const twins = chance(option === 'surrogate' ? 0.1 : 0.2);
    g.pregnancies.push({ partnerId: partner?.id ?? '', dueYear: g.year + 1, twins, method: option === 'surrogate' ? 'surrogate' : 'ivf' });
    say(g, `🧪 Success! ${option === 'surrogate' ? 'Your surrogate is' : "You're"} expecting${twins ? ' twins' : ''}${partner ? ` — you and ${partner.first}` : ''}.`);
    adjust(g, { happiness: 10 });
  } else {
    say(g, `🧪 The ${opt.label.toLowerCase()} cycle didn't work this time (${money(opt.cost)}).`);
    adjust(g, { happiness: -6 });
  }
}
