import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_ACT_CARDS,
  PROTOTYPE_BAL_CARDS,
  PROTOTYPE_RECENT_CARD_LIMIT,
  PROTOTYPE_SAL_CARDS,
  selectPrototypeActCard,
  selectPrototypeBalanceCard,
  selectPrototypeCard,
} from "../src/prototype/cards";

describe("prototype card registry", () => {
  it("contains the frozen SAL deck and curated selfie ACT/Hell Balance decks", () => {
    expect(PROTOTYPE_SAL_CARDS).toHaveLength(100);
    expect(PROTOTYPE_ACT_CARDS).toHaveLength(30);
    expect(PROTOTYPE_BAL_CARDS).toHaveLength(43);
    expect(PROTOTYPE_RECENT_CARD_LIMIT).toBe(20);

    expect(PROTOTYPE_SAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `SAL-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_BAL_CARDS.map((card) => card.id)).toEqual(
      [
        "HB-R01", "HB-R02", "HB-R05", "HB-R06", "HB-R07", "HB-R08", "HB-R09",
        "HB-R10", "HB-R16", "HB-R17", "HB-R18", "HB-R19", "HB-R20", "HB-R21",
        "HB-R22", "HB-R23", "HB-S04", "HB-S10", "HB-P01", "HB-P04", "HB-P05",
        "HB-F01", "HB-F02", "HB-F03", "HB-F08", "HB-F09", "HB-F10", "HB-F11",
        "HB-F12", "HB-F13", "HB-F14", "HB-F15", "HB-F16", "HB-F17", "HB-X01",
        "HB-X02", "HB-X03", "HB-X04", "HB-X05", "HB-X06", "HB-X07", "HB-X08",
        "HB-C04",
      ],
    );
    expect(PROTOTYPE_ACT_CARDS.map((card) => card.id)).toEqual(
      [
        "ACT-001", "ACT-002", "ACT-003", "ACT-004", "ACT-005", "ACT-006",
        "ACT-007", "ACT-009", "ACT-010", "ACT-011", "ACT-013", "ACT-015",
        "ACT-016", "ACT-017", "ACT-018", "ACT-019", "ACT-020", "ACT-022",
        "ACT-023", "ACT-025", "ACT-027", "ACT-028", "ACT-029", "ACT-030",
        "ACT-031", "ACT-034", "ACT-035", "ACT-036", "ACT-039", "ACT-040",
      ],
    );
    expect(
      PROTOTYPE_ACT_CARDS.reduce<Record<string, number>>((counts, card) => {
        counts[card.primaryCategory] = (counts[card.primaryCategory] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({
      SURPRISE_PANIC: 5,
      PHYSICAL_REACTION: 4,
      SOCIAL_AWKWARD: 5,
      HIDDEN_EMOTION: 6,
      ACTION_POSE: 5,
      EMOTION_REVEAL: 5,
    });
    for (const removedId of [
      "ACT-008", "ACT-012", "ACT-014", "ACT-021", "ACT-024",
      "ACT-026", "ACT-032", "ACT-033", "ACT-037", "ACT-038",
    ]) {
      expect(PROTOTYPE_ACT_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
    expect(PROTOTYPE_SAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_BAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(
      PROTOTYPE_BAL_CARDS.reduce<Record<string, number>>((counts, card) => {
        counts[card.primaryCategory] = (counts[card.primaryCategory] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({
      ROMANCE_PAST: 5,
      ROMANCE_DYNAMICS: 13,
      PRIVACY_REPUTATION: 4,
      MONEY_LOYALTY: 8,
      WORK_RELATIONSHIPS: 5,
      ABSURD_SOCIAL: 8,
    });
    const selfieRewritePrompts = new Map<string, string>([
      ["ACT-009", "닫히는 문을 두 손으로 필사적으로 붙잡은 순간"],
      ["ACT-015", "앞을 보다가 어깨 너머로 급히 뒤를 돌아본 순간"],
      ["ACT-017", "계산 직전 지갑이 없다는 걸 알고 두 손을 들어 보인 순간"],
      ["ACT-018", "가격을 보고 뻗었던 손을 슬쩍 거두는 순간"],
      ["ACT-019", "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간"],
      ["ACT-023", "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간"],
      ["ACT-028", "얼굴 쪽으로 날아온 무언가를 두 손으로 막으려는 순간"],
      ["ACT-039", "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간"],
      ["ACT-040", "멀리 있는 친구를 발견해 두 팔을 크게 흔드는 순간"],
    ] as const);
    expect(selfieRewritePrompts.size).toBe(9);
    for (const card of PROTOTYPE_ACT_CARDS) {
      const prompt = selfieRewritePrompts.get(card.id);
      if (prompt === undefined) continue;
      expect(card.prompt).toBe(prompt);
      expect(card.version).toBe(
        ["ACT-039", "ACT-040"].includes(card.id) ? 2 : 3,
      );
    }
    const revisedBalanceCardIds = new Set(["HB-S04", "HB-F01", "HB-C04"]);
    expect(
      PROTOTYPE_BAL_CARDS.every((card) =>
        card.version === (revisedBalanceCardIds.has(card.id) ? 2 : 1)
      ),
    ).toBe(true);
    for (const removedId of [
      "HB-P07", "HB-F06", "HB-C01", "HB-C03", "HB-C06",
      "HB-R03", "HB-R04", "HB-R11", "HB-R13", "HB-S07", "HB-F07",
    ]) {
      expect(PROTOTYPE_BAL_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-S04")).toMatchObject({
      version: 2,
      optionA: "애인의 모든 전애인 이름과 이별 이유 알기",
      optionB: "애인이 내 모든 전애인 이름과 이별 이유 알기",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-F01")).toMatchObject({
      version: 2,
      optionA: "나 1억·절친 10억 받기",
      optionB: "나 5억·절친 0원 받기",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-C04")).toMatchObject({
      version: 2,
      optionA: "완벽한 일정 대신 여행 내내 생중계되는 계획 여행",
      optionB: "휴대폰 없이 떠나지만 매일 행선지가 바뀌는 무계획 여행",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-P05")).toMatchObject({
      optionB: "언제나 도와주지만 내 고민을 자기 애인과 상의하는 친구",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-F17")).toMatchObject({
      optionA: "실무는 서툴지만 나를 아끼고 성장시켜 주는 상사",
      optionB: "실무는 뛰어나지만 매일 날카롭게 피드백하는 상사",
    });
    expect(
      PROTOTYPE_BAL_CARDS.some((card) =>
        card.optionA.includes("들러리") || card.optionB.includes("들러리")
      ),
    ).toBe(false);
  });

  it("excludes recent cards and uses rejection sampling without modulo bias", () => {
    const cards = [{ id: "A" }, { id: "B" }, { id: "C" }] as const;
    expect(selectPrototypeCard(cards, new Set(["A", "B"]), () => 0).id).toBe("C");

    const values = [0xffff_ffff, 4];
    expect(selectPrototypeCard(cards, new Set(), () => values.shift()!).id).toBe("B");
    expect(values).toHaveLength(0);
  });

  it("falls back to the full pool only when every card is recent", () => {
    const cards = [{ id: "A" }, { id: "B" }] as const;
    expect(selectPrototypeCard(cards, new Set(["A", "B"]), () => 1).id).toBe("B");
  });

  it("avoids the two most recent ACT categories whenever another fresh category exists", () => {
    const cards = [
      { id: "S1", version: 1, prompt: "s1", primaryCategory: "SURPRISE_PANIC" },
      { id: "S2", version: 1, prompt: "s2", primaryCategory: "SURPRISE_PANIC" },
      { id: "P1", version: 1, prompt: "p1", primaryCategory: "PHYSICAL_REACTION" },
      { id: "A1", version: 1, prompt: "a1", primaryCategory: "ACTION_POSE" },
    ] as const;

    expect(selectPrototypeActCard(cards, new Set(["S1"]), ["S1", "P1"], () => 0).id)
      .toBe("A1");
    expect(selectPrototypeActCard(cards, new Set(["S1", "P1", "A1"]), ["S1", "P1"], () => 0).id)
      .toBe("S2");
  });

  it("avoids the two most recent BAL categories whenever another fresh category exists", () => {
    const cards = [
      { id: "P1", version: 1, primaryCategory: "ROMANCE_PAST", optionA: "a", optionB: "b" },
      { id: "P2", version: 1, primaryCategory: "ROMANCE_PAST", optionA: "a", optionB: "b" },
      { id: "D1", version: 1, primaryCategory: "ROMANCE_DYNAMICS", optionA: "a", optionB: "b" },
      { id: "S1", version: 1, primaryCategory: "ABSURD_SOCIAL", optionA: "a", optionB: "b" },
    ] as const;

    expect(selectPrototypeBalanceCard(cards, new Set(["P1"]), ["P1", "D1"], () => 0).id)
      .toBe("S1");
    expect(selectPrototypeBalanceCard(cards, new Set(["P1", "D1", "S1"]), ["P1", "D1"], () => 0).id)
      .toBe("P2");
  });

  it("keeps drawing when the preferred cadence pool has no fresh card", () => {
    const cards = [
      { id: "R1", version: 1, primaryCategory: "ROMANCE_PAST", optionA: "a", optionB: "b" },
      { id: "P1", version: 1, primaryCategory: "PRIVACY_REPUTATION", optionA: "a", optionB: "b" },
    ] as const;
    expect(selectPrototypeBalanceCard(cards, new Set(["R1"]), ["P1"], () => 0).id)
      .toBe("P1");
  });
});
