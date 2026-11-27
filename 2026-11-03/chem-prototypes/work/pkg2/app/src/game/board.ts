import type { FormulaTarget, Level } from "./chemistry";

export const BOARD_SIZE = 7;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

export interface BoardTile {
  id: number;
  token: string;
}

export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextTileId = 1;
const makeTile = (token: string): BoardTile => ({ id: nextTileId++, token });
const randomToken = (palette: string[], random: () => number): string => palette[Math.floor(random() * palette.length)];

export function isOrthogonalPath(indices: number[]): boolean {
  const visited = new Set<number>();
  for (let i = 0; i < indices.length; i += 1) {
    const index = indices[i];
    if (visited.has(index)) return false;
    visited.add(index);
    if (i === 0) continue;
    const previous = indices[i - 1];
    const distance = Math.abs((index % BOARD_SIZE) - (previous % BOARD_SIZE))
      + Math.abs(Math.floor(index / BOARD_SIZE) - Math.floor(previous / BOARD_SIZE));
    if (distance !== 1) return false;
  }
  return true;
}

export function selectionMatches(board: BoardTile[], indices: number[], target: FormulaTarget): boolean {
  if (indices.length !== target.recipe.length || !isOrthogonalPath(indices)) return false;
  return indices.every((index, i) => board[index]?.token === target.recipe[i]);
}

export function findRecipeLine(board: BoardTile[], target: FormulaTarget): number[] | null {
  const length = target.recipe.length;
  if (length > BOARD_SIZE) return null;
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col <= BOARD_SIZE - length; col += 1) {
      const line = Array.from({ length }, (_, i) => row * BOARD_SIZE + col + i);
      if (selectionMatches(board, line, target)) return line;
    }
  }
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    for (let row = 0; row <= BOARD_SIZE - length; row += 1) {
      const line = Array.from({ length }, (_, i) => (row + i) * BOARD_SIZE + col);
      if (selectionMatches(board, line, target)) return line;
    }
  }
  return null;
}

/** Plant the current formula in the lower four rows so every generated board is solvable. */
export function ensureRecipe(board: BoardTile[], level: Level, target: FormulaTarget, random: () => number): BoardTile[] {
  if (findRecipeLine(board, target)) return board;
  const result = board.slice();
  const length = target.recipe.length;
  const row = 3 + Math.floor(random() * 4);
  const col = Math.floor(random() * (BOARD_SIZE - length + 1));
  for (let i = 0; i < length; i += 1) {
    result[row * BOARD_SIZE + col + i] = makeTile(target.recipe[i]);
  }
  // A tiny deterministic jitter prevents the palette from becoming visually repetitive.
  if (level.palette.length > 2) {
    const index = Math.floor(random() * 21);
    if (!Array.from({ length }, (_, i) => row * BOARD_SIZE + col + i).includes(index)) {
      result[index] = makeTile(randomToken(level.palette, random));
    }
  }
  return result;
}

export function createBoard(level: Level, target: FormulaTarget, seed: number): BoardTile[] {
  const random = mulberry32(seed);
  const board = Array.from({ length: CELL_COUNT }, () => makeTile(randomToken(level.palette, random)));
  return ensureRecipe(board, level, target, random);
}

export function resolveSelection(
  board: BoardTile[],
  selected: number[],
  level: Level,
  nextTarget: FormulaTarget | null,
  seed: number,
): BoardTile[] {
  const random = mulberry32(seed);
  const removed = new Set(selected);
  const result: BoardTile[] = [];
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const survivors: BoardTile[] = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      const index = row * BOARD_SIZE + col;
      if (!removed.has(index)) survivors.push(board[index]);
    }
    const missing = BOARD_SIZE - survivors.length;
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      if (row < missing) result[row * BOARD_SIZE + col] = makeTile(randomToken(level.palette, random));
      else result[row * BOARD_SIZE + col] = survivors[row - missing];
    }
  }
  return nextTarget ? ensureRecipe(result, level, nextTarget, random) : result;
}
