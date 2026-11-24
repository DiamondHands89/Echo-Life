import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ageUp, currentCountry, householdTier, supportedByHousehold, fullName, inPrison, jobTitle, money, playerAge, player, programById, rankName, royalTitle, officeTitle } from '../../engine';
import { avatar } from '../avatar';
import { Bar } from '../components';
import { useNav, type Route } from '../nav';
import { store, useGame } from '../store';
import { useTheme } from '../theme';

export function HomeScreen() {
  const g = useGame();
  const t = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const me = player(g);
  const age = playerAge(g);
  const prison = inPrison(g);
  const kid = supportedByHousehold(g);
  const role = prison
    ? `⛓️ Inmate · ${g.crime.prison!.yearsLeft} yr left`
    : g.military ? `🎖️ ${rankName(g.military)}`
    : g.politics.office ? `🏛️ ${officeTitle(g, g.politics.office.id)}`
    : jobTitle(g) ?? (g.royal && playerAge(g) < 18 ? `👑 ${royalTitle(g)}` : null) ?? (g.education.enrolled ? programById(g.education.enrolled.programId)?.name : g.retired ? 'Retired' : age < 5 ? 'Toddler' : 'Unemployed');

  const tabs: { label: string; emoji: string; route: Route }[] = [
    { label: prison ? 'Prison' : age < 18 ? 'School' : 'Career', emoji: prison ? '⛓️' : age < 18 ? '🎒' : '💼', route: { name: prison ? 'activities' : 'occupation' } },
    { label: 'Assets', emoji: '🏠', route: { name: 'assets' } },
    { label: 'People', emoji: '❤️', route: { name: 'relationships' } },
    { label: 'Activities', emoji: '✨', route: { name: 'activities' } },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: t.bg, paddingTop: insets.top }]}>
      <View style={[styles.top, { backgroundColor: t.card, borderBottomColor: t.border }]}>
        <Text style={styles.avatar}>{avatar(me, age)}</Text>
        <View style={styles.flex}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{g.royal ? `${royalTitle(g)} ` : ''}{fullName(me)}</Text>
          <Text style={[styles.sub, { color: t.sub }]} numberOfLines={1}>{role}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {kid ? (
            <Text style={[styles.money, { color: t.text, fontSize: 14 }]}>{householdTier(g).emoji} {householdTier(g).label}</Text>
          ) : (
            <Text style={[styles.money, { color: g.money < 0 ? t.danger : t.success }]}>{money(g.money)}</Text>
          )}
          <Text style={[styles.sub, { color: t.sub }]}>{currentCountry(g).emoji} Age {age} · Gen {g.generation}</Text>
        </View>
        <Pressable onPress={() => nav.push({ name: 'profile' })} hitSlop={10} style={{ marginLeft: 12 }} accessibilityRole="button" accessibilityLabel="Menu">
          <Text style={{ fontSize: 24, color: t.text }}>☰</Text>
        </Pressable>
      </View>

      <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {g.log.slice(-60).map((e) => (
          <View key={`${e.year}`} style={{ marginBottom: 14 }}>
            <Text style={[styles.yearHead, { color: t.accent }]}>Age {e.age} <Text style={{ color: t.sub, fontWeight: '500' }}>· {e.year}</Text></Text>
            {e.lines.map((l, i) => (
              <Text key={i} style={[styles.line, { color: t.text }]}>{l}</Text>
            ))}
          </View>
        ))}
      </ScrollView>

      <View style={[styles.stats, { backgroundColor: t.card, borderTopColor: t.border }]}>
        <View style={styles.statRow}>
          <Bar label="😊 Happiness" value={me.stats.happiness} compact />
          <View style={{ width: 16 }} />
          <Bar label="❤️ Health" value={me.stats.health} compact />
        </View>
        <View style={styles.statRow}>
          <Bar label="🧠 Smarts" value={me.stats.smarts} compact />
          <View style={{ width: 16 }} />
          <Bar label="✨ Looks" value={me.stats.looks} compact />
        </View>
      </View>

      <View style={[styles.tabs, { backgroundColor: t.card, borderTopColor: t.border, paddingBottom: insets.bottom + 8 }]}>
        {tabs.slice(0, 2).map((tab) => <Tab key={tab.label} {...tab} onPress={() => nav.push(tab.route)} />)}
        <Pressable
          onPress={() => store.ageUp(ageUp)}
          style={({ pressed }) => [styles.ageBtn, { backgroundColor: t.accent, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          accessibilityRole="button"
          accessibilityLabel="Age up one year"
        >
          <Text style={styles.agePlus}>+</Text>
          <Text style={styles.ageText}>Age</Text>
        </Pressable>
        {tabs.slice(2).map((tab) => <Tab key={tab.label} {...tab} onPress={() => nav.push(tab.route)} />)}
      </View>
    </View>
  );
}

function Tab({ label, emoji, onPress }: { label: string; emoji: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.tab} accessibilityRole="button">
      <Text style={styles.tabEmoji}>{emoji}</Text>
      <Text style={[styles.tabLabel, { color: t.sub }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { fontSize: 38, marginRight: 12 },
  name: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 13, marginTop: 2 },
  money: { fontSize: 17, fontWeight: '800' },
  yearHead: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  line: { fontSize: 15, lineHeight: 22, marginBottom: 2 },
  stats: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 22, borderTopWidth: StyleSheet.hairlineWidth },
  statRow: { flexDirection: 'row' },
  tabs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  tab: { alignItems: 'center', flex: 1, paddingVertical: 4 },
  tabEmoji: { fontSize: 24 },
  tabLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  ageBtn: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginTop: -26, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  agePlus: { color: '#fff', fontSize: 30, fontWeight: '800', lineHeight: 32 },
  ageText: { color: '#fff', fontSize: 12, fontWeight: '700', marginTop: -2 },
});
