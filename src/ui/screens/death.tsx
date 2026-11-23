import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { continueAs, fullName, heirOptions, money, player } from '../../engine';
import { avatar } from '../avatar';
import { Button, Row, Section } from '../components';
import { store, useGame } from '../store';
import { useTheme } from '../theme';

export function DeathScreen() {
  const g = useGame();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const me = player(g);
  const heirs = heirOptions(g);
  const last = g.lineage[g.lineage.length - 1];
  const finalLines = g.log[g.log.length - 1]?.lines ?? [];
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }}>
      <Text style={{ fontSize: 64, textAlign: 'center' }}>🪦</Text>
      <Text style={{ fontSize: 26, fontWeight: '900', textAlign: 'center', color: t.text }}>{fullName(me)}</Text>
      <Text style={{ fontSize: 15, textAlign: 'center', color: t.sub, marginTop: 4 }}>
        {me.birthYear}–{me.deathYear} · {me.causeOfDeath}
      </Text>
      <Text style={{ fontSize: 15, textAlign: 'center', color: t.sub, marginBottom: 20 }}>Net worth at death: {money(last?.netWorth ?? 0)}</Text>

      <Section title="Final year">
        <View style={{ padding: 14 }}>
          {finalLines.map((l, i) => <Text key={i} style={{ color: t.text, fontSize: 15, lineHeight: 22 }}>{l}</Text>)}
        </View>
      </Section>

      {heirs.length ? (
        <Section title="Continue the family line" note="Your estate is split among your spouses and children. Other heirs may receive a share.">
          {heirs.slice(0, 15).map((h, i) => {
            const p = g.people[h.id];
            return (
              <Row key={h.id} emoji={avatar(p, h.age)} title={fullName(p)} subtitle={`Your ${h.label.toLowerCase()} · age ${h.age}`} last={i === Math.min(heirs.length, 15) - 1}
                onPress={() => store.act((gg) => continueAs(gg, h.id), { silent: true })} />
            );
          })}
        </Section>
      ) : (
        <Section><Row emoji="🍂" title="No living relatives can carry on your line." last /></Section>
      )}

      {g.lineage.length > 1 ? (
        <Section title="Lineage">
          {g.lineage.map((l, i) => <Row key={l.id} emoji="👑" title={l.name} subtitle={`${l.born}–${l.died} · ${money(l.netWorth)}`} last={i === g.lineage.length - 1} />)}
        </Section>
      ) : null}

      <Button title="Start a brand-new life" kind="secondary" onPress={() => store.deleteSave()} />
    </ScrollView>
  );
}
