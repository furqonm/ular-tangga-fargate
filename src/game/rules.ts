import { BOARD_SIZE, getBoardEvent } from './data/board';

/** The tiles a pin visits for one die, one by one; the last one is after a ladder or a snake, if there is one */
export function walk(position: number, die: number): { steps: number[]; jump: 'ladder' | 'snake' | null; end: number } {
  const steps: number[] = [];
  for (let tile = position + 1; tile <= Math.min(BOARD_SIZE, position + die); tile++) steps.push(tile);
  const landed = steps.at(-1) ?? position;
  const event = steps.length ? getBoardEvent(landed) : null;
  return { steps, jump: event?.type ?? null, end: event?.to ?? landed };
}

/** 1..6; random gives 0 <= n < 1 */
export const rollDie = (random: () => number = Math.random): number => Math.floor(random() * 6) + 1;

/** A new list in random order (Fisher-Yates) */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
