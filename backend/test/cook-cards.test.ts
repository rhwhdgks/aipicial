import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_COOK_CARDS,
  PROTOTYPE_COOK_RECENT_CARD_LIMIT,
  selectPrototypeCookCard,
} from "../src/prototype/cook-cards";

describe("prototype cook card registry", () => {
  it("contains the fixed 40-card food-name-only deck", () => {
    expect(PROTOTYPE_COOK_CARDS).toHaveLength(40);
    expect(PROTOTYPE_COOK_RECENT_CARD_LIMIT).toBe(20);
    expect(PROTOTYPE_COOK_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 40 }, (_, index) =>
        `COOK-${String(index + 1).padStart(3, "0")}`
      ),
    );
    expect(new Set(PROTOTYPE_COOK_CARDS.map((card) => card.foodName)).size).toBe(40);
    for (const card of PROTOTYPE_COOK_CARDS) {
      expect(card).toEqual({
        id: card.id,
        version: 1,
        foodName: card.foodName,
        prompt: `${card.foodName}에 들어가는 재료 한 가지를 입력하세요.`,
      });
    }
  });

  it("keeps COOK-025 through COOK-040 in the requested Korean bar-food order", () => {
    expect(PROTOTYPE_COOK_CARDS.slice(24).map((card) => card.foodName)).toEqual([
      "치킨",
      "닭발",
      "골뱅이무침",
      "두부김치",
      "오돌뼈볶음",
      "닭똥집볶음",
      "소시지야채볶음",
      "콘치즈",
      "먹태구이",
      "오징어볶음",
      "순대볶음",
      "곱창볶음",
      "어묵탕",
      "알탕",
      "조개탕",
      "김치전",
    ]);
  });

  it("excludes recent foods and falls back to the whole deck only after exhaustion", () => {
    const cards = [
      { id: "A", foodName: "a" },
      { id: "B", foodName: "b" },
      { id: "C", foodName: "c" },
    ] as const;
    expect(selectPrototypeCookCard(cards, new Set(["A", "B"]), () => 0).id).toBe("C");
    expect(selectPrototypeCookCard(cards, new Set(["A", "B", "C"]), () => 1).id)
      .toBe("B");
  });

  it("uses rejection sampling and rejects invalid randomness or an empty pool", () => {
    const cards = [{ id: "A" }, { id: "B" }, { id: "C" }] as const;
    const values = [0xffff_ffff, 4];
    expect(selectPrototypeCookCard(cards, new Set(), () => values.shift()!).id).toBe("B");
    expect(values).toHaveLength(0);
    expect(() => selectPrototypeCookCard(cards, new Set(), () => -1))
      .toThrow("PROTOTYPE_COOK_RANDOM_INVALID");
    expect(() => selectPrototypeCookCard([], new Set(), () => 0))
      .toThrow("PROTOTYPE_COOK_CARD_POOL_EMPTY");
  });
});
