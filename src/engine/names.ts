import { pick, random } from './rng';
import type { Gender } from './types';

const MALE = [
  'James', 'Mateo', 'Liam', 'Noah', 'Elijah', 'Kenji', 'Omar', 'Diego', 'Marcus', 'Andre', 'Hiro', 'Luca',
  'Rafael', 'Samuel', 'Theo', 'Isaac', 'Malik', 'Arjun', 'Dmitri', 'Kwame', 'Javier', 'Felix', 'Oscar',
  'Hugo', 'Ezra', 'Jalen', 'Tariq', 'Wei', 'Santiago', 'Caleb', 'Darius', 'Nikolai', 'Emeka', 'Ravi',
  'Gabriel', 'Leon', 'Tomas', 'Yusuf', 'Miles', 'Dante', 'Rowan', 'Silas', 'Jonah', 'Kai', 'August',
];
const FEMALE = [
  'Olivia', 'Amara', 'Sofia', 'Mia', 'Aaliyah', 'Yuki', 'Priya', 'Isabella', 'Zara', 'Leila', 'Chloe',
  'Nadia', 'Elena', 'Maya', 'Imani', 'Hana', 'Lucia', 'Grace', 'Ruby', 'Nia', 'Valentina', 'Ingrid',
  'Mei', 'Ama', 'Freya', 'Camila', 'Rosa', 'Esther', 'Adaeze', 'Keiko', 'Talia', 'Simone', 'Noor',
  'Beatriz', 'Clara', 'Iris', 'Jade', 'Layla', 'Naomi', 'Selena', 'Tessa', 'Vera', 'Willa', 'Zoe',
];
const NEUTRAL = [
  'Alex', 'Jordan', 'Riley', 'Avery', 'Quinn', 'Sage', 'River', 'Rowan', 'Skyler', 'Emerson', 'Phoenix',
  'Remy', 'Ash', 'Morgan', 'Jules', 'Robin', 'Kendall', 'Blair', 'Ellis', 'Marlowe',
];
const LAST = [
  'Okafor', 'Rivera', 'Nakamura', 'Thompson', 'Haddad', 'Kowalski', 'Mensah', 'Delgado', 'Chen', 'Patel',
  'Novak', 'Brennan', 'Castillo', 'Adeyemi', 'Lindqvist', 'Moreau', 'Rossi', 'Kim', 'Hassan', 'Silva',
  'Johansson', 'Ivanova', 'Walker', 'Bianchi', 'Fernandes', 'Osei', 'Tanaka', 'Mbeki', 'Romero', 'Kaur',
  'Abara', 'Vasquez', 'Petrov', 'Quinlan', 'Achebe', 'Dubois', 'Nguyen', 'Herrera', 'Sato', 'Morrison',
  'Ward', 'Fischer', 'Bello', 'Santos', 'Holloway', 'Reyes', 'Blackwood', 'Ferreira', 'Diallo', 'Laurent',
];

export function firstName(gender: Gender): string {
  if (gender === 'male') return random() < 0.92 ? pick(MALE) : pick(NEUTRAL);
  if (gender === 'female') return random() < 0.92 ? pick(FEMALE) : pick(NEUTRAL);
  return random() < 0.6 ? pick(NEUTRAL) : pick(random() < 0.5 ? MALE : FEMALE);
}

export function lastName(): string {
  return pick(LAST);
}

export function randomGender(): Gender {
  const r = random();
  return r < 0.485 ? 'male' : r < 0.97 ? 'female' : 'nonbinary';
}

export const PET_NAMES = [
  'Biscuit', 'Luna', 'Pepper', 'Mochi', 'Rex', 'Ziggy', 'Nala', 'Bean', 'Waffles', 'Shadow', 'Pickles',
  'Cosmo', 'Daisy', 'Tofu', 'Bandit', 'Olive', 'Pudding', 'Ranger', 'Sprout', 'Maple',
];

export const CITIES = [
  'Harborview', 'Ashford', 'Port Solace', 'Redwater', 'New Calder', 'Silverlake', 'Marrowgate', 'Elm Hollow',
  'Brightmoor', 'Kestrel Bay', 'Duskfield', 'Oakhaven',
];
