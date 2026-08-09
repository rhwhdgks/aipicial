import { describe, expect, it } from "vitest";

import {
  PROTOTYPE_ACT_CARDS,
  PROTOTYPE_BAL_CARDS,
  PROTOTYPE_RECENT_CARD_LIMIT,
  PROTOTYPE_SAL_CARDS,
  selectPrototypeCard,
} from "../src/prototype/cards";

describe("prototype card registry", () => {
  it("contains the complete frozen-PRD SAL, ACT, and BAL playtest candidate decks", () => {
    expect(PROTOTYPE_SAL_CARDS).toHaveLength(100);
    expect(PROTOTYPE_ACT_CARDS).toHaveLength(40);
    expect(PROTOTYPE_BAL_CARDS).toHaveLength(60);
    expect(PROTOTYPE_RECENT_CARD_LIMIT).toBe(20);

    expect(PROTOTYPE_SAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 100 }, (_, index) => `SAL-${String(index + 1).padStart(3, "0")}`),
    );
    expect(PROTOTYPE_BAL_CARDS.map((card) => card.id)).toEqual(
      Array.from({ length: 60 }, (_, index) => `BAL-${String(index + 1).padStart(3, "0")}`),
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
