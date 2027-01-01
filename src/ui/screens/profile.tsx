import { currentCountry, placeName, fameTier, fullName, highestEducation, money, netWorth, playerAge, player, religionLabel, royalTitle, sexualityLabel, challengeById } from '../../engine';
import { Bar, Row, Screen, Section, useChoice } from '../components';
import { useNav } from '../nav';
import { store, useGame, useStore } from '../store';
import { AdorableSwitch } from './extras';
import { View } from 'react-native';

export function ProfileScreen() {
  const g = useGame();
  const s = useStore();
  const nav = useNav();
  const choice = useChoice();
  const me = player(g);
  return (
    <Screen title="Profile">
      <Section title={fullName(me)}>
        <Row emoji="🪞" title="Appearance" subtitle="See yourself in 3D, your family resemblance, and the salon" onPress={() => nav.push({ name: 'appearance' })} />
        <Row emoji="🎂" title={`Age ${playerAge(g)} · born ${me.birthYear}`} subtitle={`Generation ${g.generation}${g.royal ? ` · ${royalTitle(g)} of the ${g.royal.house}` : ''}`} />
        <Row emoji={currentCountry(g).emoji} title={placeName(g)} subtitle={currentCountry(g).real ? 'The Real World' : undefined} onPress={() => nav.push({ name: 'world' })} />
        <Row emoji="🏳️‍🌈" title={`${sexualityLabel(g.sexuality)} · ${religionLabel(g.religion)}`} subtitle="Identity" onPress={() => nav.push({ name: 'identity' })} />
        {g.challenge ? <Row emoji={challengeById(g.challenge)!.emoji} title={`Challenge: ${challengeById(g.challenge)!.name}`} subtitle={g.challengeDone ? '✓ Completed' : challengeById(g.challenge)!.desc} /> : null}
        <Row emoji="🎓" title={highestEducation(g)} />
        <Row emoji="💰" title={`Net worth ${money(netWorth(g))}`} />
        <Row emoji="🌟" title={fameTier(g.fame.fame)} subtitle={`Fame ${Math.round(g.fame.fame)}`} />
        <Row emoji="⚖️" title={g.crime.record.length ? `${g.crime.record.length} conviction(s)` : 'Clean record'} last />
      </Section>
      <Section title="Stats">
        <View style={{ padding: 14 }}>
          <Bar label="Happiness" value={me.stats.happiness} />
          <Bar label="Health" value={me.stats.health} />
          <Bar label="Smarts" value={me.stats.smarts} />
          <Bar label="Looks" value={me.stats.looks} />
          <Bar label="Karma" value={g.karma} />
        </View>
      </Section>
      <Section title="Game">
        <Row emoji="🛍️" title="Store" subtitle={`Careers, relationships, abilities · ${s.gems} 💎`} onPress={() => nav.push({ name: 'premium' })} />
        {s.has('tooAdorable') ? <AdorableSwitch /> : null}
        <Row emoji="✨" title="God Mode" subtitle={s.has('godMode') ? undefined : 'Locked'} onPress={() => nav.push({ name: 'godMode' })} />
        <Row emoji="🎀" title="Ribbons & challenges" onPress={() => nav.push({ name: 'trophies' })} />
        <Row emoji="🌳" title="Family tree" onPress={() => nav.push({ name: 'familyTree' })} />
        <Row
          emoji="🔄"
          title="Start a new life"
          danger
          last
          onPress={() => choice({
            title: 'Start over?',
            body: 'This life and its family tree will be lost.',
            options: [{ label: 'Yes, start a new life', onPick: () => store.deleteSave() }],
          })}
        />
      </Section>
    </Screen>
  );
}
