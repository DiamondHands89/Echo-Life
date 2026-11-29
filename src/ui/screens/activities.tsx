import {
  activitiesFor, adoptPet, commitCrime, compete, createAccount, crimesFor, fameTier, formatFollowers, HOBBIES, inPrison, money,
  petInteract, playerAge, post, practice, PRISON_ACTIONS, skillLabel, speciesEmoji, visitBreeder,
} from '../../engine';
import { Bar, Info, Row, Screen, Section, useChoice } from '../components';
import { useNav } from '../nav';
import { store, useGame } from '../store';
import { usePlayAction } from '../minigames';
import { View } from 'react-native';

export function ActivitiesScreen() {
  const g = useGame();
  const playAction = usePlayAction();
  const nav = useNav();
  const age = playerAge(g);
  if (inPrison(g)) {
    const pr = g.crime.prison!;
    return (
      <Screen title="Prison">
        <Section title="Your sentence">
          <Row emoji="⛓️" title={`${pr.yearsLeft} of ${pr.totalSentence} years left`} subtitle={`Convicted of ${pr.crime}${pr.gang ? ' · Gang member' : ''}`} />
          <View style={{ padding: 14 }}><Bar label="Behavior (affects parole)" value={pr.behavior} /></View>
        </Section>
        <Section title="Prison life">
          {PRISON_ACTIONS.map((a, i) => (
            <Row key={a.id} title={a.label} danger={a.id === 'riot' || a.id === 'escape'} last={i === PRISON_ACTIONS.length - 1} onPress={() => store.act(a.run)} />
          ))}
        </Section>
      </Screen>
    );
  }
  const acts = activitiesFor(g);
  return (
    <Screen title="Activities">
      <Section title="Mind & body">
        {acts.map((a, i) => (
          <Row key={a.id} emoji={a.emoji} title={a.label} subtitle={[a.cost ? money(a.cost) : '', a.game ? '🎮 Mini-game' : ''].filter(Boolean).join(' · ') || undefined} last={i === acts.length - 1} onPress={() => playAction(a.game, (gg, perf) => a.run(gg, perf))} />
        ))}
      </Section>
      {g.illnesses.length ? (
        <Section title="Health conditions" note="See a doctor to treat them. Untreated conditions wear down your health each year.">
          {g.illnesses.map((ill, i) => (
            <Row key={ill.id} emoji="🤒" title={ill.name.replace(/^(a|an|the) /, '').replace(/^./, (c) => c.toUpperCase())} subtitle={`${ill.chronic ? 'Chronic' : 'Acute'} · since ${ill.diagnosedYear}`} last={i === g.illnesses.length - 1} />
          ))}
        </Section>
      ) : null}
      <Section title="Lifestyle">
        <Row emoji="🎨" title="Hobbies & skills" onPress={() => nav.push({ name: 'hobbies' })} disabled={age < 4} />
        <Row emoji="🐾" title="Pets" subtitle={g.pets.length ? g.pets.map((p) => p.name).join(', ') : undefined} onPress={() => nav.push({ name: 'pets' })} />
        <Row emoji="📱" title="Social media & fame" subtitle={g.fame.hasAccount ? `${formatFollowers(g.fame.followers)} followers · ${fameTier(g.fame.fame)}` : undefined} onPress={() => nav.push({ name: 'social' })} disabled={age < 13} />
        <Row emoji="🍸" title="Nightlife & substances" subtitle={age < 14 ? 'Available at 14' : undefined} onPress={() => nav.push({ name: 'substances' })} disabled={age < 14} />
        <Row emoji="🌍" title="Travel & emigration" subtitle={age < 18 ? 'Emigrate from 18' : undefined} onPress={() => nav.push({ name: 'world' })} />
        <Row emoji="🦹" title="Crime" onPress={() => nav.push({ name: 'crime' })} disabled={age < 10} last />
      </Section>
    </Screen>
  );
}

export function CrimeScreen() {
  const g = useGame();
  const crimes = crimesFor(g);
  return (
    <Screen title="Crime">
      <Section note={`Record: ${g.crime.record.length ? g.crime.record.map((r) => r.crime).join(', ') : 'clean'} · Notoriety ${Math.round(g.crime.notoriety)}${g.crime.fugitive ? ' · 🚨 FUGITIVE' : ''}`}>
        {crimes.map((c, i) => (
          <Row key={c.id} emoji={c.emoji} title={c.label} subtitle={`Up to ${c.sentence[1]} yr if convicted`} last={i === crimes.length - 1} onPress={() => store.act((gg) => commitCrime(gg, c.id))} />
        ))}
      </Section>
    </Screen>
  );
}

