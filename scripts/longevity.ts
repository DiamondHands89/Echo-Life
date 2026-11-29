import * as E from '../src/engine';
const run = (label: string, act: (g: E.GameState) => void) => {
  const ages: number[] = [];
  const causes: Record<string, number> = {};
  for (let s = 1; s <= 300; s++) {
    E.seed(s * 101);
    const g = E.newGame({ startYear: 1990 });
    while (g.alive) {
      while (g.pending.length) E.resolvePrompt(g, g.pending[0].key, 0);
      act(g);
      while (g.pending.length) E.resolvePrompt(g, g.pending[0].key, 0);
      E.ageUp(g);
    }
    ages.push(E.playerAge(g));
    const c = E.player(g).causeOfDeath!; causes[c] = (causes[c] ?? 0) + 1;
  }
  ages.sort((a, b) => a - b);
  console.log(label, 'median', ages[150], 'p10', ages[30], 'p90', ages[270], Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 5));
};
run('passive ', () => {});
run('sensible', (g) => { if (E.playerAge(g) >= 12) { E.ACTIVITIES.find((a) => a.id === 'gym')!.run(g); } E.visitDoctor(g); g.money = Math.max(g.money, 50000); });
