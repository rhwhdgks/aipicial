import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_COOK_CARDS,
  PROTOTYPE_COOK_RECENT_CARD_LIMIT,
  selectPrototypeCookCard,
} from "../src/prototype/cook-cards";

describe("prototype cook card registry", () => {
  it("contains the curated 40-card food-name-only deck with stable IDs", () => {
    expect(PROTOTYPE_COOK_CARDS).toHaveLength(40);
    expect(PROTOTYPE_COOK_RECENT_CARD_LIMIT).toBe(20);
    expect(PROTOTYPE_COOK_CARDS.map((card) => card.id)).toEqual(
      [
        "COOK-004", "COOK-005", "COOK-008", "COOK-009", "COOK-013",
        "COOK-015", "COOK-016", "COOK-017", "COOK-018", "COOK-019",
        "COOK-020", "COOK-023", "COOK-024", "COOK-027", "COOK-029",
        "COOK-030", "COOK-031", "COOK-035", "COOK-036", "COOK-038",
        "COOK-041", "COOK-042", "COOK-043", "COOK-044", "COOK-045",
        "COOK-046", "COOK-047", "COOK-048", "COOK-049", "COOK-050",
        "COOK-051", "COOK-052", "COOK-053", "COOK-054", "COOK-055",
        "COOK-056", "COOK-057", "COOK-058", "COOK-059", "COOK-060",
      ],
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

  it("keeps twenty familiar but less automatic-answer dishes", () => {
    expect(PROTOTYPE_COOK_CARDS.slice(0, 20).map((card) => card.foodName)).toEqual([
      "부대찌개",
      "제육볶음",
      "닭갈비",
      "비빔밥",
      "잡채",
      "카레라이스",
      "돈가스",
      "칼국수",
      "잔치국수",
      "냉면",
      "삼계탕",
      "감자탕",
      "파전",
      "골뱅이무침",
      "오돌뼈볶음",
      "닭똥집볶음",
      "소시지야채볶음",
      "순대볶음",
      "곱창볶음",
      "알탕",
    ]);
  });

  it("keeps ten difficult but real dishes as one quarter of the deck", () => {
    expect(PROTOTYPE_COOK_CARDS.slice(20, 30).map((card) => card.foodName)).toEqual([
      "어복쟁반",
      "신선로",
      "부야베스",
      "비프 웰링턴",
      "뵈프 부르기뇽",
      "세비체",
      "샥슈카",
      "바바가누쉬",
      "푸팟퐁커리",
      "터덕컨",
    ]);
  });

  it("adds ten recognizable medium-difficulty dishes for the drinking-game base", () => {
    expect(PROTOTYPE_COOK_CARDS.slice(30).map((card) => card.foodName)).toEqual([
      "마라탕",
      "감바스",
      "라자냐",
      "타코",
      "팟타이",
      "월남쌈",
      "깐풍기",
      "동파육",
      "오코노미야키",
      "나시고렝",
    ]);
  });

  it("does not serve the twenty retired automatic-answer foods", () => {
    const foodNames = new Set(PROTOTYPE_COOK_CARDS.map((card) => card.foodName));
    for (const retired of [
      "김치찌개", "된장찌개", "순두부찌개", "소불고기", "닭볶음탕",
      "김밥", "떡볶이", "라면", "볶음밥", "미역국", "계란말이",
      "치킨", "닭발", "두부김치", "콘치즈", "먹태구이",
      "오징어볶음", "어묵탕", "조개탕", "김치전",
    ]) {
      expect(foodNames.has(retired)).toBe(false);
    }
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
