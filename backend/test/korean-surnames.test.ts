import { describe, expect, it } from "vitest";
import { PUBLIC_KOREAN_SURNAMES_2015 } from "../src/prototype/korean-surnames";
import { PROTOTYPE_NAM_CARDS, PROTOTYPE_NAM_EXCLUDED_SURNAMES } from "../src/prototype/naming-cards";
import { selectPrototypeCard } from "../src/prototype/cards";

describe("public Korean surname dataset", () => {
  it("contains 191 distinct Hangul surnames without total/other classifications", () => {
    expect(PUBLIC_KOREAN_SURNAMES_2015).toHaveLength(191);
    expect(new Set(PUBLIC_KOREAN_SURNAMES_2015).size).toBe(191);
    expect(PUBLIC_KOREAN_SURNAMES_2015.every((name) => /^[가-힣]+$/u.test(name))).toBe(true);
    expect(PUBLIC_KOREAN_SURNAMES_2015).not.toContain("기타");
    expect(PUBLIC_KOREAN_SURNAMES_2015).not.toContain("전국");
    expect(PUBLIC_KOREAN_SURNAMES_2015).toEqual(expect.arrayContaining(["남궁", "제갈", "황보", "망절", "등정", "황목", "무본", "궉"]));
  });

  it("preserves the initial twenty card identities while appending the public dataset", () => {
    const legacy = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "고", "방"];
    expect(PROTOTYPE_NAM_CARDS).toHaveLength(182);
    for (let index = 0; index < legacy.length; index++) {
      expect(PROTOTYPE_NAM_CARDS[index]).toMatchObject({ id: `NAM${String(index + 1).padStart(2, "0")}`, surname: legacy[index] });
    }
    expect(new Set(PROTOTYPE_NAM_CARDS.map((card) => card.surname))).toEqual(
      new Set(PUBLIC_KOREAN_SURNAMES_2015.filter((name) => !PROTOTYPE_NAM_EXCLUDED_SURNAMES.has(name))),
    );
    expect(new Set(PROTOTYPE_NAM_CARDS.map((card) => card.id)).size).toBe(182);
  });

  it("drops surnames nobody can build a pun on without renumbering the rest", () => {
    expect([...PROTOTYPE_NAM_EXCLUDED_SURNAMES].sort()).toEqual(
      ["궉", "등정", "란", "랑", "려", "뢰", "망절", "무본", "황목"].sort(),
    );
    for (const surname of PROTOTYPE_NAM_EXCLUDED_SURNAMES) {
      expect(PUBLIC_KOREAN_SURNAMES_2015).toContain(surname);
    }
    expect(PROTOTYPE_NAM_CARDS.find((card) => card.surname === "후")?.id).toBe("NAM191");
  });

  it("makes every surname reachable exactly once in an unweighted selector cycle", () => {
    const selected = Array.from({ length: 182 }, (_, index) => selectPrototypeCard(PROTOTYPE_NAM_CARDS, new Set(), () => index).id);
    expect(new Set(selected).size).toBe(182);
    expect(selected[0]).toBe("NAM01");
    expect(selected[181]).toBe("NAM191");
    const recent = new Set(PROTOTYPE_NAM_CARDS.slice(0, 20).map((card) => card.id));
    expect(selectPrototypeCard(PROTOTYPE_NAM_CARDS, recent, () => 0).id).toBe("NAM21");
    expect(selectPrototypeCard(PROTOTYPE_NAM_CARDS, recent, () => 161).id).toBe("NAM191");
  });
});
