// Mini-games: every effort-based activity, sport and skill has a short game.
// The UI plays it and reports a score from 0 to 1; the engine turns that
// score into a multiplier on the boost the player gets.

import { clamp } from './core';
import { int, pick, random, shuffle } from './rng';

export type MiniGameType = 'timing' | 'mash' | 'sequence' | 'reaction' | 'quiz' | 'breath' | 'target' | 'color';
export type QuizBank = 'math' | 'trivia' | 'spelling' | 'chess' | 'code' | 'plants' | 'sorting';

export interface MiniGameSpec {
  type: MiniGameType;
  title: string;
  emoji: string;
  instructions: string;
  /** Pads for 'sequence' games (notes, chords, dance arrows...). */
  pads?: string[];
  bank?: QuizBank;
  /** Tap target for 'mash' / 'target' games. */
  target?: number;
}

/** Score 0..1 -> boost multiplier (0.3x for a poor run, 1.5x for a perfect one). */
export function perfMult(score: number | undefined): number {
  return 0.3 + 1.2 * clamp(score ?? 0.6, 0, 1);
}

export function perfLabel(score: number): string {
  if (score >= 0.9) return 'Perfect!';
  if (score >= 0.7) return 'Great!';
  if (score >= 0.45) return 'Good';
  if (score >= 0.2) return 'Rough';
  return 'Ouch';
}

const ARROWS = ['⬅️', '⬆️', '⬇️', '➡️'];

const S = (type: MiniGameType, title: string, emoji: string, instructions: string, extra: Partial<MiniGameSpec> = {}): MiniGameSpec => ({ type, title, emoji, instructions, ...extra });

const GAMES: Record<string, MiniGameSpec> = {
  // Activities
  'activity:gym': S('timing', 'Lift!', '🏋️', 'Tap LIFT when the marker is in the green zone. Three reps.'),
  'activity:run': S('mash', 'Sprint', '🏃', 'Tap as fast as you can for 5 seconds.', { target: 32 }),
  'activity:meditate': S('breath', 'Breathe', '🧘', 'Hold to breathe in as the circle grows. Let go when it is full. Three breaths.'),
  'activity:library': S('quiz', 'Library Trivia', '📖', 'Answer five questions.', { bank: 'trivia' }),
  'activity:nightclub': S('sequence', 'Dance Floor', '🪩', 'Watch the moves, then repeat them.', { pads: ARROWS }),
  'activity:volunteer': S('quiz', 'Sort the Donations', '🤲', 'Put each donation in the right place.', { bank: 'sorting' }),
  'activity:worship': S('breath', 'Quiet Reflection', '🕊️', 'Hold to breathe in, let go when the circle is full.'),
  'activity:therapy': S('breath', 'Grounding Breaths', '🛋️', 'Hold to breathe in, let go when the circle is full.'),
  // School
  'study': S('quiz', 'Study Session', '📚', 'Solve five problems quickly.', { bank: 'math' }),
  // Hobbies & sports
  'hobby:guitar': S('sequence', 'Chord Practice', '🎸', 'Play the chord progression back.', { pads: ['G', 'C', 'D', 'Em'] }),
  'hobby:piano': S('sequence', 'Scales', '🎹', 'Play the notes back in order.', { pads: ['C', 'E', 'G', 'B'] }),
  'hobby:singing': S('sequence', 'Vocal Warm-up', '🎤', 'Sing the notes back.', { pads: ['Do', 'Mi', 'Sol', 'Ti'] }),
  'hobby:painting': S('color', 'Mix the Color', '🎨', 'Pick the swatch that matches the target color.'),
  'hobby:writing': S('quiz', 'Editor’s Desk', '✍️', 'Pick the correctly spelled word.', { bank: 'spelling' }),
  'hobby:chess': S('quiz', 'Chess Drills', '♟️', 'Answer five chess questions.', { bank: 'chess' }),
  'hobby:coding': S('quiz', 'Debug This', '💻', 'What does each line of code evaluate to?', { bank: 'code' }),
  'hobby:photography': S('target', 'Catch the Shot', '📷', 'Tap the subject every time it appears.', { target: 8 }),
  'hobby:dance': S('sequence', 'Choreography', '💃', 'Watch the moves, then repeat them.', { pads: ARROWS }),
  'hobby:cooking': S('timing', 'Perfect Flip', '🍳', 'Flip when the marker hits the golden zone.'),
  'hobby:basketball': S('timing', 'Free Throws', '🏀', 'Release the shot in the green zone.'),
  'hobby:soccer': S('target', 'Penalty Kicks', '⚽', 'Tap the open corner of the goal before the keeper covers it.', { target: 8 }),
  'hobby:football': S('reaction', 'Catch Drills', '🏈', 'Tap the moment the ball arrives. Not before!'),
  'hobby:baseball': S('timing', 'Batting Cage', '⚾', 'Swing when the pitch is in the zone.'),
  'hobby:tennis': S('reaction', 'Return of Serve', '🎾', 'Tap to return as soon as the serve comes.'),
  'hobby:hockey': S('target', 'Slap Shots', '🏒', 'Tap the open net as it moves.', { target: 8 }),
  'hobby:swimming': S('mash', 'Laps', '🏊', 'Tap fast to swim a lap in 5 seconds.', { target: 30 }),
  'hobby:boxing': S('reaction', 'Counterpunch', '🥊', 'Punch the moment you see an opening.'),
  'hobby:martialarts': S('sequence', 'Kata', '🥋', 'Repeat the combination.', { pads: ['Jab', 'Kick', 'Block', 'Sweep'] }),
  'hobby:gardening': S('quiz', 'Garden Know-how', '🌱', 'Answer five gardening questions.', { bank: 'plants' }),
  // Careers
  'career:fighter': S('reaction', 'Sparring', '🥊', 'Strike the moment you see an opening.'),
};

