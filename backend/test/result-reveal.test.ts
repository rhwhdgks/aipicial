import { describe, expect, it } from "vitest";

import type { PrototypeResultView } from "../src/prototype/contracts";
import {
  orderPrototypeResultRevealRows,
  projectPrototypeResultsForReveal,
  prototypeResultRevealStepMs,
  prototypeRoundUsesSequentialReveal,
} from "../src/prototype/result-reveal";

it("reveals individual BAL scores sequentially but not void rounds", () => {
  expect(prototypeRoundUsesSequentialReveal("BAL", "SCORED")).toBe(true);
  expect(prototypeRoundUsesSequentialReveal("BAL", "VOID_MIN_ARGUMENTS")).toBe(false);
  expect(prototypeRoundUsesSequentialReveal("BAL", "VOID_MIN_CHOICES")).toBe(false);
});

function act(
  participantId: string,
  total: number,
): Extract<PrototypeResultView, { readonly gameId: "ACT" }> {
  return {
    gameId: "ACT",
    participantId,
    displayName: participantId,
    topicClear: total,
    expression: 0,
    creativeFun: 0,
    total,
    competitionRank: 1,
    stars: 1,
    feedback: "판정",
    submitted: true,
    photoAvailable: true,
    excluded: false,
    resultReason: "SCORED",
  };
}

function balance(
  participantId: string,
  total: number,
): Extract<PrototypeResultView, { readonly gameId: "BAL" }> {
  return {
    gameId: "BAL",
    participantId,
    displayName: participantId,
    side: "A",
    choiceSubmitted: true,
    argument: "의견",
    submitted: true,
    persuasive: total,
    hardToRebut: 0,
    novelAngle: 0,
    concisePoint: 0,
    total,
    competitionRank: null,
    isRepresentative: false,
    stars: 1,
    feedback: "판정",
  };
}

function cook(
  participantId: string,
  passed: boolean,
): Extract<PrototypeResultView, { readonly gameId: "COOK" }> {
  return {
    gameId: "COOK",
    participantId,
    displayName: participantId,
    ingredient: participantId,
    submitted: true,
    passed,
    forbiddenIngredientRejected: false,
    stars: passed ? 1 : 0,
    reason: "판정",
  };
}

