// The mirror: see yourself as you are now, your family beside you, and change your hair at the salon.

import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { isAlive, lookAtAge, money, OUTFIT_COLOURS, player, playerAge, portraitOf, resemblance, restyle, RESTYLE_COSTS, restyleBlock, type Appearance, type Restyle } from '../../engine';
import { Button, Info, Row, Screen, Section } from '../components';
import { HairControls, Label, Swatches } from '../designer';
import { FigureView } from '../figure/FigureView';
import { useNav } from '../nav';
import { store, useGame } from '../store';
import { useTheme } from '../theme';

type Mode = 'me' | 'family' | 'future';

export function AppearanceScreen() {
  const g = useGame();
  const t = useTheme();
  const nav = useNav();
  const me = player(g);
  const age = playerAge(g);
  const [mode, setMode] = useState<Mode>('me');
  const [draft, setDraft] = useState<Appearance | null>(null);
  const look = draft ?? me.look!;

  const family = useMemo(() => {
    const parents = me.parentIds.map((id) => g.people[id]).filter((p) => p && isAlive(p));
    const sibs = [...new Set(parents.flatMap((p) => p.childIds))].map((id) => g.people[id]).filter((p) => p && p.id !== me.id && isAlive(p)).slice(0, 3);
    return [...parents, ...sibs];
  }, [g, me]);

  const mine = draft ? { ...portraitOf(g, { ...me, look: draft }) } : portraitOf(g, me);
  const people =
    mode === 'family' ? [...family.slice(0, 2).map((p) => portraitOf(g, p)), mine, ...family.slice(2).map((p) => portraitOf(g, p))]
    : mode === 'future' ? [mine, lookAtAge(look, age + 20, { seed: me.id })]
    : [mine];

  const change: Restyle = draft
    ? { style: draft.style, hlen: draft.hlen, dye: draft.dye ?? null, beard: draft.beard, fav: draft.fav }
    : {};
  const cost = !draft ? 0 : (draft.style !== me.look!.style || Math.abs(draft.hlen - me.look!.hlen) > 0.02 ? RESTYLE_COSTS.haircut : 0) + (draft.dye !== undefined && draft.dye !== me.look!.dye ? RESTYLE_COSTS.dye : 0);
  const blocked = draft ? restyleBlock(g, change) : null;
  const traits = resemblance(g, me);

  return (
    <Screen title="Appearance">
      <FigureView people={people} height={340} background={t.card} spin={mode === 'me'} />
      <View style={{ flexDirection: 'row', gap: 6, marginVertical: 10 }}>
        {(
          [
            ['me', 'You'],
            ['family', family.length ? 'With your family' : 'Family'],
            ['future', 'In 20 years'],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <Pressable key={m} onPress={() => setMode(m)} disabled={m === 'family' && !family.length}
            style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: mode === m ? t.accent : t.border, backgroundColor: mode === m ? t.accent : t.card, opacity: m === 'family' && !family.length ? 0.4 : 1 }}
            accessibilityRole="button" accessibilityState={{ selected: mode === m }}>
            <Text style={{ color: mode === m ? t.accentText : t.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {traits.length ? (
        <Section title="Family resemblance">
          {traits.map((line, i) => <Row key={line} emoji="🧬" title={line} last={i === traits.length - 1} />)}
        </Section>
      ) : null}

      <Section title="Salon" note={`Haircut ${money(RESTYLE_COSTS.haircut)} · Colour ${money(RESTYLE_COSTS.dye)}${age < 18 ? ' · your guardians pay' : ''}. Beards and clothes are free.`}>
        <View style={{ padding: 14 }}>
          {age < 4 ? (
            <Info>You are still too little to choose your own hair.</Info>
          ) : (
            <>
              <HairControls value={look} onChange={setDraft} dye />
              <Label>FAVOURITE COLOUR (WHAT YOU WEAR)</Label>
              <Swatches colours={OUTFIT_COLOURS} value={look.fav} onChange={(fav) => setDraft({ ...look, fav })} />
              {blocked ? <Text style={{ color: t.warn, marginTop: 10 }}>{blocked}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <Button title="Undo" kind="secondary" disabled={!draft} onPress={() => setDraft(null)} style={{ flex: 1 }} />
                <Button
                  title={cost ? `Book it · ${money(cost)}` : 'Save look'}
                  disabled={!draft || !!blocked}
                  onPress={() => {
                    store.act((gg) => {
                      restyle(gg, change);
                    });
                    setDraft(null);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          )}
        </View>
      </Section>
      <Section title="More">
        <Row emoji="💉" title="Cosmetic surgery" subtitle="Reshapes a feature (Activities › Health)" onPress={() => nav.push({ name: 'activities' })} last />
      </Section>
    </Screen>
  );
}
