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
  { id: "OBJ2-01", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㄱ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄱ" } },
  { id: "OBJ2-02", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㄴ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄴ" } },
  { id: "OBJ2-03", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㄷ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㄷ" } },
  { id: "OBJ2-04", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅁ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅁ" } },
  { id: "OBJ2-05", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅂ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅂ" } },
  { id: "OBJ2-06", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅅ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅅ" } },
  { id: "OBJ2-07", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅇ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅇ" } },
  { id: "OBJ2-08", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅈ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅈ" } },
  { id: "OBJ2-09", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅊ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅊ" } },
  { id: "OBJ2-10", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅋ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅋ" } },
  { id: "OBJ2-11", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅌ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅌ" } },
  { id: "OBJ2-12", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅍ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅍ" } },
  { id: "OBJ2-13", version: 2, prompt: "이름의 첫 글자 초성이 ‘ㅎ’인 물건", category: "KO_INITIAL", condition: { type: "KO_INITIAL", value: "ㅎ" } },
  { id: "OBJ2-14", version: 2, prompt: "영어 이름이 ‘A’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "A" } },
  { id: "OBJ2-15", version: 2, prompt: "영어 이름이 ‘B’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "B" } },
  { id: "OBJ2-16", version: 2, prompt: "영어 이름이 ‘C’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "C" } },
  { id: "OBJ2-17", version: 2, prompt: "영어 이름이 ‘P’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "P" } },
  { id: "OBJ2-18", version: 2, prompt: "영어 이름이 ‘S’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "S" } },
  { id: "OBJ2-19", version: 2, prompt: "영어 이름이 ‘T’로 시작하는 물건", category: "EN_INITIAL", condition: { type: "EN_INITIAL", value: "T" } },
  { id: "OBJ2-20", version: 2, prompt: "빨강이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "RED" } },
  { id: "OBJ2-21", version: 2, prompt: "파랑이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "BLUE" } },
  { id: "OBJ2-22", version: 2, prompt: "노랑이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "YELLOW" } },
  { id: "OBJ2-23", version: 2, prompt: "초록이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "GREEN" } },
  { id: "OBJ2-24", version: 2, prompt: "하양이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "WHITE" } },
  { id: "OBJ2-25", version: 2, prompt: "검정이 주된 색인 물건", category: "COLOR", condition: { type: "COLOR", value: "BLACK" } },
  { id: "OBJ2-26", version: 2, prompt: "주된 형태가 둥근 물건", category: "SHAPE", condition: { type: "SHAPE", value: "ROUND" } },
  { id: "OBJ2-27", version: 2, prompt: "주된 형태가 직사각형인 물건", category: "SHAPE", condition: { type: "SHAPE", value: "RECTANGULAR" } },
  { id: "OBJ2-28", version: 2, prompt: "뚜껑이 열려 있는 물건", category: "STATE", condition: { type: "STATE", value: "OPEN_LID" } },
  { id: "OBJ2-29", version: 2, prompt: "안이 비어 있는 용기", category: "STATE", condition: { type: "STATE", value: "EMPTY_CONTAINER" } },
  { id: "OBJ2-30", version: 2, prompt: "표면에 물방울이 보이는 물건", category: "STATE", condition: { type: "STATE", value: "VISIBLE_DROPLETS" } },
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
