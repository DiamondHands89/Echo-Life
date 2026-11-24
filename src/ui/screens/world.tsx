import { View } from 'react-native';
import {
  countryById, currentCountry, currentRegion, emigrate, emigrationOptions, lawLines, laws, LAWS_AS_OF, livingAbroad, money, moveRegion,
  placeName, playerAge, productById, visitHome,
} from '../../engine';
import { Info, Pill, Row, Screen, Section, useChoice } from '../components';
import { store, useGame, useStore } from '../store';
import { RealWorldSwitch } from './extras';

export function WorldScreen() {
  const g = useGame();
  const s = useStore();
  const choice = useChoice();
  const c = currentCountry(g);
  const region = currentRegion(g);
  const age = playerAge(g);
  const opts = emigrationOptions(g);
  const L = laws(g);
  const rw = productById('realWorld')!;
  return (
    <Screen title="World">
      <Section title="Where you live" note={[c.blurb, region?.note, ...(c.notes ?? [])].filter(Boolean).join(' ')}>
        <Row emoji={c.emoji} title={placeName(g)} subtitle={lawLines(c, region).join(' · ')} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 14, paddingTop: 0 }}>
          <Pill text={`Salaries ×${c.salaryMult}`} />
          <Pill text={`Cost of living ×${c.costMult}`} />
          <Pill text={`Taxes ×${c.taxMult}`} />
          {L.cannabis !== 'illegal' ? <Pill text={`Cannabis ${L.cannabisAge}+`} /> : null}
        </View>
        {livingAbroad(g) ? (
          <Row emoji="🛬" title={`Visit family in ${countryById(g.homeCountry).name}`} subtitle="Living abroad, your extended family drifts away faster" onPress={() => store.act(visitHome)} last />
        ) : null}
      </Section>

      {c.real ? <Info>{`Real-world laws as of ${LAWS_AS_OF}. Laws change; the game simplifies some details.`}</Info> : null}

      {c.regions?.length ? (
        <Section title={`Move to another ${(c.regionLabel ?? 'region').toLowerCase()}`} note={age < 18 ? 'You can move on your own from age 18.' : 'Laws like the drinking age and cannabis can differ between regions.'}>
          {c.regions.filter((r) => r.id !== g.region).map((r, i, arr) => (
            <Row
              key={r.id}
              title={r.name}
              subtitle={`${r.cities.join(', ')}${r.note ? `\n${r.note}` : ''}`}
              disabled={age < 18}
              last={i === arr.length - 1}
              onPress={() => choice({
                title: `Move to ${r.name}?`,
                body: `Moving costs about ${money(Math.round(2500 * c.costMult))}. You may have to leave your job.`,
                options: [{ label: `Move to ${r.name}`, onPick: () => store.act((gg) => moveRegion(gg, r.id)) }],
              })}
            />
          ))}
        </Section>
      ) : null}

      <Section title="The Real World" note={rw.desc}>
        {s.has('realWorld') ? <RealWorldSwitch last /> : (
          <Row emoji={rw.emoji} title={`Unlock ${rw.name}`} badge={`🔒 ${rw.price}`} last onPress={() => choice({
            title: `${rw.emoji} ${rw.name}`,
            body: rw.desc,
            options: [{ label: `Unlock (${rw.price})`, onPick: () => s.buy('realWorld') }],
          })} />
        )}
      </Section>

      <Section title="Emigrate" note={age < 18 ? 'You can emigrate from age 18.' : 'Your extended family stays behind. Partners who live with you may come along.'}>
        {opts.map((o, i) => (
          <Row
            key={o.country.id}
            emoji={o.country.emoji}
            title={o.country.name}
            subtitle={`${lawLines(o.country).join(' · ')}\nVisa odds ${Math.round(o.chance * 100)}% · ${money(o.cost)}`}
            disabled={age < 18 || !!g.crime.prison}
            last={i === opts.length - 1}
            onPress={() => choice({
              title: `Move to ${o.country.name}?`,
              body: `${o.country.blurb}\n\nVisa odds: ${Math.round(o.chance * 100)}%. Fees and moving costs: ${money(o.cost)}.`,
              options: o.country.regions?.length
                ? o.country.regions.map((r) => ({ label: `Apply and move to ${r.name}`, onPick: () => store.act((gg) => emigrate(gg, o.country.id, r.id)) }))
                : [{ label: 'Apply and move', onPick: () => store.act((gg) => emigrate(gg, o.country.id)) }],
            })}
          />
        ))}
      </Section>
      {g.countriesLived.length > 1 ? <Info>{`Countries you've lived in: ${g.countriesLived.map((id) => countryById(id).emoji).join(' ')}`}</Info> : null}
    </Screen>
  );
}
