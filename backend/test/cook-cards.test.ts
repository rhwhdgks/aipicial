import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_COOK_CARDS,
  PROTOTYPE_COOK_RECENT_CARD_LIMIT,
  selectPrototypeCookCard,
} from "../src/prototype/cook-cards";

describe("prototype cook card registry", () => {
  it("contains the curated 44-card food-name-only deck with stable IDs", () => {
    expect(PROTOTYPE_COOK_CARDS).toHaveLength(44);
    expect(PROTOTYPE_COOK_RECENT_CARD_LIMIT).toBe(20);
    expect(PROTOTYPE_COOK_CARDS.map((card) => card.id)).toEqual(
      [
        "COOK-004", "COOK-005", "COOK-008", "COOK-009", "COOK-013",
        "COOK-015", "COOK-017", "COOK-019", "COOK-023", "COOK-024",
        "COOK-027", "COOK-030", "COOK-035", "COOK-038", "COOK-042",
        "COOK-043", "COOK-044", "COOK-046", "COOK-047", "COOK-049",
        "COOK-051", "COOK-052", "COOK-053", "COOK-054", "COOK-055",
        "COOK-056", "COOK-057", "COOK-058", "COOK-059", "COOK-060",
        "COOK-061", "COOK-062", "COOK-063", "COOK-064", "COOK-065",
        "COOK-066", "COOK-067", "COOK-068", "COOK-069", "COOK-070",
        "COOK-071", "COOK-072", "COOK-073", "COOK-074",
      ],
    );
    expect(new Set(PROTOTYPE_COOK_CARDS.map((card) => card.foodName)).size).toBe(44);
    const versionTwoIds = new Set([
      "COOK-004", "COOK-005", "COOK-008", "COOK-009", "COOK-013",
      "COOK-015", "COOK-017", "COOK-019", "COOK-023", "COOK-024",
      "COOK-027", "COOK-035", "COOK-042", "COOK-043", "COOK-051",
      "COOK-052", "COOK-053", "COOK-056", "COOK-061", "COOK-063",
      "COOK-064", "COOK-067", "COOK-068", "COOK-069", "COOK-072",
    ]);
    const versionThreeIds = new Set([
      "COOK-030", "COOK-038", "COOK-044", "COOK-047", "COOK-049",
      "COOK-057", "COOK-058", "COOK-060", "COOK-066", "COOK-070",
      "COOK-071", "COOK-073",
    ]);
    for (const card of PROTOTYPE_COOK_CARDS) {
      expect(card).toEqual({
        id: card.id,
        version: versionThreeIds.has(card.id) ? 3 : versionTwoIds.has(card.id) ? 2 : 1,
        foodName: card.foodName,
        prompt: `${card.foodName}에 들어가는 재료 한 가지를 입력하세요.`,
        ...(card.forbiddenIngredient === undefined
          ? {}
          : { forbiddenIngredient: card.forbiddenIngredient }),
      });
    }
  });

  it("publishes one narrow forbidden-ingredient twist on twenty-three easy cards", () => {
    expect(PROTOTYPE_COOK_CARDS.filter((card) => card.forbiddenIngredient !== undefined)
      .map((card) => [card.id, card.forbiddenIngredient?.label])).toEqual([
        ["COOK-004", "햄·소시지"],
        ["COOK-005", "돼지고기"],
        ["COOK-008", "닭"],
        ["COOK-009", "밥"],
        ["COOK-013", "당면"],
        ["COOK-015", "카레"],
        ["COOK-017", "면"],
        ["COOK-019", "면"],
        ["COOK-023", "감자"],
        ["COOK-024", "파"],
        ["COOK-027", "골뱅이"],
        ["COOK-035", "순대"],
        ["COOK-051", "마라"],
        ["COOK-052", "새우"],
        ["COOK-053", "라자냐면"],
        ["COOK-056", "라이스페이퍼"],
        ["COOK-061", "돼지고기"],
        ["COOK-063", "아귀"],
        ["COOK-064", "곱창"],
        ["COOK-067", "소고기"],
        ["COOK-068", "두부"],
        ["COOK-069", "돼지고기"],
        ["COOK-072", "갈비"],
      ]);
  });

  it("keeps forbidden ingredients off the twelve harder food cards", () => {
    const relaxedIds = [
      "COOK-030", "COOK-038", "COOK-044", "COOK-047", "COOK-049",
      "COOK-057", "COOK-058", "COOK-060", "COOK-066", "COOK-070",
      "COOK-071", "COOK-073",
    ];
    for (const id of relaxedIds) {
      expect(PROTOTYPE_COOK_CARDS.find((card) => card.id === id))
        .not.toHaveProperty("forbiddenIngredient");
    }
  });

  it("forbids the obvious gopchang answers on the gopdoritang card", () => {
    expect(PROTOTYPE_COOK_CARDS.find((card) => card.id === "COOK-064"))
      .toMatchObject({
        version: 2,
        forbiddenIngredient: {
          label: "곱창",
          aliases: ["곱창", "소곱창", "한우곱창"],
        },
      });
  });

  it("forbids only direct mala forms on the malatang card", () => {
    expect(PROTOTYPE_COOK_CARDS.find((card) => card.id === "COOK-051"))
      .toMatchObject({
        version: 2,
        forbiddenIngredient: {
          label: "마라",
          aliases: ["마라", "마라소스", "마라장", "마라베이스"],
        },
      });
  });

  it("applies the audited ten-card replacement set and explains retained hard dishes", () => {
    expect(PROTOTYPE_COOK_CARDS.filter((card) => {
      const number = Number(card.id.slice("COOK-".length));
      return number >= 61 && number <= 70;
    }).map((card) => card.foodName)).toEqual([
      "탕수육",
      "포케",
      "아귀찜",
      "곱도리탕",
      "모둠전",
      "해물누룽지탕",
      "육회",
      "마파두부",
      "보쌈",
      "밀푀유나베",
    ]);
    expect(PROTOTYPE_COOK_CARDS.find((card) => card.id === "COOK-042")).toEqual({
      id: "COOK-042",
      version: 2,
      foodName: "신선로(궁중식 전골)",
      prompt: "신선로(궁중식 전골)에 들어가는 재료 한 가지를 입력하세요.",
    });
    expect(PROTOTYPE_COOK_CARDS.find((card) => card.id === "COOK-043")).toEqual({
      id: "COOK-043",
      version: 2,
      foodName: "부야베스(프랑스식 해산물 스튜)",
      prompt: "부야베스(프랑스식 해산물 스튜)에 들어가는 재료 한 가지를 입력하세요.",
    });
    for (const removedId of [
      "COOK-016", "COOK-018", "COOK-020", "COOK-029", "COOK-031",
      "COOK-036", "COOK-041", "COOK-045", "COOK-048", "COOK-050",
    ]) {
      expect(PROTOTYPE_COOK_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
  });

  it("adds the recovered high-variety foods without replacing audited cards", () => {
    expect(PROTOTYPE_COOK_CARDS.slice(-4).map((card) => [card.id, card.foodName])).toEqual([
      ["COOK-071", "고추잡채"],
      ["COOK-072", "갈비찜"],
      ["COOK-073", "파에야"],
      ["COOK-074", "분짜"],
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
