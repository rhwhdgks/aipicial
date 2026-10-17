import type {
  PrototypeGameId,
  PrototypeResultView,
  PrototypeRoundOutcome,
} from "./contracts";

export const PROTOTYPE_RESULT_REVEAL_DELAY_MS = 3_000;
export const PROTOTYPE_RESULT_REVEAL_MAX_STEP_MS = 3_000;
// Retained for pre-change rooms with nine to twelve players. New admission is
// capped at eight, so their results always use the three-second cadence.
export const PROTOTYPE_RESULT_REVEAL_LARGE_ROOM_STEP_MS = 2_000;
export const PROTOTYPE_RESULT_REVEAL_LARGE_ROOM_THRESHOLD = 8;

export interface PrototypeResultRevealProjection {
  readonly results: readonly PrototypeResultView[];
  readonly stepMs: number;
  readonly totalCount: number;
  readonly complete: boolean;
}

export function prototypeRoundUsesSequentialReveal(
  gameId: PrototypeGameId | null,
  roundOutcome: PrototypeRoundOutcome | null,
): boolean {
  if ((gameId === "ACT" || gameId === "OBJ")) return roundOutcome === "SCORED";
  if (gameId === "COOK") return roundOutcome === "SCORED";
  if (gameId === "NAM" || gameId === "PIC") return roundOutcome === "SCORED";
  return gameId === "BAL" && (
    roundOutcome === "SCORED" ||
    roundOutcome === "BAL_A_WINS" ||
    roundOutcome === "BAL_B_WINS" ||
    roundOutcome === "BAL_TIE" ||
    roundOutcome === "BAL_UNANIMOUS"
  );
}

function isRevealRow(result: PrototypeResultView): boolean {
  // A dwell is reserved only for content a player actually submitted and can see.
  // ACT/BAL missing or safety-excluded rows still return in the complete summary;
  // COOK MISSING is itself a judged game result, so every COOK row is revealable.
  if (result.gameId === "COOK") return true;
  if (result.gameId === "NAM" || result.gameId === "PIC") return true;
  if (result.gameId === "OBJ") return result.submitted && !result.excluded;
  if (result.gameId !== "ACT" && result.gameId !== "BAL") return false;
  return result.total !== null && result.submitted !== false &&
    (result.gameId !== "ACT" || result.excluded !== true) &&
    (result.gameId !== "BAL" || result.choiceSubmitted !== false);
}

export function orderPrototypeResultRevealRows(
  gameId: PrototypeGameId,
  results: readonly PrototypeResultView[],
): readonly PrototypeResultView[] {
  if (gameId === "COOK") return [...results];
  if (gameId === "OBJ") return results.filter(isRevealRow);
  return results
    .filter(isRevealRow)
    .sort((left, right) => {
      const totalDifference = (left.gameId === "ACT" || left.gameId === "BAL" || left.gameId === "NAM" || left.gameId === "PIC"
        ? left.total
        : 0) - (right.gameId === "ACT" || right.gameId === "BAL" || right.gameId === "NAM" || right.gameId === "PIC" ? right.total : 0);
      if (totalDifference !== 0) return totalDifference;
      return left.participantId < right.participantId
        ? -1
        : left.participantId > right.participantId ? 1 : 0;
    });
}

function sanitizePrototypeResultRevealRow(
  result: PrototypeResultView,
): PrototypeResultView {
  if (result.gameId === "NAM" || result.gameId === "PIC") {
    return { ...result, stars: 0, competitionRank: null };
  }
  if (result.gameId === "OBJ") {
    return { ...result, stars: 0, photoAvailable: false };
  }
  if (result.gameId === "ACT") {
    return { ...result, stars: 0, competitionRank: null, photoAvailable: false };
  }
  if (result.gameId === "BAL") {
    return {
      ...result,
      stars: 0,
      competitionRank: null,
      isRepresentative: false,
    };
  }
  return result;
}

export function prototypeResultRevealStepMs(input: {
  readonly gameId: PrototypeGameId;
  readonly revealAtMs: number;
  readonly photoRevealDeadlineMs: number | null;
  readonly totalCount: number;
}): number {
  if (input.totalCount > PROTOTYPE_RESULT_REVEAL_LARGE_ROOM_THRESHOLD) {
    return PROTOTYPE_RESULT_REVEAL_LARGE_ROOM_STEP_MS;
  }
  return PROTOTYPE_RESULT_REVEAL_MAX_STEP_MS;
}

export function projectPrototypeResultsForReveal(input: {
  readonly gameId: PrototypeGameId;
  readonly results: readonly PrototypeResultView[];
  readonly revealAtMs: number;
  readonly photoRevealDeadlineMs: number | null;
  readonly serverNowMs: number;
}): PrototypeResultRevealProjection {
  const revealRows = orderPrototypeResultRevealRows(input.gameId, input.results);
  const stepMs = prototypeResultRevealStepMs({
    gameId: input.gameId,
    revealAtMs: input.revealAtMs,
    photoRevealDeadlineMs: input.photoRevealDeadlineMs,
    totalCount: revealRows.length,
  });
  if (input.serverNowMs < input.revealAtMs) {
    return { results: [], stepMs, totalCount: revealRows.length, complete: false };
  }
  const elapsedMs = input.serverNowMs - input.revealAtMs;
  if (revealRows.length === 0 || elapsedMs >= stepMs * revealRows.length) {
    return {
      results: [...input.results],
      stepMs,
      totalCount: revealRows.length,
      complete: true,
    };
  }
  const visibleCount = Math.floor(elapsedMs / stepMs) + 1;
  return {
    results: revealRows.slice(0, visibleCount).map(sanitizePrototypeResultRevealRow),
    stepMs,
    totalCount: revealRows.length,
    complete: false,
  };
}
