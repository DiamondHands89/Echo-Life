import { Pressable, Switch, Text, View } from 'react-native';
import {
  BUNDLES, bundleSavings, CATEGORIES, CHALLENGES, GEM_PACKS, GEMS_PER_CHALLENGE, GEMS_PER_LIFE, godAdjustStat, godClearAddictions, godCureAll,
  player, PRODUCTS, RIBBONS, type Stats,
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

      <Section title="Gems" note={`Spend gems on quick revives. You also earn ${GEMS_PER_LIFE} 💎 per life and ${GEMS_PER_CHALLENGE} 💎 per completed challenge.`}>
        <Row emoji="💎" title={`${s.gems} gems`} subtitle="Your balance" />
        {GEM_PACKS.map((p, i) => (
          <Row key={p.id} emoji="💎" title={`${p.gems} gems`} subtitle={p.label} right={<PriceTag price={p.price} onPress={() => s.buyGems(p.id)} />} last={i === GEM_PACKS.length - 1} />
        ))}
      </Section>

      <Section title="Bundles">
        {BUNDLES.map((b, i) => {
          const owned = s.ownsAll(b.items);
          return (
            <Row
              key={b.id}
              emoji={b.emoji}
              title={b.name}
              subtitle={`${b.desc} Save ${bundleSavings(b)}%${b.gems ? ' on the features alone' : ''}.`}
              right={owned ? <Pill text="OWNED" color={t.success} /> : <PriceTag price={b.price} onPress={() => s.buy(b.id)} />}
              last={i === BUNDLES.length - 1}
            />
          );
        })}
      </Section>

      {CATEGORIES.map((c) => {
        const items = PRODUCTS.filter((p) => p.category === c.id);
        return (
          <Section key={c.id} title={`${c.emoji} ${c.label}`}>
            {items.map((p, i) => (
              <View key={p.id}>
                <Row
                  emoji={p.emoji}
                  title={p.name}
                  subtitle={p.desc}
                  right={s.has(p.id) ? <Pill text="OWNED" color={t.success} /> : <PriceTag price={p.price} onPress={() => s.buy(p.id)} />}
                  last={i === items.length - 1 && !((p.id === 'tooAdorable' || p.id === 'realWorld') && s.has(p.id))}
                />
                {p.id === 'tooAdorable' && s.has(p.id) ? <AdorableSwitch last={i === items.length - 1} /> : null}
                {p.id === 'realWorld' && s.has(p.id) ? <RealWorldSwitch last={i === items.length - 1} /> : null}
              </View>
            ))}
          </Section>
        );
      })}

      <Button title="Restore purchases" kind="secondary" onPress={() => s.restore()} />
      {PURCHASES_ARE_STUBBED ? (
        <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center', marginTop: 16 }}>Development build: purchases are simulated and no payment is taken.</Text>
      ) : null}
    </Screen>
  );
}

function PriceTag({ price, onPress }: { price: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Buy for ${price}`} style={{ backgroundColor: t.accent, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 12, marginLeft: 8 }}>
      <Text style={{ color: t.accentText, fontWeight: '800' }}>{price}</Text>
    </Pressable>
  );
}

export function AdorableSwitch({ last }: { last?: boolean }) {
  const s = useStore();
  const on = s.enabled('tooAdorable');
  return (
    <Row
      emoji={on ? '🥰' : '😈'}
      title={on ? 'Too Adorable is ON' : 'Too Adorable is OFF'}
      subtitle={on ? 'Relationships stay in good standing. Tap to allow drama.' : 'Relationships can sour as usual. Tap to switch back on.'}
      right={<Switch value={on} onValueChange={(v) => s.setEnabled('tooAdorable', v)} />}
      onPress={() => s.setEnabled('tooAdorable', !on)}
      last={last}
    />
  );
}

export function RealWorldSwitch({ last }: { last?: boolean }) {
  const s = useStore();
  const on = s.enabled('realWorld');
  return (
    <Row
      emoji={on ? '🗺️' : '🏝️'}
      title={on ? 'The Real World is ON' : 'The Real World is OFF'}
      subtitle={on ? 'New lives and moves use real places and laws. Your current life stays where it is.' : 'New lives use the fictional countries. Tap to switch back on.'}
      right={<Switch value={on} onValueChange={(v) => s.setEnabled('realWorld', v)} />}
      onPress={() => s.setEnabled('realWorld', !on)}
      last={last}
    />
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
        <Button title="Get God Mode in the Store" onPress={() => nav.push({ name: 'premium' })} />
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
