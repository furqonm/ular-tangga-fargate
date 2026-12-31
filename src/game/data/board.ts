import type { BoardEvent } from '../types';

export const BOARD_COLS = 6;
export const BOARD_ROWS = 6;
export const BOARD_SIZE = BOARD_COLS * BOARD_ROWS; // 36

/**
 * Rata-rata dadu 1-6 = 3.5 langkah.
 * 10 jawaban benar x 3.5 = 35 langkah -> petak 1 ke petak 36 (FINISH).
 * Ular & tangga membuat perjalanan jauh lebih seru dan tidak mudah!
 */
export const LADDERS: Record<number, number> = {
  3: 14,
  10: 31,
  16: 27,
  22: 33,
};

export const SNAKES: Record<number, number> = {
  12: 5,
  20: 9,
  26: 15,
  32: 18,
  35: 24,
};

export function getBoardEvent(tile: number): BoardEvent | null {
  if (LADDERS[tile] !== undefined) {
    return { from: tile, to: LADDERS[tile], type: 'ladder' };
  }
  if (SNAKES[tile] !== undefined) {
    return { from: tile, to: SNAKES[tile], type: 'snake' };
  }
  return null;
}

/**
 * Menghitung posisi pusat (x, y) dalam koordinat SVG 0..600 untuk sebuah nomor petak (1..36).
 */
export function getTileCenter(tile: number, cellSize = 100): { x: number; y: number } {
  const clamped = Math.max(1, Math.min(BOARD_SIZE, tile));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / BOARD_COLS);
  const colInRow = zeroBased % BOARD_COLS;
  const col = rowFromBottom % 2 === 0 ? colInRow : BOARD_COLS - 1 - colInRow;
  const rowFromTop = BOARD_ROWS - 1 - rowFromBottom;

  return {
    x: col * cellSize + cellSize / 2,
    y: rowFromTop * cellSize + cellSize / 2,
  };
}

