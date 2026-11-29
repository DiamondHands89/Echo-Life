import { View } from 'react-native';
import {
  ACTIVISM_ACTIONS, ACTIVISM_MIN_AGE, BRANCHES, CAMPAIGN_ACTIONS, currentCountry, discharge, enlist, fullName, isMonarch, joinParty,
  kinLabel, lineIndex, militaryEligibility, money, OFFICE_ACTIONS, officeEligibility, officeTitle, OFFICES, officerSchool, PARTIES,
  playerAge, rankName, ranksFor, requestDeployment, requestPromotion, ROYAL_ACTIONS, royalAllowance, royalTitle, salaryFor,
  startCampaign, successionLine, train, branchLabel, countryById,
} from '../../engine';
import { Bar, Info, Row, Screen, Section, useChoice } from '../components';
import { store, useGame } from '../store';

export function PoliticsScreen() {
  const g = useGame();
  const choice = useChoice();
  const pol = g.politics;
  const c = currentCountry(g);
  const age = playerAge(g);
  const party = PARTIES.find((p) => p.id === pol.party);
  if (age < ACTIVISM_MIN_AGE) {
    return <Screen title="Politics"><Info>You can get involved in politics from age {ACTIVISM_MIN_AGE}.</Info></Screen>;
  }
  return (
    <Screen title="Politics">
      <Section title="Your political life" note={`${c.name}: voting age ${c.votingAge}. Office age limits follow ${c.name}'s laws.`}>
        <Row emoji={party?.emoji ?? '🏳️'} title={party ? party.label : 'Independent'} subtitle="Change party" onPress={() => store.act(joinParty)} />
        <View style={{ padding: 14 }}><Bar label="Activism" value={pol.activism} /></View>
        {pol.highestOffice ? <Row emoji="🏛️" title={`Highest office: ${officeTitle(g, pol.highestOffice)}`} last /> : null}
      </Section>

      {pol.office ? (
        <Section title={`In office: ${officeTitle(g, pol.office.id)}`} note={`Term ${pol.office.terms} · ${pol.office.termLeft} year(s) left`}>
          <View style={{ padding: 14 }}><Bar label="Approval" value={pol.office.approval} /></View>
          {OFFICE_ACTIONS.map((a, i) => (
            <Row key={a.id} title={a.label} danger={a.id === 'bribe' || a.id === 'resign'} last={i === OFFICE_ACTIONS.length - 1} onPress={() => store.act(a.run)} />
          ))}
        </Section>
      ) : null}

      {pol.campaign ? (
        <Section title={`Campaign: ${officeTitle(g, pol.campaign.officeId)}`} note={`Election at the end of this year. Campaign funds: ${money(pol.campaign.funds)}`}>
          <View style={{ padding: 14 }}><Bar label="Polling" value={pol.campaign.support} /></View>
          {CAMPAIGN_ACTIONS.map((a, i) => (
            <Row key={a.id} title={a.label} danger={a.id === 'drop'} last={i === CAMPAIGN_ACTIONS.length - 1} onPress={() => store.act(a.run)} />
          ))}
        </Section>
      ) : null}

      <Section title="Activism">
        {ACTIVISM_ACTIONS.map((a, i) => (
          <Row key={a.id} emoji={a.emoji} title={a.label} last={i === ACTIVISM_ACTIONS.length - 1} onPress={() => store.act(a.run)} />
        ))}
      </Section>

      <Section title="Run for office">
        {OFFICES.map((o, i) => {
          const why = officeEligibility(g, o);
          return (
            <Row
              key={o.id}
              emoji="🗳️"
              title={o.title(c)}
              subtitle={`${o.term}-year term · ${money(o.salary)}/yr · age ${o.minAge(c)}+${why ? `\n${why}` : ''}`}
              disabled={!!why}
              last={i === OFFICES.length - 1}
              onPress={() => choice({
                title: `Run for ${o.title(c)}?`,
                body: `Filing fee: ${money(o.level * 1500)}. The election happens when you next age up.`,
                options: [{ label: 'Announce my campaign', onPick: () => store.act((gg) => startCampaign(gg, o.id)) }],
              })}
            />
          );
        })}
      </Section>
    </Screen>
  );
}

