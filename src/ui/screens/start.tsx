import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Gender } from '../../engine';
import { Button } from '../components';
import { store } from '../store';
import { useTheme } from '../theme';

const GENDERS: { id: Gender | 'random'; label: string }[] = [
  { id: 'random', label: 'Random' },
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'nonbinary', label: 'Nonbinary' },
];

export function StartScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [gender, setGender] = useState<Gender | 'random'>('random');

  const start = (random = false) =>
    store.newLife(random ? {} : { first: first.trim() || undefined, last: last.trim() || undefined, gender: gender === 'random' ? undefined : gender });

  const input = [styles.input, { color: t.text, backgroundColor: t.card, borderColor: t.border }];
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 }}>
      <Text style={[styles.logo, { color: t.accent }]}>Echo Life</Text>
      <Text style={[styles.tagline, { color: t.sub }]}>One life. A whole family tree. Every choice echoes.</Text>

      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <Text style={[styles.feature, { color: t.text }]}>👪  Grow up in a big extended family: grandparents, aunts, uncles and cousins</Text>
        <Text style={[styles.feature, { color: t.text }]}>💞  Date, partner and marry more than one person, with everyone's consent</Text>
        <Text style={[styles.feature, { color: t.text }]}>🌱  When you die, carry on as your child, niece, nephew or cousin</Text>
      </View>

      <Text style={[styles.label, { color: t.sub }]}>FIRST NAME (OPTIONAL)</Text>
      <TextInput value={first} onChangeText={setFirst} placeholder="Random" placeholderTextColor={t.sub} style={input} maxLength={20} />
      <Text style={[styles.label, { color: t.sub }]}>FAMILY NAME (OPTIONAL)</Text>
      <TextInput value={last} onChangeText={setLast} placeholder="Random" placeholderTextColor={t.sub} style={input} maxLength={24} />
      <Text style={[styles.label, { color: t.sub }]}>GENDER</Text>
      <View style={styles.segment}>
        {GENDERS.map((gd) => (
          <Pressable
            key={gd.id}
            onPress={() => setGender(gd.id)}
            style={[styles.seg, { borderColor: gender === gd.id ? t.accent : t.border, backgroundColor: gender === gd.id ? t.accentSoft : t.card }]}
          >
            <Text style={{ color: gender === gd.id ? t.accent : t.text, fontWeight: '600' }}>{gd.label}</Text>
          </Pressable>
        ))}
      </View>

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
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seg: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
});
