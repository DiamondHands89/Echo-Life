// Religions (kept separate so family generation can use them without import cycles).

import { chance, pick } from './rng';

export const RELIGIONS = [
  { id: 'christianity', label: 'Christianity', place: 'church', emoji: '✝️' },
  { id: 'islam', label: 'Islam', place: 'mosque', emoji: '☪️' },
  { id: 'judaism', label: 'Judaism', place: 'synagogue', emoji: '✡️' },
  { id: 'hinduism', label: 'Hinduism', place: 'temple', emoji: '🕉️' },
  { id: 'buddhism', label: 'Buddhism', place: 'temple', emoji: '☸️' },
  { id: 'sikhism', label: 'Sikhism', place: 'gurdwara', emoji: '🪯' },
  { id: 'spiritual', label: 'Spiritual (unaffiliated)', place: 'retreat', emoji: '🔮' },
] as const;

export const religionById = (id?: string) => RELIGIONS.find((r) => r.id === id);
export const religionLabel = (id?: string) => religionById(id)?.label ?? 'None';

export function randomReligion(): string | undefined {
  return chance(0.3) ? undefined : pick(RELIGIONS).id;
}
