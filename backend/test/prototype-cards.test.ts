import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_ACT_CARDS,
  PROTOTYPE_BAL_CARDS,
  PROTOTYPE_RECENT_CARD_LIMIT,
  PROTOTYPE_SAL_CARDS,
  selectPrototypeCard,
} from "../src/prototype/cards";

describe("prototype card registry", () => {
  it("contains the frozen-PRD SAL/ACT decks and the curated Hell Balance deck", () => {
    expect(PROTOTYPE_SAL_CARDS).toHaveLength(100);
    expect(PROTOTYPE_ACT_CARDS).toHaveLength(40);
    expect(PROTOTYPE_BAL_CARDS).toHaveLength(35);
    expect(PROTOTYPE_RECENT_CARD_LIMIT).toBe(20);

    expect(PROTOTYPE_SAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `SAL-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_BAL_CARDS.map((card) => card.id)).toEqual(
      [
        "HB-R01", "HB-R02", "HB-R03", "HB-R04", "HB-R05", "HB-R06", "HB-R07",
        "HB-R08", "HB-R09", "HB-R10", "HB-R11", "HB-R13", "HB-R16", "HB-R17",
        "HB-S04", "HB-S07", "HB-S10", "HB-P01", "HB-P04", "HB-P07", "HB-F01",
        "HB-F02", "HB-F03", "HB-F06", "HB-F07", "HB-F08", "HB-F09", "HB-X01",
        "HB-X02", "HB-X03", "HB-X04", "HB-C01", "HB-C03", "HB-C04", "HB-C06",
      ],
    );
    expect(PROTOTYPE_ACT_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 40 }, (_, index) => `ACT-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_SAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_BAL_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_ACT_CARDS.every((card) => card.version === 1 || card.version === 2))
      .toBe(true);
    expect(PROTOTYPE_BAL_CARDS.find((card) => card.id === "HB-P07")?.optionB)
      .toBe("지금 모인 친구들에게 내 통장 잔액과 빚을 전부 공개하기");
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
});
