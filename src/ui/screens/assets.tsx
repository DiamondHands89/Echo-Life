import {
  buy, canMortgage, describeHousehold, householdAdults, householdTier, kinLabel, supportedByHousehold, money, moveOut, netWorth, ownsHome, playerAge, portfolioValue, repair, sell, SHOP, toggleRental, type Asset,
} from '../../engine';
import { Bar, Info, Row, Screen, Section, useChoice } from '../components';
import { useNav } from '../nav';
import { store, useGame } from '../store';
import { View } from 'react-native';

const KIND_EMOJI: Record<Asset['kind'], string> = { house: '🏠', car: '🚗', item: '💎' };

export function AssetsScreen() {
  const g = useGame();
  const nav = useNav();
  const choice = useChoice();
  const age = playerAge(g);
  return (
    <Screen title="Assets">
      {supportedByHousehold(g) ? (
        <Section title="Household finances" note="While you're a kid living at home, the adults in your household pay for activities, lessons and purchases, depending on what they can afford and how generous they feel. Your own money (from a part-time job or gifts) is yours to keep.">
          <Row emoji={householdTier(g).emoji} title={householdTier(g).label} subtitle={householdTier(g).desc} />
          {householdAdults(g).map((p, i, arr) => (
            <Row key={p.id} emoji="👤" title={`${kinLabel(g, p.id) ?? 'Guardian'} ${p.first}`} subtitle={p.occupation ?? undefined} last={i === arr.length - 1} />
          ))}
        </Section>
      ) : null}

      <Section title="Finances">
        <Row emoji="💵" title={`Bank: ${money(g.money)}`} subtitle={`Net worth: ${money(netWorth(g))}${g.education.studentLoans ? ` · Student loans ${money(g.education.studentLoans)}` : ''}`} />
        <Row emoji="📈" title="Investments" subtitle={age < 14 ? 'Available at 14' : `Portfolio: ${money(portfolioValue(g))}`} disabled={age < 14} onPress={() => nav.push({ name: 'investments' })} />
        <Row emoji="📜" title="Will & estate" subtitle={age < 25 ? 'Available at 25' : g.will ? `Will written in ${g.will.writtenYear}` : 'No will yet'} disabled={age < 25} onPress={() => nav.push({ name: 'will' })} last />
      </Section>

      <Section title="Home" note={describeHousehold(g)}>
        <Row
          emoji={g.livesWithFamily ? '👪' : ownsHome(g) ? '🏡' : '🏢'}
          title={g.livesWithFamily ? 'Living with family' : ownsHome(g) ? 'Living in your own home' : 'Renting'}
          subtitle={g.livesWithFamily ? 'Shared household: cheaper living and closer family bonds' : 'Invite relatives to move in from their profile'}
          last={!(g.livesWithFamily && age >= 18)}
        />
        {g.livesWithFamily && age >= 18 ? <Row emoji="📦" title={ownsHome(g) ? 'Move into your own home' : 'Move out and rent'} onPress={() => store.act(moveOut)} last /> : null}
      </Section>

      <Section title="Your stuff">
        {g.assets.length ? g.assets.map((a, i) => (
          <View key={a.id}>
            <Row
              emoji={KIND_EMOJI[a.kind]}
              title={a.name}
              subtitle={`Worth ${money(a.value)}${a.loan ? ` · Loan ${money(a.loan)}` : ''} · Upkeep ${money(a.upkeep)}/yr${a.rented ? ' · 🔑 Rented out' : ''}`}
              last={i === g.assets.length - 1}
              onPress={() => choice({
                title: a.name,
                body: `Condition: ${a.condition}%. Bought in ${a.boughtYear} for ${money(a.purchasePrice)}.`,
                options: [
                  ...(a.kind === 'house' ? [{ label: a.rented ? 'Stop renting it out' : 'Rent it out to tenants', onPick: () => store.act((gg) => toggleRental(gg, a.id)) }] : []),
                  { label: 'Repair / renovate', onPick: () => store.act((gg) => repair(gg, a.id)), disabled: a.condition >= 100 },
                  { label: `Sell (≈ ${money(a.value - (a.loan ?? 0))})`, onPick: () => store.act((gg) => sell(gg, a.id)) },
                ],
              })}
            />
            <View style={{ paddingHorizontal: 54, paddingBottom: 8, marginTop: -6 }}><Bar value={a.condition} compact /></View>
          </View>
        )) : <Info>{"You don't own anything yet."}</Info>}
      </Section>

      <Section title="Shop">
        <Row emoji="🏠" title="Real estate" onPress={() => nav.push({ name: 'shop', kind: 'house' })} disabled={age < 18} subtitle={age < 18 ? 'Available at 18' : undefined} />
        <Row emoji="🚗" title="Car dealership" onPress={() => nav.push({ name: 'shop', kind: 'car' })} disabled={age < 16} subtitle={age < 16 ? 'Available at 16' : undefined} />
        <Row emoji="💎" title="Luxury goods" onPress={() => nav.push({ name: 'shop', kind: 'item' })} last />
      </Section>
    </Screen>
  );
}

export function ShopScreen({ kind }: { kind: Asset['kind'] }) {
  const g = useGame();
  const choice = useChoice();
  const items = SHOP.filter((s) => s.kind === kind);
  const title = kind === 'house' ? 'Real Estate' : kind === 'car' ? 'Car Dealership' : 'Luxury Goods';
  return (
    <Screen title={title}>
      <Section note={`You have ${money(g.money)}.${canMortgage(items[0]) ? ' Financing needs a job and 20% down.' : ''}`}>
        {items.map((it, i) => (
          <Row
            key={it.name}
            emoji={KIND_EMOJI[kind]}
            title={it.name}
            subtitle={`${money(it.price)} · upkeep ${money(it.upkeep)}/yr`}
            last={i === items.length - 1}
            onPress={() =>
              canMortgage(it)
                ? choice({
                    title: it.name,
                    body: `Price: ${money(it.price)}`,
                    options: [
                      { label: 'Pay in full', onPick: () => store.act((gg) => buy(gg, it, false)), disabled: g.money < it.price },
                      { label: `Finance (${money(it.price * 0.2)} down)`, onPick: () => store.act((gg) => buy(gg, it, true)) },
                    ],
                  })
                : store.act((gg) => buy(gg, it, false))
            }
          />
        ))}
      </Section>
    </Screen>
  );
}
