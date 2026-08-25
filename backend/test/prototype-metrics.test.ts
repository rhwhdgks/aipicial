import { describe, expect, it } from "vitest";

import {
  prototypeActGeminiAttemptTimingDataPoint,
  prototypeActPhotoFailureDataPoint,
  prototypeActJudgeTimingDataPoint,
  prototypeConnectionDataPoint,
} from "../src/prototype/metrics";

describe("prototype operational metrics", () => {
  it("stores anonymous v3 ACT Gemini attempt phases without request or provider data", () => {
    const point = prototypeActGeminiAttemptTimingDataPoint({
      outcome: "OK",
      chunkPhotoCount: 2,
      payloadBuildMs: 4,
      requestBytesBucket: 2,
      fetchHeadersMs: 1_620,
      providerServerMs: 1_470,
      responseBodyMs: 4,
      parseValidateMs: 2,
      attemptTotalMs: 1_630,
      timeoutBudgetMs: 50_000,
      timedOut: false,
      httpStatusClass: "2xx",
    });

    expect(point.blobs).toEqual([
      "v3",
      "ACT_GEMINI_ATTEMPT_TIMING",
      "OK",
      "2xx",
    ]);
    expect(point.doubles).toEqual([
      1, 2, 4, 2, 1_620, 1_470, 4, 2, 1_630, 50_000, 0,
    ]);
    expect(point.indexes).toEqual(["v3:ACT_GEMINI_ATTEMPT_TIMING:ACT"]);
    expect(JSON.stringify(point)).not.toContain("room");
    expect(JSON.stringify(point)).not.toContain("participant");
    expect(JSON.stringify(point)).not.toContain("provider");
    expect(JSON.stringify(point)).not.toContain("photo");
    expect(JSON.stringify(point)).not.toContain("request");
  });

  it("stores ACT stages without a room or participant identifier", () => {
    const point = prototypeActJudgeTimingDataPoint({
      roundNumber: 2,
      cardId: "ACT-012",
      judgeMode: "GEMINI_3_5_FLASH_LITE",
      roundOutcome: "SCORED",
      photoCount: 2,
      totalServerMs: 2_900,
      aiReservationMs: 12,
      r2ReadMs: 81,
      geminiWallMs: 2_500,
      geminiRequestMs: [2_450, 2_310],
      resultCommitMs: 18,
      postCommitMs: 65,
      aiLimitReached: false,
      photoPipelineFailed: false,
    });

    expect(point.blobs).toEqual([
      "v2",
      "ACT_JUDGE_TIMING",
      "ACT",
      "ACT-012",
      "GEMINI_3_5_FLASH_LITE",
      "SCORED",
      "OK",
    ]);
    expect(point.doubles).toEqual([
      1, 2, 2, 2_900, 12, 81, 2_500, 2_310, 2_380, 2_450, 18, 65, 0, 0,
    ]);
    expect(point.indexes).toEqual(["v2:ACT_JUDGE_TIMING:ACT"]);

    expect(prototypeActJudgeTimingDataPoint({
      roundNumber: 2,
      cardId: "ACT-012",
      judgeMode: "GEMINI_3_5_FLASH_LITE",
      roundOutcome: "SCORED",
      photoCount: 2,
      totalServerMs: 2_900,
      aiReservationMs: 12,
      r2ReadMs: 81,
      geminiWallMs: 2_500,
      geminiRequestMs: [2_450, 2_310],
      resultCommitMs: 18,
      postCommitMs: 65,
      aiLimitReached: false,
      photoPipelineFailed: true,
    }).blobs?.[6]).toBe("PHOTO_PIPELINE_FAILED");
  });

  it("aggregates ACT photo failures without a room or participant identifier", () => {
    const point = prototypeActPhotoFailureDataPoint({
      roundNumber: 3,
      cardId: "ACT-017",
      judgeMode: "GEMINI_3_5_FLASH_LITE",
      roundOutcome: "SCORED",
      failureKind: "R2_MISSING",
      count: 2,
    });

    expect(point.blobs).toEqual([
      "v2",
      "ACT_PHOTO_FAILURE",
      "ACT",
      "ACT-017",
      "R2_MISSING",
      "GEMINI_3_5_FLASH_LITE",
      "SCORED",
    ]);
    expect(point.doubles).toEqual([2, 3]);
    expect(point.indexes).toEqual(["v2:ACT_PHOTO_FAILURE:ACT"]);
    expect(JSON.stringify(point)).not.toContain("participant");
    expect(JSON.stringify(point)).not.toContain("room");
  });

  it("records only anonymous connection lifecycle dimensions", () => {
    const point = prototypeConnectionDataPoint({
      eventName: "WS_CLOSED",
      gameId: "ACT",
      gameState: "CAPTURING",
      roundNumber: 3,
      isReconnect: true,
      closeCode: 4000,
      socketLifetimeMs: 45_000,
      activeConnectionClosed: true,
      closeKind: "HEARTBEAT_TIMEOUT",
    });

    expect(point.blobs).toEqual([
      "v2", "WS_CLOSED", "ACT", "CAPTURING", "HEARTBEAT_TIMEOUT",
    ]);
    expect(point.doubles).toEqual([1, 3, 1, 4_000, 45_000, 1]);
    expect(point.indexes).toEqual(["v2:WS_CLOSED:CONNECTION"]);
  });
});
