// The character creator: design your look before you are born, drawn live by Diamond Engine.

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lookAtAge, randomAppearance, type Appearance, type Gender } from '../../engine';
import { Button } from '../components';
import { DESIGN_TABS, DesignControls, type DesignTab } from '../designer';
import { FigureView } from '../figure/FigureView';
import { useTheme } from '../theme';

const AGES = [
  { age: 1, label: 'Baby' },
  { age: 8, label: 'Child' },
  { age: 15, label: 'Teen' },
  { age: 25, label: 'Adult' },
  { age: 48, label: 'Middle age' },
  { age: 78, label: 'Elder' },
];

export function newDesign(gender: Gender | 'random'): Appearance {
  const a = randomAppearance(gender === 'random' ? 'female' : gender);
  return { ...a, mold: {} };
}

export function CreatorScreen({ initial, gender, onDone, onCancel }: { initial: Appearance; gender: Gender | 'random'; onDone: (a: Appearance) => void; onCancel: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [look, setLook] = useState<Appearance>(initial);
  const [tab, setTab] = useState<DesignTab>('body');
  const [age, setAge] = useState(25);
  const portrait = useMemo(() => lookAtAge(look, age, { seed: 'you' }), [look, age]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={[styles.header, { borderBottomColor: t.border, backgroundColor: t.card }]}>
        <Pressable onPress={onCancel} hitSlop={12} accessibilityRole="button"><Text style={{ color: t.accent, fontSize: 16 }}>Cancel</Text></Pressable>
        <Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>Design your look</Text>
        <Pressable onPress={() => onDone(look)} hitSlop={12} accessibilityRole="button"><Text style={{ color: t.accent, fontSize: 16, fontWeight: '700' }}>Done</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, maxWidth: 640, width: '100%', alignSelf: 'center' }} stickyHeaderIndices={[0]}>
        <View style={{ backgroundColor: t.bg, paddingBottom: 8 }}>
          <FigureView people={[portrait]} height={260} background={t.card} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
            {AGES.map((a) => {
              const on = a.age === age;
              return (
                <Pressable key={a.age} onPress={() => setAge(a.age)} style={[styles.pill, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.border }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <Text style={{ color: on ? t.accentText : t.text, fontWeight: '600', fontSize: 12 }}>{a.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {DESIGN_TABS.map((d) => {
              const on = d.id === tab;
              return (
                <Pressable key={d.id} onPress={() => setTab(d.id)} style={[styles.tab, { borderBottomColor: on ? t.accent : 'transparent' }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                  <Text style={{ color: on ? t.accent : t.sub, fontWeight: '700' }}>{d.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        <Text style={{ color: t.sub, fontSize: 13, marginTop: 4 }}>
          Drag the figure to turn it. Preview any age: grey hair, hair loss and the years arrive on their own schedule in your genes. Your parents and siblings will be drawn to resemble you.
        </Text>
        <DesignControls tab={tab} value={look} onChange={setLook} />
        <Button title="🎲  Surprise me" kind="secondary" onPress={() => setLook(randomAppearance(gender === 'random' ? (look.fem ? 'female' : 'male') : gender))} style={{ marginTop: 24 }} />
        <Button title="Use this look" onPress={() => onDone(look)} style={{ marginTop: 10 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  pill: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  tab: { paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 3 },
});
