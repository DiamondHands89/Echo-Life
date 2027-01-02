import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as E from '../src/engine';
import type { GameState } from '../src/engine';
import { pick, random } from '../src/engine/rng';

/** Resolve every pending prompt with a random choice. */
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
      E.practice(g, pick(E.HOBBIES).id, random());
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
  if (r < 0.04 && age >= 18) E.emigrate(g, pick(E.availableCountries()).id);
  else if (r < 0.05 && age >= 18) {
    const regs = E.currentCountry(g).regions;
    if (regs?.length) E.moveRegion(g, pick(regs).id);
  } else if (r < 0.06) {
    const members = [...(g.school?.members ?? []), ...(g.work?.members ?? [])];
    if (members.length) {
      const m = pick(members);
      const ints = E.interactionsFor(g, m.id);
      if (ints.length) pick(ints).run(g, m.id);
    }
  }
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

describe('family generation', () => {
  it('builds an extended family with labels', () => {
    E.seed(42);
    const g = E.newGame({ startYear: 2000 });
    const fam = E.familyOf(g, g.playerId);
    expect(fam.filter((f) => f.group === 'parents').length).toBeGreaterThanOrEqual(2);
    expect(fam.filter((f) => f.group === 'grandparents').length).toBeGreaterThanOrEqual(4);
    expect(fam.every((f) => f.label.length > 0)).toBe(true);
    expect(g.log[0].lines.length).toBeGreaterThan(2);
  });

  it('labels cousins, aunts/uncles and siblings across many seeds', () => {
    let cousins = 0;
    let aunts = 0;
    for (let s = 1; s <= 30; s++) {
      E.seed(s);
      const g = E.newGame({ startYear: 2000 });
      const fam = E.familyOf(g, g.playerId);
      cousins += fam.filter((f) => f.label === 'Cousin').length;
      aunts += fam.filter((f) => /^(Aunt|Uncle)/.test(f.label)).length;
    }
    expect(cousins).toBeGreaterThan(10);
    expect(aunts).toBeGreaterThan(20);
  });
});

describe('contacts', () => {
  it('lets you drop acquaintances, but never family or partners', () => {
    E.seed(7);
    const g = E.newGame({ startYear: 2000 });
    const stranger = E.createPerson(g, { birthYear: 1990, origin: 'met' });
    E.relation(g, stranger.id).social = 'acquaintance';
    expect(E.interactionsFor(g, stranger.id).some((i) => i.id === 'forget')).toBe(true);
    E.forgetContact(g, stranger.id);
    expect(g.relations[stranger.id]).toBeUndefined();
    expect(g.people[stranger.id]).toBeDefined();
    const mum = E.player(g).parentIds[0];
    expect(E.canForget(g, mum)).toBe(false);
    E.forgetContact(g, mum);
    expect(g.relations[mum]).toBeDefined();
    const date = E.createPerson(g, { birthYear: 1990, origin: 'met' });
    E.relation(g, date.id).romance = 'partner';
    expect(E.canForget(g, date.id)).toBe(false);
  });
});

