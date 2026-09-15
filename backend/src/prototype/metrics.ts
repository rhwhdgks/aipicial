function nonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + nonNegative(value), 0) / values.length;
}

/** The subset of a result row the round score summary reads. */
export interface PrototypeRoundScoreRow {
  readonly total?: number;
  readonly submitted?: boolean;
  readonly excluded?: boolean;
  readonly choiceSubmitted?: boolean;
}

export interface PrototypeRoundScoreSummary {
  readonly average: number;
  readonly minimum: number;
  readonly maximum: number;
  /** Rows the three values were computed from; 0 for pass/fail games and void rounds. */
  readonly count: number;
}

/**
 * Summarises the scored totals of a round for the v1 ROUND_COMPLETED and
 * JUDGE_FINISHED events. Callers must pass every result row, not the rows a
 * sequential reveal has shown so far, or the round reads as unscored.
 */
export function prototypeRoundScoreSummary(
  rows: readonly PrototypeRoundScoreRow[],
): PrototypeRoundScoreSummary {
  const totals = rows
    .filter((row) =>
      row.submitted !== false && row.excluded !== true && row.choiceSubmitted !== false
    )
    .map((row) => row.total)
    .filter((total): total is number => typeof total === "number" && Number.isFinite(total));
  if (totals.length === 0) return { average: 0, minimum: 0, maximum: 0, count: 0 };
  return {
    average: average(totals),
    minimum: nonNegative(Math.min(...totals)),
    maximum: nonNegative(Math.max(...totals)),
    count: totals.length,
  };
}

export interface PrototypeActJudgeTimingMetricInput {
  readonly gameId?: "ACT" | "OBJ";
  readonly roundNumber: number;
  readonly cardId: string;
  readonly judgeMode: string;
  readonly roundOutcome: string;
  readonly photoCount: number;
  readonly totalServerMs: number;
  readonly aiReservationMs: number;
  readonly r2ReadMs: number;
  readonly geminiWallMs: number | null;
  readonly geminiRequestMs: readonly number[];
  readonly resultCommitMs: number;
  readonly postCommitMs: number;
  readonly aiLimitReached: boolean;
  readonly photoPipelineFailed: boolean;
}

export type PrototypeActPhotoFailureKind =
  | "AI_LIMIT"
  | "R2_MISSING"
  | "R2_READ"
  | "R2_INVALID"
  | "GEMINI_CONFIG"
  | "GEMINI_NETWORK"
  | "GEMINI_RATE_LIMIT"
  | "GEMINI_PROVIDER"
  | "GEMINI_RESPONSE"
  | "SAFETY_BLOCK";

export interface PrototypeActPhotoFailureMetricInput {
  readonly gameId?: "ACT" | "OBJ";
  readonly roundNumber: number;
  readonly cardId: string;
  readonly judgeMode: string;
  readonly roundOutcome: string;
  readonly failureKind: PrototypeActPhotoFailureKind;
  readonly count: number;
}

export type PrototypeActGeminiAttemptOutcome =
  | "OK"
  | "TIMEOUT_BEFORE_HEADERS"
  | "TIMEOUT_DURING_BODY"
  | "CANCELLED_HEDGE_LOSER"
  | "NETWORK_BEFORE_HEADERS"
  | "HTTP_4XX"
  | "HTTP_5XX"
  | "HTTP_OTHER"
  | "BODY_READ"
  | "RESPONSE_PARSE"
  | "RESPONSE_VALIDATION"
  | "SAFETY_BLOCK"
  | "SCORE_PARSE";

export type PrototypeActGeminiHttpStatusClass = "2xx" | "4xx" | "5xx" | "other" | "none";

export interface PrototypeActGeminiAttemptTimingMetricInput {
  readonly gameId?: "ACT" | "OBJ";
  readonly outcome: PrototypeActGeminiAttemptOutcome;
  readonly chunkPhotoCount: number;
  readonly payloadBuildMs: number;
  readonly requestBytesBucket: number;
  readonly fetchHeadersMs: number;
  readonly providerServerMs: number | null;
  readonly responseBodyMs: number;
  readonly parseValidateMs: number;
  readonly attemptTotalMs: number;
  readonly timeoutBudgetMs: number;
  readonly timedOut: boolean;
  readonly httpStatusClass: PrototypeActGeminiHttpStatusClass;
}

