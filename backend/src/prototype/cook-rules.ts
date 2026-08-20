export const PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES = 30;

export type PrototypeCookCriterion = "NORMAL" | "STRICT" | "LENIENT";
export type PrototypeCookVerdict = "PASS" | "FAIL";

export interface PrototypeCookJudgment {
  readonly verdict: PrototypeCookVerdict;
  readonly passed: boolean;
  readonly stars: 0 | 1;
  readonly reason: string;
}

const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

export function normalizePrototypeCookIngredient(value: string): string | null {
  if (/[\u0000-\u001f\u007f\r\n]/u.test(value)) return null;
  const normalized = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  if (
    normalized.length === 0 ||
    [...segmenter.segment(normalized)].length > PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES ||
    /[,/\\|;:]/u.test(normalized) ||
    /https?:\/\/|www\./iu.test(normalized)
  ) return null;
  return normalized;
}

function stableHash(value: string): number {
  let hash = 0x811c9dc5;
  for (const codePoint of value) {
    hash ^= codePoint.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193);
  }
  // FNV alone keeps visible patterns for similarly shaped round/participant IDs.
  // Apply a Murmur-style final avalanche before taking the 10-way bucket.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Per-submission private draw. The server-issued participant UUID supplies
 * entropy and the round ID makes each round fresh, while their stable pair
 * makes reconnects and retries resolve to the same 8:1:1 draw.
 */
export function selectPrototypeCookCriterion(input: {
  readonly roundId: string;
  readonly participantId: string;
}): PrototypeCookCriterion {
  if (input.roundId.length === 0 || input.participantId.length === 0) {
    throw new Error("PROTOTYPE_COOK_CRITERION_INPUT_INVALID");
  }
  const bucket = stableHash(`${input.roundId}\u0000${input.participantId}`) % 10;
  if (bucket < 8) return "NORMAL";
  return bucket === 8 ? "STRICT" : "LENIENT";
}

function result(verdict: PrototypeCookVerdict, reason: string): PrototypeCookJudgment {
  return {
    verdict,
    passed: verdict === "PASS",
    stars: verdict === "PASS" ? 1 : 0,
    reason,
  };
}

/** Deterministic provider-outage fallback; it never claims recipe knowledge. */
export function prototypeCookFallbackJudgment(input: {
  readonly foodName: string;
  readonly criterion: PrototypeCookCriterion;
  readonly participantId: string;
  readonly ingredient: string | null;
}): PrototypeCookJudgment {
  if (input.ingredient === null) {
    return result("FAIL", "제한 시간 안에 유효한 재료 한 가지를 제출하지 않아 탈락이에요.");
  }
  if (input.criterion === "STRICT") {
    return result(
      "FAIL",
      `${input.ingredient}는 오늘 ${input.foodName} 재료 회의에서 발언권이 접시 밖으로 밀려 탈락이에요.`,
    );
  }
  if (input.criterion === "LENIENT") {
    return result(
      "PASS",
      `${input.ingredient}는 오늘 ${input.foodName}의 빈자리를 먼저 예약해 통과예요.`,
    );
  }
  const key = `${input.foodName}\u0000${input.participantId}\u0000${input.ingredient}`;
  const verdict: PrototypeCookVerdict = stableHash(key) % 100 < 55 ? "PASS" : "FAIL";
  return verdict === "PASS"
    ? result("PASS", `${input.ingredient}가 오늘 ${input.foodName} 판정선을 넘어 통과예요.`)
    : result("FAIL", `${input.ingredient}는 오늘 ${input.foodName} 판정선을 넘지 못해 탈락이에요.`);
}
