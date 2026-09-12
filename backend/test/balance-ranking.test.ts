import { describe, expect, it } from "vitest";
import { rankPrototypeBalanceScores } from "../src/prototype/balance-ranking";

describe("individual balance ranking", () => {
  const scores = [
    { seat_ordinal: 3, side: "B", total: 80 },
    { seat_ordinal: 1, side: "A", total: 90 },
    { seat_ordinal: 2, side: "B", total: 90 },
    { seat_ordinal: 4, side: "A", total: 50 },
  ];

  it("shares rank and points across sides, skips tied ranks, and keeps stable seat order", () => {
    const ranked = rankPrototypeBalanceScores(scores, false);
    expect(ranked.map((row) => [row.seat_ordinal, row.competitionRank, row.stars])).toEqual([
      [1, 1, 5], [2, 1, 5], [3, 3, 2], [4, 4, 1],
    ]);
    expect(scores[0]!.seat_ordinal).toBe(3);
  });

  it("does not change awards when everyone chooses the same side", () => {
    const compact = (rows: ReturnType<typeof rankPrototypeBalanceScores>) =>
      rows.map(({ seat_ordinal, competitionRank, stars }) => ({ seat_ordinal, competitionRank, stars }));
    expect(compact(rankPrototypeBalanceScores(scores.map((row) => ({ ...row, side: "A" })), false)))
      .toEqual(compact(rankPrototypeBalanceScores(scores, false)));
  });

  it("awards the regular 5, 3, 2, 1 points to distinct ranks", () => {
    expect(rankPrototypeBalanceScores(scores.map((row, index) => ({ ...row, total: 90 - index })), false)
      .map((row) => row.stars)).toEqual([5, 3, 2, 1]);
  });

  it("distinguishes solo practice from a single valid answer in a multiplayer round", () => {
    expect(rankPrototypeBalanceScores([scores[0]!], true)[0]).toMatchObject({ competitionRank: 1, stars: 0 });
    expect(rankPrototypeBalanceScores([scores[0]!], false)[0]).toMatchObject({ competitionRank: 1, stars: 5 });
    expect(rankPrototypeBalanceScores([], false)).toEqual([]);
  });
});
