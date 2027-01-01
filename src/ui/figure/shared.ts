import type { Portrait } from '../../engine';

export interface FigureProps {
  /** One person, or a row of them (a family portrait). */
  people: Portrait[];
  height?: number;
  /** Slowly turn a single figure. */
  spin?: boolean;
  background: string;
}

/** Where the Diamond Engine viewer is served (public/figure). Native builds load the published copy. */
export const HOSTED_FIGURE_URL = 'https://diamondhands89.github.io/Echo-Life/figure/index.html';

export function figureMessage(p: FigureProps) {
  return { source: 'echo-life', people: p.people, bg: p.background, spin: p.spin !== false };
}
