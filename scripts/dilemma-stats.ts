// How often dilemmas come up across 200 random lives.
import * as E from '../src/engine';
import { random } from '../src/engine/rng';
const seen: Record<string, number> = {};
let years = 0;
let dilemmaYears = 0;
for (let s = 1; s <= 200; s++) {
  E.seed(s * 17);
  const g = E.newGame({ startYear: 1950 });
  while (g.alive) {
    let had = false;
    while (g.pending.length) {
      const p = g.pending[0];
      if (p.eventId.startsWith('ev.dl_')) {
        seen[p.eventId] = (seen[p.eventId] ?? 0) + 1;
        had = true;
      }
      E.resolvePrompt(g, p.key, Math.floor(random() * p.choices.length));
    }
    years++;
    if (had) dilemmaYears++;
    E.ageUp(g);
  }
}
console.log(`dilemmas seen: ${Object.keys(seen).length}/${E.DILEMMA_COUNT}; years with a dilemma: ${Math.round((dilemmaYears / years) * 100)}%`);
console.log(Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.replace('ev.dl_', '')}:${v}`).join('  '));
