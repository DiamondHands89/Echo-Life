import { describe, expect, it } from 'vitest';
import * as E from '../src/engine';
import { random, seed } from '../src/engine/rng';

const ids = (l: { id: string }[]) => l.map((o) => o.id);

describe('appearance (Diamond Engine)', () => {
  it('uses the same option names as the vendored Diamond Engine build', async () => {
    // public/figure is what the viewer draws with; if the engine is updated, these lists must follow.
    const D = await import('../public/figure/diamond-engine.full.js');
    expect(ids(E.FACES)).toEqual(ids(D.FACES));
    expect(ids(E.NOSES)).toEqual(ids(D.NOSES));
    expect(ids(E.EYE_SHAPES)).toEqual(ids(D.EYES));
    expect(ids(E.LIPS)).toEqual(ids(D.LIPS));
    expect(ids(E.BROWS)).toEqual(ids(D.BROWS));
    expect(ids(E.TEXTURES)).toEqual(ids(D.TEXTURES));
    expect(ids(E.BEARDS)).toEqual(ids(D.BEARDS));
    expect(ids(E.HAIRSTYLES)).toEqual(ids(D.STYLES));
    expect(E.HAIRSTYLES.map((s) => s.kind)).toEqual(D.STYLES.map((s: { k: string }) => s.k));
    for (const m of E.MARKS) expect(ids(D.MARKS)).toContain(m.id);
    expect(E.BODIES.map((b) => [b.id, b.mus, b.soft, b.bust, b.hips])).toEqual(D.BODIES.map((b: { id: string; mus: number; soft: number; bust: number; hips: number }) => [b.id, b.mus, b.soft, b.bust, b.hips]));
    expect(E.SKINS).toEqual(D.SKINS);
    expect(E.HAIRS).toEqual(D.HAIRS);
    expect(E.IRISES).toEqual(D.IRISES);
    expect(E.MOLD_KEYS.sort()).toEqual([...D.MOLDS].sort());
    // And every portrait turns into a look the engine accepts.
    seed(3);
    const g = E.newGame({});
    for (const p of Object.values(g.people)) {
      const look = D.person(E.portraitOf(g, p));
      expect(look.hairStyle).toBeTruthy();
      expect(Number.isFinite(look.mus)).toBe(true);
    }
  });

  it('gives everyone a look, and children resemble their parents', () => {
    let kids = 0;
    let shared = 0;
    let between = 0;
    for (let s = 1; s <= 12; s++) {
      seed(s * 101);
      const g = E.newGame({});
      for (const p of Object.values(g.people)) {
        expect(p.look).toBeTruthy();
        expect(ids(E.FACES)).toContain(p.look!.face);
        expect(E.styleById(p.look!.style)).toBeTruthy();
        const par = p.parentIds.map((id) => g.people[id]?.look).filter(Boolean) as E.Appearance[];
        if (par.length !== 2) continue;
        kids++;
        if (par.some((q) => q.eye === p.look!.eye)) shared++;
        const [lo, hi] = par.map((q) => E.lightness(q.skin)).sort((a, b) => a - b);
        if (E.lightness(p.look!.skin) >= lo - 1 && E.lightness(p.look!.skin) <= hi + 1) between++;
      }
    }
    expect(kids).toBeGreaterThan(50);
    expect(shared / kids).toBeGreaterThan(0.9);
    expect(between / kids).toBeGreaterThan(0.95);
  });

  it('looking at someone never draws from the game RNG', () => {
    seed(9);
    const g = E.newGame({});
    seed(42);
    const a = random();
    seed(42);
    for (const p of Object.values(g.people)) E.portraitOf(g, p);
    expect(random()).toBe(a);
  });

  it('ages a look: children are small, hair greys, elders get lines', () => {
    seed(5);
    const l = { ...E.randomAppearance('male'), greyAt: 40, hairLoss: 0.95, style: 'short' };
    expect(E.lookAtAge(l, 4).scale).toBeLessThan(0.8);
    expect(E.lookAtAge(l, 30).scale).toBeUndefined();
    expect(E.lookAtAge(l, 70).hair).not.toBe(l.hair);
    expect(E.lookAtAge(l, 70).marks).toBe('lines');
    expect(E.lookAtAge(l, 60).hairStyle).toBe('thin');
    expect(E.lookAtAge({ ...l, hairLoss: 0 }, 60).hairStyle).toBe('short');
    expect(E.lookAtAge({ ...l, beard: 'full' }, 12).beard).toBeUndefined();
    // Bust and hips: adult feminine builds use the sliders; teens grow into them; masculine frames have none.
    const f = { ...E.randomAppearance('female'), fem: true, body: 'full', bust: 0.9, hips: 0.2 };
    expect(E.lookAtAge(f, 30)).toMatchObject({ bust: 0.9, hips: 0.2 });
    expect(E.lookAtAge(f, 14).bust!).toBeLessThan(0.9);
    expect(E.lookAtAge({ ...f, bust: undefined }, 30).bust).toBe(0.78);
    expect(E.lookAtAge({ ...f, fem: false }, 30).bust).toBeUndefined();
  });

  it('keeps a designed look and draws the family around it', () => {
    seed(77);
    const design = { ...E.randomAppearance('female'), skin: E.SKINS[11], eye: E.IRISES[4], tex: 'coily', style: 'afro' };
    const g = E.newGame({ look: design, gender: 'female' });
    const me = E.player(g);
    expect(me.look!.skin).toBe(design.skin);
    expect(me.look!.style).toBe('afro');
    const parents = me.parentIds.map((id) => g.people[id]);
    expect(parents.some((p) => p.look!.eye === design.eye)).toBe(true);
    for (const p of parents) expect(Math.abs(E.lightness(p.look!.skin) - E.lightness(design.skin))).toBeLessThan(60);
  });

  it('the salon costs money, and kids can’t dye their hair', () => {
    seed(12);
    const g = E.newGame({});
    const me = E.player(g);
    me.birthYear = g.year - 25;
    g.money = 1000;
    expect(E.restyle(g, { style: 'bob', dye: E.HAIRS[12] })).toBe(true);
    expect(me.look!.style).toBe('bob');
    expect(me.look!.dye).toBe(E.HAIRS[12]);
    expect(g.money).toBe(1000 - E.RESTYLE_COSTS.haircut - E.RESTYLE_COSTS.dye);
    me.birthYear = g.year - 9;
    expect(E.restyleBlock(g, { dye: E.HAIRS[13] })).toMatch(/13/);
  });

  it('old saves get looks when loaded', () => {
    seed(8);
    const g = E.newGame({});
    for (const p of Object.values(g.people)) delete p.look;
    E.migrate(g);
    expect(Object.values(g.people).every((p) => p.look)).toBe(true);
  });
});
