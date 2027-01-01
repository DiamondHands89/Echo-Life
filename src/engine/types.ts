// Core data model for Echo Life. Everything in GameState is plain JSON so the
// whole game can be saved to device storage and restored.

import type { Appearance } from './appearance';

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
  /** Religion id (see identity.ts); undefined = none. */
  religion?: string;
  /** 0..100 — how strongly they hold traditional/religious views. */
  devout?: number;
  /** Country id where this person lives. */
  country?: string;
  /** What they look like (drawn by Diamond Engine); inherited from their parents. */
  look?: Appearance;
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
  /** Spouses only: false for a ceremony that isn't legally recognized. */
  legal?: boolean;
  /** Spouses/fiancés only: a prenuptial agreement protects your money. */
  prenup?: boolean;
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
  /** Houses only: rented out to tenants. */
  rented?: boolean;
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
  twins?: boolean;
  method?: 'natural' | 'ivf' | 'surrogate';
}

export type Sexuality = 'straight' | 'gay' | 'bisexual' | 'pansexual' | 'asexual';

export interface PoliticsState {
  party?: string;
  activism: number; // 0..100
  office?: { id: string; termLeft: number; terms: number; approval: number };
  campaign?: { officeId: string; support: number; funds: number };
  highestOffice?: string;
}

export interface MilitaryState {
  branch: string;
  rank: number;
  officer: boolean;
  years: number;
  deployments: number;
  medals: string[];
  conscript?: boolean;
}

export interface RoyalState {
  house: string;
  monarchId: string;
  country: string;
  approval: number;
}

export interface WillState {
  mode: 'default' | 'children' | 'single' | 'spousesChildren';
  beneficiaryId?: string;
  charityPct: number;
  writtenYear: number;
}

export type RosterRole = 'classmate' | 'teacher' | 'principal' | 'professor' | 'instructor' | 'coworker' | 'manager' | 'executive';

export interface Roster {
  /** What the roster belongs to (program or job id); regenerated when it changes. */
  key: string;
  members: { id: string; role: RosterRole; subject?: string }[];
}

export interface Holding {
  shares: number;
  cost: number;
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
  lineage: { id: string; name: string; born: number; died: number; netWorth: number; ribbon?: string }[];

  // ---- World & identity
  country: string;
  /** State/province/region within the country (real countries). */
  region?: string;
  city?: string;
  /** The country your family lives in. */
  homeCountry: string;
  countriesLived: string[];
  sexuality: Sexuality;
  /** Has come out to family (non-straight players). */
  out: boolean;
  religion?: string;

  // ---- Systems added in v2
  politics: PoliticsState;
  military: MilitaryState | null;
  royal: RoyalState | null;
  market: Record<string, number>;
  marketChange: Record<string, number>;
  portfolio: Record<string, Holding>;
  will: WillState | null;
  /** Substance id -> dependence 0..100. */
  addictions: Record<string, number>;
  /** Challenge chosen at the start of this life, if any. */
  challenge?: string;
  challengeDone?: boolean;
  /** Ribbon awarded at death. */
  ribbon?: string;
  /** Delayed consequences of past choices, resolved when their year comes. */
  consequences?: { year: number; id: string; ctx: Record<string, unknown> }[];
  /** People at your school and workplace. */
  school?: Roster;
  work?: Roster;
  /** Quick revives used this life (gems / rewarded ads). */
  revives: number;
  adRevives: number;
  /** Running records used for ribbons and challenges. */
  milestones: Record<string, number>;
}
