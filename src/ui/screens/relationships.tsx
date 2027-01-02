import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  adopt, ageOf, familyOf, familyReunion, findDates, flings, fullName, interactionsFor, inviteToLive, isActiveRomance, isAlive,
  kinLabel, rosterEntry, labelFor, makeFriends, player, portraitOf, moveInWith, partners, playerAge, money, godAdjustPerson, productById, bundleById, type FamilyGroup, type GameState,
} from '../../engine';
import { avatar } from '../avatar';
import { FigureView } from '../figure/FigureView';
import { Bar, Button, Info, Pill, Row, Screen, Section, useChoice } from '../components';
import { AdorableSwitch } from './extras';
import { useNav } from '../nav';
import { store, useGame, useStore } from '../store';
import { useTheme } from '../theme';

const GROUPS: { id: FamilyGroup; title: string }[] = [
  { id: 'parents', title: 'Parents' },
  { id: 'grandparents', title: 'Grandparents' },
  { id: 'siblings', title: 'Siblings' },
  { id: 'children', title: 'Children & grandchildren' },
  { id: 'extended', title: 'Aunts, uncles, cousins & more' },
  { id: 'inlaws', title: 'In-laws' },
];

function consentNote(g: GameState, id: string): string {
  const r = g.relations[id];
  const others = partners(g).filter((p) => p.id !== id).length + flings(g).filter((p) => p.id !== id).length;
  if (!others) return r.accepts ? 'Open to non-exclusivity' : 'Exclusive';
  if (!r.knows) return "🤫 Doesn't know about your other partners";
  if (!r.accepts) return '😠 Knows, but wants exclusivity';
  return '🫂 Knows and consents';
}

function PersonRow({ id, last, sub }: { id: string; last?: boolean; sub?: string }) {
  const g = useGame();
  const nav = useNav();
  const p = g.people[id];
  const r = g.relations[id];
  const age = ageOf(g, p);
  return (
    <Row
      emoji={avatar(p, age)}
      title={fullName(p)}
      subtitle={`${sub ?? labelFor(g, id)} · ${age}${r ? ` · ${r.closeness}% close` : ''}`}
      onPress={isAlive(p) ? () => nav.push({ name: 'person', id }) : undefined}
      last={last}
    />
  );
}

export function RelationshipsScreen() {
  const g = useGame();
  const nav = useNav();
  const choice = useChoice();
  useStore();
  const age = playerAge(g);
  const fam = familyOf(g, g.playerId).filter((f) => isAlive(g.people[f.id]));
  const famIds = new Set(fam.map((f) => f.id));
  const ps = partners(g);
  const fl = flings(g);
  const rels = Object.entries(g.relations).filter(([id]) => g.people[id] && isAlive(g.people[id]) && !famIds.has(id));
  const friends = rels.filter(([, r]) => !r.romance && (r.social === 'friend' || r.social === 'bestfriend' || r.social === 'acquaintance'));
  const enemies = rels.filter(([, r]) => r.social === 'enemy' && !r.romance);
  const exes = rels.filter(([, r]) => r.romance === 'ex' || r.romance === 'exspouse');

  return (
    <Screen title="Relationships">
      <Section title="Love & family life">
        {age >= 18 ? <Row emoji="📱" title="Find love on a dating app" onPress={() => store.act((gg) => findDates(gg, 'app'))} /> : null}
        {age >= 18 ? <Row emoji="👵" title="Let the family set you up" subtitle="Your relatives pick the candidates" onPress={() => store.act((gg) => findDates(gg, 'family'))} /> : null}
        {age >= 21 ? <Row emoji="🍼" title="Adopt a child" subtitle={money(15000)} onPress={() => store.act(adopt)} /> : null}
        {age >= 21 ? <Row emoji="🧪" title="Fertility clinic" subtitle="IVF, donors and surrogacy" onPress={() => nav.push({ name: 'fertility' })} /> : null}
        <Row emoji="🎉" title="Attend a family reunion" onPress={() => store.act(familyReunion)} />
        {age >= 5 ? <Row emoji="👋" title="Go out and meet people" onPress={() => store.act((gg) => makeFriends(gg, age < 18 ? 'the park' : 'a local event'))} /> : null}
        <Row emoji="🌳" title="View the family tree" onPress={() => nav.push({ name: 'familyTree' })} last />
      </Section>

      <Section title="Relationship perks">
        {store.has('lovers') ? (
          <Row emoji="💞" title="The Lovers" subtitle="Unlocked: date and marry more than one person" last={false} />
        ) : (
          <Row emoji="💞" title="The Lovers" subtitle="Date, partner and marry more than one person at a time" badge={`🔒 ${productById('lovers')!.price}`}
            onPress={() => choice({ title: '💞 The Lovers', body: productById('lovers')!.desc, options: [
              { label: `Unlock The Lovers (${productById('lovers')!.price})`, onPick: () => store.buy('lovers') },
              { label: `Relationships Bundle: + Too Adorable (${bundleById('bundle:relationships')!.price})`, onPick: () => store.buy('bundle:relationships') },
            ] })} />
        )}
        {store.has('tooAdorable') ? (
          <AdorableSwitch last />
        ) : (
          <Row emoji="🥰" title="Too Adorable" subtitle="Relationships never fall out of good standing" badge={`🔒 ${productById('tooAdorable')!.price}`} last
            onPress={() => choice({ title: '🥰 Too Adorable', body: productById('tooAdorable')!.desc, options: [
              { label: `Unlock Too Adorable (${productById('tooAdorable')!.price})`, onPick: () => store.buy('tooAdorable') },
              { label: `Relationships Bundle: + The Lovers (${bundleById('bundle:relationships')!.price})`, onPick: () => store.buy('bundle:relationships') },
            ] })} />
        )}
      </Section>

      {ps.length ? (
        <Section title={`Partners & spouses (${ps.length})`}>
          {ps.map((p, i) => <PersonRow key={p.id} id={p.id} last={i === ps.length - 1} sub={`${labelFor(g, p.id)} · ${consentNote(g, p.id)}`} />)}
        </Section>
      ) : null}
      {fl.length ? (
        <Section title="Flings">
          {fl.map((p, i) => <PersonRow key={p.id} id={p.id} last={i === fl.length - 1} />)}
        </Section>
      ) : null}

      {GROUPS.map((grp) => {
        const list = fam.filter((f) => f.group === grp.id).sort((a, b) => a.degree - b.degree);
        if (!list.length) return null;
        return (
          <Section key={grp.id} title={`${grp.title} (${list.length})`}>
            {list.map((f, i) => <PersonRow key={f.id} id={f.id} last={i === list.length - 1} sub={`${f.label}${g.relations[f.id]?.household ? ' · 🏠' : ''}`} />)}
          </Section>
        );
      })}

      {friends.length ? (
        <Section title="Friends">
          {friends.map(([id], i) => <PersonRow key={id} id={id} last={i === friends.length - 1} />)}
        </Section>
      ) : null}
      {enemies.length ? (
        <Section title="Enemies">
          {enemies.map(([id], i) => <PersonRow key={id} id={id} last={i === enemies.length - 1} />)}
        </Section>
      ) : null}
      {exes.length ? (
        <Section title="Exes">
          {exes.map(([id], i) => <PersonRow key={id} id={id} last={i === exes.length - 1} />)}
        </Section>
      ) : null}
    </Screen>
  );
}

