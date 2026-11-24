import { useMemo } from 'react';
import { View } from 'react-native';
import {
  applyForJob, askPromotion, askRaise, availablePrograms, dropOut, enroll, gradeLabel, highestEducation, jobById, jobEligibility,
  jobListings, jobTitle, LUXURY_PATHS, money, pathById, playerAge, programById, quitJob, retire, slackOff, startLuxury,
  studyHarder, workHarder, rosterPeople, roleLabel, ageOf, royalTitle, officeTitle, rankName, branchLabel, bundleById, bundleSavings, careerEntitlement, productById,
  type ProgramKind,
} from '../../engine';
import { Bar, Info, Row, Screen, Section, useChoice } from '../components';
import { useNav } from '../nav';
import { store, useGame, useStore } from '../store';
import { usePlayAction } from '../minigames';
import { avatar } from '../avatar';

const careerBundle = bundleById('bundle:careers')!;

export function OccupationScreen() {
  const g = useGame();
  const playAction = usePlayAction();
  const nav = useNav();
  const age = playerAge(g);
  const ed = g.education;
  const job = g.job;
  const jd = job ? jobById(job.jobId) : undefined;
  const school = ed.enrolled ? programById(ed.enrolled.programId) : undefined;
  const online = ed.online ? programById(ed.online.programId) : undefined;
  const lux = g.luxury ? pathById(g.luxury.pathId) : undefined;

  return (
    <Screen title={age < 18 ? 'School & Work' : 'Career'}>
      <Section title="Education" note={`Highest completed: ${highestEducation(g)}${ed.studentLoans ? ` · Student loans: ${money(ed.studentLoans)}` : ''}`}>
        {school ? (
          <>
            <Row emoji="🏫" title={school.name} subtitle={`${ed.enrolled!.yearsLeft} year(s) left · Grades: ${gradeLabel(ed.enrolled!.grades)}`} />
            <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}><Bar value={ed.enrolled!.grades} /></View>
            <Row emoji="📚" title="Study harder" subtitle="🎮 Mini-game" onPress={() => playAction('study', (gg, perf) => studyHarder(gg, perf))} />
            <Row emoji="😎" title="Slack off" onPress={() => store.act(slackOff)} />
            {age >= 16 || school.kind !== 'school' ? <Row emoji="🚪" title="Drop out" danger onPress={() => store.act(dropOut)} /> : null}
          </>
        ) : (
          <Info>{age < 5 ? "You're too young for school." : 'Not currently enrolled full-time.'}</Info>
        )}
        {online ? <Row emoji="💻" title={online.name} subtitle={`Online · ${ed.online!.yearsLeft} year left · ${gradeLabel(ed.online!.grades)}`} /> : null}
        {age >= 16 ? <Row emoji="🎓" title="Browse programs" subtitle="University, community college, trade school, online certifications, grad school" onPress={() => nav.push({ name: 'education' })} last /> : null}
      </Section>

      {g.school ? <RosterSection which="school" /> : null}

      {age >= 13 ? (
        <Section title="Job">
          {job && jd ? (
            <>
              <Row emoji="💼" title={jobTitle(g)!} subtitle={`${money(job.salary)}/yr · ${job.yearsInRole} yr in role`} />
              <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}><Bar label="Performance" value={job.performance} /></View>
              <Row emoji="💪" title="Work harder" onPress={() => store.act(workHarder)} />
              <Row emoji="📈" title="Ask for a promotion" onPress={() => store.act(askPromotion)} />
              <Row emoji="💵" title="Ask for a raise" onPress={() => store.act(askRaise)} />
              {age >= 55 && !jd.partTime ? <Row emoji="🏖️" title="Retire" onPress={() => store.act(retire)} /> : null}
              <Row emoji="👋" title="Quit" danger onPress={() => store.act(quitJob)} last />
            </>
          ) : (
            <Info>{g.retired ? `You're retired${g.pension ? ` with a ${money(g.pension)}/yr pension` : ''}.` : "You don't have a job."}</Info>
          )}
          <Row emoji="📋" title={age < 18 ? 'Part-time jobs' : 'Job listings'} onPress={() => nav.push({ name: 'jobs' })} last />
        </Section>
      ) : null}

      {g.work ? <RosterSection which="work" /> : null}

      {age >= 16 || g.royal ? (
        <Section title="Public service">
          {g.royal ? <Row emoji="👑" title="Royal duties" subtitle={`${royalTitle(g)} · ${g.royal.house}`} onPress={() => nav.push({ name: 'royal' })} /> : null}
          {age >= 16 ? <Row emoji="🏛️" title="Politics" subtitle={g.politics.office ? officeTitle(g, g.politics.office.id) : g.politics.campaign ? 'Campaigning' : 'Activism, parties, elections'} onPress={() => nav.push({ name: 'politics' })} /> : null}
          {age >= 18 || g.military ? <Row emoji="🎖️" title="Military" subtitle={g.military ? `${rankName(g.military)} · ${branchLabel(g.military.branch)}` : 'Enlist or commission as an officer'} onPress={() => nav.push({ name: 'military' })} last /> : null}
        </Section>
      ) : null}

      {age >= 16 ? (
        <Section title="Luxury side careers" note="Premium careers you can run alongside your regular job.">
          {lux && g.luxury ? (
            <Row emoji={lux.emoji} title={lux.name} subtitle={lux.ranks[g.luxury.rank]} onPress={() => nav.push({ name: 'luxury' })} last />
          ) : (
            <Row emoji="👑" title="Explore luxury careers" subtitle="Business, organized crime, spy, assassin, athlete, fighter, movie star, music superstar" badge={store.ownsAll(careerBundle.items) ? undefined : 'PAID'} onPress={() => nav.push({ name: 'luxury' })} last />
          )}
        </Section>
      ) : null}
    </Screen>
  );
}

