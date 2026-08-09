import { describe, expect, it } from "vitest";

import {
  RHYTHM_CLIENT_CONFIG,
  RHYTHM_FRUITS,
  advanceRhythmDifficulty,
  rhythmPattern,
  rhythmTransitionLeadInBeats,
  type RhythmDifficultyState,
} from "../src/prototype/rhythm-engine";

describe("fruit rhythm rules", () => {
  it("pins the eight authoritative four/eight-beat patterns", () => {
    expect(RHYTHM_FRUITS.map((fruit) => fruit.label)).toEqual([
      "딸기",
      "당근",
      "수박",
      "참외",
      "메론",
    ]);
    expect(rhythmPattern(1)).toEqual([null, null, null, "STRAWBERRY"]);
    expect(rhythmPattern(4)).toEqual([
      "STRAWBERRY",
      "CARROT",
      "WATERMELON",
      "KOREAN_MELON",
    ]);
    expect(rhythmPattern(8)).toEqual([
      "STRAWBERRY",
      "CARROT",
      "WATERMELON",
      "KOREAN_MELON",
      "MELON",
      "STRAWBERRY",
      "CARROT",
      "WATERMELON",
    ]);
    expect(() => rhythmPattern(0)).toThrow("RHYTHM_LEVEL_INVALID");
    expect(() => rhythmPattern(9)).toThrow("RHYTHM_LEVEL_INVALID");
  });

  it("moves 1 through 8 and back to 1 before raising BPM", () => {
    let state: RhythmDifficultyState = { level: 1, direction: "UP", bpm: 100 };
    const levels = [state.level];
    for (let index = 0; index < 14; index += 1) {
      state = advanceRhythmDifficulty(state);
      levels.push(state.level);
    }
    expect(levels).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(state).toEqual({ level: 1, direction: "DOWN", bpm: 100 });
    expect(advanceRhythmDifficulty(state)).toEqual({ level: 2, direction: "UP", bpm: 110 });
  });

  it("adds one transition beat before patterns that start with an immediate fruit", () => {
    expect(rhythmTransitionLeadInBeats(3)).toBe(0);
    expect(rhythmTransitionLeadInBeats(4)).toBe(1);
    expect(rhythmTransitionLeadInBeats(8)).toBe(1);
  });

  it("caps speed at 130 BPM", () => {
    expect(advanceRhythmDifficulty({ level: 1, direction: "DOWN", bpm: 130 }))
      .toEqual({ level: 2, direction: "UP", bpm: 130 });
    expect(RHYTHM_CLIENT_CONFIG).toMatchObject({
      countInBeats: 4,
      preparationBeats: 0,
      judgmentWindowMs: 330,
      perfectWindowMs: 150,
      restBoundaryGraceMs: 50,
    });
  });
});
