import { describe, expect, it } from 'vitest';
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

describe('multiple partners', () => {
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
    E.askOut(g, a.id);
    expect(g.relations[a.id].romance).toBe('partner');
    const b = partner(g);
    E.askOut(g, b.id);
    answer(g, 'rel.disclose', 0); // be honest
    expect(g.relations[a.id].knows).toBe(true);
    expect(g.relations[a.id].accepts).toBe(true);
    expect(E.partners(g).map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
  });

  it('keeping it secret marks existing partners as not knowing', () => {
    const g = adult(8);
    const a = partner(g, 0);
    E.askOut(g, a.id);
    const b = partner(g, 0);
    E.askOut(g, b.id);
    answer(g, 'rel.disclose', 1); // secret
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

describe('full-life simulation', () => {
  it('plays 150 random lives (with generational continuation) without crashing', () => {
    E.setPremium(true);
    let maxGen = 1;
    for (let s = 1; s <= 150; s++) {
      E.seed(s * 7919);
      const g = E.newGame({ startYear: 1990 });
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
      // State must survive a JSON round trip (save/load).
      expect(JSON.parse(JSON.stringify(g)).playerId).toBe(g.playerId);
    }
    expect(maxGen).toBeGreaterThan(1);
  }, 120_000);
});