const KIND_LABEL: Record<ProgramKind, string> = {
  school: 'School',
  online: 'Online & part-time certifications',
  trade: 'Trade school',
  college: 'Community college',
  university: 'University',
  graduate: 'Graduate school',
};

export function EducationScreen() {
  const g = useGame();
  const choice = useChoice();
  const progs = availablePrograms(g);
  const order: ProgramKind[] = ['online', 'trade', 'college', 'university', 'graduate'];
  return (
    <Screen title="Education">
      {order.map((k) => {
        const list = progs.filter((p) => p.program.kind === k);
        if (!list.length) return null;
        return (
          <Section key={k} title={KIND_LABEL[k]}>
            {list.map(({ program: p, ok, reason }, i) => {
              const years = p.kind === 'university' && g.education.completed.some((c) => c.startsWith('cc:')) ? 2 : p.years;
              const total = p.cost * years;
              return (
                <Row
                  key={p.id}
                  title={p.name.replace('University — ', '').replace('Community College — ', '')}
                  subtitle={ok ? `${years} yr · ${total ? money(total) : 'Free'}${p.desc ? ` · ${p.desc}` : ''}` : reason}
                  disabled={!ok}
                  last={i === list.length - 1}
                  onPress={() =>
                    total === 0
                      ? store.act((gg) => enroll(gg, p.id, 'cash'))
                      : choice({
                          title: p.name,
                          body: `Total cost: ${money(total)}. How will you pay?`,
                          options: [
                            { label: `Pay cash (you have ${money(g.money)})`, onPick: () => store.act((gg) => enroll(gg, p.id, 'cash')), disabled: g.money < total },
                            { label: 'Take out student loans', onPick: () => store.act((gg) => enroll(gg, p.id, 'loans')) },
                            { label: 'Ask the family to pay', onPick: () => store.act((gg) => enroll(gg, p.id, 'family')) },
                          ],
                        })
                  }
                />
              );
            })}
          </Section>
        );
      })}
    </Screen>
  );
}

export function JobsScreen() {
  const g = useGame();
  const age = playerAge(g);
  // Listings rotate each year, not on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const listings = useMemo(() => jobListings(g), [g.year, g.education.completed.length, g.job?.jobId]);
  const open = listings.filter((j) => !jobEligibility(g, j) && (age >= 18 || j.partTime));
  const locked = listings.filter((j) => jobEligibility(g, j) && (age >= 18 || j.partTime));
  return (
    <Screen title="Jobs">
      <Section title="Hiring now" note="Openings change every year.">
        {open.length ? open.map((j, i) => (
          <Row key={j.id} title={j.title} subtitle={`${j.field} · ${money(j.salary)}/yr${j.partTime ? ' · part-time' : ''}`} last={i === open.length - 1} onPress={() => store.act((gg) => applyForJob(gg, j.id))} />
        )) : <Info>No openings you qualify for right now. Education and certifications unlock more.</Info>}
      </Section>
      <Section title="Requires more qualifications">
        {locked.map((j, i) => (
          <Row key={j.id} title={j.title} subtitle={`${money(j.salary)}/yr · ${jobEligibility(g, j)}`} disabled last={i === locked.length - 1} />
        ))}
      </Section>
    </Screen>
  );
}