export function PersonScreen({ id }: { id: string }) {
  const g = useGame();
  const t = useTheme();
  const nav = useNav();
  const p = g.people[id];
  if (!p || !isAlive(p) || (!g.relations[id] && !kinLabel(g, id) && !rosterEntry(g, id))) {
    return (
      <Screen title="Relationship">
        <Info>{p && !isAlive(p) ? `${fullName(p)} has passed away.` : p ? `${fullName(p)} is no longer in your contacts.` : 'This person is no longer in your life.'}</Info>
      </Screen>
    );
  }
  const r = g.relations[id];
  const age = ageOf(g, p);
  const kin = kinLabel(g, id);
  const ints = interactionsFor(g, id);
  const myAge = playerAge(g);
  return (
    <Screen title={p.first}>
      <PersonLook id={id} />
      <View style={{ alignItems: 'center', marginBottom: 16 }}>
        <Text style={{ fontSize: 64 }}>{avatar(p, age)}</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: t.text }}>{fullName(p)}</Text>
        <Text style={{ color: t.sub, marginTop: 4 }}>{labelFor(g, id)} · Age {age}{p.occupation ? ` · ${p.occupation}` : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
          {r?.household ? <Pill text="🏠 Lives with you" /> : null}
          {isActiveRomance(r) ? <Pill text={consentNote(g, id)} /> : null}
        </View>
      </View>
      <Section>
        <View style={{ padding: 14 }}>
          <Bar label="Relationship" value={r?.closeness ?? 0} />
          <Bar label="Health" value={p.stats.health} />
          <Bar label="Looks" value={p.stats.looks} />
          {/* Blood relatives' views on non-exclusivity stay private (God Mode can see and change them). */}
          {!isBloodRelative(g, id) ? <Bar label="Open to non-exclusive relationships" value={p.openness} color={t.accent} /> : null}
        </View>
      </Section>
      <Section title="Interact">
        {ints.map((it, i) => (
          <Row key={it.id} title={it.label} danger={['argue', 'insult', 'fight', 'end', 'endfling', 'forget'].includes(it.id)} last={i === ints.length - 1}
            onPress={() => store.act((gg) => it.run(gg, id))} />
        ))}
      </Section>
      {store.has('godMode') ? (
        <Section title="✨ God Mode">
          {(['closeness', 'openness', 'looks', 'health'] as const).map((f) => (
            <View key={f} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}>
              <Text style={{ flex: 1, color: t.text, fontWeight: '600' }}>
                {f === 'closeness' ? 'Relationship' : f === 'openness' ? 'Openness to non-exclusivity' : f.charAt(0).toUpperCase() + f.slice(1)}
                {' '}<Text style={{ color: t.sub }}>{Math.round(f === 'closeness' ? r?.closeness ?? 0 : f === 'openness' ? p.openness : p.stats[f])}</Text>
              </Text>
              <Button title="−10" kind="secondary" style={{ paddingVertical: 6 }} onPress={() => store.act((gg) => godAdjustPerson(gg, id, f, -10), { silent: true })} />
              <Button title="+10" kind="secondary" style={{ paddingVertical: 6 }} onPress={() => store.act((gg) => godAdjustPerson(gg, id, f, 10), { silent: true })} />
            </View>
          ))}
        </Section>
      ) : null}
      {myAge >= 18 && !r?.household ? (
        <Section title="Living arrangements">
          {kin ? <Row emoji="🏡" title={`Move in with ${p.first}`} onPress={() => store.act((gg) => moveInWith(gg, id))} /> : null}
          <Row emoji="🔑" title={`Invite ${p.first} to live with you`} onPress={() => store.act((gg) => inviteToLive(gg, id))} last />
        </Section>
      ) : null}
      {kin && p.childIds.length ? (
        <Section title={`${p.first}'s children`}>
          {p.childIds.filter((c) => g.people[c] && c !== g.playerId).map((c, i, arr) => (
            <Row key={c} emoji={avatar(g.people[c], ageOf(g, g.people[c]))} title={fullName(g.people[c])} subtitle={kinLabel(g, c) ?? ''} last={i === arr.length - 1}
              onPress={isAlive(g.people[c]) ? () => nav.push({ name: 'person', id: c }) : undefined} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

export function FamilyTreeScreen() {
  const g = useGame();
  const fam = familyOf(g, g.playerId);
  const living = fam.filter((f) => isAlive(g.people[f.id])).length;
  const tiers: { title: string; test: (label: string) => boolean }[] = [
    { title: 'Great-grandparents', test: (l) => /^Great-grand(father|mother|parent)/.test(l) },
    { title: 'Grandparents & their siblings', test: (l) => /^Grand(father|mother|parent)$|^Great-(aunt|uncle)|Grandparent's sibling/.test(l) },
    { title: 'Parents, aunts & uncles', test: (l) => /Father|Mother|Parent|Aunt|Uncle|Stepparent|Step(father|mother)/.test(l) && !/Grand|in-law/.test(l) },
    { title: 'Your generation', test: (l) => /Brother|Sister|Sibling|Cousin/.test(l) && !/in-law|Second/.test(l) },
    { title: 'Next generation', test: (l) => /^(Son|Daughter|Child|Step(son|daughter|child))$|Niece|Nephew|Nibling|Second cousin/.test(l) && !/Grand/.test(l) },
    { title: 'Grandchildren & beyond', test: (l) => /Grand(son|daughter|child)|Grandn/.test(l) },
    { title: 'In-laws', test: (l) => /in-law/.test(l) },
  ];
  const used = new Set<string>();
  return (
    <Screen title="Family Tree">
      <Info>{fam.length} relatives known · {living} living · Generation {g.generation} of your family line</Info>
      {tiers.map((tier) => {
        const list = fam.filter((f) => !used.has(f.id) && tier.test(f.label));
        list.forEach((f) => used.add(f.id));
        if (!list.length) return null;
        return (
          <Section key={tier.title} title={tier.title}>
            {list.map((f, i) => {
              const p = g.people[f.id];
              return <PersonRow key={f.id} id={f.id} last={i === list.length - 1} sub={`${f.label}${isAlive(p) ? '' : ` · died ${p.deathYear}`}`} />;
            })}
          </Section>
        );
      })}
      {g.lineage.length ? (
        <Section title="Your lineage">
          {g.lineage.map((l, i) => <Row key={l.id} emoji="👑" title={l.name} subtitle={`${l.born}–${l.died} · net worth ${money(l.netWorth)}`} last={i === g.lineage.length - 1} />)}
        </Section>
      ) : null}
    </Screen>
  );
}

/** Related by blood (not by marriage or step-relations). */
function isBloodRelative(g: GameState, id: string): boolean {
  const f = familyOf(g, g.playerId).find((x) => x.id === id);
  return !!f && f.group !== 'inlaws' && !/Step|by marriage|in-law/i.test(f.label);
}

/** Their look, drawn by Diamond Engine, alone or side by side with you. */
function PersonLook({ id }: { id: string }) {
  const g = useGame();
  const t = useTheme();
  const [open, setOpen] = useState<'off' | 'them' | 'both'>('off');
  const p = g.people[id];
  if (!p) return null;
  const people = open === 'both' ? [portraitOf(g, p), portraitOf(g, player(g))] : [portraitOf(g, p)];
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        <Button title={open === 'them' ? 'Hide' : `👁 See ${p.first}`} kind="secondary" onPress={() => setOpen(open === 'them' ? 'off' : 'them')} />
        <Button title={open === 'both' ? 'Hide' : '👥 Side by side'} kind="secondary" onPress={() => setOpen(open === 'both' ? 'off' : 'both')} />
      </View>
      {open !== 'off' ? <View style={{ marginTop: 10 }}><FigureView people={people} height={300} background={t.card} spin={open === 'them'} /></View> : null}
    </View>
  );
}
