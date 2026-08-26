import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES,
  matchesPrototypeCookForbiddenIngredient,
  normalizePrototypeCookIngredient,
  prototypeCookFallbackJudgment,
  selectPrototypeCookCriterion,
} from "../src/prototype/cook-rules";

describe("prototype cook rules", () => {
  it("normalizes one short ingredient and rejects lists or unsafe input", () => {
    expect(normalizePrototypeCookIngredient("  돼지   고기  ")).toBe("돼지 고기");
    expect(normalizePrototypeCookIngredient("계란")).toBe("계란");
    expect(normalizePrototypeCookIngredient("")).toBeNull();
    expect(normalizePrototypeCookIngredient("김치\n두부")).toBe("김치 두부");
    expect(normalizePrototypeCookIngredient("김치, 두부")).toBeNull();
    expect(normalizePrototypeCookIngredient("https://example.com/ingredient")).toBeNull();
    expect(normalizePrototypeCookIngredient("김치 https://example.com/ingredient")).toBe("김치");
    expect(normalizePrototypeCookIngredient(
      "가".repeat(PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES + 1),
    )).toBeNull();
  });

  it("draws a stable per-participant 6:2:2 criterion mix", () => {
    const counts = { NORMAL: 0, STRICT: 0, LENIENT: 0 };
    for (let index = 0; index < 2_000; index += 1) {
      const input = {
        roundId: `prototype-round-${index}`,
        participantId: "0d04a86b-459f-4698-ab83-62f731fd58c7",
      };
      const first = selectPrototypeCookCriterion(input);
      expect(selectPrototypeCookCriterion(input)).toBe(first);
      counts[first] += 1;
    }
    expect(counts.NORMAL / 2_000).toBeGreaterThan(0.56);
    expect(counts.NORMAL / 2_000).toBeLessThan(0.64);
    expect(counts.STRICT / 2_000).toBeGreaterThan(0.16);
    expect(counts.STRICT / 2_000).toBeLessThan(0.24);
    expect(counts.LENIENT / 2_000).toBeGreaterThan(0.16);
    expect(counts.LENIENT / 2_000).toBeLessThan(0.24);
  });

  it("can assign different hidden criteria within one round", () => {
    let foundMixedRound = false;
    for (let round = 0; round < 500 && !foundMixedRound; round += 1) {
      const criteria = new Set(
        Array.from({ length: 4 }, (_, seat) => selectPrototypeCookCriterion({
          roundId: `round-${round}`,
          participantId: `person-${seat}`,
        })),
      );
      foundMixedRound = criteria.size > 1;
    }
    expect(foundMixedRound).toBe(true);
  });

  it("always rejects strict fallback and always accepts lenient fallback", () => {
    for (let index = 0; index < 512; index += 1) {
      const common = {
        foodName: "어묵탕",
        participantId: `cook-${index}`,
        ingredient: `재료${index}`,
      } as const;
      const strict = prototypeCookFallbackJudgment({ ...common, criterion: "STRICT" });
      const normal = prototypeCookFallbackJudgment({ ...common, criterion: "NORMAL" });
      const lenient = prototypeCookFallbackJudgment({ ...common, criterion: "LENIENT" });
      expect(strict).toMatchObject({ verdict: "FAIL", passed: false, stars: 0 });
      expect(lenient).toMatchObject({ verdict: "PASS", passed: true, stars: 1 });
      expect(strict.reason).toMatch(/(?:불|간|향|수분|식감|맛|열)/u);
      expect(lenient.reason).toMatch(/(?:불|간|향|수분|식감|맛|열)/u);
      expect(`${strict.reason} ${lenient.reason}`).not.toMatch(/(?:회의|발언권|예약)/u);
      expect(prototypeCookFallbackJudgment({ ...common, criterion: "NORMAL" })).toEqual(normal);
    }
  });

  it("always treats a missing submission as a zero-point failure", () => {
    for (const criterion of ["NORMAL", "STRICT", "LENIENT"] as const) {
      expect(prototypeCookFallbackJudgment({
        foodName: "치킨",
        participantId: "missing",
        ingredient: null,
        criterion,
      })).toMatchObject({ verdict: "FAIL", passed: false, stars: 0 });
    }
  });

  it("matches only normalized forbidden aliases and forces every criterion to fail", () => {
    const aliases = ["닭", "닭고기"] as const;
    expect(matchesPrototypeCookForbiddenIngredient({
      ingredient: " 닭 고기 ",
      aliases,
    })).toBe(true);
    expect(matchesPrototypeCookForbiddenIngredient({
      ingredient: "닭가슴살",
      aliases,
    })).toBe(false);
    for (const criterion of ["NORMAL", "STRICT", "LENIENT"] as const) {
      const judgment = prototypeCookFallbackJudgment({
        foodName: "닭갈비",
        participantId: `forbidden-${criterion}`,
        ingredient: "닭고기",
        forbiddenIngredientLabel: "닭",
        criterion,
      });
      expect(judgment).toMatchObject({ verdict: "FAIL", passed: false, stars: 0 });
      expect(judgment.reason).toMatch(/닭고기.*닭갈비.*탈락이에요\.$/u);
    }
  });
});