describe('multiple partners', () => {
  beforeEach(() => E.setEntitlement('lovers', true));
  afterEach(() => E.setEntitlement('lovers', false));
  function adult(seed: number) {
    E.seed(seed);
    const g = E.newGame({ startYear: 2000 });
    for (let i = 0; i < 25; i++) {
      E.ageUp(g);
      g.pending = [];
    }
    g.alive = true;
    E.player(g).stats.health = 100;
    E.player(g).stats.looks = 100;
    g.money = 1e6;
    for (const r of Object.values(g.relations)) r.romance = undefined;
    g.pending = [];
    return g;
  }
  function partner(g: GameState, openness = 100) {
    const p = E.createPerson(g, { birthYear: g.year - 25, origin: 'met' });
    p.openness = openness;
    p.stats.looks = 10;
    E.relation(g, p.id).closeness = 95;
    return p;
  }
  const answer = (g: GameState, eventId: string, choice: number) => {
    const p = g.pending.find((x) => x.eventId === eventId);
    expect(p, `expected prompt ${eventId}`).toBeTruthy();
    E.resolvePrompt(g, p!.key, choice);
  };

  it('asks how to handle an existing partner, and honest disclosure leads to consent', () => {
    const g = adult(7);
    const a = partner(g);
    for (let i = 0; i < 6 && g.relations[a.id].romance !== 'partner'; i++) E.askOut(g, a.id);
    expect(g.relations[a.id].romance).toBe('partner');
    const b = partner(g);
    for (let i = 0; i < 6 && g.relations[b.id]?.romance !== 'partner'; i++) {
      E.askOut(g, b.id);
      answer(g, 'rel.disclose', 0); // be honest
    }
    expect(g.relations[a.id].knows).toBe(true);
    expect(g.relations[a.id].accepts).toBe(true);
    expect(E.partners(g).map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
  });

  it('keeping it secret marks existing partners as not knowing', () => {
    const g = adult(8);
    const a = partner(g, 0);
    for (let i = 0; i < 8 && g.relations[a.id].romance !== 'partner'; i++) E.askOut(g, a.id);
    expect(g.relations[a.id].romance).toBe('partner');
    const b = partner(g, 0);
    for (let i = 0; i < 8 && g.relations[b.id]?.romance !== 'partner'; i++) {
      E.askOut(g, b.id);
      answer(g, 'rel.disclose', 1); // secret
    }
    expect(E.partners(g).length).toBe(2);
    expect(g.relations[a.id].knows).toBe(false);
  });

  it('supports two spouses at once with in-laws from both', () => {
    const g = adult(9);
    const ids = [partner(g), partner(g)].map((p) => p.id);
    for (const id of ids) {
      const r = g.relations[id];
      r.romance = 'fiance';
      r.knows = true;
      r.accepts = true;
      E.interactionsFor(g, id).find((x) => x.id === 'wedding')!.run(g, id);
      answer(g, 'rel.wedding', 1);
    }
    expect(E.spouses(g).length).toBe(2);
    expect(E.player(g).spouseIds.length).toBe(2);
    expect(g.people[ids[0]].spouseIds).toContain(g.playerId);
  });

  it('a spouse who has not consented objects to another wedding', () => {
    const g = adult(10);
    const [s1, s2] = [partner(g, 0), partner(g)];
    Object.assign(g.relations[s1.id], { romance: 'fiance', knows: true, accepts: false });
    E.interactionsFor(g, s1.id).find((x) => x.id === 'wedding')!.run(g, s1.id);
    answer(g, 'rel.wedding', 0);
    const before = g.relations[s1.id].closeness;
    Object.assign(g.relations[s2.id], { romance: 'fiance', knows: true, accepts: true });
    E.interactionsFor(g, s2.id).find((x) => x.id === 'wedding')!.run(g, s2.id);
    answer(g, 'rel.wedding', 0);
    expect(E.spouses(g).length).toBe(2);
    expect(g.relations[s1.id].closeness).toBeLessThan(before);
  });
});

describe('v2 systems', () => {
  it('royal births place the player in a line of succession in a monarchy', () => {
    E.seed(11);
    const g = E.newGame({ startYear: 2000, royal: true });
    expect(g.royal).toBeTruthy();
    expect(E.countryById(g.country).government).toBe('monarchy');
    expect(E.successionLine(g)).toContain(g.playerId);
    expect(E.royalTitle(g).length).toBeGreaterThan(0);
  });

  it('plural marriage becomes a non-legal ceremony where it is illegal', () => {
    E.seed(12);
    const g = E.newGame({ startYear: 1990, country: 'meridia' });
    for (let i = 0; i < 26; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    g.money = 1e6;
    const ids = [0, 1].map(() => {
      const p = E.createPerson(g, { birthYear: g.year - 26, origin: 'met' });
      Object.assign(E.relation(g, p.id), { romance: 'fiance', knows: true, accepts: true, closeness: 90 });
      return p.id;
    });
    for (const id of ids) {
      E.interactionsFor(g, id).find((x) => x.id === 'wedding')!.run(g, id);
      E.resolvePrompt(g, g.pending.find((p) => p.eventId === 'rel.wedding')!.key, 0);
    }
    expect(g.relations[ids[0]].legal).toBe(true);
    expect(g.relations[ids[1]].legal).toBe(false);
  });

  it('politics respects country minimum ages', () => {
    E.seed(13);
    const g = E.newGame({ startYear: 2000, country: 'meridia' });
    for (let i = 0; i < 20; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    g.politics.highestOffice = 'senator';
    expect(E.officeEligibility(g, E.officeById('leader'))).toMatch(/Minimum age/);
  });

  it('wills direct the estate to a chosen beneficiary', () => {
    E.seed(14);
    const g = E.newGame({ startYear: 1950 });
    for (let i = 0; i < 30; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    const fam = E.familyOf(g, g.playerId).filter((f) => E.isAlive(g.people[f.id]));
    const heir = fam[0].id;
    const other = fam[1]?.id;
    E.writeWill(g, { mode: 'single', beneficiaryId: heir, charityPct: 0 });
    g.money = 100000;
    const before = other ? g.people[other].wealth : 0;
    const res = E.distributeEstate(g, heir);
    expect(res.heirShare).toBeGreaterThan(90000);
    if (other) expect(g.people[other].wealth).toBe(before);
  });
});

describe('paywall', () => {
  afterEach(() => {
    for (const p of E.PRODUCTS) E.setEntitlement(p.id, false);
    E.setFeatureEnabled('tooAdorable', true);
  });
  const dollars = (p: string) => Number(p.replace(/[^0-9.]/g, ''));

  it('prices every feature between $1 and $10 and bundles below their items', () => {
    for (const p of E.PRODUCTS) {
      expect(dollars(p.price)).toBeGreaterThanOrEqual(1);
      expect(dollars(p.price)).toBeLessThanOrEqual(10);
    }
    for (const b of E.BUNDLES) {
      if (b.category) expect(b.items.every((id) => E.productById(id)?.category === b.category)).toBe(true);
      expect(E.bundleSavings(b)).toBeGreaterThan(0);
    }
    const all = E.bundleById('bundle:everything')!;
    expect(all.items.length).toBe(E.PRODUCTS.length);
    expect(all.gems).toBe(100);
    const covered = new Set(E.BUNDLES.flatMap((b) => b.items));
    expect(E.PRODUCTS.every((p) => covered.has(p.id))).toBe(true);
  });

  it('migrates the old Premium purchase to every career', () => {
    const got = E.migrateEntitlements(['premium', 'timeMachine', 'bogus']);
    expect(got).toContain('career:music');
    expect(got).toContain('timeMachine');
    expect(got).not.toContain('bogus');
  });

  it('careers are locked individually', () => {
    E.seed(21);
    const g = E.newGame({ startYear: 1990 });
    for (let i = 0; i < 25; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    g.money = 1e6;
    E.startLuxury(g, 'mob', 'crew');
    expect(g.luxury).toBeNull();
    E.setEntitlement('career:mob', true);
    E.startLuxury(g, 'mob', 'crew');
    expect(g.luxury?.pathId).toBe('mob');
  });

  it('a second partner requires The Lovers', () => {
    E.seed(22);
    const g = E.newGame({ startYear: 1990 });
    for (let i = 0; i < 25; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    for (const r of Object.values(g.relations)) r.romance = undefined;
    const a = E.createPerson(g, { birthYear: g.year - 25, origin: 'met' });
    Object.assign(E.relation(g, a.id), { romance: 'partner', closeness: 80 });
    const b = E.createPerson(g, { birthYear: g.year - 25, origin: 'met' });
    E.askOut(g, b.id);
    expect(g.pending.length).toBe(0);
    expect(g.relations[b.id].romance).toBeUndefined();
    E.setEntitlement('lovers', true);
    E.askOut(g, b.id);
    expect(g.pending.some((p) => p.eventId === 'rel.disclose')).toBe(true);
  });

  it('Too Adorable keeps relationships in good standing, and can be switched off', () => {
    E.seed(23);
    const g = E.newGame({ startYear: 1990 });
    const id = Object.keys(g.relations)[0];
    g.relations[id].closeness = 80;
    E.setEntitlement('tooAdorable', true);
    E.bump(g, id, -100);
    expect(g.relations[id].closeness).toBe(E.GOOD_STANDING);
    for (let i = 0; i < 30; i++) { E.ageUp(g); g.pending = []; if (!g.alive) break; }
    for (const [pid, r] of Object.entries(g.relations)) {
      if (r.metYear === 1990 && g.people[pid] && E.isAlive(g.people[pid])) expect(r.closeness).toBeGreaterThanOrEqual(E.GOOD_STANDING);
    }
    E.setFeatureEnabled('tooAdorable', false);
    E.bump(g, id, -100);
    expect(g.relations[id].closeness).toBe(0);
  });

  it('quick revive brings the player back without time travel', () => {
    E.seed(24);
    const g = E.newGame({ startYear: 1990 });
    for (let i = 0; i < 30; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    const year = g.year;
    E.die(g, 'a test');
    expect(g.alive).toBe(false);
    expect(E.reviveGemCost(g)).toBe(E.QUICK_REVIVE_BASE_GEMS);
    expect(E.quickRevive(g, 'gems')).toBe(true);
    expect(g.alive).toBe(true);
    expect(g.year).toBe(year);
    expect(E.player(g).deathYear).toBeUndefined();
    expect(E.reviveGemCost(g)).toBe(E.QUICK_REVIVE_BASE_GEMS * 2);
    E.die(g, 'a test');
    expect(E.canAdRevive(g)).toBe(true);
    E.quickRevive(g, 'ad');
    E.die(g, 'a test');
    expect(E.canAdRevive(g)).toBe(false);
  });
});

describe('the real world', () => {
  afterEach(() => E.setEntitlement('realWorld', false));
  const grow = (g: GameState, years: number) => {
    for (let i = 0; i < years; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    E.player(g).stats.health = 100;
  };

  it('places new lives in real countries, states and cities only when unlocked', () => {
    E.seed(31);
    expect(E.countryById(E.newGame({ startYear: 2000 }).country).real).toBeFalsy();
    E.setEntitlement('realWorld', true);
    const g = E.newGame({ startYear: 2000, country: 'us', region: 'TX' });
    expect(g.country).toBe('us');
    expect(g.region).toBe('TX');
    expect(['Houston', 'Austin', 'Dallas']).toContain(g.city);
    expect(E.placeName(g)).toMatch(/Texas, United States$/);
  });

  it('applies regional laws', () => {
    E.setEntitlement('realWorld', true);
    E.seed(32);
    const g = E.newGame({ startYear: 2000, country: 'us', region: 'TX' });
    expect(E.laws(g).cannabis).toBe('illegal');
    expect(E.laws(g).drinkingAge).toBe(21);
    E.placeIn(g, 'us', 'CA');
    expect(E.laws(g).cannabis).toBe('legal');
    E.placeIn(g, 'ca', 'QC');
    expect(E.laws(g).drinkingAge).toBe(18);
    expect(E.laws(g).cannabisAge).toBe(21);
    E.placeIn(g, 'uk', 'SCO');
    expect(E.laws(g).votingAge).toBe(16);
    E.placeIn(g, 'in', 'GJ');
    expect(Number.isFinite(E.laws(g).drinkingAge)).toBe(false);
  });

  it('follows real marriage law: same-sex and polygyny-only', () => {
    E.setEntitlement('realWorld', true);
    E.setEntitlement('lovers', true);
    E.seed(33);
    const g = E.newGame({ startYear: 1980, country: 'za', gender: 'male' });
    grow(g, 30);
    const wife = (gender: 'female' | 'male') => {
      const p = E.createPerson(g, { birthYear: g.year - 28, origin: 'met', gender });
      Object.assign(E.relation(g, p.id), { romance: 'spouse', knows: true, accepts: true, legal: true });
      return p;
    };
    const first = wife('female');
    E.marry(E.player(g), first);
    const second = E.createPerson(g, { birthYear: g.year - 28, origin: 'met', gender: 'female' });
    expect(E.marriageLegality(g, second.id).legal).toBe(true); // polygyny recognized in South Africa
    const husband = E.createPerson(g, { birthYear: g.year - 28, origin: 'met', gender: 'male' });
    expect(E.marriageLegality(g, husband.id).legal).toBe(false);
    E.placeIn(g, 'jp', 'TK');
    for (const s of E.spouses(g)) g.relations[s.id].romance = 'exspouse';
    expect(E.marriageLegality(g, husband.id).legal).toBe(false); // no same-sex marriage in Japan
    E.setEntitlement('lovers', false);
  });

  it('respects country office ages and missing offices', () => {
    E.setEntitlement('realWorld', true);
    E.seed(34);
    const g = E.newGame({ startYear: 2000, country: 'kr' });
    grow(g, 36);
    g.politics.highestOffice = 'national';
    expect(E.officeEligibility(g, E.officeById('leader'))).toMatch(/40/);
    expect(E.officeEligibility(g, E.officeById('senator'))).toMatch(/no elected office/);
    expect(E.officeTitle(g, 'national')).toBe('Member of the National Assembly');
  });
});

describe('school, work, household and mini-games', () => {
  it('builds rosters of classmates and teachers, coworkers and bosses', () => {
    E.seed(41);
    const g = E.newGame({ startYear: 2000 });
    for (let i = 0; i < 7; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    expect(g.school?.members.some((m) => m.role === 'classmate')).toBe(true);
    expect(g.school?.members.some((m) => m.role === 'teacher')).toBe(true);
    const teacher = g.school!.members.find((m) => m.role === 'teacher')!;
    expect(E.labelFor(g, teacher.id)).toMatch(/Teacher/);
    expect(E.interactionsFor(g, teacher.id).some((x) => x.id === 'extrahelp')).toBe(true);
    expect(E.interactionsFor(g, teacher.id).some((x) => x.id === 'askout')).toBe(false);
    g.job = { jobId: 'retail', level: 0, performance: 50, yearsInRole: 0, salary: 27000, yearsTotal: 0 };
    E.ensureRosters(g);
    expect(g.work?.members.some((m) => m.role === 'manager')).toBe(true);
    expect(g.work!.members.filter((m) => m.role === 'coworker').length).toBeGreaterThan(2);
  });

  it('kids at home spend the household\'s money, not their own', () => {
    E.seed(42);
    const g = E.newGame({ startYear: 2000, wealth: 'rich' });
    for (let i = 0; i < 10; i++) { E.ageUp(g); g.pending = []; }
    g.alive = true;
    expect(E.supportedByHousehold(g)).toBe(true);
    g.money = 0;
    const before = E.householdWealth(g);
    let paid = false;
    for (let i = 0; i < 10 && !paid; i++) paid = E.spend(g, 100, 'a test');
    expect(paid).toBe(true);
    expect(g.money).toBe(0);
    expect(E.householdWealth(g)).toBe(before - 100);
    // Drugs are never paid for by the household.
    expect(E.spend(g, 100, 'drugs', { own: true })).toBe(false);
  });

  it('mini-game scores scale skill gains', () => {
    const gain = (perf: number) => {
      E.seed(43);
      const g = E.newGame({ startYear: 2000 });
      for (let i = 0; i < 10; i++) { E.ageUp(g); g.pending = []; }
      g.alive = true;
      g.hobbies.guitar = 10;
      E.practice(g, 'guitar', perf);
      return g.hobbies.guitar - 10;
    };
    expect(gain(1)).toBeGreaterThan(gain(0));
    expect(E.perfMult(0)).toBeCloseTo(0.3);
    expect(E.perfMult(1)).toBeCloseTo(1.5);
    for (const h of E.HOBBIES) expect(E.gameFor(`hobby:${h.id}`), h.id).toBeTruthy();
    for (const a of ['gym', 'run', 'meditate', 'library']) expect(E.ACTIVITIES.find((x) => x.id === a)?.game).toBeTruthy();
    expect(E.makeQuiz('code', 5).every((q) => q.options[q.answer] !== undefined)).toBe(true);
  });

  it('lists football among the sports', () => {
    expect(E.HOBBIES.find((h) => h.id === 'soccer')?.label).toMatch(/Football/);
    expect(E.pathById('athlete')!.variants.map((v) => v.label).join(' ')).toMatch(/Football \(Soccer\)/);
  });
});

describe('diary and dilemmas', () => {
  it('writes a diary entry for every single year of a life', () => {
    for (let seed = 1; seed <= 20; seed++) {
      E.seed(seed * 131);
      const g = E.newGame({ startYear: 1950 });
      while (g.alive) {
        while (g.pending.length) E.resolvePrompt(g, g.pending[0].key, Math.floor(random() * g.pending[0].choices.length));
        E.ageUp(g);
      }
      while (g.pending.length) E.resolvePrompt(g, g.pending[0].key, 0);
      const years = new Set(g.log.filter((e) => e.lines.length).map((e) => e.year));
      for (let y = 1950; y <= g.year; y++) expect(years.has(y), `seed ${seed}, year ${y}`).toBe(true);
    }
  });

  it('has a wide range of dilemmas and runs delayed consequences', () => {
    expect(E.DILEMMA_COUNT).toBeGreaterThanOrEqual(30);
    E.seed(51);
    const g = E.newGame({ startYear: 2000 });
    const before = g.karma;
    E.later(g, 0, 'c_safety_accident');
    E.consequencesYear(g);
    expect(g.karma).toBeLessThan(before);
    expect(g.consequences?.length ?? 0).toBe(0);
    expect(E.quietYearLine(g)).toMatch(/^📔 /);
  });
});

describe('full-life simulation', () => {
  it('plays 150 random lives (with generational continuation) without crashing', () => {
    E.setPremium(true);
    E.setEntitlement('lovers', true);
    let maxGen = 1;
    for (let s = 1; s <= 150; s++) {
      E.seed(s * 7919);
      const g = E.newGame({
        startYear: 1990,
        royal: s % 7 === 0,
        challenge: s % 5 === 0 ? pick(E.CHALLENGES).id : undefined,
        familySize: pick(['small', 'average', 'huge'] as const),
        wealth: pick(['poor', 'average', 'rich'] as const),
      });
      let years = 0;
      while (years++ < 400) {
        randomActions(g);
        drain(g);
        if (!g.alive) {
          const heirs = E.heirOptions(g);
          if (!heirs.length || g.generation >= 3) break;
          E.continueAs(g, heirs[0].id);
          expect(g.alive).toBe(true);
          continue;
        }
        E.ageUp(g);
        drain(g);
        // invariants
        const me = E.player(g);
        for (const k of ['happiness', 'health', 'smarts', 'looks'] as const) {
          expect(me.stats[k]).toBeGreaterThanOrEqual(0);
          expect(me.stats[k]).toBeLessThanOrEqual(100);
        }
        expect(Number.isFinite(g.money)).toBe(true);
      }
      maxGen = Math.max(maxGen, g.generation);
      E.setEntitlement('tooAdorable', s % 3 === 0);
      E.setEntitlement('realWorld', s % 2 === 0);
      // State must survive a JSON round trip (save/load).
      expect(JSON.parse(JSON.stringify(g)).playerId).toBe(g.playerId);
    }
    expect(maxGen).toBeGreaterThan(1);
  }, 120_000);
});
