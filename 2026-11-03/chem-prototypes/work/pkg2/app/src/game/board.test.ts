import { describe, expect, it } from "vitest";
import { LEVELS, starFor } from "./chemistry";
import { createBoard, findRecipeLine, isOrthogonalPath, resolveSelection, selectionMatches } from "./board";

describe("30-level campaign data", () => {
  it("contains 30 unique final molecules with recipes within one seven-cell line", () => {
    expect(LEVELS).toHaveLength(30);
    const finalFormulas = LEVELS.map((level) => level.formulas.at(-1)?.formula);
    expect(new Set(finalFormulas).size).toBe(30);
    for (const level of LEVELS) {
      for (const formula of level.formulas) {
        expect(formula.recipe.length).toBeGreaterThan(0);
        expect(formula.recipe.length).toBeLessThanOrEqual(7);
        for (const token of formula.recipe) expect(level.palette).toContain(token);
      }
    }
  });

  it("generates a solvable board and preserves solvability after every synthesis", () => {
    for (const level of LEVELS) {
      let board = createBoard(level, level.formulas[0], level.id * 1009 + 17);
      for (let targetIndex = 0; targetIndex < level.formulas.length; targetIndex += 1) {
        const target = level.formulas[targetIndex];
        const line = findRecipeLine(board, target);
        expect(line, `level ${level.id}: ${target.formula}`).not.toBeNull();
        expect(selectionMatches(board, line!, target)).toBe(true);
        const nextTarget = level.formulas[targetIndex + 1] ?? null;
        board = resolveSelection(board, line!, level, nextTarget, level.id * 77 + targetIndex);
        expect(board).toHaveLength(49);
      }
    }
  });

  it("accepts turning orthogonal paths but rejects jumps, diagonals and repeated cells", () => {
    const board = Array.from({ length: 49 }, (_, id) => ({ id, token: "H" }));
    board[0].token = "C";
    board[1].token = "O";
    board[8].token = "O";
    const target = { formula: "CO₂", recipe: ["C", "O", "O"] };
    expect(selectionMatches(board, [0, 1, 8], target)).toBe(true);
    expect(isOrthogonalPath([0, 1, 8, 9, 2])).toBe(true);
    expect(isOrthogonalPath([0, 2])).toBe(false);
    expect(isOrthogonalPath([0, 8])).toBe(false);
    expect(isOrthogonalPath([0, 1, 0])).toBe(false);
  });

  it("uses formula-count-scaled ratings without a failure state", () => {
    expect(starFor(5, 3)).toBe(3);
    expect(starFor(6, 3)).toBe(2);
    expect(starFor(9, 3)).toBe(2);
    expect(starFor(100, 3)).toBe(1);
  });
});
