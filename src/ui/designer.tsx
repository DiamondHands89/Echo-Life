// Character design controls, shared by the character creator and the in-game mirror.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BEARDS, BODIES, BROWS, EYE_SHAPES, FACES, HAIR_KINDS, HAIRS, HAIRSTYLES, IRISES, LIPS, MARKS, NATURAL_HAIRS, NATURAL_IRISES, NOSES,
  OUTFIT_COLOURS, SKINS, SLIDERS, styleById, TEXTURES, type Appearance, type HairKind, type Opt,
} from '../engine';
import { useTheme } from './theme';

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function Label({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={[s.label, { color: t.sub }]}>{children}</Text>;
}

export function Chips({ options, value, onChange }: { options: Opt[]; value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  return (
    <View style={s.wrap}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} style={[s.chip, { borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accentSoft : t.card }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Text style={{ color: on ? t.accent : t.text, fontWeight: '600', fontSize: 13 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Swatches({ colours, value, onChange, extra }: { colours: number[]; value: number | undefined; onChange: (c: number) => void; extra?: { label: string; on: boolean; onPress: () => void } }) {
  const t = useTheme();
  return (
    <View style={s.wrap}>
      {extra ? (
        <Pressable onPress={extra.onPress} style={[s.chip, { borderColor: extra.on ? t.accent : t.border, backgroundColor: extra.on ? t.accentSoft : t.card }]} accessibilityRole="button">
          <Text style={{ color: extra.on ? t.accent : t.text, fontWeight: '600', fontSize: 13 }}>{extra.label}</Text>
        </Pressable>
      ) : null}
      {colours.map((c) => {
        const on = c === value;
        return (
          <Pressable key={c} onPress={() => onChange(c)} accessibilityRole="button" accessibilityLabel={`Colour ${hex(c)}`} accessibilityState={{ selected: on }}
            style={[s.swatch, { backgroundColor: hex(c), borderColor: on ? t.accent : t.border, borderWidth: on ? 3 : 1 }]} />
        );
      })}
    </View>
  );
}

/** A plain drag slider (no native module needed). */
export function Slider({ label, value, min = 0, max = 1, onChange, left, right }: { label?: string; value: number; min?: number; max?: number; onChange: (v: number) => void; left?: string; right?: string }) {
  const t = useTheme();
  const [w, setW] = useState(1);
  const set = (x: number) => {
    const k = Math.min(1, Math.max(0, x / w));
    onChange(Math.round((min + (max - min) * k) * 100) / 100);
  };
  const k = (value - min) / (max - min);
  return (
    <View style={{ marginVertical: 6 }}>
      {label ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
          <Text style={{ color: t.sub, fontSize: 12 }}>{left && k < 0.35 ? left : right && k > 0.65 ? right : ''}</Text>
        </View>
      ) : null}
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => set(e.nativeEvent.locationX)}
        onResponderMove={(e) => set(e.nativeEvent.locationX)}
        onLayout={(e) => setW(e.nativeEvent.layout.width || 1)}
        style={s.track}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(k * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(max, Math.max(min, value + ((e.nativeEvent.actionName === 'increment' ? 1 : -1) * (max - min)) / 10)))}
      >
        <View pointerEvents="none" style={[s.rail, { backgroundColor: t.border, right: 0 }]} />
        <View pointerEvents="none" style={[s.rail, { backgroundColor: t.accent, width: Math.max(0, k * w) }]} />
        <View pointerEvents="none" style={[s.thumb, { left: k * w - 11, backgroundColor: t.card, borderColor: t.accent }]} />
      </View>
    </View>
  );
}

export type DesignTab = 'body' | 'face' | 'hair' | 'colours' | 'details';
export const DESIGN_TABS: { id: DesignTab; label: string }[] = [
  { id: 'body', label: '🧍 Body' },
  { id: 'face', label: '🙂 Face' },
  { id: 'hair', label: '💇 Hair' },
  { id: 'colours', label: '🎨 Colours' },
  { id: 'details', label: '🔧 Fine-tune' },
];

/** Every part of a look, for the character creator. */
export function DesignControls({ tab, value: v, onChange }: { tab: DesignTab; value: Appearance; onChange: (v: Appearance) => void }) {
  const set = (o: Partial<Appearance>) => onChange({ ...v, ...o });
  switch (tab) {
    case 'body':
      return (
        <>
          <Label>FRAME</Label>
          <Chips options={[{ id: 'f', label: 'Feminine' }, { id: 'm', label: 'Masculine' }]} value={v.fem ? 'f' : 'm'} onChange={(x) => set({ fem: x === 'f', beard: x === 'f' ? 'none' : v.beard })} />
          <Label>PHYSIQUE</Label>
          <Chips options={BODIES.map((b) => ({ id: b.id, label: b.label }))} value={v.body} onChange={(body) => set({ body, bust: undefined, hips: undefined })} />
          <Slider label="Height" value={v.tall} min={0.9} max={1.1} onChange={(tall) => set({ tall })} left="Short" right="Tall" />
          {v.fem ? <FigureSliders value={v} onChange={onChange} /> : null}
        </>
      );
    case 'face':
      return (
        <>
          <Label>FACE SHAPE</Label>
          <Chips options={FACES} value={v.face} onChange={(face) => set({ face })} />
          <Label>EYES</Label>
          <Chips options={EYE_SHAPES} value={v.eyes} onChange={(eyes) => set({ eyes })} />
          <Label>NOSE</Label>
          <Chips options={NOSES} value={v.nose} onChange={(nose) => set({ nose })} />
          <Label>LIPS</Label>
          <Chips options={LIPS} value={v.lips} onChange={(lips) => set({ lips })} />
          <Label>BROWS</Label>
          <Chips options={BROWS} value={v.brows} onChange={(brows) => set({ brows })} />
          <Label>MARKS</Label>
          <Chips options={MARKS} value={v.marks} onChange={(marks) => set({ marks })} />
        </>
      );
    case 'hair':
      return <HairControls value={v} onChange={onChange} withTexture />;
    case 'colours':
      return (
        <>
          <Label>SKIN</Label>
          <Swatches colours={SKINS} value={v.skin} onChange={(skin) => set({ skin })} />
          <Label>NATURAL HAIR COLOUR</Label>
          <Swatches colours={[...NATURAL_HAIRS, HAIRS[10], HAIRS[11]]} value={v.hair} onChange={(hair) => set({ hair, dye: undefined })} />
          <Label>EYE COLOUR</Label>
          <Swatches colours={NATURAL_IRISES} value={v.eye} onChange={(eye) => set({ eye })} />
          <Label>FAVOURITE COLOUR (WHAT YOU WEAR)</Label>
          <Swatches colours={OUTFIT_COLOURS} value={v.fav} onChange={(fav) => set({ fav })} />
        </>
      );
    case 'details':
      return (
        <>
          {SLIDERS.map((g) => (
            <View key={g.group}>
              <Label>{g.group.toUpperCase()}</Label>
              {g.keys.map(([k, name]) => (
                <Slider key={k} label={name} value={v.mold[k] ?? 0} min={-1} max={1} onChange={(x) => onChange({ ...v, mold: { ...v.mold, [k]: x } })} />
              ))}
            </View>
          ))}
        </>
      );
  }
}

/** Bust and hips, for feminine adult builds (Diamond Engine draws them on feminine figures only). */
export function FigureSliders({ value: v, onChange }: { value: Appearance; onChange: (v: Appearance) => void }) {
  const B = BODIES.find((b) => b.id === v.body) ?? BODIES[2];
  return (
    <>
      <Label>FIGURE (ADULT)</Label>
      <Slider label="Bust" value={v.bust ?? B.bust} onChange={(bust) => onChange({ ...v, bust })} left="Smaller" right="Fuller" />
      <Slider label="Hips & seat" value={v.hips ?? B.hips} onChange={(hips) => onChange({ ...v, hips })} left="Narrower" right="Curvier" />
    </>
  );
}

/** Hair and beard: in the creator, and at the salon later in life. */
export function HairControls({ value: v, onChange, withTexture, dye }: { value: Appearance; onChange: (v: Appearance) => void; withTexture?: boolean; dye?: boolean }) {
  const [kind, setKind] = useState<HairKind>(styleById(v.style)?.kind ?? 'short');
  const set = (o: Partial<Appearance>) => onChange({ ...v, ...o });
  return (
    <>
      {withTexture ? (
        <>
          <Label>TEXTURE</Label>
          <Chips options={TEXTURES} value={v.tex} onChange={(tex) => set({ tex })} />
        </>
      ) : null}
      <Label>STYLE</Label>
      <Chips options={HAIR_KINDS} value={kind} onChange={(k) => setKind(k as HairKind)} />
      <View style={{ height: 8 }} />
      <Chips options={HAIRSTYLES.filter((h) => h.kind === kind)} value={v.style} onChange={(style) => set({ style })} />
      {v.style !== 'bald' ? <Slider label={styleById(v.style)?.kind === 'afro' ? 'Size' : 'Length'} value={v.hlen} onChange={(hlen) => set({ hlen })} left="Shorter" right="Longer" /> : null}
      {dye ? (
        <>
          <Label>COLOUR</Label>
          <Swatches colours={HAIRS} value={v.dye} onChange={(c) => set({ dye: c })} extra={{ label: 'Natural', on: v.dye === undefined, onPress: () => set({ dye: undefined }) }} />
        </>
      ) : null}
      <Label>FACIAL HAIR</Label>
      <Chips options={BEARDS} value={v.beard} onChange={(beard) => set({ beard })} />
    </>
  );
}

/** Eye colours beyond nature, for God Mode. */
export const ALL_IRISES = IRISES;

const s = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 11 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  track: { height: 34, justifyContent: 'center' },
  rail: { position: 'absolute', left: 0, height: 6, borderRadius: 3 },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3 },
});
