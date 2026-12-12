import { describe, expect, it } from "vitest";

import type { PrototypeResultView } from "../src/prototype/contracts";
import {
  orderPrototypeResultRevealRows,
  projectPrototypeResultsForReveal,
  prototypeResultRevealStepMs,
  prototypeRoundUsesSequentialReveal,
} from "../src/prototype/result-reveal";
import { resultsAndRevealScript } from "../src/prototype/web/client/results-and-reveal";
import { pageData } from "../src/prototype/web/page-data";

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
  it.each([
    { count: 4, sizes: [1, 1, 1, 1] },
    { count: 5, sizes: [1, 2, 1, 1] },
    { count: 6, sizes: [1, 2, 2, 1] },
    { count: 7, sizes: [1, 2, 2, 1, 1] },
    { count: 8, sizes: [1, 2, 2, 2, 1] },
  ])("keeps first and last solo and protects photos for $count valid ACT scores", ({ count, sizes }) => {
    const results = Array.from({ length: count }, (_, i) => act(String(count - i), count - i));
    const photoStart = 3_000 + sizes.length * 3_000;
    const base = { gameId: "ACT" as const, results, revealAtMs: 3_000, photoRevealDeadlineMs: photoStart + 30_000 };
    const at = (serverNowMs: number) => projectPrototypeResultsForReveal({ ...base, serverNowMs });
    expect(at(2_999)).toMatchObject({ batchSize: 0, nextAtMs: 3_000, results: [] });
    let shown = 0;
    sizes.forEach((batchSize, step) => {
      const start = 3_000 + 3_000 * step;
      const projection = at(start);
      shown += batchSize;
      expect(projection).toMatchObject({ batchSize, complete: false, nextAtMs: start + 3_000 });
      expect(projection.results).toEqual(Array.from({ length: shown }, (_, i) =>
        expect.objectContaining({ participantId: String(i + 1), photoAvailable: false, stars: 0, competitionRank: null })));
      expect(at(start + 2_999)).toEqual(projection);
    });
    expect(at(photoStart)).toMatchObject({ batchSize: 0, complete: true, nextAtMs: null, results });
  });

  it("keeps an already committed ACT open time during rollout", () => {
    const results = Array.from({ length: 8 }, (_, i) => act(String(i), i));
    const base = { gameId: "ACT" as const, results, revealAtMs: 3_000, photoRevealDeadlineMs: 57_000 };
    const at = (serverNowMs: number) => projectPrototypeResultsForReveal({ ...base, serverNowMs });
    expect(at(18_000)).toMatchObject({ batchSize: 1, complete: false, nextAtMs: 21_000 });
    expect(at(26_999).complete).toBe(false);
    expect(at(27_000)).toMatchObject({ complete: true, results });
  });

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
});

describe("web reveal cards", () => {
  const client = new Function("app", "serverNow", "poll", "esc", resultsAndRevealScript(pageData()) +
    "return { render: s => resultRevealMarkup(resultRevealState(s), s), pollResultRevealIfDue, judgingLine };");
  const base = {
    state: "RESULTS", resultRevealAtMs: 3_000, resultRevealStepMs: 3_000, resultRevealComplete: false,
    roundOutcome: "SCORED", resultRevealTotalCount: 8, resultRevealNextAtMs: 9_000, resultRevealBatchSize: 2,
  };
  it("shows only the two newly revealed actors and polls at the batch boundary", () => {
    let calls = 0;
    const ui = client({}, () => 9_000, async () => { calls++; }, String);
    const s = { ...base, gameId: "ACT", results: [act("first", 10), act("second", 40), act("third", 50)] };
    const html = ui.render(s);
    expect(html).not.toContain("first");
    expect(html).toContain("second");
    expect(html).toContain("third");
    expect(html).not.toContain("<img");
    ui.pollResultRevealIfDue(s);
    expect(calls).toBe(1);
  });
  it("shows BAL argument, score and escaped feedback at once and rotates the COOK line", () => {
    const ui = client({}, () => 3_000, undefined, (value: string) => value.replaceAll("<", "&lt;"));
    const html = ui.render({ ...base, gameId: "BAL", resultRevealBatchSize: 1,
      results: [{ ...balance("player", 54), feedback: "한마디<script>" }] });
    expect(html).toContain("의견");
    expect(html).toContain("<b>54</b>");
    expect(html).toContain("한마디&lt;script>");
    expect(ui.judgingLine({ gameId: "COOK" })).toBe("오늘도 셰프 기분에 달렸습니다.");
  });
});
