export type RhythmFruit =
  | "STRAWBERRY"
  | "CARROT"
  | "WATERMELON"
  | "KOREAN_MELON"
  | "MELON";

export interface RhythmDifficultyState {
  readonly level: number;
  readonly direction: "UP" | "DOWN";
  readonly bpm: number;
}

export const RHYTHM_FRUITS = [
  { id: "STRAWBERRY", label: "딸기", emoji: "🍓" },
  { id: "CARROT", label: "당근", emoji: "🥕" },
  { id: "WATERMELON", label: "수박", emoji: "🍉" },
  { id: "KOREAN_MELON", label: "참외", emoji: "🍋" },
  { id: "MELON", label: "메론", emoji: "🍈" },
] as const satisfies readonly {
  readonly id: RhythmFruit;
  readonly label: string;
  readonly emoji: string;
}[];

export const RHYTHM_PATTERNS = [
  [null, null, null, "STRAWBERRY"],
  [null, null, "STRAWBERRY", "CARROT"],
  [null, "STRAWBERRY", "CARROT", "WATERMELON"],
  ["STRAWBERRY", "CARROT", "WATERMELON", "KOREAN_MELON"],
  ["STRAWBERRY", "CARROT", "WATERMELON", "KOREAN_MELON", null, null, null, "MELON"],
  ["STRAWBERRY", "CARROT", "WATERMELON", "KOREAN_MELON", null, null, "MELON", "STRAWBERRY"],
  ["STRAWBERRY", "CARROT", "WATERMELON", "KOREAN_MELON", null, "MELON", "STRAWBERRY", "CARROT"],
  ["STRAWBERRY", "CARROT", "WATERMELON", "KOREAN_MELON", "MELON", "STRAWBERRY", "CARROT", "WATERMELON"],
] as const satisfies readonly (readonly (RhythmFruit | null)[])[];

export const RHYTHM_CLIENT_CONFIG = {
  baseBpm: 100,
  maximumBpm: 130,
  bpmStepAfterCycle: 10,
  countInBeats: 4,
  preparationBeats: 0,
  judgmentWindowMs: 330,
  perfectWindowMs: 150,
  restBoundaryGraceMs: 50,
  debounceMs: 120,
  fruits: RHYTHM_FRUITS,
  patterns: RHYTHM_PATTERNS,
} as const;

export function rhythmPattern(level: number): readonly (RhythmFruit | null)[] {
  if (!Number.isSafeInteger(level) || level < 1 || level > RHYTHM_PATTERNS.length) {
    throw new Error("RHYTHM_LEVEL_INVALID");
  }
  return RHYTHM_PATTERNS[level - 1]!;
}

export function rhythmTransitionLeadInBeats(level: number): number {
  return rhythmPattern(level)[0] === null ? 0 : 1;
}

export function advanceRhythmDifficulty(
  state: RhythmDifficultyState,
): RhythmDifficultyState {
  if (
    !Number.isSafeInteger(state.level) ||
    state.level < 1 ||
    state.level > 8 ||
    !Number.isSafeInteger(state.bpm) ||
    state.bpm < RHYTHM_CLIENT_CONFIG.baseBpm ||
    state.bpm > RHYTHM_CLIENT_CONFIG.maximumBpm
  ) {
    throw new Error("RHYTHM_DIFFICULTY_INVALID");
  }
  if (state.direction === "UP") {
    return state.level < 8
      ? { ...state, level: state.level + 1 }
      : { ...state, level: 7, direction: "DOWN" };
  }
  if (state.direction !== "DOWN") throw new Error("RHYTHM_DIRECTION_INVALID");
  if (state.level > 1) return { ...state, level: state.level - 1 };
  return {
    level: 2,
    direction: "UP",
    bpm: Math.min(
      RHYTHM_CLIENT_CONFIG.maximumBpm,
      state.bpm + RHYTHM_CLIENT_CONFIG.bpmStepAfterCycle,
    ),
  };
}
