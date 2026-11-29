import * as E from '../src/engine';
import type { GameState } from '../src/engine';
import { pick, random } from '../src/engine/rng';
function drain(g: GameState) {
  let guard = 0;
  while (g.pending.length && guard++ < 50) {
    const p = g.pending[0];
    E.resolvePrompt(g, p.key, Math.floor(random() * p.choices.length));
  }
}

/** Take a handful of random actions a real player might take this year. */
function randomActions(g: GameState) {
  const age = E.playerAge(g);
  const n = Math.floor(random() * 6);
  for (let i = 0; i < n; i++) {
    const r = random();
    if (g.crime.prison) {
      pick(E.PRISON_ACTIONS).run(g);
    } else if (r < 0.15) {
      const acts = E.activitiesFor(g);
      if (acts.length) pick(acts).run(g);
    } else if (r < 0.35) {
      const ids = Object.keys(g.relations).filter((id) => g.people[id] && E.isAlive(g.people[id]));
      if (ids.length) {
        const id = pick(ids);
        const ints = E.interactionsFor(g, id);
        if (ints.length) pick(ints).run(g, id);
      }
    } else if (r < 0.45 && age >= 14) {
      const jobs = E.jobListings(g).filter((j) => !E.jobEligibility(g, j));
      if (jobs.length) E.applyForJob(g, pick(jobs).id);
    } else if (r < 0.52 && g.job) {
      pick([E.workHarder, E.askPromotion, E.askRaise, E.meetCoworker])(g);
    } else if (r < 0.6) {
      const progs = E.availablePrograms(g).filter((p) => p.ok);
      if (progs.length) E.enroll(g, pick(progs).program.id, pick(['cash', 'loans', 'family'] as const));
    } else if (r < 0.65 && age >= 18) {
      E.findDates(g, random() < 0.5 ? 'app' : 'family');
    } else if (r < 0.7) {
      const items = E.SHOP.filter((s) => s.price <= g.money * 1.5);
      if (items.length) E.buy(g, pick(items), random() < 0.3);
    } else if (r < 0.74) {
      const cs = E.crimesFor(g);
      if (cs.length) E.commitCrime(g, pick(cs).id);
    } else if (r < 0.8 && age >= 10) {
      E.practice(g, pick(E.HOBBIES).id);
    } else if (r < 0.84) {
      if (!g.fame.hasAccount) E.createAccount(g);
      else E.post(g);
    } else if (r < 0.87) {
      E.adoptPet(g, 'shelter');
    } else if (r < 0.92 && age >= 16) {
      if (!g.luxury) {
        const p = pick(E.LUXURY_PATHS);
        E.startLuxury(g, p.id, pick(p.variants).id);
      } else {
        const path = E.pathById(g.luxury.pathId)!;
        pick(path.actions(g, g.luxury)).run(g, g.luxury);
      }
    } else if (r < 0.95) {
      E.familyReunion(g);
    } else if (r < 0.97 && age >= 18) {
      E.moveOut(g);
    }
    drain(g);
    v2Action(g);
    drain(g);
  }
}

/** Exercise the v2 systems. */
function v2Action(g: GameState) {
  if (!g.alive || g.crime.prison) return;
  const age = E.playerAge(g);
  const r = random();
  if (r < 0.05 && age >= 18) E.emigrate(g, pick(E.COUNTRIES).id);
  else if (r < 0.12 && age >= 16) {
    if (!g.politics.party && random() < 0.3) E.joinParty(g);
    else if (g.politics.campaign) pick(E.CAMPAIGN_ACTIONS.filter((a) => a.id !== 'drop')).run(g);
    else if (g.politics.office) pick(E.OFFICE_ACTIONS.filter((a) => a.id !== 'resign')).run(g);
    else {
      const ok = E.OFFICES.filter((o) => !E.officeEligibility(g, o));
      if (ok.length && random() < 0.5) E.startCampaign(g, pick(ok).id);
      else pick(E.ACTIVISM_ACTIONS).run(g);
    }
  } else if (r < 0.18 && age >= 18) {
    if (!g.military) {
      if (random() < 0.15) E.enlist(g, pick(E.BRANCHES).id, random() < 0.3);
    } else pick([E.train, E.requestDeployment, E.requestPromotion, E.officerSchool, E.discharge])(g);
  } else if (r < 0.26 && age >= 14) {
    const s = pick(E.SECURITIES);
    if (g.portfolio[s.id] && random() < 0.4) E.sellSecurity(g, s.id, random() < 0.5 ? 1 : 0.5);
    else E.buySecurity(g, s.id, Math.max(0, g.money * 0.2));
    const h = g.assets.find((a) => a.kind === 'house');
    if (h && random() < 0.3) E.toggleRental(g, h.id);
  } else if (r < 0.3 && age >= 25) {
    const fam = E.familyOf(g, g.playerId).filter((f) => E.isAlive(g.people[f.id]));
    E.writeWill(g, { mode: pick(['default', 'children', 'single', 'spousesChildren'] as const), beneficiaryId: fam.length ? pick(fam).id : undefined, charityPct: pick([0, 25, 50]) });
  } else if (r < 0.36 && age >= 14) {
    if (random() < 0.8) E.takeSubstance(g, pick(E.SUBSTANCES).id);
    else pick([E.rehab, E.quitColdTurkey])(g);
  } else if (r < 0.39 && age >= 21) {
    const opt = pick(E.FERTILITY);
    const ps = E.fertilityPartners(g);
    E.fertilityTreatment(g, opt.id, ps.length ? pick(ps).id : undefined);
  } else if (r < 0.42 && age >= 13) {
    if (random() < 0.5) E.changeReligion(g, random() < 0.3 ? undefined : pick(E.RELIGIONS).id);
    else if (g.sexuality !== 'straight') E.comeOut(g, random() < 0.5 ? 'all' : 'close');
  } else if (r < 0.48 && g.royal) {
    const acts = E.ROYAL_ACTIONS.filter((a) => !a.monarchOnly || E.isMonarch(g));
    pick(acts).run(g);
  }
}
E.setPremium(true);
E.setEntitlement('lovers', true);
const ribbons: Record<string, number> = {};
const ages: number[] = [];
const m: Record<string, number> = {};
const causes: Record<string, number> = {};
for (let s = 1; s <= 200; s++) {
  E.seed(s * 31);
  const g = E.newGame({ startYear: 1990, royal: s % 10 === 0 });
  let n = 0;
  while (g.alive && n++ < 130) { randomActions(g); drain(g); if (!g.alive) break; E.ageUp(g); drain(g); }
  ages.push(E.playerAge(g));
  ribbons[g.ribbon ?? '?'] = (ribbons[g.ribbon ?? '?'] ?? 0) + 1;
  const c = E.player(g).causeOfDeath ?? '?'; causes[c] = (causes[c] ?? 0) + 1;
  for (const [k, v] of Object.entries(g.milestones)) if (v) m[k] = (m[k] ?? 0) + 1;
}
ages.sort((a, b) => a - b);
console.log('median age', ages[100], 'p10', ages[20], 'p90', ages[180]);
console.log('ribbons', ribbons);
console.log('causes', Object.entries(causes).sort((a,b)=>b[1]-a[1]).slice(0,10));
console.log('lives with milestone', m);
