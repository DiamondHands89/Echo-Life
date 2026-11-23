import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from './nav';
import { statColor, useTheme } from './theme';

export function Screen({ title, children, right, scroll = true }: { title: string; children: ReactNode; right?: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { backgroundColor: t.bg, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: t.border, backgroundColor: t.card }]}>
        <Pressable onPress={nav.pop} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={[styles.backText, { color: t.accent }]}>‹ Back</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: t.text }]} numberOfLines={1}>{title}</Text>
        <View style={styles.back}>{right}</View>
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>{children}</ScrollView>
      ) : (
        <View style={[styles.flex, { paddingBottom: insets.bottom }]}>{children}</View>
      )}
    </View>
  );
}

export function Section({ title, children, note }: { title?: string; children: ReactNode; note?: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 18 }}>
      {title ? <Text style={[styles.sectionTitle, { color: t.sub }]}>{title.toUpperCase()}</Text> : null}
      <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>{children}</View>
      {note ? <Text style={[styles.note, { color: t.sub }]}>{note}</Text> : null}
    </View>
  );
}

export function Row({
  title, subtitle, right, onPress, disabled, emoji, last, danger, badge,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  emoji?: string;
  last?: boolean;
  danger?: boolean;
  badge?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: t.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, opacity: disabled ? 0.45 : 1, backgroundColor: pressed && onPress ? t.cardAlt : 'transparent' },
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {emoji ? <Text style={styles.emoji}>{emoji}</Text> : null}
      <View style={styles.flex}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.rowTitle, { color: danger ? t.danger : t.text }]}>{title}</Text>
          {badge ? <Pill text={badge} /> : null}
        </View>
        {subtitle ? <Text style={[styles.rowSub, { color: t.sub }]}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress && !disabled ? <Text style={[styles.chev, { color: t.sub }]}>›</Text> : null}
    </Pressable>
  );
}

export function Pill({ text, color }: { text: string; color?: string }) {
  const t = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: color ?? t.accentSoft }]}>
      <Text style={[styles.pillText, { color: color ? '#fff' : t.accent }]}>{text}</Text>
    </View>
  );
}

export function Bar({ label, value, compact, color }: { label?: string; value: number; compact?: boolean; color?: string }) {
  const t = useTheme();
  const c = color ?? statColor(t, value);
  return (
    <View style={{ flex: 1, marginVertical: compact ? 2 : 4 }}>
      {label ? (
        <View style={styles.barLabelRow}>
          <Text style={[styles.barLabel, { color: t.sub }]}>{label}</Text>
          <Text style={[styles.barLabel, { color: t.text }]}>{Math.round(value)}%</Text>
        </View>
      ) : null}
      <View style={[styles.barTrack, { backgroundColor: t.border, height: compact ? 6 : 8 }]}>
        <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: c, height: '100%', borderRadius: 4 }} />
      </View>
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', style, disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; style?: ViewStyle; disabled?: boolean }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'danger' ? t.danger : t.accentSoft;
  const fg = kind === 'secondary' ? t.accent : t.accentText;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Info({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={[styles.info, { color: t.sub }]}>{children}</Text>;
}

/** Bottom-sheet style dialog used for prompts, results and choices. */
export function Sheet({ visible, title, body, children, onClose }: { visible: boolean; title: string; body?: string; children: ReactNode; onClose?: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose ?? (() => {})}>
      <Pressable style={[styles.overlay, { backgroundColor: t.overlay }]} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + 18 }]} onPress={() => {}}>
          <Text style={[styles.sheetTitle, { color: t.text }]}>{title}</Text>
          {body ? (
            <ScrollView style={{ maxHeight: 260 }}>
              <Text style={[styles.sheetBody, { color: t.text }]}>{body}</Text>
            </ScrollView>
          ) : null}
          <ScrollView style={{ maxHeight: 420 }}>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ------------------------------------------------------- UI choice dialogs

interface ChoiceReq {
  title: string;
  body?: string;
  options: { label: string; onPick: () => void; disabled?: boolean }[];
}

const ChoiceCtx = createContext<(r: ChoiceReq) => void>(() => {});

export function ChoiceProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<ChoiceReq | null>(null);
  const t = useTheme();
  const open = useCallback((r: ChoiceReq) => setReq(r), []);
  return (
    <ChoiceCtx.Provider value={open}>
      {children}
      <Sheet visible={!!req} title={req?.title ?? ''} body={req?.body} onClose={() => setReq(null)}>
        {req?.options.map((o, i) => (
          <Button
            key={i}
            title={o.label}
            kind="secondary"
            disabled={o.disabled}
            style={{ marginTop: 8 }}
            onPress={() => {
              setReq(null);
              o.onPick();
            }}
          />
        ))}
        <Pressable onPress={() => setReq(null)} style={{ padding: 14, alignItems: 'center' }}>
          <Text style={{ color: t.sub, fontWeight: '600' }}>Cancel</Text>
        </Pressable>
      </Sheet>
    </ChoiceCtx.Provider>
  );
}

export function useChoice() {
  return useContext(ChoiceCtx);
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 52, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 72 },
  backText: { fontSize: 17, fontWeight: '600' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700' },
  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6, marginLeft: 4 },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  note: { fontSize: 12, marginTop: 6, marginHorizontal: 4, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, minHeight: 52 },
  emoji: { fontSize: 22, marginRight: 12, width: 28, textAlign: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  chev: { fontSize: 22, marginLeft: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  pillText: { fontSize: 11, fontWeight: '700' },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  barLabel: { fontSize: 12, fontWeight: '600' },
  barTrack: { borderRadius: 4, overflow: 'hidden' },
  button: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
  info: { fontSize: 14, lineHeight: 20, padding: 14 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '88%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  sheetTitle: { fontSize: 20, fontWeight: '800', marginBottom: 8 },
  sheetBody: { fontSize: 16, lineHeight: 23, marginBottom: 8 },
});
