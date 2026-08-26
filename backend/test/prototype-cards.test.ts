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
    expect(PROTOTYPE_ACT_CARDS).toHaveLength(38);
    expect(PROTOTYPE_BAL_CARDS).toHaveLength(39);
    expect(PROTOTYPE_RECENT_CARD_LIMIT).toBe(20);

    expect(PROTOTYPE_SAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `SAL-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_BAL_CARDS.map((card) => card.id)).toEqual(
      [
        "HB-R01", "HB-R02", "HB-R05", "HB-R07", "HB-R09", "HB-R17",
        "HB-R18", "HB-R19", "HB-R20", "HB-R21", "HB-R22", "HB-R23", "HB-P01",
        "HB-P04", "HB-P05", "HB-F01", "HB-F08", "HB-F10",
        "HB-F11", "HB-F12", "HB-F14", "HB-F15", "HB-F16", "HB-F17", "HB-X01",
        "HB-X03", "HB-X05", "HB-X06", "HB-X07", "HB-N01", "HB-N02", "HB-N03",
        "HB-N04", "HB-N05", "HB-N06", "HB-N07", "HB-N08", "HB-N09", "HB-C04",
      ],
    );
    expect(PROTOTYPE_ACT_CARDS.map((card) => card.id)).toEqual(
      [
        "ACT-001", "ACT-002", "ACT-003", "ACT-005", "ACT-006", "ACT-007",
        "ACT-011", "ACT-016", "ACT-019", "ACT-020", "ACT-022", "ACT-023",
        "ACT-027", "ACT-029", "ACT-030", "ACT-035", "ACT-036", "ACT-039",
        "ACT-041", "ACT-042", "ACT-043", "ACT-044", "ACT-045", "ACT-046",
        "ACT-047", "ACT-049", "ACT-050", "ACT-052", "ACT-053", "ACT-054",
        "ACT-055", "ACT-056", "ACT-057", "ACT-058", "ACT-059", "ACT-060",
        "ACT-061", "ACT-062",
      ],
    );
    expect(
      PROTOTYPE_ACT_CARDS.reduce<Record<string, number>>((counts, card) => {
        counts[card.primaryCategory] = (counts[card.primaryCategory] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({
      SURPRISE_PANIC: 5,
      PHYSICAL_REACTION: 5,
      SOCIAL_AWKWARD: 8,
      HIDDEN_EMOTION: 10,
      ACTION_POSE: 3,
      EMOTION_REVEAL: 7,
    });
    for (const removedId of [
      "ACT-008", "ACT-009", "ACT-012", "ACT-014", "ACT-017",
      "ACT-021", "ACT-024", "ACT-026", "ACT-028", "ACT-032",
      "ACT-033", "ACT-037", "ACT-038", "ACT-040", "ACT-004",
      "ACT-010", "ACT-013", "ACT-015", "ACT-018", "ACT-025",
      "ACT-031", "ACT-034", "ACT-048", "ACT-051",
    ]) {
      expect(PROTOTYPE_ACT_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
    expect(PROTOTYPE_SAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_BAL_CARDS.every((card) =>
      card.version === 1 || card.version === 2 || card.version === 3
    ))
      .toBe(true);
    expect(
      PROTOTYPE_BAL_CARDS.reduce<Record<string, number>>((counts, card) => {
        counts[card.primaryCategory] = (counts[card.primaryCategory] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({
      ROMANCE_PAST: 3,
      ROMANCE_DYNAMICS: 9,
      PRIVACY_REPUTATION: 7,
      MONEY_LOYALTY: 6,
      WORK_RELATIONSHIPS: 5,
      ABSURD_SOCIAL: 9,
    });
    const selfieRewritePrompts = new Map<string, string>([
      ["ACT-016", "기다리던 음식 냄새를 맡고 참지 못해 입맛을 다시는 순간"],
      ["ACT-019", "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간"],
      ["ACT-023", "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간"],
      ["ACT-029", "승리 세리머니를 하다 아직 한 문제가 남았다는 걸 알고 그대로 얼어붙은 순간"],
      ["ACT-039", "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간"],
    ] as const);
    expect(selfieRewritePrompts.size).toBe(5);
    for (const card of PROTOTYPE_ACT_CARDS) {
      const prompt = selfieRewritePrompts.get(card.id);
      if (prompt === undefined) continue;
      expect(card.prompt).toBe(prompt);
      expect(card.version).toBe(
        card.id === "ACT-016" || card.id === "ACT-039" ? 2 : 3,
      );
    }
    expect(
      PROTOTYPE_ACT_CARDS.every((card) => !/(두\s*손|두\s*팔|양손|양팔)/u.test(card.prompt)),
    ).toBe(true);
    expect(
      PROTOTYPE_ACT_CARDS.filter((card) => /^ACT-0(?:4[1-9]|5[0-9]|6[0-2])$/u.test(card.id))
        .map(({ id, prompt }) => [id, prompt]),
    ).toEqual([
      ["ACT-041", "한 사람에게 보낼 말을 단체 채팅방에 올린 걸 확인한 순간"],
      ["ACT-042", "취향과 정반대인 선물을 받고, 준 사람 앞에서 억지로 활짝 웃는 순간"],
      ["ACT-043", "발가락을 세게 찧었지만 소리를 내면 안 돼서 참는 순간"],
      ["ACT-044", "모두가 웃는 농담을 혼자 이해하지 못했지만 따라 웃는 순간"],
      ["ACT-045", "우연히 들린 대화에서 갑자기 내 이름이 나온 순간"],
      ["ACT-046", "비밀번호를 마지막 기회까지 틀린 순간"],
      ["ACT-047", "좋아하는 사람이 갑자기 바로 옆자리에 앉은 순간"],
      ["ACT-049", "코앞에 앉은 모기를 놓치지 않으려고 노려보는 순간"],
      ["ACT-050", "아무것도 하지 않았는데 모두가 나를 범인으로 지목한 순간"],
      ["ACT-052", "무서운 이야기를 비웃다가 바로 뒤에서 소리가 난 순간"],
      ["ACT-053", "모르는 사람을 아는 척했는데 상대가 내 이름을 물은 순간"],
      ["ACT-054", "내 실수 때문에 다른 사람이 혼나고 있어 말할지 고민하는 순간"],
      ["ACT-055", "승부에서 졌는데 상대가 너무 신나서 쿨한 척 엄지척하는 순간"],
      ["ACT-056", "상대의 뻔한 거짓말을 이미 알고 모르는 척 듣는 순간"],
      ["ACT-057", "축하해야 하지만 내가 원하던 상을 친구가 받은 순간"],
      ["ACT-058", "나를 험담하던 사람이 내가 옆에 있음을 알아챈 뒤 아무 말 없이 빤히 보는 순간"],
      ["ACT-059", "절대 안 울겠다고 버티는데 마지막 인사를 듣는 순간"],
      ["ACT-060", "기다리던 답장 알림인 줄 알았는데 광고였던 순간"],
      ["ACT-061", "이어폰이 연결된 줄 알고 크게 노래했는데 아니었던 순간"],
      ["ACT-062", "친구가 내 아이디어를 자기 것처럼 자랑하는데 화난 티를 못 내고 웃는 순간"],
    ]);
    const revisedBalanceCardVersions = new Map<string, number>([
      ["HB-F01", 2],
      ["HB-X03", 2],
      ["HB-C04", 3],
    ] as const);
    expect(
      PROTOTYPE_BAL_CARDS.every((card) =>
        card.version === (revisedBalanceCardVersions.get(card.id) ?? 1)
      ),
    ).toBe(true);
    for (const removedId of [
      "HB-P07", "HB-F06", "HB-C01", "HB-C03", "HB-C06",
      "HB-R03", "HB-R04", "HB-R11", "HB-R13", "HB-S07", "HB-F07",
      "HB-R08", "HB-R10", "HB-R16", "HB-S04", "HB-S10",
      "HB-F02", "HB-F13", "HB-X02", "HB-X04", "HB-X08",
      "HB-R06", "HB-F03", "HB-F09", "HB-N10",
    ]) {
      expect(PROTOTYPE_BAL_CARDS.some((card) => card.id === removedId)).toBe(false);
    }
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-F01")).toMatchObject({
      version: 2,
      optionA: "나 1억·절친 10억 받기",
      optionB: "나 5억·절친 0원 받기",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-C04")).toMatchObject({
      version: 3,
      optionA: "완벽한 일정이지만 여행 내내 생중계되기",
      optionB: "휴대폰 없이 떠나고 매일 행선지가 바뀌기",
    });
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-X03")).toMatchObject({
      version: 2,
      optionA: "평생 웃을 때마다 방귀 소리 나기",
      optionB: "평생 울 때마다 사이렌 소리 나기",
    });
    expect(PROTOTYPE_BAL_CARDS.filter((card) => card.id.startsWith("HB-N")))
      .toHaveLength(9);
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
