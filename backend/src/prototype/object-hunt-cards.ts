export const PROTOTYPE_OBJ_CARD_CATEGORIES = ["KO_INITIAL", "EN_INITIAL", "COLOR", "SHAPE", "STATE"] as const;
export type PrototypeObjCardCategory = typeof PROTOTYPE_OBJ_CARD_CATEGORIES[number];
export interface PrototypeObjCondition {
  readonly type: PrototypeObjCardCategory;
  readonly value: string;
}
export interface PrototypeObjCard {
  readonly id: string;
  readonly version: number;
  readonly prompt: string;
  readonly category: PrototypeObjCardCategory;
  readonly condition: PrototypeObjCondition;
}
export const PROTOTYPE_OBJ_RECENT_CARD_LIMIT = 20;
export const PROTOTYPE_OBJ_CARDS: readonly PrototypeObjCard[] = [
  { id: "OBJ2-01", version: 3, prompt: "초성 ‘ㄱ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄱ" } },
  { id: "OBJ2-02", version: 3, prompt: "초성 ‘ㄴ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄴ" } },
  { id: "OBJ2-03", version: 3, prompt: "초성 ‘ㄷ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄷ" } },
  { id: "OBJ2-04", version: 3, prompt: "초성 ‘ㅁ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅁ" } },
  { id: "OBJ2-05", version: 3, prompt: "초성 ‘ㅂ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅂ" } },
  { id: "OBJ2-06", version: 3, prompt: "초성 ‘ㅅ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅅ" } },
  { id: "OBJ2-07", version: 3, prompt: "초성 ‘ㅇ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅇ" } },
  { id: "OBJ2-08", version: 3, prompt: "초성 ‘ㅈ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅈ" } },
  { id: "OBJ2-09", version: 3, prompt: "초성 ‘ㅊ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅊ" } },
  { id: "OBJ2-10", version: 3, prompt: "초성 ‘ㅋ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅋ" } },
  { id: "OBJ2-11", version: 3, prompt: "초성 ‘ㅌ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅌ" } },
  { id: "OBJ2-12", version: 3, prompt: "초성 ‘ㅍ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅍ" } },
  { id: "OBJ2-13", version: 3, prompt: "초성 ‘ㅎ’으로 시작하는 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅎ" } },
  { id: "OBJ2-14", version: 3, prompt: "영어 ‘A’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "A" } },
  { id: "OBJ2-15", version: 3, prompt: "영어 ‘B’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "B" } },
  { id: "OBJ2-16", version: 3, prompt: "영어 ‘C’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "C" } },
  { id: "OBJ2-17", version: 3, prompt: "영어 ‘P’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "P" } },
  { id: "OBJ2-18", version: 3, prompt: "영어 ‘S’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "S" } },
  { id: "OBJ2-19", version: 3, prompt: "영어 ‘T’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "T" } },
  { id: "OBJ2-20", version: 3, prompt: "대부분 빨간 물건", category: "COLOR", condition: { type: "COLOR", value: "RED" } },
  { id: "OBJ2-21", version: 3, prompt: "대부분 파란 물건", category: "COLOR", condition: { type: "COLOR", value: "BLUE" } },
  { id: "OBJ2-22", version: 3, prompt: "대부분 노란 물건", category: "COLOR", condition: { type: "COLOR", value: "YELLOW" } },
  { id: "OBJ2-23", version: 3, prompt: "대부분 초록색인 물건", category: "COLOR", condition: { type: "COLOR", value: "GREEN" } },
  { id: "OBJ2-24", version: 3, prompt: "대부분 하얀 물건", category: "COLOR", condition: { type: "COLOR", value: "WHITE" } },
  { id: "OBJ2-25", version: 3, prompt: "대부분 검은 물건", category: "COLOR", condition: { type: "COLOR", value: "BLACK" } },
  { id: "OBJ2-26", version: 3, prompt: "둥근 물건", category: "SHAPE", condition: { type: "SHAPE", value: "ROUND" } },
  { id: "OBJ2-27", version: 3, prompt: "직사각형 물건", category: "SHAPE", condition: { type: "SHAPE", value: "RECTANGULAR" } },
  { id: "OBJ2-28", version: 3, prompt: "뚜껑이 열린 물건", category: "STATE", condition: { type: "STATE", value: "OPEN_LID" } },
  { id: "OBJ2-29", version: 3, prompt: "안이 빈 용기", category: "STATE", condition: { type: "STATE", value: "EMPTY_CONTAINER" } },
  { id: "OBJ2-30", version: 3, prompt: "물방울이 맺힌 물건", category: "STATE", condition: { type: "STATE", value: "VISIBLE_DROPLETS" } },
];

function secureRandomUint32(): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0]!;
}

/** Never reintroduce recent cards just to avoid a consecutive category. */
export function selectPrototypeObjCard<T extends Pick<PrototypeObjCard, "id" | "category">>(
  cards: readonly T[],
  recentCardIds: ReadonlySet<string>,
  previousCategory?: PrototypeObjCardCategory,
  randomUint32: () => number = secureRandomUint32,
): T {
  const fresh = cards.filter((card) => !recentCardIds.has(card.id));
  const varied = fresh.filter((card) => card.category !== previousCategory);
  const pool = varied.length > 0 ? varied : fresh;
  if (pool.length === 0) throw new Error("PROTOTYPE_OBJ_CARD_POOL_EMPTY");
  const range = 0x1_0000_0000;
  const limit = range - (range % pool.length);
  while (true) {
    const value = randomUint32();
    if (!Number.isSafeInteger(value) || value < 0 || value >= range) {
      throw new Error("PROTOTYPE_OBJ_RANDOM_INVALID");
    }
    if (value < limit) return pool[value % pool.length]!;
  }
}