export function LuxuryScreen() {
  const g = useGame();
  const playAction = usePlayAction();
  const s = useStore();
  const nav = useNav();
  const choice = useChoice();
  const ls = g.luxury;
  if (ls) {
    const path = pathById(ls.pathId)!;
    const status = path.status(g, ls);
    return (
      <Screen title={path.name}>
        <Section title={`${path.emoji} ${path.ranks[ls.rank]}`}>
          {status.map((line, i) => <Row key={i} title={line} last={i === status.length - 1} />)}
          <View style={{ padding: 14 }}>
            <Bar label={`Progress to ${path.ranks[Math.min(ls.rank + 1, path.ranks.length - 1)]}`} value={ls.rank >= path.ranks.length - 1 ? 100 : ls.xp % 100} />
          </View>
        </Section>
        <Section title="Actions">
          {path.actions(g, ls).map((a, i, arr) => (
            <Row key={a.id} title={a.label} danger={['leave', 'quit', 'retire', 'sell'].includes(a.id)} last={i === arr.length - 1} subtitle={a.game ? '🎮 Mini-game' : undefined} onPress={() => playAction(a.game, (gg, perf) => { if (gg.luxury) a.run(gg, gg.luxury, perf); })} />
          ))}
        </Section>
      </Screen>
    );
  }
  return (
    <Screen title="Luxury Careers">
      {!s.ownsAll(careerBundle.items) ? (
        <Section>
          <Row emoji="💼" title={`Careers Bundle — all 8 for ${careerBundle.price}`} subtitle={`Or unlock careers one at a time. Save ${bundleSavings(careerBundle)}% with the bundle.`} onPress={() => nav.push({ name: 'premium' })} last />
        </Section>
      ) : null}
      {LUXURY_PATHS.map((p) => {
        const why = p.requirement(g);
        const product = productById(careerEntitlement(p.id))!;
        const owned = s.has(product.id);
        return (
          <Section key={p.id}>
            <Row
              emoji={p.emoji}
              title={p.name}
              subtitle={`${p.desc}${why ? `\n⚠️ ${why}` : ''}`}
              badge={owned ? undefined : `🔒 ${product.price}`}
              last
              onPress={() => {
                if (!owned) {
                  return choice({
                    title: `${p.emoji} ${p.name}`,
                    body: product.desc,
                    options: [
                      { label: `Unlock ${p.name} (${product.price})`, onPick: () => s.buy(product.id) },
                      { label: `Careers Bundle — all 8 (${careerBundle.price})`, onPick: () => s.buy(careerBundle.id) },
                    ],
                  });
                }
                choice({
                  title: `${p.emoji} ${p.name}`,
                  body: 'Choose your path:',
                  options: p.variants.map((v) => {
                    const r = p.requirement(g, v.id);
                    return {
                      label: `${v.label}${v.cost ? ` — ${money(v.cost)}` : ''}${r ? ` (${r})` : ''}`,
                      disabled: !!r,
                      onPick: () => store.act((gg) => startLuxury(gg, p.id, v.id)),
                    };
                  }),
                });
              }}
            />
          </Section>
        );
      })}
    </Screen>
  );
}

/** Classmates & teachers, or coworkers & bosses — visible before you interact. */
function RosterSection({ which }: { which: 'school' | 'work' }) {
  const g = useGame();
  const nav = useNav();
  const people = rosterPeople(g, which);
  const order = which === 'school' ? ['principal', 'teacher', 'professor', 'instructor', 'classmate'] : ['executive', 'manager', 'coworker'];
  people.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  return (
    <Section title={which === 'school' ? 'Teachers & classmates' : 'Bosses & coworkers'} note="Tap someone to see them and interact.">
      {people.map((m, i) => {
        const r = g.relations[m.id];
        return (
          <Row
            key={m.id}
            emoji={avatar(m.person, ageOf(g, m.person))}
            title={m.name}
            subtitle={`${roleLabel(g, m.role, m.subject)} · ${ageOf(g, m.person)}${r ? ` · ${r.closeness}% close` : ' · not met yet'}`}
            last={i === people.length - 1}
            onPress={() => nav.push({ name: 'person', id: m.id })}
          />
        );
      })}
    </Section>
  );
}
