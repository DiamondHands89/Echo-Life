import { Pressable, Text, View } from 'react-native';
import {
  CHALLENGES, godAdjustStat, godClearAddictions, godCureAll, player, PRODUCTS, RIBBONS, type Stats,
} from '../../engine';
import { Button, Info, Pill, Row, Screen, Section } from '../components';
import { useNav } from '../nav';
import { PURCHASES_ARE_STUBBED } from '../purchases';
import { store, useGame, useStore } from '../store';
import { useTheme } from '../theme';

export function StoreScreen() {
  const s = useStore();
  const t = useTheme();
  return (
    <Screen title="Store">
      <Text style={{ fontSize: 15, textAlign: 'center', color: t.sub, marginBottom: 16 }}>One-time unlocks that last for every life and generation.</Text>
      {PRODUCTS.map((p) => (
        <Section key={p.id}>
          <Row emoji={p.emoji} title={p.name} subtitle={p.desc} right={s.has(p.id) ? <Pill text="OWNED" color={t.success} /> : undefined} last={s.has(p.id)} />
          {!s.has(p.id) ? <View style={{ padding: 14, paddingTop: 4 }}><Button title={`Unlock for ${p.price}`} onPress={() => s.buy(p.id)} /></View> : null}
        </Section>
      ))}
      <Button title="Restore purchases" kind="secondary" onPress={() => s.restore()} />
      {PURCHASES_ARE_STUBBED ? (
        <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center', marginTop: 16 }}>Development build: purchases are simulated and no payment is taken.</Text>
      ) : null}
    </Screen>
  );
}

const STATS: { key: keyof Stats | 'karma'; label: string }[] = [
  { key: 'happiness', label: '😊 Happiness' },
  { key: 'health', label: '❤️ Health' },
  { key: 'smarts', label: '🧠 Smarts' },
  { key: 'looks', label: '✨ Looks' },
  { key: 'karma', label: '☯️ Karma' },
];

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (d: number) => void }) {
  const t = useTheme();
  const btn = (d: number) => (
    <Pressable onPress={() => onChange(d)} style={{ backgroundColor: t.accentSoft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }} accessibilityRole="button" accessibilityLabel={`${label} ${d > 0 ? 'plus' : 'minus'} 10`}>
      <Text style={{ color: t.accent, fontWeight: '800' }}>{d > 0 ? '+10' : '−10'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 }}>
      <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '600' }}>{label}</Text>
      {btn(-10)}
      <Text style={{ width: 36, textAlign: 'center', color: t.text, fontWeight: '700' }}>{Math.round(value)}</Text>
      {btn(10)}
    </View>
  );
}

export function GodModeScreen() {
  const g = useGame();
  const s = useStore();
  const nav = useNav();
  if (!s.has('godMode')) {
    return (
      <Screen title="God Mode">
        <Info>{"God Mode lets you edit your stats, cure illnesses and addictions, and reshape any relationship (from each person's profile)."}</Info>
        <Button title="Get God Mode" onPress={() => nav.push({ name: 'premium' })} />
      </Screen>
    );
  }
  const me = player(g);
  return (
    <Screen title="God Mode">
      <Section title="Your stats">
        {STATS.map((st) => (
          <Stepper key={st.key} label={st.label} value={st.key === 'karma' ? g.karma : me.stats[st.key]} onChange={(d) => store.act((gg) => godAdjustStat(gg, st.key, d), { silent: true })} />
        ))}
      </Section>
      <Section title="Miracles" note="Edit anyone's closeness, openness, looks or health from their profile.">
        <Row emoji="💊" title="Cure all illnesses" onPress={() => store.act(godCureAll)} />
        <Row emoji="🧘" title="Remove all addictions" onPress={() => store.act(godClearAddictions)} last />
      </Section>
    </Screen>
  );
}

export function TrophiesScreen() {
  const s = useStore();
  const t = useTheme();
  const tr = s.trophies;
  return (
    <Screen title="Ribbons & Challenges">
      <Info>{tr.lives} li{tr.lives === 1 ? 'fe' : 'ves'} completed. Each life earns a ribbon at death; start a life with a challenge from the new-life screen.</Info>
      <Section title={`Ribbons (${Object.keys(tr.ribbons).length}/${RIBBONS.length})`}>
        {RIBBONS.map((r, i) => {
          const n = tr.ribbons[r.id] ?? 0;
          return <Row key={r.id} emoji={n ? r.emoji : '🔒'} title={r.name} subtitle={r.desc} right={n ? <Text style={{ color: t.sub, fontWeight: '700' }}>×{n}</Text> : undefined} last={i === RIBBONS.length - 1} />;
        })}
      </Section>
      <Section title={`Challenges (${tr.challenges.length}/${CHALLENGES.length})`}>
        {CHALLENGES.map((c, i) => {
          const done = tr.challenges.includes(c.id);
          return <Row key={c.id} emoji={c.emoji} title={c.name} subtitle={c.desc} right={done ? <Pill text="✓ DONE" color={t.success} /> : undefined} last={i === CHALLENGES.length - 1} />;
        })}
      </Section>
    </Screen>
  );
}
