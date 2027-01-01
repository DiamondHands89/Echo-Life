import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { availableCountries, CHALLENGES, lookAtAge, productById, RELIGIONS, SEXUALITIES, type Appearance, type Gender, type NewLifeOptions, type Sexuality } from '../../engine';
import { FigureView } from '../figure/FigureView';
import { CreatorScreen, newDesign } from './creator';
import { Button } from '../components';
import { store, useStore } from '../store';
import { useTheme } from '../theme';

type Opt<T> = { id: T; label: string };

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: Opt<T>[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <>
      <Text style={[styles.label, { color: t.sub }]}>{label}</Text>
      <View style={styles.segment}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Pressable key={o.id} onPress={() => onChange(o.id)} style={[styles.seg, { borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accentSoft : t.card }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={{ color: on ? t.accent : t.text, fontWeight: '600' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const R = 'random' as const;

export function StartScreen() {
  const t = useTheme();
  useStore();
  const insets = useSafeAreaInsets();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [gender, setGender] = useState<Gender | 'random'>(R);
  const [custom, setCustom] = useState(false);
  const [country, setCountry] = useState<string>(R);
  const [region, setRegion] = useState<string>(R);
  const chosen = country === R ? undefined : availableCountries().find((c) => c.id === country);
  const [wealth, setWealth] = useState<'random' | 'poor' | 'average' | 'rich'>(R);
  const [size, setSize] = useState<'random' | 'small' | 'average' | 'huge'>(R);
  const [royal, setRoyal] = useState<'no' | 'yes'>('no');
  const [sexuality, setSexuality] = useState<Sexuality | 'random'>(R);
  const [religion, setReligion] = useState<string>('family');
  const [challenge, setChallenge] = useState<string>('none');
  const [look, setLook] = useState<Appearance | null>(null);
  const [designing, setDesigning] = useState(false);

  const start = (random = false) => {
    if (random) return store.newLife({});
    const opts: NewLifeOptions = {
      first: first.trim() || undefined,
      last: last.trim() || undefined,
      gender: gender === R ? undefined : gender,
      challenge: challenge === 'none' ? undefined : challenge,
      look: look ?? undefined,
    };
    if (custom) {
      Object.assign(opts, {
        country: chosen ? country : undefined,
        region: region === R ? undefined : region,
        wealth: wealth === R ? undefined : wealth,
        familySize: size === R ? undefined : size,
        royal: royal === 'yes',
        sexuality: sexuality === R ? undefined : sexuality,
        religion: religion === 'family' ? undefined : religion,
      });
    }
    store.newLife(opts);
  };

  if (designing) {
    return (
      <CreatorScreen
        initial={look ?? newDesign(gender)}
        gender={gender}
        onCancel={() => setDesigning(false)}
        onDone={(a) => {
          setLook(a);
          setDesigning(false);
        }}
      />
    );
  }

  const input = [styles.input, { color: t.text, backgroundColor: t.card, borderColor: t.border }];
  const ch = CHALLENGES.find((c) => c.id === challenge);
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      <Text style={[styles.logo, { color: t.accent }]}>Echo Life</Text>
      <Text style={[styles.tagline, { color: t.sub }]}>One life. A whole family tree. Every choice echoes.</Text>

      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <Text style={[styles.feature, { color: t.text }]}>👪  Grow up in a big extended family: grandparents, aunts, uncles and cousins</Text>
        <Text style={[styles.feature, { color: t.text }]}>{"💞  With The Lovers, date and marry more than one person, with everyone's consent"}</Text>
        <Text style={[styles.feature, { color: t.text }]}>🌱  When you die, carry on as your child, niece, nephew or cousin</Text>
      </View>

      <Text style={[styles.label, { color: t.sub }]}>FIRST NAME (OPTIONAL)</Text>
      <TextInput value={first} onChangeText={setFirst} placeholder="Random" placeholderTextColor={t.sub} style={input} maxLength={20} />
      <Text style={[styles.label, { color: t.sub }]}>FAMILY NAME (OPTIONAL)</Text>
      <TextInput value={last} onChangeText={setLast} placeholder="Random" placeholderTextColor={t.sub} style={input} maxLength={24} />
      <Chips label="GENDER" value={gender} onChange={setGender} options={[{ id: R, label: 'Random' }, { id: 'female', label: 'Female' }, { id: 'male', label: 'Male' }, { id: 'nonbinary', label: 'Nonbinary' }]} />

      <Text style={[styles.label, { color: t.sub }]}>YOUR LOOK · DIAMOND ENGINE</Text>
      {look ? (
        <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border, padding: 10 }]}>
          <FigureView people={[lookAtAge(look, 25, { seed: 'you' })]} height={220} background={t.cardAlt} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="✏️ Edit look" kind="secondary" onPress={() => setDesigning(true)} style={{ flex: 1 }} />
            <Button title="🧬 Let my genes decide" kind="secondary" onPress={() => setLook(null)} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setDesigning(true)} style={[styles.card, { backgroundColor: t.card, borderColor: t.border, marginBottom: 0 }]} accessibilityRole="button">
          <Text style={{ color: t.accent, fontWeight: '700', fontSize: 16 }}>🎨 Design your look</Text>
          <Text style={{ color: t.sub, fontSize: 13 }}>{"Body, face, hair, colours and fine details, in 3D. Skip it and you'll inherit a look from your parents."}</Text>
        </Pressable>
      )}

      <Chips label="CHALLENGE" value={challenge} onChange={setChallenge} options={[{ id: 'none', label: 'None' }, ...CHALLENGES.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}${c.requires && !store.has(c.requires) ? ' 🔒' : ''}` }))]} />
      {ch ? <Text style={[styles.hint, { color: t.sub }]}>{ch.desc}{ch.setup ? ' (sets up your starting scenario)' : ''}{ch.requires && !store.has(ch.requires) ? ` Requires ${productById(ch.requires)!.name} (${productById(ch.requires)!.price}) — available in the Store once you start.` : ''}</Text> : null}

      <Pressable onPress={() => setCustom((c) => !c)} style={{ marginTop: 20 }} accessibilityRole="button">
        <Text style={{ color: t.accent, fontWeight: '700', fontSize: 16 }}>{custom ? '▾' : '▸'} Customize your scenario</Text>
      </Pressable>
      {custom ? (
        <>
          <Chips
            label={store.enabled('realWorld') ? 'COUNTRY · THE REAL WORLD' : 'COUNTRY'}
            value={country}
            onChange={(v) => {
              setCountry(v);
              setRegion(R);
            }}
            options={[{ id: R, label: 'Random' }, ...availableCountries().map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}` }))]}
          />
          {chosen?.regions?.length ? (
            <Chips label={(chosen.regionLabel ?? 'Region').toUpperCase()} value={region} onChange={setRegion} options={[{ id: R, label: 'Random' }, ...chosen.regions.map((r) => ({ id: r.id, label: r.name }))]} />
          ) : null}
          <Chips label="FAMILY WEALTH" value={wealth} onChange={setWealth} options={[{ id: R, label: 'Random' }, { id: 'poor', label: 'Poor' }, { id: 'average', label: 'Average' }, { id: 'rich', label: 'Wealthy' }]} />
          <Chips label="EXTENDED FAMILY SIZE" value={size} onChange={setSize} options={[{ id: R, label: 'Random' }, { id: 'small', label: 'Small' }, { id: 'average', label: 'Average' }, { id: 'huge', label: 'Huge' }]} />
          <Chips label="BORN ROYAL" value={royal} onChange={setRoyal} options={[{ id: 'no', label: 'No' }, { id: 'yes', label: '👑 Yes (moves you to a monarchy)' }]} />
          <Chips label="SEXUALITY" value={sexuality} onChange={setSexuality} options={[{ id: R, label: 'Random' }, ...SEXUALITIES.map((s) => ({ id: s.id, label: s.label }))]} />
          <Chips label="RELIGION" value={religion} onChange={setReligion} options={[{ id: 'family', label: "Family's faith" }, { id: 'none', label: 'None' }, ...RELIGIONS.map((r) => ({ id: r.id, label: `${r.emoji} ${r.label}` }))]} />
        </>
      ) : null}

      <Button title="Start a new life" onPress={() => start(false)} style={{ marginTop: 28 }} />
      <Button title="🎲  Totally random life" kind="secondary" onPress={() => start(true)} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  logo: { fontSize: 44, fontWeight: '900', textAlign: 'center', letterSpacing: -1 },
  tagline: { fontSize: 16, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 10, marginBottom: 20 },
  feature: { fontSize: 15, lineHeight: 21 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
  hint: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seg: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 },
});
