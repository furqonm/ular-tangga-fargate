import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, LADDERS, SNAKES } from './data/board';
import { QUESTIONS } from './questions';
import { rollDie, shuffle, walk } from './rules';

describe('walk', () => {
  it('goes tile by tile', () => expect(walk(4, 3)).toEqual({ steps: [5, 6, 7], jump: null, end: 7 }));
  it('climbs a ladder', () => expect(walk(1, 2)).toEqual({ steps: [2, 3], jump: 'ladder', end: 14 }));
  it('slides down a snake', () => expect(walk(10, 2)).toEqual({ steps: [11, 12], jump: 'snake', end: 5 }));
  it('does not climb a ladder it only passes', () => expect(walk(2, 3).end).toBe(5));
  it('stops at the finish', () => expect(walk(34, 6)).toEqual({ steps: [35, 36], jump: null, end: BOARD_SIZE }));
  it('stays where it is at the finish', () => expect(walk(BOARD_SIZE, 4)).toEqual({ steps: [], jump: null, end: BOARD_SIZE }));
});

describe('board', () => {
  it('has ladders that go up and snakes that go down', () => {
    for (const [from, to] of Object.entries(LADDERS)) expect(to).toBeGreaterThan(Number(from));
    for (const [from, to] of Object.entries(SNAKES)) expect(to).toBeLessThan(Number(from));
  });
  it('never ends a jump on another jump', () => {
    for (const to of [...Object.values(LADDERS), ...Object.values(SNAKES)]) expect(LADDERS[to] ?? SNAKES[to]).toBeUndefined();
  });
});

describe('die', () => {
  it('gives 1 to 6', () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.9999)).toBe(6);
  });
});

describe('questions', () => {
  it('have four different options', () => {
    for (const q of QUESTIONS) expect(new Set(q.options).size, q.text).toBe(4);
  });
  it('keep every option when shuffled', () => expect(shuffle(QUESTIONS[0].options).sort()).toEqual([...QUESTIONS[0].options].sort()));
});
