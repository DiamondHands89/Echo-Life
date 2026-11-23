import {
  buySecurity, familyOf, fullName, INVEST_MIN_AGE, isAlive, marketMood, money, partners, playerAge, portfolioValue, SECURITIES, sellSecurity,
  WILL_MIN_AGE, writeWill, type WillState,
} from '../../engine';
import { Info, Row, Screen, Section, useChoice } from '../components';
import { store, useGame } from '../store';
import { useTheme } from '../theme';
import { Text } from 'react-native';

function pct(n: number): string {
  return `${n >= 0 ? '+' : ''}${Math.round(n * 1000) / 10}%`;
}

export function InvestmentsScreen() {
  const g = useGame();
  const t = useTheme();
  const choice = useChoice();
  const age = playerAge(g);
  if (age < INVEST_MIN_AGE) return <Screen title="Investments"><Info>You can open a custodial investment account at {INVEST_MIN_AGE}.</Info></Screen>;
  const held = Object.entries(g.portfolio);
  const value = portfolioValue(g);
  const cost = held.reduce((s, [, h]) => s + h.cost, 0);
  return (
    <Screen title="Investments">
      <Section title="Portfolio" note={`Market: ${marketMood(g)}. Prices move when you age up.${age < 18 ? ' Custodial account until 18.' : ''}`}>
        <Row emoji="💼" title={`Value: ${money(value)}`} subtitle={held.length ? `${value >= cost ? 'Up' : 'Down'} ${money(Math.abs(value - cost))} on ${money(cost)} invested` : 'Nothing invested yet'} last={!held.length} />
        {held.map(([id, h], i) => {
          const s = SECURITIES.find((x) => x.id === id)!;
          const v = h.shares * g.market[id];
          return (
            <Row
              key={id}
              title={`${s.name} (${id})`}
              subtitle={`${money(v)} · ${h.shares.toFixed(2)} sh @ ${money(g.market[id])}`}
              right={<Text style={{ color: v >= h.cost ? t.success : t.danger, fontWeight: '700' }}>{pct(h.cost ? v / h.cost - 1 : 0)}</Text>}
              last={i === held.length - 1}
              onPress={() => choice({ title: s.name, options: [
                { label: 'Sell half', onPick: () => store.act((gg) => sellSecurity(gg, id, 0.5)) },
                { label: 'Sell all', onPick: () => store.act((gg) => sellSecurity(gg, id, 1)) },
              ] })}
            />
          );
        })}
      </Section>
      <Section title="Market" note={`Cash available: ${money(g.money)}`}>
        {SECURITIES.map((s, i) => (
          <Row
            key={s.id}
            title={`${s.name} · ${money(g.market[s.id] ?? s.start)}`}
            subtitle={`${s.id} · ${s.desc}`}
            right={<Text style={{ color: (g.marketChange[s.id] ?? 0) >= 0 ? t.success : t.danger, fontWeight: '700' }}>{pct(g.marketChange[s.id] ?? 0)}</Text>}
            last={i === SECURITIES.length - 1}
            onPress={() => choice({
              title: `Buy ${s.name}`,
              body: `Price ${money(g.market[s.id])}. You have ${money(g.money)}.`,
              options: [100, 1000, 10000, 100000].map((amt) => ({ label: `Invest ${money(amt)}`, disabled: g.money < amt, onPick: () => store.act((gg) => buySecurity(gg, s.id, amt)) }))
                .concat([{ label: `Invest everything (${money(Math.max(0, g.money))})`, disabled: g.money < 10, onPick: () => store.act((gg) => buySecurity(gg, s.id, gg.money)) }]),
            })}
          />
        ))}
      </Section>
      <Info>{'Rent out property from the Assets screen: tap a house you own and choose "Rent it out".'}</Info>
    </Screen>
  );
}

export function WillScreen() {
  const g = useGame();
  const choice = useChoice();
  const age = playerAge(g);
  if (age < WILL_MIN_AGE) return <Screen title="Will & Estate"><Info>You can write a will from age {WILL_MIN_AGE}.</Info></Screen>;
  const w = g.will;
  const people = [
    ...partners(g).map((p) => ({ id: p.id, label: 'Partner' })),
    ...familyOf(g, g.playerId).filter((f) => isAlive(g.people[f.id])).map((f) => ({ id: f.id, label: f.label })),
  ];
  const save = (will: Omit<WillState, 'writtenYear'>) => store.act((gg) => writeWill(gg, will));
  const charity = w?.charityPct ?? 0;
  const describe = !w ? 'No will — default inheritance rules apply (spouses, then children).'
    : w.mode === 'single' ? `Everything to ${g.people[w.beneficiaryId ?? '']?.first ?? '(deceased)'}`
    : w.mode === 'children' ? 'Split equally among your children'
    : w.mode === 'spousesChildren' ? 'Half to spouses, half to children'
    : 'Default inheritance rules';
  return (
    <Screen title="Will & Estate">
      <Section title="Your will" note="When you die, your estate is split according to your will. The heir you continue as receives their share.">
        <Row emoji="📜" title={describe} subtitle={w ? `Written in ${w.writtenYear}${charity ? ` · ${charity}% to charity` : ''}` : undefined} last />
      </Section>
      <Section title="Write or update">
        <Row emoji="👪" title="Default rules" subtitle="Spouses get a third (all if no children); children split the rest" onPress={() => save({ mode: 'default', charityPct: charity })} />
        <Row emoji="🧒" title="Split among my children" onPress={() => save({ mode: 'children', charityPct: charity })} />
        <Row emoji="💞" title="Half to spouses, half to children" onPress={() => save({ mode: 'spousesChildren', charityPct: charity })} />
        <Row
          emoji="🎯"
          title="Leave everything to one person"
          onPress={() => choice({
            title: 'Choose a beneficiary',
            options: people.slice(0, 20).map((p) => ({ label: `${fullName(g.people[p.id])} (${p.label})`, onPick: () => save({ mode: 'single', beneficiaryId: p.id, charityPct: charity }) })),
          })}
        />
        <Row
          emoji="🤲"
          title={`Charity share: ${charity}%`}
          last
          onPress={() => choice({
            title: 'Leave money to charity',
            options: [0, 10, 25, 50, 100].map((c) => ({ label: `${c}% of my estate`, onPick: () => save({ mode: w?.mode ?? 'default', beneficiaryId: w?.beneficiaryId, charityPct: c }) })),
          })}
        />
      </Section>
    </Screen>
  );
}
