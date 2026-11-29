import type { Person } from '../engine';

export function avatar(p: Person, age: number): string {
  if (p.deathYear !== undefined) return '🪦';
  if (age < 3) return '👶';
  const m = p.gender === 'male';
  const f = p.gender === 'female';
  if (age < 13) return m ? '👦' : f ? '👧' : '🧒';
  if (age < 65) return m ? '👨' : f ? '👩' : '🧑';
  return m ? '👴' : f ? '👵' : '🧓';
}
