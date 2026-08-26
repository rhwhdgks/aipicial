export interface PrototypeCookFoodCard {
  readonly id: string;
  readonly version: number;
  readonly foodName: string;
  readonly prompt: string;
}

export const PROTOTYPE_COOK_RECENT_CARD_LIMIT = 20;

function foodCard(
  id: string,
  foodName: string,
  version = 1,
): PrototypeCookFoodCard {
  return {
    id,
    version,
    foodName,
    prompt: `${foodName}에 들어가는 재료 한 가지를 입력하세요.`,
  };
}

/**
 * Fixed food-name-only deck. Ingredient knowledge and aliases deliberately do
 * not live in the server; live STRICT/LENIENT verdicts belong to Gemini.
 */
export const PROTOTYPE_COOK_CARDS: readonly PrototypeCookFoodCard[] = [
  foodCard("COOK-004", "부대찌개"),
  foodCard("COOK-005", "제육볶음"),
  foodCard("COOK-008", "닭갈비"),
  foodCard("COOK-009", "비빔밥"),
  foodCard("COOK-013", "잡채"),
  foodCard("COOK-015", "카레라이스"),
  foodCard("COOK-017", "칼국수"),
  foodCard("COOK-019", "냉면"),
  foodCard("COOK-023", "감자탕"),
  foodCard("COOK-024", "파전"),
  foodCard("COOK-027", "골뱅이무침"),
  foodCard("COOK-030", "닭똥집볶음"),
  foodCard("COOK-035", "순대볶음"),
  foodCard("COOK-038", "알탕"),
  foodCard("COOK-042", "신선로(궁중식 전골)", 2),
  foodCard("COOK-043", "부야베스(프랑스식 해산물 스튜)", 2),
  foodCard("COOK-044", "비프 웰링턴"),
  foodCard("COOK-046", "세비체"),
  foodCard("COOK-047", "샥슈카"),
  foodCard("COOK-049", "푸팟퐁커리"),
  foodCard("COOK-051", "마라탕"),
  foodCard("COOK-052", "감바스"),
  foodCard("COOK-053", "라자냐"),
  foodCard("COOK-054", "타코"),
  foodCard("COOK-055", "팟타이"),
  foodCard("COOK-056", "월남쌈"),
  foodCard("COOK-057", "깐풍기"),
  foodCard("COOK-058", "동파육"),
  foodCard("COOK-059", "오코노미야키"),
  foodCard("COOK-060", "나시고렝"),
  foodCard("COOK-061", "탕수육"),
  foodCard("COOK-062", "포케"),
  foodCard("COOK-063", "아귀찜"),
  foodCard("COOK-064", "곱도리탕"),
  foodCard("COOK-065", "모둠전"),
  foodCard("COOK-066", "해물누룽지탕"),
  foodCard("COOK-067", "육회"),
  foodCard("COOK-068", "마파두부"),
  foodCard("COOK-069", "보쌈"),
  foodCard("COOK-070", "밀푀유나베"),
  foodCard("COOK-071", "고추잡채"),
  foodCard("COOK-072", "갈비찜"),
  foodCard("COOK-073", "파에야"),
  foodCard("COOK-074", "분짜"),
];

function secureRandomUint32(): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0]!;
}

function uniformRandomIndex(length: number, randomUint32: () => number): number {
  if (!Number.isSafeInteger(length) || length < 1) {
    throw new Error("PROTOTYPE_COOK_CARD_POOL_EMPTY");
  }
  const uint32Range = 0x1_0000_0000;
  const acceptanceLimit = uint32Range - (uint32Range % length);
  while (true) {
    const value = randomUint32();
    if (!Number.isSafeInteger(value) || value < 0 || value >= uint32Range) {
      throw new Error("PROTOTYPE_COOK_RANDOM_INVALID");
    }
    if (value < acceptanceLimit) return value % length;
  }
}

/** Selects from non-recent cards, falling back to the full fixed deck only after exhaustion. */
export function selectPrototypeCookCard<T extends { readonly id: string }>(
  cards: readonly T[],
  recentCardIds: ReadonlySet<string>,
  randomUint32: () => number = secureRandomUint32,
): T {
  const freshCards = cards.filter((card) => !recentCardIds.has(card.id));
  const pool = freshCards.length > 0 ? freshCards : cards;
  return pool[uniformRandomIndex(pool.length, randomUint32)]!;
}