/** The mini-game for an action, e.g. gameFor('hobby:guitar'). */
export function gameFor(key: string): MiniGameSpec | undefined {
  return GAMES[key];
}

// ----------------------------------------------------------------- quizzes

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
}

type Fixed = [q: string, right: string, ...wrong: string[]];

const TRIVIA: Fixed[] = [
  ['Largest planet in the solar system?', 'Jupiter', 'Saturn', 'Neptune', 'Earth'],
  ['How many continents are there?', '7', '5', '6', '8'],
  ['Chemical symbol for gold?', 'Au', 'Ag', 'Gd', 'Go'],
  ['Who wrote "Romeo and Juliet"?', 'Shakespeare', 'Dickens', 'Austen', 'Homer'],
  ['Fastest land animal?', 'Cheetah', 'Lion', 'Horse', 'Gazelle'],
  ['How many bones in the adult human body?', '206', '180', '250', '312'],
  ['Freezing point of water in °C?', '0', '32', '-10', '100'],
  ['Largest ocean?', 'Pacific', 'Atlantic', 'Indian', 'Arctic'],
  ['Which gas do plants absorb?', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'],
  ['How many sides does a hexagon have?', '6', '5', '7', '8'],
  ['Hardest natural substance?', 'Diamond', 'Quartz', 'Granite', 'Iron'],
  ['Longest river in Africa?', 'Nile', 'Congo', 'Niger', 'Zambezi'],
  ['Who painted the Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Van Gogh'],
  ['Smallest prime number?', '2', '1', '3', '0'],
  ['What do bees make?', 'Honey', 'Silk', 'Wax only', 'Milk'],
  ['How many minutes are in a day?', '1,440', '1,200', '2,400', '960'],
];

const SPELLING: [right: string, ...wrong: string[]][] = [
  ['necessary', 'neccessary', 'necesary', 'neccesary'],
  ['separate', 'seperate', 'separat', 'seperete'],
  ['definitely', 'definately', 'definitly', 'defanitely'],
  ['accommodate', 'acommodate', 'accomodate', 'acomodate'],
  ['embarrass', 'embarass', 'embarras', 'embaras'],
  ['occurrence', 'occurence', 'ocurrence', 'occurrance'],
  ['rhythm', 'rythm', 'rhythem', 'rythym'],
  ['conscience', 'concience', 'conscence', 'consciense'],
  ['restaurant', 'restaraunt', 'resturant', 'restarant'],
  ['privilege', 'priviledge', 'privelege', 'privilage'],
  ['millennium', 'millenium', 'milennium', 'millenneum'],
  ['questionnaire', 'questionaire', 'questionnare', 'questionair'],
];

const CHESS: Fixed[] = [
  ['Which piece moves in an L shape?', 'Knight', 'Bishop', 'Rook', 'Queen'],
  ['Which piece can never leave its starting color?', 'Bishop', 'Knight', 'Rook', 'King'],
  ['How many squares are on a chessboard?', '64', '81', '100', '48'],
  ['What is it called when the king is attacked and cannot escape?', 'Checkmate', 'Stalemate', 'Check', 'Castling'],
  ['Which move lets the king and a rook move at once?', 'Castling', 'En passant', 'Promotion', 'Fork'],
  ['What can a pawn become on the last rank?', 'Any piece but a king', 'Only a queen', 'A king', 'Nothing'],
  ['Who moves first?', 'White', 'Black', 'Coin toss', 'Youngest player'],
  ['A position where the side to move has no legal moves but is not in check?', 'Stalemate', 'Checkmate', 'Zugzwang', 'Draw offer'],
  ['Roughly how many points is a rook worth?', '5', '3', '9', '1'],
  ['Attacking two pieces at once is called a…', 'Fork', 'Pin', 'Skewer', 'Gambit'],
];

const PLANTS: Fixed[] = [
  ['What do most plants need to make food?', 'Sunlight', 'Moonlight', 'Darkness', 'Salt'],
  ['Overwatering often causes…', 'Root rot', 'Faster growth', 'More flowers', 'Nothing'],
  ['Which is a succulent?', 'Aloe vera', 'Fern', 'Moss', 'Ivy'],
  ['Best time to water a garden on a hot day?', 'Early morning', 'Noon', 'Mid-afternoon', 'Never'],
  ['Compost adds what to soil?', 'Nutrients', 'Plastic', 'Sand', 'Salt'],
  ['Bees help plants by…', 'Pollinating', 'Eating leaves', 'Digging', 'Shading'],
  ['Tomatoes are botanically a…', 'Fruit', 'Vegetable', 'Herb', 'Root'],
  ['Mulch mainly helps keep soil…', 'Moist', 'Dry', 'Frozen', 'Bright'],
];

const DONATIONS: [item: string, bin: string][] = [
  ['Canned beans', 'Food bank'], ['Rice bags', 'Food bank'], ['Peanut butter', 'Food bank'],
  ['Winter coat', 'Clothing drive'], ['Wool socks', 'Clothing drive'], ['Kids’ sneakers', 'Clothing drive'],
  ['Paperback novels', 'Library'], ['Picture books', 'Library'], ['Encyclopedias', 'Library'],
  ['Crayons', 'School supplies'], ['Notebooks', 'School supplies'], ['Backpack', 'School supplies'],
];
const BINS = ['Food bank', 'Clothing drive', 'Library', 'School supplies'];

function mcq(q: string, right: string, wrong: string[]): QuizQuestion {
  const options = shuffle([right, ...wrong.slice(0, 3)]);
  return { q, options, answer: options.indexOf(right) };
}

function numberOptions(answer: number): string[] {
  const set = new Set<number>([answer]);
  while (set.size < 4) set.add(answer + pick([-10, -3, -2, -1, 1, 2, 3, 5, 10]) * (random() < 0.5 ? 1 : 2));
  return [...set].map(String);
}

function mathQ(): QuizQuestion {
  const a = int(2, 15);
  const b = int(2, 12);
  const op = pick(['+', '-', '×']);
  const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const opts = numberOptions(ans);
  return mcq(`${a} ${op} ${b} = ?`, String(ans), opts.filter((o) => o !== String(ans)));
}

function codeQ(): QuizQuestion {
  const forms: (() => [string, string | number])[] = [
    () => { const a = int(2, 9), b = int(2, 9), c = int(2, 5); return [`${a} + ${b} * ${c}`, a + b * c]; },
    () => { const a = int(10, 30), b = int(3, 7); return [`${a} % ${b}`, a % b]; },
    () => { const w = pick(['cat', 'echo', 'family', 'life', 'code']); return [`"${w}".length`, w.length]; },
    () => { const n = int(2, 6); return [`[${Array.from({ length: n }, (_, i) => i + 1).join(', ')}].length`, n]; },
    () => { const a = int(2, 4), b = int(2, 4); return [`${a} ** ${b}`, a ** b]; },
    () => { const a = int(1, 20), b = int(1, 20); return [`Math.max(${a}, ${b})`, Math.max(a, b)]; },
  ];
  const [expr, ans] = pick(forms)();
  return mcq(expr, String(ans), numberOptions(Number(ans)).filter((o) => o !== String(ans)));
}

export function makeQuiz(bank: QuizBank, n = 5): QuizQuestion[] {
  switch (bank) {
    case 'math': return Array.from({ length: n }, mathQ);
    case 'code': return Array.from({ length: n }, codeQ);
    case 'spelling': return shuffle(SPELLING).slice(0, n).map(([right, ...wrong]) => mcq('Which is spelled correctly?', right, wrong));
    case 'sorting': return shuffle(DONATIONS).slice(0, n).map(([item, bin]) => mcq(`Where does this go: ${item}?`, bin, BINS.filter((b) => b !== bin)));
    case 'chess': return shuffle(CHESS).slice(0, n).map(([q, r, ...w]) => mcq(q, r, w));
    case 'plants': return shuffle(PLANTS).slice(0, n).map(([q, r, ...w]) => mcq(q, r, w));
    case 'trivia':
    default: return shuffle(TRIVIA).slice(0, n).map(([q, r, ...w]) => mcq(q, r, w));
  }
}

// ------------------------------------------------------------ color game

export interface ColorRound {
  target: string;
  options: string[];
  answer: number;
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;

/** Each round the decoys get closer to the target. */
export function makeColorRounds(n = 5): ColorRound[] {
  return Array.from({ length: n }, (_, i) => {
    const h = int(0, 359), s = int(45, 85), l = int(35, 65);
    const spread = 40 - i * 7;
    const target = hsl(h, s, l);
    const decoys = [hsl(h + spread, s, l), hsl(h - spread, s, l), hsl(h, s, l + (random() < 0.5 ? spread / 2 : -spread / 2))];
    const options = shuffle([target, ...decoys]);
    return { target, options, answer: options.indexOf(target) };
  });
}

// ------------------------------------------------------------ year limits

/** [yearFlag key, max uses] for each game-backed action (hobbies: 3/yr). */
const LIMITS: Record<string, [string, number]> = {
  'activity:gym': ['gym', 3],
  'activity:run': ['run', 3],
  'activity:meditate': ['meditate', 3],
  'activity:library': ['library', 3],
  'activity:therapy': ['therapy', 2],
  'activity:nightclub': ['club', 3],
  'activity:volunteer': ['volunteer', 2],
  'activity:worship': ['worship', 2],
  study: ['study', 3],
  'career:fighter': ['fight:train', 3],
};

/** True when the action is used up for the year, so the game can be skipped. */
export function gameExhausted(g: { yearFlags: Record<string, number> }, key: string): boolean {
  const lim: [string, number] | undefined = key.startsWith('hobby:') ? [key, 3] : LIMITS[key];
  return lim ? (g.yearFlags[lim[0]] ?? 0) >= lim[1] : false;
}
