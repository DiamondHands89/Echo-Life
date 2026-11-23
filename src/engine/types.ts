// Core data model for Echo Life. Everything in GameState is plain JSON so the
// whole game can be saved to device storage and restored.

export type Gender = 'male' | 'female' | 'nonbinary';

export interface Stats {
  happiness: number; // 0..100
  health: number;
  smarts: number;
  looks: number;
}

export interface Person {
  id: string;
  first: string;
  last: string;
  gender: Gender;
  birthYear: number;
  deathYear?: number;
  causeOfDeath?: string;
  stats: Stats;
  /** Biological / adoptive parents. Drives all kinship labels. */
  parentIds: string[];
  childIds: string[];
  /** NPC marriages (and the player's spouses, mirrored for kinship). */
  spouseIds: string[];
  /** Flavor occupation for NPCs. */
  occupation?: string;
  /** NPC savings; becomes an estate on death. */
  wealth: number;
  /** 0..100 — how open this person is to non-exclusive relationships. */
  openness: number;
  /** Generated as part of the family tree (simulated yearly) vs met in life. */
  origin: 'family' | 'met';
  /** Set when the person has moved through generations as a player character. */
  wasPlayer?: boolean;
}

export type RomanceKind = 'fling' | 'partner' | 'fiance' | 'spouse' | 'ex' | 'exspouse';
export type SocialKind = 'friend' | 'bestfriend' | 'enemy' | 'acquaintance';

export interface Relation {
  closeness: number; // 0..100
  romance?: RomanceKind;
  social?: SocialKind;
  /** Romance only: aware the player has other partners. */
  knows?: boolean;
  /** Romance only: has agreed to a non-exclusive relationship. */
  accepts?: boolean;
  metYear: number;
  /** Where the player met this person, for flavor. */
  context?: string;
  /** Lives in the same household as the player. */
  household?: boolean;
}

export interface Enrollment {
  programId: string;
  yearsLeft: number;
  grades: number; // 0..100
  studiedThisYear?: number;
}

export interface EducationState {
  enrolled: Enrollment | null;
  /** Part-time online certification taken alongside work/school. */
  online: Enrollment | null;
  completed: string[];
  dropout?: string;
  studentLoans: number;
}

export interface JobState {
  jobId: string;
  level: number;
  performance: number; // 0..100
  yearsInRole: number;
  salary: number;
  yearsTotal: number;
}

export interface LuxuryState {
  pathId: string;
  variant: string;
  rank: number;
  xp: number;
  rep: number; // reputation 0..100
  heat: number; // law-enforcement / enemy attention 0..100
  yearsActive: number;
  data: Record<string, number>;
  name?: string; // business name, ring name, gang name...
}

export interface Asset {
  id: string;
  kind: 'house' | 'car' | 'item';
  name: string;
  value: number;
  purchasePrice: number;
  upkeep: number; // per year
  condition: number; // 0..100
  boughtYear: number;
  /** Remaining mortgage / loan balance. */
  loan?: number;
}

export interface Pet {
  id: string;
  name: string;
  species: string;
  birthYear: number;
  lifespan: number;
  closeness: number;
  alive: boolean;
}

export interface Illness {
  id: string;
  name: string;
  severity: number; // health lost per year untreated
  chronic: boolean;
  diagnosedYear: number;
}

export interface PrisonState {
  yearsLeft: number;
  totalSentence: number;
  crime: string;
  behavior: number; // 0..100, affects parole
  gang?: boolean;
  escapedAttempts: number;
}

export interface CrimeState {
  record: { year: number; crime: string; sentence: number }[];
  prison: PrisonState | null;
  notoriety: number;
  fugitive?: boolean;
}

export interface FameState {
  fame: number; // 0..100
  followers: number;
  hasAccount: boolean;
  verified: boolean;
  postsThisYear: number;
}

export interface Pregnancy {
  partnerId: string;
  dueYear: number;
}

export interface PromptChoice {
  label: string;
}

/** A pending interactive event. Resolved by id through the prompt registry. */
export interface PendingPrompt {
  key: string;
  eventId: string;
  title: string;
  body: string;
  choices: PromptChoice[];
  ctx: Record<string, unknown>;
}

export interface YearEntry {
  year: number;
  age: number;
  lines: string[];
}

export interface GameState {
  version: 1;
  year: number;
  playerId: string;
  generation: number;
  people: Record<string, Person>;
  relations: Record<string, Relation>;
  money: number;
  education: EducationState;
  job: JobState | null;
  retired: boolean;
  pension: number;
  luxury: LuxuryState | null;
  assets: Asset[];
  pets: Pet[];
  hobbies: Record<string, number>;
  illnesses: Illness[];
  crime: CrimeState;
  fame: FameState;
  karma: number;
  livesWithFamily: boolean;
  pregnancies: Pregnancy[];
  log: YearEntry[];
  pending: PendingPrompt[];
  /** Per-year action counters (reset on age up) used for diminishing returns. */
  yearFlags: Record<string, number>;
  /** Last year each random event fired, for cooldowns. */
  eventHistory: Record<string, number>;
  alive: boolean;
  /** Set when something kills the player outright (otherwise cause is inferred). */
  deathCause?: string;
  /** Lineage history: past player characters. */
  lineage: { id: string; name: string; born: number; died: number; netWorth: number }[];
}
