// Interactive events ("prompts") are stored in GameState as data so they
// survive a save/restore. Their behavior lives here in a registry keyed by id.

import type { GameState, PendingPrompt } from './types';
import { uid } from './rng';

export type Ctx = Record<string, unknown>;

export interface PromptHandler {
  id: string;
  resolve: (g: GameState, choice: number, ctx: Ctx) => void;
}

const handlers = new Map<string, PromptHandler>();

export function defineHandler(id: string, resolve: PromptHandler['resolve']): string {
  handlers.set(id, { id, resolve });
  return id;
}

export function ask(
  g: GameState,
  eventId: string,
  title: string,
  body: string,
  choices: string[],
  ctx: Ctx = {},
): void {
  if (!handlers.has(eventId)) throw new Error(`Unknown prompt handler: ${eventId}`);
  const p: PendingPrompt = {
    key: uid('q'),
    eventId,
    title,
    body,
    choices: choices.map((label) => ({ label })),
    ctx,
  };
  g.pending.push(p);
}

/** Show an informational popup with a single OK button. */
export function notice(g: GameState, title: string, body: string): void {
  ask(g, 'notice', title, body, ['OK']);
}
defineHandler('notice', () => {});

export function resolvePrompt(g: GameState, key: string, choice: number): void {
  const idx = g.pending.findIndex((p) => p.key === key);
  if (idx < 0) return;
  const [p] = g.pending.splice(idx, 1);
  const h = handlers.get(p.eventId);
  h?.resolve(g, choice, p.ctx);
}
