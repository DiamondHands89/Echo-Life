import { View } from 'react-native';
import { countryById, currentCountry, emigrate, emigrationOptions, livingAbroad, money, playerAge, visitHome, type Country } from '../../engine';
import { Info, Pill, Row, Screen, Section, useChoice } from '../components';
import { store, useGame } from '../store';

export function lawSummary(c: Country): string {
  return [
    c.government === 'monarchy' ? 'Monarchy' : c.government === 'republic' ? 'Republic' : 'Parliamentary democracy',
    c.pluralMarriage ? 'Plural marriage legal' : 'Plural marriage not legal',
    `Voting ${c.votingAge}+`,
    `Drinking ${c.drinkingAge}+`,
    c.cannabisLegal ? 'Cannabis legal' : 'Cannabis illegal',
    c.conscription ? `Conscription ${c.conscription} yr` : 'No conscription',
  ].join(' · ');
}

export function WorldScreen() {
  const g = useGame();
  const choice = useChoice();
  const c = currentCountry(g);
  const age = playerAge(g);
  const opts = emigrationOptions(g);
  return (
    <Screen title="World">
      <Section title="Where you live" note={c.blurb}>
        <Row emoji={c.emoji} title={c.name} subtitle={lawSummary(c)} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 14, paddingTop: 0 }}>
          <Pill text={`Salaries ×${c.salaryMult}`} />
          <Pill text={`Cost of living ×${c.costMult}`} />
          <Pill text={`Taxes ×${c.taxMult}`} />
        </View>
        {livingAbroad(g) ? (
          <Row emoji="🛬" title={`Visit family in ${countryById(g.homeCountry).name}`} subtitle="Living abroad, your extended family drifts away faster" onPress={() => store.act(visitHome)} last />
        ) : null}
      </Section>
      <Section title="Emigrate" note={age < 18 ? 'You can emigrate from age 18.' : 'Your extended family stays behind. Partners who live with you may come along.'}>
        {opts.map((o, i) => (
          <Row
            key={o.country.id}
            emoji={o.country.emoji}
            title={o.country.name}
            subtitle={`${lawSummary(o.country)}\nVisa odds ${Math.round(o.chance * 100)}% · ${money(o.cost)}`}
            disabled={age < 18 || !!g.crime.prison}
            last={i === opts.length - 1}
            onPress={() => choice({
              title: `Move to ${o.country.name}?`,
              body: `${o.country.blurb}\n\nVisa odds: ${Math.round(o.chance * 100)}%. Fees and moving costs: ${money(o.cost)}.`,
              options: [{ label: 'Apply and move', onPick: () => store.act((gg) => emigrate(gg, o.country.id)) }],
            })}
          />
        ))}
      </Section>
      {g.countriesLived.length > 1 ? <Info>{`Countries you've lived in: ${g.countriesLived.map((id) => countryById(id).emoji).join(' ')}`}</Info> : null}
    </Screen>
  );
}
