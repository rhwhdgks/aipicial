import { describe, expect, it } from "vitest";

import {
  prototypeActJudgeTimingDataPoint,
  prototypeConnectionDataPoint,
} from "../src/prototype/metrics";

describe("prototype operational metrics", () => {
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
      providerFailed: false,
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
