import { normalizePrototypeAnswer } from "./answer-normalization";

export const PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES = 30;

export type PrototypeCookCriterion = "NORMAL" | "STRICT" | "LENIENT";
export type PrototypeCookVerdict = "PASS" | "FAIL";

export interface PrototypeCookJudgment {
  readonly verdict: PrototypeCookVerdict;
  readonly passed: boolean;
  readonly stars: 0 | 1;
  readonly reason: string;
}

export function normalizePrototypeCookIngredient(value: string): string | null {
  const normalized = normalizePrototypeAnswer(
    value,
    PROTOTYPE_COOK_INGREDIENT_MAX_GRAPHEMES,
  );
  if (
    normalized === null ||
    /[,/\\|;:]/u.test(normalized) ||
    normalized.length === 0
  ) return null;
  return normalized;
}

function forbiddenIngredientKey(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("ko-KR").replace(/\s+/gu, "");
}

/** Exact alias matching only; duplicate submissions remain valid and unrestricted. */
export function matchesPrototypeCookForbiddenIngredient(input: {
  readonly ingredient: string | null;
  readonly aliases: readonly string[] | undefined;
}): boolean {
  if (input.ingredient === null || input.aliases === undefined) return false;
  const ingredientKey = forbiddenIngredientKey(input.ingredient);
  return input.aliases.some((alias) => forbiddenIngredientKey(alias) === ingredientKey);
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
 * makes reconnects and retries resolve to the same 6:2:2 draw.
 */
export function selectPrototypeCookCriterion(input: {
  readonly roundId: string;
  readonly participantId: string;
}): PrototypeCookCriterion {
  if (input.roundId.length === 0 || input.participantId.length === 0) {
    throw new Error("PROTOTYPE_COOK_CRITERION_INPUT_INVALID");
  }
  const bucket = stableHash(`${input.roundId}\u0000${input.participantId}`) % 10;
  if (bucket < 6) return "NORMAL";
  return bucket < 8 ? "STRICT" : "LENIENT";
}

function result(verdict: PrototypeCookVerdict, reason: string): PrototypeCookJudgment {
  return {
    verdict,
    passed: verdict === "PASS",
    stars: verdict === "PASS" ? 1 : 0,
    reason,
  };
}

type CookFallbackReasonBuilder = (foodName: string, ingredient: string) => string;

const PASS_FALLBACK_REASONS: readonly CookFallbackReasonBuilder[] = [
  (food, ingredient) => `${ingredient}가 ${food}의 남는 수분을 잡아 식감을 살리므로 통과예요.`,
  (food, ingredient) => `${ingredient}를 마지막에 넣으면 향이 한 겹 올라와 ${food}의 끝맛을 살리므로 통과예요.`,
  (food, ingredient) => `${ingredient}가 ${food}의 간을 붙잡아 첫맛과 끝맛을 이어주므로 통과예요.`,
  (food, ingredient) => `${ingredient}가 열을 머금었다가 풀어 ${food}의 익는 속도를 맞추므로 통과예요.`,
];

const FAIL_FALLBACK_REASONS: readonly CookFallbackReasonBuilder[] = [
  (food, ingredient) => `${ingredient}가 ${food}의 수분을 먼저 먹어 식감이 한 덩어리로 무너지므로 탈락이에요.`,
  (food, ingredient) => `${ingredient}를 넣는 순간 향이 먼저 튀어 ${food}의 간이 흐트러지므로 탈락이에요.`,
  (food, ingredient) => `${ingredient}가 불의 열을 독점해 ${food}의 익는 타이밍을 놓치므로 탈락이에요.`,
  (food, ingredient) => `${ingredient} 때문에 ${food}의 단맛과 짠맛 순서가 뒤집혀 끝맛부터 나므로 탈락이에요.`,
];

const FORBIDDEN_FALLBACK_REASONS: readonly CookFallbackReasonBuilder[] = [
  (food, ingredient) => `${ingredient}가 ${food}의 첫맛부터 끝맛까지 독점해 한 숟갈째 결말이 나버리므로 탈락이에요.`,
  (food, ingredient) => `${ingredient}를 넣는 순간 ${food}의 향이 너무 일찍 완성돼 불이 할 일을 잃으므로 탈락이에요.`,
  (food, ingredient) => `${ingredient}가 ${food}의 중심을 너무 빨리 차지해 나머지 맛이 익을 순서를 잃으므로 탈락이에요.`,
  (food, ingredient) => `${ingredient} 때문에 ${food}의 간이 시작부터 정답인 척 굳어버리므로 탈락이에요.`,
];

function fallbackReason(input: {
  readonly foodName: string;
  readonly ingredient: string;
  readonly key: string;
  readonly verdict: PrototypeCookVerdict;
}): string {
  const builders = input.verdict === "PASS" ? PASS_FALLBACK_REASONS : FAIL_FALLBACK_REASONS;
  return builders[stableHash(`${input.key}\u0000${input.verdict}`) % builders.length]!(
    input.foodName,
    input.ingredient,
  );
}

/** Deterministic mock judging, missing answers, and mandatory forbidden-ingredient rejections. */
export function prototypeCookFallbackJudgment(input: {
  readonly foodName: string;
  readonly criterion: PrototypeCookCriterion;
  readonly participantId: string;
  readonly ingredient: string | null;
  readonly forbiddenIngredientLabel?: string | null;
}): PrototypeCookJudgment {
  if (input.ingredient === null) {
    return result("FAIL", "제한 시간 안에 유효한 재료 한 가지를 제출하지 않아 탈락이에요.");
  }
  const ingredient = input.ingredient;
  const key = `${input.foodName}\u0000${input.participantId}\u0000${ingredient}`;
  if (input.forbiddenIngredientLabel != null) {
    const reason = FORBIDDEN_FALLBACK_REASONS[stableHash(`${key}\u0000forbidden`) %
      FORBIDDEN_FALLBACK_REASONS.length]!(input.foodName, ingredient);
    return result("FAIL", reason);
  }
  if (input.criterion === "STRICT") {
    return result("FAIL", fallbackReason({
      foodName: input.foodName,
      ingredient,
      key,
      verdict: "FAIL",
    }));
  }
  if (input.criterion === "LENIENT") {
    return result("PASS", fallbackReason({
      foodName: input.foodName,
      ingredient,
      key,
      verdict: "PASS",
    }));
  }
  const verdict: PrototypeCookVerdict = stableHash(key) % 100 < 55 ? "PASS" : "FAIL";
  return result(verdict, fallbackReason({
    foodName: input.foodName,
    ingredient,
    key,
    verdict,
  }));
}
