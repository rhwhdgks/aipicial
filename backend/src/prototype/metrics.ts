function nonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + nonNegative(value), 0) / values.length;
}

export interface PrototypeActJudgeTimingMetricInput {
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
  readonly roundNumber: number;
  readonly cardId: string;
  readonly judgeMode: string;
  readonly roundOutcome: string;
  readonly failureKind: PrototypeActPhotoFailureKind;
  readonly count: number;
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
      "ACT_JUDGE_TIMING",
      "ACT",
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
    indexes: ["v2:ACT_JUDGE_TIMING:ACT"],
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
      "ACT_PHOTO_FAILURE",
      "ACT",
      input.cardId,
      input.failureKind,
      input.judgeMode,
      input.roundOutcome,
    ],
    doubles: [nonNegative(input.count), nonNegative(input.roundNumber)],
    indexes: ["v2:ACT_PHOTO_FAILURE:ACT"],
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
