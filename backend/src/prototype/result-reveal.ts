import type {
  PrototypeGameId,
  PrototypeResultView,
  PrototypeRoundOutcome,
} from "./contracts";
import { PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS } from "./game-config";

export const PROTOTYPE_RESULT_REVEAL_DELAY_MS = 3_000;
export const PROTOTYPE_RESULT_REVEAL_MAX_STEP_MS = 3_000;

export interface PrototypeResultRevealProjection {
  readonly results: readonly PrototypeResultView[];
  readonly stepMs: number;
  readonly totalCount: number;
  readonly batchSize: number;
  readonly nextAtMs: number | null;
  readonly complete: boolean;
}

// Use the same schedule for the response projection and the photo expiry alarm.
// Only submitted, eligible rows count. The first and last always have a solo turn.
export function prototypeRevealBatchSizes(gameId: PrototypeGameId, totalCount: number): number[] {
  if (gameId !== "ACT" || totalCount < 5) return Array<number>(totalCount).fill(1);
  const middle = totalCount - 2;
  const sizes = [1, ...Array<number>(Math.floor(middle / 2)).fill(2)];
  if (middle % 2 !== 0) sizes.push(1);
  return [...sizes, 1];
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
  const totalCount = revealRows.length;
  const shared = { stepMs, totalCount };
  if (input.serverNowMs < input.revealAtMs) {
    return { ...shared, results: [], batchSize: 0, nextAtMs: input.revealAtMs, complete: false };
  }
  // A round judged by a previous Worker still has its original photo deadline.
  // Keep its one-at-a-time schedule so photos cannot open before the agreed window.
  const olderSchedule = input.gameId === "ACT" && input.photoRevealDeadlineMs ===
    input.revealAtMs + totalCount * stepMs + PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS;
  const batches = olderSchedule ? Array<number>(totalCount).fill(1) :
    prototypeRevealBatchSizes(input.gameId, totalCount);
  const step = Math.floor((input.serverNowMs - input.revealAtMs) / stepMs);
  if (step >= batches.length) {
    return {
      ...shared,
      results: [...input.results],
      batchSize: 0,
      nextAtMs: null,
      complete: true,
    };
  }
  const visibleCount = batches.slice(0, step + 1).reduce((sum, size) => sum + size, 0);
  return {
    ...shared,
    results: revealRows.slice(0, visibleCount).map(sanitizePrototypeResultRevealRow),
    batchSize: batches[step]!,
    nextAtMs: input.revealAtMs + (step + 1) * stepMs,
    complete: false,
  };
}