describe("server-authoritative prototype result reveal", () => {
  it.each(["NAM", "PIC"] as const)("withholds naming ranks and stars until %s reveal completes", (gameId) => {
    const results: PrototypeResultView[] = [90, 40].map((total, index) => ({
      gameId, participantId: `n${index}`, displayName: `참가자${index}`, answer: "엉뚱한 한마디",
      goalFlip: 30, wit: 20, surpriseFit: 10, concise: 5, total,
      competitionRank: index + 1, stars: index === 0 ? 5 : 3, feedback: "짧은 반전",
    }));
    const base = { gameId, results, revealAtMs: 10_000, photoRevealDeadlineMs: null };
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 9_999 }).results).toEqual([]);
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 10_000 })).toMatchObject({
      complete: false, totalCount: 2,
      results: [{ participantId: "n1", competitionRank: null, stars: 0 }],
    });
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 16_000 })).toMatchObject({
      complete: true, results,
    });
  });

  it.each([
    {
      gameId: "ACT" as const,
      results: [act("high", 90), act("low", 20)],
      photoRevealDeadlineMs: 22_000,
      firstId: "low",
    },
    {
      gameId: "BAL" as const,
      results: [balance("high", 90), balance("low", 20)],
      photoRevealDeadlineMs: null,
      firstId: "low",
    },
    {
      gameId: "COOK" as const,
      results: [cook("fail", false), cook("pass", true)],
      photoRevealDeadlineMs: null,
      firstId: "fail",
    },
  ])("returns empty, one-row prefixes, then the original full $gameId results", (fixture) => {
    const base = {
      gameId: fixture.gameId,
      results: fixture.results,
      revealAtMs: 10_000,
      photoRevealDeadlineMs: fixture.photoRevealDeadlineMs,
    };
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 9_999 }))
      .toMatchObject({ results: [], totalCount: 2, complete: false });
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 10_000 }))
      .toMatchObject({
        results: [expect.objectContaining({ participantId: fixture.firstId })],
        totalCount: 2,
        complete: false,
      });
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 12_999 }).results)
      .toHaveLength(1);
    expect(projectPrototypeResultsForReveal({ ...base, serverNowMs: 13_000 }))
      .toMatchObject({ results: [{}, {}], complete: false });
    const complete = projectPrototypeResultsForReveal({ ...base, serverNowMs: 16_000 });
    expect(complete.complete).toBe(true);
    expect(complete.results).toEqual(fixture.results);
  });

  it("keeps the prior ACT/BAL low-score ordering and deterministic participant tie break", () => {
    const rows = [act("z", 50), act("b", 10), act("a", 50)];
    expect(orderPrototypeResultRevealRows("ACT", rows).map((row) => row.participantId))
      .toEqual(["b", "a", "z"]);
  });

  it("sanitizes ACT/BAL prefix awards and restores the original full results", () => {
    const actAwarded = { ...act("actor", 70), stars: 5, competitionRank: 1 };
    const balanceAwarded = {
      ...balance("speaker", 70),
      stars: 5,
      competitionRank: 1,
      isRepresentative: true,
    };
    for (const fixture of [
      { gameId: "ACT" as const, result: actAwarded, photoRevealDeadlineMs: 22_000 },
      { gameId: "BAL" as const, result: balanceAwarded, photoRevealDeadlineMs: null },
    ]) {
      const base = {
        gameId: fixture.gameId,
        results: [fixture.result],
        revealAtMs: 10_000,
        photoRevealDeadlineMs: fixture.photoRevealDeadlineMs,
      };
      const prefix = projectPrototypeResultsForReveal({ ...base, serverNowMs: 10_000 });
      expect(prefix).toMatchObject({
        complete: false,
        results: [{
          stars: 0,
          competitionRank: null,
          ...(fixture.gameId === "ACT" ? { photoAvailable: false } : {}),
        }],
      });
      if (fixture.gameId === "BAL") {
        expect(prefix.results[0]).toMatchObject({ side: "A", isRepresentative: false });
      }
      const complete = projectPrototypeResultsForReveal({ ...base, serverNowMs: 13_000 });
      expect(complete.complete).toBe(true);
      expect(complete.results).toEqual([fixture.result]);
    }
  });

  it("dwells only on valid ACT/BAL submissions but keeps missing rows in the full summary", () => {
    const actRows: PrototypeResultView[] = [
      act("visible-act", 50),
      {
        ...act("missing-act", 0),
        submitted: false,
        photoAvailable: false,
        stars: 0,
        resultReason: "MISSING",
      },
      {
        ...act("excluded-act", 0),
        excluded: true,
        photoAvailable: false,
        stars: 0,
        resultReason: "SAFETY_EXCLUDED",
      },
    ];
    const balanceRows: PrototypeResultView[] = [
      balance("visible-balance", 50),
      {
        ...balance("missing-balance", 0),
        choiceSubmitted: true,
        submitted: false,
        stars: 0,
      },
      {
        ...balance("no-choice-balance", 0),
        side: null,
        choiceSubmitted: false,
        submitted: false,
        stars: 0,
      },
    ];
    for (const fixture of [
      { gameId: "ACT" as const, results: actRows, photoRevealDeadlineMs: 22_000 },
      { gameId: "BAL" as const, results: balanceRows, photoRevealDeadlineMs: null },
    ]) {
      const base = {
        gameId: fixture.gameId,
        results: fixture.results,
        revealAtMs: 10_000,
        photoRevealDeadlineMs: fixture.photoRevealDeadlineMs,
      };
      const prefix = projectPrototypeResultsForReveal({ ...base, serverNowMs: 10_000 });
      expect(prefix.totalCount).toBe(1);
      expect(prefix.results).toHaveLength(1);
      const complete = projectPrototypeResultsForReveal({ ...base, serverNowMs: 13_000 });
      expect(complete.complete).toBe(true);
      expect(complete.results).toEqual(fixture.results);
    }
  });

  it("keeps every 1-to-8 player ACT reveal at three seconds without photo loading", () => {
    for (let totalCount = 1; totalCount <= 8; totalCount += 1) {
      const stepMs = prototypeResultRevealStepMs({
        gameId: "ACT",
        revealAtMs: 100_000,
        photoRevealDeadlineMs: 112_000,
        totalCount,
      });
      expect(stepMs).toBe(3_000);
    }
  });

  it("uses two-second result rows for every 9-to-12 player round", () => {
    for (let totalCount = 9; totalCount <= 12; totalCount += 1) {
      expect(prototypeResultRevealStepMs({
        gameId: "ACT",
        revealAtMs: 100_000,
        photoRevealDeadlineMs: 160_000,
        totalCount,
      })).toBe(2_000);
    }
  });
});
