import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_ACT_CARDS,
  PROTOTYPE_BAL_CARDS,
  PROTOTYPE_RECENT_CARD_LIMIT,
  PROTOTYPE_SAL_CARDS,
  selectPrototypeBalanceCard,
  selectPrototypeCard,
} from "../src/prototype/cards";

describe("prototype card registry", () => {
  it("contains the frozen SAL deck and curated selfie ACT/Hell Balance decks", () => {
    expect(PROTOTYPE_SAL_CARDS).toHaveLength(100);
    expect(PROTOTYPE_ACT_CARDS).toHaveLength(40);
    expect(PROTOTYPE_BAL_CARDS).toHaveLength(30);
    expect(PROTOTYPE_RECENT_CARD_LIMIT).toBe(20);

    expect(PROTOTYPE_SAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `SAL-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_BAL_CARDS.map((card) => card.id)).toEqual(
      [
        "HB-R01", "HB-R02", "HB-R03", "HB-R04", "HB-R05", "HB-R06", "HB-R07",
        "HB-R08", "HB-R09", "HB-R10", "HB-R11", "HB-R13", "HB-R16", "HB-R17",
        "HB-S04", "HB-S07", "HB-S10", "HB-P01", "HB-P04", "HB-F01", "HB-F02",
        "HB-F03", "HB-F07", "HB-F08", "HB-F09", "HB-X01", "HB-X02", "HB-X03",
        "HB-X04", "HB-C04",
      ],
    );
    expect(PROTOTYPE_ACT_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 40 }, (_, index) => `ACT-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_SAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_BAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(
      PROTOTYPE_BAL_CARDS.reduce<Record<string, number>>((counts, card) => {
        counts[card.primaryCategory] = (counts[card.primaryCategory] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({ ROMANCE: 17, PRIVACY: 2, MONEY_WORK: 6, ABSURD_TRAVEL: 5 });
    const selfieRewritePrompts = new Map<string, string>([
      ["ACT-009", "닫히는 문을 두 손으로 필사적으로 붙잡은 순간"],
      ["ACT-015", "앞을 보다가 어깨 너머로 급히 뒤를 돌아본 순간"],
      ["ACT-017", "계산 직전 지갑이 없다는 걸 알고 두 손을 들어 보인 순간"],
      ["ACT-018", "가격을 보고 뻗었던 손을 슬쩍 거두는 순간"],
      ["ACT-019", "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간"],
      ["ACT-023", "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간"],
      ["ACT-028", "얼굴 쪽으로 날아온 무언가를 두 손으로 막으려는 순간"],
      ["ACT-037", "신나게 어깨춤을 추다 문 열린 소리에 얼어붙은 순간"],
      ["ACT-039", "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간"],
      ["ACT-040", "멀리 있는 친구를 발견해 두 팔을 크게 흔드는 순간"],
    ] as const);
    expect(selfieRewritePrompts.size).toBe(10);
    for (const card of PROTOTYPE_ACT_CARDS) {
      const prompt = selfieRewritePrompts.get(card.id);
      if (prompt === undefined) continue;
      expect(card.prompt).toBe(prompt);
      expect(card.version).toBe(
        ["ACT-039", "ACT-040"].includes(card.id) ? 2 : 3,
      );
    }
    const revisedBalanceCardIds = new Set(["HB-S04", "HB-S07", "HB-F01", "HB-C04"]);
    expect(
      PROTOTYPE_BAL_CARDS.every((card) =>
        card.version === (revisedBalanceCardIds.has(card.id) ? 2 : 1)
      ),
    ).toBe(true);
    for (const removedId of ["HB-P07", "HB-F06", "HB-C01", "HB-C03", "HB-C06"]) {
      expect(PROTOTYPE_BAL_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-S04")).toMatchObject({
      version: 2,
      optionA: "애인의 모든 전애인 이름과 이별 이유 알기",
      optionB: "애인이 내 모든 전애인 이름과 이별 이유 알기",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-S07")).toMatchObject({
      version: 2,
      optionA: "애인이 친구들에게 우리가 싸운 이유를 매번 자세히 말하기",
      optionB: "내 친구가 애인에게 내가 털어놓은 연애 고민을 매번 자세히 말하기",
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

  it("alternates romance and variety cards while preserving the recent-card window", () => {
    const cards = [
      { id: "R1", version: 1, primaryCategory: "ROMANCE", optionA: "a", optionB: "b" },
      { id: "R2", version: 1, primaryCategory: "ROMANCE", optionA: "a", optionB: "b" },
      { id: "P1", version: 1, primaryCategory: "PRIVACY", optionA: "a", optionB: "b" },
      { id: "F1", version: 1, primaryCategory: "MONEY_WORK", optionA: "a", optionB: "b" },
    ] as const;

    expect(selectPrototypeBalanceCard(cards, new Set(["R1"]), "R1", () => 0).id)
      .toBe("P1");
    expect(selectPrototypeBalanceCard(cards, new Set(["P1"]), "P1", () => 0).id)
      .toBe("R1");
    expect(selectPrototypeBalanceCard(cards, new Set(["R1", "P1"]), "R1", () => 0).id)
      .toBe("F1");
  });

  it("keeps drawing when the preferred cadence pool has no fresh card", () => {
    const cards = [
      { id: "R1", version: 1, primaryCategory: "ROMANCE", optionA: "a", optionB: "b" },
      { id: "P1", version: 1, primaryCategory: "PRIVACY", optionA: "a", optionB: "b" },
    ] as const;
    expect(selectPrototypeBalanceCard(cards, new Set(["R1"]), "P1", () => 0).id)
      .toBe("P1");
  });
});
