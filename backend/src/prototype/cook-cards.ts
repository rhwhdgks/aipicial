export interface PrototypeCookFoodCard {
  readonly id: string;
  readonly version: number;
  readonly foodName: string;
  readonly prompt: string;
  readonly forbiddenIngredient?: {
    readonly label: string;
    readonly aliases: readonly string[];
  };
}

export const PROTOTYPE_COOK_RECENT_CARD_LIMIT = 20;

function foodCard(
  id: string,
  foodName: string,
  version = 1,
  forbiddenIngredient?: PrototypeCookFoodCard["forbiddenIngredient"],
): PrototypeCookFoodCard {
  return {
    id,
    version,
    foodName,
    prompt: `${foodName}에 들어가는 재료 한 가지를 입력하세요.`,
    ...(forbiddenIngredient === undefined ? {} : { forbiddenIngredient }),
  };
}

function forbiddenIngredient(
  label: string,
  aliases: readonly string[],
): NonNullable<PrototypeCookFoodCard["forbiddenIngredient"]> {
  return { label, aliases };
}

/**
 * Fixed food-name deck. Only easy cards carry one narrow, publicly displayed
 * forbidden-ingredient rule; every other ingredient judgment belongs to Gemini.
 */
export const PROTOTYPE_COOK_CARDS: readonly PrototypeCookFoodCard[] = [
  foodCard("COOK-004", "부대찌개", 2, forbiddenIngredient("햄·소시지", [
    "햄", "소시지", "소세지", "스팸",
  ])),
  foodCard("COOK-005", "제육볶음", 2, forbiddenIngredient("돼지고기", [
    "돼지고기", "돼지", "제육",
  ])),
  foodCard("COOK-008", "닭갈비", 2, forbiddenIngredient("닭", ["닭", "닭고기"])),
  foodCard("COOK-009", "비빔밥", 2, forbiddenIngredient("밥", ["밥", "쌀", "쌀밥"])),
  foodCard("COOK-013", "잡채", 2, forbiddenIngredient("당면", ["당면"])),
  foodCard("COOK-015", "카레라이스", 2, forbiddenIngredient("카레", [
    "카레", "카레가루", "커리",
  ])),
  foodCard("COOK-017", "칼국수", 2, forbiddenIngredient("면", ["면", "칼국수면"])),
  foodCard("COOK-019", "냉면", 2, forbiddenIngredient("면", [
    "면", "냉면사리",
  ])),
  foodCard("COOK-023", "감자탕", 2, forbiddenIngredient("감자", ["감자"])),
  foodCard("COOK-024", "파전", 2, forbiddenIngredient("파", [
    "파", "대파", "쪽파", "실파",
  ])),
  foodCard("COOK-027", "골뱅이무침", 2, forbiddenIngredient("골뱅이", ["골뱅이"])),
  foodCard("COOK-030", "닭똥집볶음", 2, forbiddenIngredient("닭똥집", [
    "닭똥집", "똥집", "닭근위", "근위",
  ])),
  foodCard("COOK-035", "순대볶음", 2, forbiddenIngredient("순대", ["순대"])),
  foodCard("COOK-038", "알탕", 2, forbiddenIngredient("생선알", [
    "생선알", "명란", "대구알",
  ])),
  foodCard("COOK-042", "신선로(궁중식 전골)", 2),
  foodCard("COOK-043", "부야베스(프랑스식 해산물 스튜)", 2),
  foodCard("COOK-044", "비프 웰링턴", 2, forbiddenIngredient("소고기", [
    "소고기", "쇠고기", "한우", "비프",
  ])),
  foodCard("COOK-046", "세비체"),
  foodCard("COOK-047", "샥슈카", 2, forbiddenIngredient("계란", [
    "계란", "달걀",
  ])),
  foodCard("COOK-049", "푸팟퐁커리", 2, forbiddenIngredient("게", [
    "게", "꽃게", "게살", "크랩",
  ])),
  foodCard("COOK-051", "마라탕"),
  foodCard("COOK-052", "감바스", 2, forbiddenIngredient("새우", [
    "새우", "대하", "칵테일새우",
  ])),
  foodCard("COOK-053", "라자냐", 2, forbiddenIngredient("라자냐면", [
    "라자냐면", "라자냐시트", "파스타면",
  ])),
  foodCard("COOK-054", "타코"),
  foodCard("COOK-055", "팟타이"),
  foodCard("COOK-056", "월남쌈", 2, forbiddenIngredient("라이스페이퍼", [
    "라이스페이퍼", "월남쌈피",
  ])),
  foodCard("COOK-057", "깐풍기", 2, forbiddenIngredient("닭고기", [
    "닭", "닭고기",
  ])),
  foodCard("COOK-058", "동파육", 2, forbiddenIngredient("돼지고기", [
    "돼지고기", "돼지", "삼겹살", "오겹살",
  ])),
  foodCard("COOK-059", "오코노미야키"),
  foodCard("COOK-060", "나시고렝", 2, forbiddenIngredient("밥", [
    "밥", "쌀", "쌀밥",
  ])),
  foodCard("COOK-061", "탕수육", 2, forbiddenIngredient("돼지고기", [
    "돼지고기", "돼지",
  ])),
  foodCard("COOK-062", "포케"),
  foodCard("COOK-063", "아귀찜", 2, forbiddenIngredient("아귀", ["아귀", "아구"])),
  foodCard("COOK-064", "곱도리탕", 2, forbiddenIngredient("곱창", [
    "곱창", "소곱창", "한우곱창",
  ])),
  foodCard("COOK-065", "모둠전"),
  foodCard("COOK-066", "해물누룽지탕", 2, forbiddenIngredient("누룽지", [
    "누룽지", "찹쌀누룽지",
  ])),
  foodCard("COOK-067", "육회", 2, forbiddenIngredient("소고기", [
    "소고기", "쇠고기", "한우",
  ])),
  foodCard("COOK-068", "마파두부", 2, forbiddenIngredient("두부", [
    "두부", "연두부", "순두부",
  ])),
  foodCard("COOK-069", "보쌈", 2, forbiddenIngredient("돼지고기", [
    "돼지고기", "돼지", "삼겹살",
  ])),
  foodCard("COOK-070", "밀푀유나베", 2, forbiddenIngredient("배추", [
    "배추", "알배추", "쌈배추",
  ])),
  foodCard("COOK-071", "고추잡채", 2, forbiddenIngredient("피망·고추", [
    "피망", "고추", "풋고추", "파프리카", "청피망",
  ])),
  foodCard("COOK-072", "갈비찜", 2, forbiddenIngredient("갈비", [
    "갈비", "갈빗살", "소갈비", "돼지갈비",
  ])),
  foodCard("COOK-073", "파에야", 2, forbiddenIngredient("쌀", [
    "쌀", "밥", "쌀밥",
  ])),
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
