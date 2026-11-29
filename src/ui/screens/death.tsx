import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { challengeById, earnedRibbons, fullName, GEM_PACKS, heirOptions, money, player, productById, ribbonById } from '../../engine';
import { avatar } from '../avatar';
import { Button, Row, Section, useChoice } from '../components';
import { store, useGame, useStore } from '../store';
import { useTheme } from '../theme';

export function DeathScreen() {
  const g = useGame();
  const s = useStore();
  const t = useTheme();
  const choice = useChoice();
  const insets = useSafeAreaInsets();
  const me = player(g);
  const heirs = heirOptions(g);
  const last = g.lineage[g.lineage.length - 1];
  const finalLines = g.log[g.log.length - 1]?.lines ?? [];
  const ribbon = ribbonById(g.ribbon);
  const extras = earnedRibbons(g).slice(1, 6);
  const challenge = challengeById(g.challenge);
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }}>
      <Text style={{ fontSize: 64, textAlign: 'center' }}>🪦</Text>
      <Text style={{ fontSize: 26, fontWeight: '900', textAlign: 'center', color: t.text }}>{fullName(me)}</Text>
      <Text style={{ fontSize: 15, textAlign: 'center', color: t.sub, marginTop: 4 }}>
        {me.birthYear}–{me.deathYear} · {me.causeOfDeath}
      </Text>
      <Text style={{ fontSize: 15, textAlign: 'center', color: t.sub, marginBottom: 16 }}>Net worth at death: {money(last?.netWorth ?? 0)}</Text>

      {ribbon ? (
        <Section title="Ribbon">
          <Row emoji={ribbon.emoji} title={ribbon.name} subtitle={ribbon.desc} last={!extras.length && !challenge} />
          {extras.length ? <Row title="Also earned" subtitle={extras.map((r) => `${r.emoji} ${r.name}`).join('  ·  ')} last={!challenge} /> : null}
          {challenge ? <Row emoji={challenge.emoji} title={`Challenge: ${challenge.name}`} subtitle={g.challengeDone ? '✓ Completed!' : '✗ Not completed'} last /> : null}
        </Section>
      ) : null}

      <Section title="💫 Quick revive" note={`Come back to life right now, at age ${g.year - me.birthYear}. You have ${s.gems} 💎.`}>
        <Row
          emoji="💎"
          title={`Revive for ${s.reviveCost()} gems`}
          subtitle={s.gems >= s.reviveCost() ? 'Cost doubles with each gem revive this life' : `You need ${s.reviveCost() - s.gems} more gems`}
          onPress={() => {
            if (s.gems >= s.reviveCost()) return s.reviveWithGems();
            choice({
              title: 'Get gems',
              body: `A revive costs ${s.reviveCost()} 💎. You have ${s.gems}.`,
              options: GEM_PACKS.map((p) => ({ label: `${p.gems} 💎 — ${p.price}`, onPick: () => s.buyGems(p.id) })),
            });
          }}
        />
        <Row
          emoji="📺"
          title="Watch an ad to revive"
          subtitle={s.canAdRevive() ? 'Free · once per life' : 'Already used this life'}
          disabled={!s.canAdRevive()}
          onPress={() => s.reviveWithAd()}
          last
        />
      </Section>

      {s.has('timeMachine') && s.snapshots.length ? (
        <Section title="⏳ Time Machine" note="Go back and live those years differently.">
          {s.snapshots.map((snap, i) => ({ snap, i })).reverse().map(({ snap, i }, k, arr) => (
            <Row key={snap.year} emoji="⏪" title={`Back to age ${snap.age}`} subtitle={`${snap.year}`} last={k === arr.length - 1} onPress={() => store.travelBack(i)} />
          ))}
        </Section>
      ) : !s.has('timeMachine') ? (
        <Section>
          <Row emoji="⏳" title="Time Machine" subtitle="Travel back up to 5 years and avoid this fate" badge="STORE" onPress={() => choice({
            title: '⏳ Time Machine',
            body: 'Unlock the Time Machine to travel back up to 5 years whenever you die.',
            options: [
              { label: `Unlock Time Machine (${productById('timeMachine')!.price})`, onPick: () => s.buy('timeMachine') },
              { label: 'Abilities Bundle: Time Machine + God Mode ($6.99)', onPick: () => s.buy('bundle:abilities') },
            ],
          })} last />
        </Section>
      ) : null}

      <Section title="Final year">
        <View style={{ padding: 14 }}>
          {finalLines.map((l, i) => <Text key={i} style={{ color: t.text, fontSize: 15, lineHeight: 22 }}>{l}</Text>)}
        </View>
      </Section>

      {heirs.length ? (
        <Section title="Continue the family line" note={g.will ? 'Your estate is split according to your will.' : 'Without a will, your estate goes to your spouses and children. Other heirs may receive a share.'}>
          {heirs.slice(0, 15).map((h, i) => {
            const p = g.people[h.id];
            return (
              <Row key={h.id} emoji={avatar(p, h.age)} title={fullName(p)} subtitle={`Your ${h.label.toLowerCase()} · age ${h.age}`} last={i === Math.min(heirs.length, 15) - 1}
                onPress={() => store.continueAs(h.id)} />
            );
          })}
        </Section>
      ) : (
        <Section><Row emoji="🍂" title="No living relatives can carry on your line." last /></Section>
      )}

      {g.lineage.length > 1 ? (
        <Section title="Lineage">
          {g.lineage.map((l, i) => <Row key={l.id} emoji={ribbonById(l.ribbon)?.emoji ?? '👑'} title={l.name} subtitle={`${l.born}–${l.died} · ${money(l.netWorth)}`} last={i === g.lineage.length - 1} />)}
        </Section>
      ) : null}

      <Button title="Start a brand-new life" kind="secondary" onPress={() => store.deleteSave()} />
    </ScrollView>
  );
}