export function prototypeActGeminiAttemptTimingDataPoint(
  input: PrototypeActGeminiAttemptTimingMetricInput,
): AnalyticsEngineDataPoint {
  return {
    // v3 deliberately contains only coarse phase dimensions and durations.
    // Never add room, participant, install, request, photo, provider-body, or
    // other stable identifiers to this per-attempt diagnostic event.
    blobs: ["v3", `${input.gameId ?? "ACT"}_GEMINI_ATTEMPT_TIMING`, input.outcome, input.httpStatusClass],
    doubles: [
      1,
      nonNegative(input.chunkPhotoCount),
      nonNegative(input.payloadBuildMs),
      nonNegative(input.requestBytesBucket),
      nonNegative(input.fetchHeadersMs),
      nonNegative(input.providerServerMs ?? 0),
      nonNegative(input.responseBodyMs),
      nonNegative(input.parseValidateMs),
      nonNegative(input.attemptTotalMs),
      nonNegative(input.timeoutBudgetMs),
      input.timedOut ? 1 : 0,
    ],
    indexes: [`v3:${input.gameId ?? "ACT"}_GEMINI_ATTEMPT_TIMING:${input.gameId ?? "ACT"}`],
  };
}

export function prototypeActJudgeTimingDataPoint(
  input: PrototypeActJudgeTimingMetricInput,
): AnalyticsEngineDataPoint {
  const requests = [...input.geminiRequestMs]
    .map(nonNegative)
    .sort((left, right) => left - right);
  return {
    // Ordered v2 ACT timing contract. No room, participant, install, nickname,
    // answer, photo, IP, session, or room-code identifiers are permitted here.
    blobs: [
      "v2",
      `${input.gameId ?? "ACT"}_JUDGE_TIMING`,
      input.gameId ?? "ACT",
      input.cardId,
      input.judgeMode,
      input.roundOutcome,
      input.aiLimitReached
        ? "AI_LIMIT"
        : input.photoPipelineFailed ? "PHOTO_PIPELINE_FAILED" : "OK",
    ],
    doubles: [
      1,
      nonNegative(input.roundNumber),
      nonNegative(input.photoCount),
      nonNegative(input.totalServerMs),
      nonNegative(input.aiReservationMs),
      nonNegative(input.r2ReadMs),
      nonNegative(input.geminiWallMs ?? 0),
      requests[0] ?? 0,
      average(requests),
      requests.at(-1) ?? 0,
      nonNegative(input.resultCommitMs),
      nonNegative(input.postCommitMs),
      input.aiLimitReached ? 1 : 0,
      input.photoPipelineFailed ? 1 : 0,
    ],
    indexes: [`v2:${input.gameId ?? "ACT"}_JUDGE_TIMING:${input.gameId ?? "ACT"}`],
  };
}

export function prototypeActPhotoFailureDataPoint(
  input: PrototypeActPhotoFailureMetricInput,
): AnalyticsEngineDataPoint {
  return {
    // Aggregated only. Never include room, participant, upload, object, photo,
    // provider body, or provider request identifiers in this diagnostic event.
    blobs: [
      "v2",
      `${input.gameId ?? "ACT"}_PHOTO_FAILURE`,
      input.gameId ?? "ACT",
      input.cardId,
      input.failureKind,
      input.judgeMode,
      input.roundOutcome,
    ],
    doubles: [nonNegative(input.count), nonNegative(input.roundNumber)],
    indexes: [`v2:${input.gameId ?? "ACT"}_PHOTO_FAILURE:${input.gameId ?? "ACT"}`],
  };
}

export type PrototypeConnectionMetricEvent =
  | "WS_OPENED"
  | "WS_CLOSED"
  | "WS_ERROR";

export interface PrototypeConnectionMetricInput {
  readonly eventName: PrototypeConnectionMetricEvent;
  readonly gameId: string;
  readonly gameState: string;
  readonly roundNumber: number;
  readonly isReconnect: boolean;
  readonly closeCode?: number;
  readonly socketLifetimeMs?: number;
  readonly activeConnectionClosed?: boolean;
  readonly closeKind?: "OPEN" | "CLEAN" | "REPLACED" | "HEARTBEAT_TIMEOUT" | "ABNORMAL" | "ERROR";
}

export function prototypeConnectionDataPoint(
  input: PrototypeConnectionMetricInput,
): AnalyticsEngineDataPoint {
  return {
    // Ordered v2 connection contract. It deliberately contains no stable
    // connection or participant identifier, so individual sessions cannot be traced.
    blobs: [
      "v2",
      input.eventName,
      input.gameId,
      input.gameState,
      input.closeKind ?? (input.eventName === "WS_OPENED" ? "OPEN" : "ABNORMAL"),
    ],
    doubles: [
      1,
      nonNegative(input.roundNumber),
      input.isReconnect ? 1 : 0,
      nonNegative(input.closeCode ?? 0),
      nonNegative(input.socketLifetimeMs ?? 0),
      input.activeConnectionClosed ? 1 : 0,
    ],
    indexes: [`v2:${input.eventName}:CONNECTION`],
  };
}
