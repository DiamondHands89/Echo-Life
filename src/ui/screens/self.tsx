import { View } from 'react-native';
import {
  addictionsList, changeReligion, comeOut, laws, FERTILITY, fertilityPartners, fertilityTreatment, fullName, money, playerAge,
  quitColdTurkey, rehab, RELIGIONS, religionLabel, setSexuality, sexualityLabel, SEXUALITIES, SUBSTANCES, takeSubstance,
} from '../../engine';
import { Bar, Info, Row, Screen, Section, useChoice } from '../components';
import { store, useGame } from '../store';

export function SubstancesScreen() {
  const g = useGame();
  const L = laws(g);
  const where = L.region?.name ?? L.country.name;
  const age = playerAge(g);
  if (age < 14) return <Screen title="Nightlife"><Info>Available from age 14.</Info></Screen>;
  const deps = Object.entries(g.addictions).filter(([, v]) => v > 0);
  return (
    <Screen title="Nightlife & Substances">
      <Section title="Partake" note={`${where}: ${Number.isFinite(L.drinkingAge) ? `drinking age ${L.drinkingAge}` : 'alcohol is prohibited'}, cannabis ${L.cannabis === 'illegal' ? 'illegal' : `${L.cannabis} (${L.cannabisAge}+)`}. Underage or illegal use risks your family finding out — or arrest. Drugs come out of your own pocket, never your parents'.`}>
        {SUBSTANCES.map((s, i) => (
          <Row key={s.id} emoji={s.emoji} title={s.label} subtitle={`${money(s.cost)}${s.legal(g) ? '' : ' · ⚠️ not legal for you here'}${s.overdose ? ' · overdose risk' : ''}`} last={i === SUBSTANCES.length - 1} onPress={() => store.act((gg) => takeSubstance(gg, s.id))} />
        ))}
      </Section>
      <Section title="Dependence" note="Above 60% you're addicted: it drains money, health and job performance every year.">
        {deps.length ? deps.map(([id, v]) => (
          <View key={id} style={{ paddingHorizontal: 14, paddingVertical: 6 }}><Bar label={id.charAt(0).toUpperCase() + id.slice(1)} value={v} /></View>
        )) : <Info>No dependence.</Info>}
        {deps.length ? (
          <>
            <Row emoji="🏥" title="Go to rehab" subtitle={addictionsList(g).length ? money(12000) : 'For addictions over 60%'} onPress={() => store.act(rehab)} />
            <Row emoji="💪" title="Quit cold turkey" onPress={() => store.act(quitColdTurkey)} last />
          </>
        ) : null}
      </Section>
    </Screen>
  );
}

export function IdentityScreen() {
  const g = useGame();
  const choice = useChoice();
  const age = playerAge(g);
  return (
    <Screen title="Identity">
      <Section title="Sexuality" note="Affects who you meet on dating apps and in random events.">
        <Row emoji="🏳️‍🌈" title={sexualityLabel(g.sexuality)} subtitle={g.sexuality === 'straight' ? undefined : g.out ? 'Out to family' : 'Not out to family'}
          onPress={() => choice({ title: 'Sexuality', options: SEXUALITIES.map((s) => ({ label: s.label, onPick: () => store.act((gg) => setSexuality(gg, s.id)) })) })} />
        {g.sexuality !== 'straight' && !g.out && age >= 13 ? (
          <Row emoji="💬" title="Come out to your family" onPress={() => choice({
            title: 'Coming out',
            body: 'Each relative reacts in their own way, depending on how open and how devout they are.',
            options: [
              { label: 'Tell the whole extended family', onPick: () => store.act((gg) => comeOut(gg, 'all')) },
              { label: 'Tell only parents and siblings', onPick: () => store.act((gg) => comeOut(gg, 'close')) },
            ],
          })} last />
        ) : null}
      </Section>
      <Section title="Religion" note={age < 13 ? 'You can choose your own religion from 13.' : 'Changing faith may upset devout relatives.'}>
        <Row emoji="🕊️" title={religionLabel(g.religion)} disabled={age < 13}
          onPress={() => choice({ title: 'Religion', options: [
            ...RELIGIONS.map((r) => ({ label: `${r.emoji} ${r.label}`, onPick: () => store.act((gg) => changeReligion(gg, r.id)) })),
            { label: 'No religion', onPick: () => store.act((gg) => changeReligion(gg, undefined)) },
          ] })} last />
      </Section>
    </Screen>
  );
}

export function FertilityScreen() {
  const g = useGame();
  const choice = useChoice();
  const age = playerAge(g);
  if (age < 21) return <Screen title="Fertility Clinic"><Info>Fertility clinics see patients from age 21.</Info></Screen>;
  const ps = fertilityPartners(g);
  return (
    <Screen title="Fertility Clinic">
      {g.pregnancies.length ? <Info>👶 A baby is on the way{g.pregnancies[0].twins ? ' (twins!)' : ''}.</Info> : null}
      <Section note="One cycle per year. Success odds fall after 35 except with surrogacy.">
        {FERTILITY.map((f, i) => (
          <Row
            key={f.id}
            emoji={f.id === 'surrogate' ? '🤱' : '🧪'}
            title={f.label}
            subtitle={`${money(f.cost)} · ${f.desc}`}
            disabled={f.id === 'ivf' && !ps.length}
            last={i === FERTILITY.length - 1}
            onPress={() => {
              if (f.id === 'donor') return store.act((gg) => fertilityTreatment(gg, 'donor'));
              choice({
                title: f.label,
                body: 'Who will be the other parent?',
                options: [
                  ...ps.map((p) => ({ label: fullName(p), onPick: () => store.act((gg) => fertilityTreatment(gg, f.id, p.id)) })),
                  ...(f.id === 'surrogate' ? [{ label: 'Just me (with a donor)', onPick: () => store.act((gg) => fertilityTreatment(gg, 'surrogate')) }] : []),
                ],
              });
            }}
          />
        ))}
      </Section>
    </Screen>
  );
}