export function SocialScreen() {
  const g = useGame();
  const choice = useChoice();
  const f = g.fame;
  return (
    <Screen title="Social Media">
      <Section title="Fame">
        <View style={{ padding: 14 }}><Bar label={fameTier(f.fame)} value={f.fame} /></View>
      </Section>
      {!f.hasAccount ? (
        <Section>
          <Row emoji="📱" title="Create an account" onPress={() => store.act(createAccount)} last />
        </Section>
      ) : (
        <Section title={`@${g.people[g.playerId].first.toLowerCase()}${g.people[g.playerId].last.toLowerCase()}${f.verified ? ' ✅' : ''}`} note="Accounts with 10K+ followers earn sponsorship income each year.">
          <Row emoji="👥" title={`${formatFollowers(f.followers)} followers`} subtitle={`${f.postsThisYear} post(s) this year`} />
          <Row emoji="📸" title="Post something" onPress={() => choice({
            title: 'New post',
            options: ['A selfie', 'A thirst trap', 'A hot take', 'A cooking video', 'A dance trend', 'A family photo', 'A life update', 'A meme', 'A workout reel'].map((label, i) => ({ label, onPick: () => store.act((gg) => post(gg, i)) })),
          })} last />
        </Section>
      )}
    </Screen>
  );
}

export function PetsScreen() {
  const g = useGame();
  const choice = useChoice();
  return (
    <Screen title="Pets">
      <Section title="Your pets">
        {g.pets.length ? g.pets.map((p, i) => (
          <View key={p.id}>
            <Row
              emoji={speciesEmoji(p.species)}
              title={p.name}
              subtitle={`${p.species} · age ${g.year - p.birthYear}`}
              last={i === g.pets.length - 1}
              onPress={() => choice({
                title: p.name,
                options: [
                  { label: 'Play together', onPick: () => store.act((gg) => petInteract(gg, p.id, 'play')) },
                  { label: 'Go for a walk', onPick: () => store.act((gg) => petInteract(gg, p.id, 'walk')) },
                  { label: 'Visit the vet ($250)', onPick: () => store.act((gg) => petInteract(gg, p.id, 'vet')) },
                  { label: 'Rehome', onPick: () => store.act((gg) => petInteract(gg, p.id, 'rehome')) },
                ],
              })}
            />
            <View style={{ paddingHorizontal: 54, paddingBottom: 8, marginTop: -6 }}><Bar value={p.closeness} compact /></View>
          </View>
        )) : <Info>No pets yet.</Info>}
      </Section>
      <Section title="Get a pet">
        <Row emoji="🏠" title="Adopt from a shelter" subtitle="$100 · a random rescue animal" onPress={() => store.act((gg) => adoptPet(gg, 'shelter'))} />
        <Row emoji="🐕" title="Pet store & breeders" onPress={() => store.act(visitBreeder)} last />
      </Section>
    </Screen>
  );
}

export function HobbiesScreen() {
  const g = useGame();
  const playAction = usePlayAction();
  const choice = useChoice();
  const age = playerAge(g);
  const list = HOBBIES.filter((h) => age >= h.minAge);
  return (
    <Screen title="Hobbies">
      <Section note="Skills unlock careers: music for musicians, writing for authors, sports for pro athletes, boxing/martial arts for fighters.">
        {list.map((h, i) => {
          const skill = g.hobbies[h.id];
          return (
            <Row
              key={h.id}
              emoji={h.emoji}
              title={h.label}
              subtitle={skill !== undefined ? `${skillLabel(skill)} · ${skill}` : 'Not started'}
              last={i === list.length - 1}
              onPress={() =>
                skill !== undefined && skill >= 25
                  ? choice({ title: h.label, options: [
                      { label: 'Practice (🎮 mini-game)', onPick: () => playAction(`hobby:${h.id}`, (gg, perf) => practice(gg, h.id, perf)) },
                      { label: 'Enter a competition', onPick: () => store.act((gg) => compete(gg, h.id)) },
                    ] })
                  : playAction(`hobby:${h.id}`, (gg, perf) => practice(gg, h.id, perf))
              }
            />
          );
        })}
      </Section>
    </Screen>
  );
}
