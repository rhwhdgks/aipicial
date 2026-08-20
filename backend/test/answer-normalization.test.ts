import { describe, expect, it } from "vitest";

import { normalizePrototypeAnswer } from "../src/prototype/answer-normalization";

describe("prototype answer normalization", () => {
  it("collapses line breaks and repeated whitespace", () => {
    expect(normalizePrototypeAnswer("첫째 줄\n\n  둘째 줄", 40)).toBe("첫째 줄 둘째 줄");
  });

  it("removes URLs before storing the answer", () => {
    expect(normalizePrototypeAnswer("이유는 여기 https://example.com/path 입니다", 40))
      .toBe("이유는 여기 입니다");
  });

  it("rejects an answer that is empty after cleanup", () => {
    expect(normalizePrototypeAnswer("\n https://example.com ", 40)).toBeNull();
  });

  it("applies the grapheme limit after cleanup", () => {
    expect(normalizePrototypeAnswer("가나다", 2)).toBeNull();
  });
});
