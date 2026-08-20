export interface PrototypeCookFoodCard {
  readonly id: string;
  readonly version: number;
  readonly foodName: string;
  readonly prompt: string;
}

export const PROTOTYPE_COOK_RECENT_CARD_LIMIT = 20;

function foodCard(id: string, foodName: string): PrototypeCookFoodCard {
  return {
    id,
    version: 1,
    foodName,
    prompt: `${foodName}에 들어가는 재료 한 가지를 입력하세요.`,
  };
}

/**
 * Fixed food-name-only deck. Ingredient knowledge and aliases deliberately do
 * not live in the server; live STRICT/LENIENT verdicts belong to Gemini.
 */
export const PROTOTYPE_COOK_CARDS: readonly PrototypeCookFoodCard[] = [
  foodCard("COOK-001", "김치찌개"),
  foodCard("COOK-002", "된장찌개"),
  foodCard("COOK-003", "순두부찌개"),
  foodCard("COOK-004", "부대찌개"),
  foodCard("COOK-005", "제육볶음"),
  foodCard("COOK-006", "소불고기"),
  foodCard("COOK-007", "닭볶음탕"),
  foodCard("COOK-008", "닭갈비"),
  foodCard("COOK-009", "비빔밥"),
  foodCard("COOK-010", "김밥"),
  foodCard("COOK-011", "떡볶이"),
  foodCard("COOK-012", "라면"),
  foodCard("COOK-013", "잡채"),
  foodCard("COOK-014", "볶음밥"),
  foodCard("COOK-015", "카레라이스"),
  foodCard("COOK-016", "돈가스"),
  foodCard("COOK-017", "칼국수"),
  foodCard("COOK-018", "잔치국수"),
  foodCard("COOK-019", "냉면"),
  foodCard("COOK-020", "삼계탕"),
  foodCard("COOK-021", "미역국"),
  foodCard("COOK-022", "계란말이"),
  foodCard("COOK-023", "감자탕"),
  foodCard("COOK-024", "파전"),
  foodCard("COOK-025", "치킨"),
  foodCard("COOK-026", "닭발"),
  foodCard("COOK-027", "골뱅이무침"),
  foodCard("COOK-028", "두부김치"),
  foodCard("COOK-029", "오돌뼈볶음"),
  foodCard("COOK-030", "닭똥집볶음"),
  foodCard("COOK-031", "소시지야채볶음"),
  foodCard("COOK-032", "콘치즈"),
  foodCard("COOK-033", "먹태구이"),
  foodCard("COOK-034", "오징어볶음"),
  foodCard("COOK-035", "순대볶음"),
  foodCard("COOK-036", "곱창볶음"),
  foodCard("COOK-037", "어묵탕"),
  foodCard("COOK-038", "알탕"),
  foodCard("COOK-039", "조개탕"),
  foodCard("COOK-040", "김치전"),
  foodCard("COOK-041", "어복쟁반"),
  foodCard("COOK-042", "신선로"),
  foodCard("COOK-043", "부야베스"),
  foodCard("COOK-044", "비프 웰링턴"),
  foodCard("COOK-045", "뵈프 부르기뇽"),
  foodCard("COOK-046", "세비체"),
  foodCard("COOK-047", "샥슈카"),
  foodCard("COOK-048", "바바가누쉬"),
  foodCard("COOK-049", "푸팟퐁커리"),
  foodCard("COOK-050", "터덕컨"),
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
