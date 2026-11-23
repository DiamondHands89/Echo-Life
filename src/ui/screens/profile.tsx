import { fameTier, fullName, highestEducation, money, netWorth, playerAge, player } from '../../engine';
import { Bar, Row, Screen, Section, useChoice } from '../components';
import { useNav } from '../nav';
import { store, useGame, useStore } from '../store';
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
        <Row emoji="🎂" title={`Age ${playerAge(g)} · born ${me.birthYear}`} subtitle={`Generation ${g.generation}`} />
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
        <Row emoji="👑" title={s.premium ? 'Premium unlocked' : 'Unlock Premium'} onPress={() => nav.push({ name: 'premium' })} />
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