export function MilitaryScreen() {
  const g = useGame();
  const choice = useChoice();
  const m = g.military;
  if (m) {
    const ranks = ranksFor(m);
    return (
      <Screen title={branchLabel(m.branch)}>
        <Section title="Service record">
          <Row emoji={BRANCHES.find((b) => b.id === m.branch)?.emoji} title={rankName(m)} subtitle={`${m.officer ? 'Officer' : 'Enlisted'} · ${m.years} year(s) · ${money(salaryFor(m))}/yr${m.conscript ? ' · National service' : ''}`} />
          <View style={{ padding: 14 }}><Bar label={`Rank ${m.rank + 1} of ${ranks.length}`} value={((m.rank + 1) / ranks.length) * 100} /></View>
          <Row emoji="🌍" title={`${m.deployments} deployment(s)`} subtitle={m.medals.length ? `Medals: ${m.medals.join(', ')}` : 'No medals yet'} last />
        </Section>
        <Section title="Duty">
          <Row emoji="🏃" title="Extra training" onPress={() => store.act(train)} />
          <Row emoji="🛫" title="Request a deployment" onPress={() => store.act(requestDeployment)} />
          <Row emoji="📋" title="Go before the promotion board" onPress={() => store.act(requestPromotion)} />
          {!m.officer ? <Row emoji="🎓" title="Apply to officer candidate school" subtitle="Requires a bachelor's degree" onPress={() => store.act(officerSchool)} /> : null}
          <Row emoji="🚪" title="Leave the service" danger onPress={() => store.act(discharge)} last />
        </Section>
      </Screen>
    );
  }
  return (
    <Screen title="Military">
      <Section title="Enlist" note="Serving replaces your civilian job. Veterans with 4+ years get their student loans paid off; 20+ years earns a pension.">
        {BRANCHES.map((b, i) => {
          const why = militaryEligibility(g, false);
          const whyOfficer = militaryEligibility(g, true);
          return (
            <Row
              key={b.id}
              emoji={b.emoji}
              title={b.label}
              subtitle={why ?? (whyOfficer ? 'Enlist (officer commission needs a degree)' : 'Enlist or commission as an officer')}
              disabled={!!why}
              last={i === BRANCHES.length - 1}
              onPress={() => choice({
                title: `Join the ${b.label}`,
                options: [
                  { label: 'Enlist', onPick: () => store.act((gg) => enlist(gg, b.id, false)) },
                  { label: 'Commission as an officer', disabled: !!whyOfficer, onPick: () => store.act((gg) => enlist(gg, b.id, true)) },
                ],
              })}
            />
          );
        })}
      </Section>
    </Screen>
  );
}

export function RoyalScreen() {
  const g = useGame();
  const r = g.royal;
  if (!r) return <Screen title="Royalty"><Info>You are not a member of a royal family.</Info></Screen>;
  const monarch = g.people[r.monarchId];
  const line = successionLine(g);
  const idx = lineIndex(g);
  const acts = ROYAL_ACTIONS.filter((a) => !a.monarchOnly || isMonarch(g));
  return (
    <Screen title={r.house}>
      <Section title={`${countryById(r.country).emoji} ${countryById(r.country).name}`}>
        <Row emoji="👑" title={`${royalTitle(g)} ${g.people[g.playerId].first}`} subtitle={isMonarch(g) ? 'Reigning monarch' : idx >= 0 ? `#${idx + 1} in line to the throne` : 'Not in the line of succession'} />
        {!isMonarch(g) && monarch ? <Row emoji="🏰" title={`Monarch: ${royalTitle(g, monarch)} ${fullName(monarch)}`} subtitle={kinLabel(g, monarch.id) ? `Your ${kinLabel(g, monarch.id)!.toLowerCase()}` : undefined} /> : null}
        <View style={{ padding: 14 }}><Bar label="Public approval" value={r.approval} /></View>
        <Row emoji="💰" title={`Allowance ≈ ${money(royalAllowance(g))}/yr`} subtitle={playerAge(g) < 18 ? 'Paid from age 18' : undefined} last />
      </Section>
      <Section title="Royal life">
        {acts.map((a, i) => (
          <Row key={a.id} emoji={a.emoji} title={a.label} danger={a.id === 'abdicate' || a.id === 'renounce'} last={i === acts.length - 1} onPress={() => store.act(a.run)} />
        ))}
      </Section>
      <Section title="Line of succession">
        {line.slice(0, 10).map((id, i) => (
          <Row key={id} title={`${i + 1}. ${royalTitle(g, g.people[id])} ${fullName(g.people[id])}`} subtitle={id === g.playerId ? 'You' : kinLabel(g, id) ?? undefined} last={i === Math.min(line.length, 10) - 1} />
        ))}
      </Section>
    </Screen>
  );
}
