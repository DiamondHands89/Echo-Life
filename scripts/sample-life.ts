
import * as E from '../src/engine';
import { random } from '../src/engine/rng';
(() => {
  E.seed(12345);
  const g = E.newGame({ startYear: 1990 });
  while (g.alive) {
    while (g.pending.length) { const p = g.pending[0]; console.log(`   [?] ${p.title}: ${p.body.split('\n')[0]} -> ${p.choices[0].label}`); E.resolvePrompt(g, p.key, 0); }
    const age = E.playerAge(g);
    if (age === 18) { E.enroll(g, 'cert:it', 'loans'); }
    if (age === 19) { E.applyForJob(g, 'itsupport'); }
    if (age >= 20 && age < 40 && E.partners(g).length < 2) E.findDates(g, 'app');
    if (age > 22 && g.job) E.workHarder(g);
    while (g.pending.length) { const p = g.pending[0]; console.log(`   [?] ${p.title}: ${p.body.split('\n')[0]} -> ${p.choices[0].label}`); E.resolvePrompt(g, p.key, 0); }
    E.ageUp(g);
  }
  for (const e of g.log) { console.log(`--- Age ${e.age} (${e.year})`); for (const l of e.lines) console.log('  ' + l); }
  console.log('Family size', E.familyOf(g, g.playerId).length, 'people total', Object.keys(g.people).length);
})();
