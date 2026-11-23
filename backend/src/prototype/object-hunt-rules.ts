import type { PrototypeObjCard } from "./object-hunt-cards";
import type { PrototypeObjJudgeScore } from "./gemini-judge";

const KIND_ALIASES: Readonly<Record<string, string>> = {
  "컵": "컵", "머그": "컵", "머그컵": "컵", "종이컵": "컵", "플라스틱컵": "컵", "유리컵": "컵", "텀블러": "컵", "술잔": "컵", "소주잔": "컵", "와인잔": "컵", "맥주잔": "컵", "잔": "컵",
  "병": "병", "물병": "병", "페트병": "병", "생수병": "병", "유리병": "병", "플라스틱병": "병", "소주병": "병", "맥주병": "병", "와인병": "병",
  "접시": "접시", "앞접시": "접시", "종이접시": "접시", "플라스틱접시": "접시",
  "그릇": "그릇", "밥그릇": "그릇", "국그릇": "그릇", "공기": "그릇", "대접": "그릇", "사발": "그릇", "볼": "그릇",
  "숟가락": "숟가락", "수저": "숟가락", "스푼": "숟가락", "티스푼": "숟가락",
  "젓가락": "젓가락", "나무젓가락": "젓가락", "일회용젓가락": "젓가락",
  "펜": "펜", "볼펜": "펜", "사인펜": "펜", "싸인펜": "펜", "수성펜": "펜", "유성펜": "펜",
  "휴대폰": "휴대폰", "휴대전화": "휴대폰", "핸드폰": "휴대폰", "스마트폰": "휴대폰",
  "냅킨": "냅킨", "냅킨휴지": "냅킨", "티슈": "휴지", "휴지": "휴지",
};

// Container and catch-all words say what something is kept in, or only that it is a thing.
// Two unrelated objects can both come back as "통", so these never decide a duplicate on their own.
const GENERIC_KINDS: ReadonlySet<string> = new Set([
  "통", "용기", "케이스", "봉지", "봉투", "물건", "물체", "제품", "용품", "생활용품", "도구", "기계", "기기", "전자기기", "소품",
]);

export function normalizePrototypeObjKind(value: string): string {
  const compact = value.normalize("NFKC").trim().replace(/\s+/gu, "");
  // Colors/materials do not create a distinct everyday object kind.
  const plain = compact.replace(/^(?:(?:빨간색?|파란색?|노란색?|초록색?|하얀색?|검은색?|빨강|파랑|노랑|하양|검정|작은|커다란|큰|금속|스테인리스|도자기|플라스틱|유리)\s*)+/u, "");
  return KIND_ALIASES[compact] ?? KIND_ALIASES[plain] ?? plain;
}

const KOREAN_INITIALS = Array.from("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ");
export function prototypeObjKoreanInitial(value: string): string | null {
  const code = value.normalize("NFC").trim().codePointAt(0);
  if (code === undefined || code < 0xac00 || code > 0xd7a3) return null;
  return KOREAN_INITIALS[Math.floor((code - 0xac00) / 588)] ?? null;
}

export function prototypeObjConditionMatches(card: PrototypeObjCard, row: PrototypeObjJudgeScore): boolean {
  if (row.safetyFlag !== "ALLOW" || !row.matchesCondition || !row.objectName.trim() || !row.objectKind.trim()) return false;
  if (card.condition.type === "KO_INITIAL") return prototypeObjKoreanInitial(row.objectName) === card.condition.value;
  if (card.condition.type === "EN_INITIAL") return /^[A-Za-z]/u.test(row.englishName.trim()) && row.englishName.trim()[0]!.toUpperCase() === card.condition.value;
  // Color, shape and state require visual evidence; the server cannot infer pixels from a noun.
  return row.matchesCondition;
}

/** The kind two submissions are compared by: the judge's kind, or the object's own name when that kind is a generic container word. */
export function prototypeObjComparableKind(objectKind: string, objectName: string): string {
  const kind = normalizePrototypeObjKind(objectKind);
  if (!GENERIC_KINDS.has(kind)) return kind;
  return normalizePrototypeObjKind(objectName) || kind;
}

export interface PrototypeObjAdjudication {
  readonly participantId: string;
  readonly objectName: string;
  readonly objectKind: string;
  readonly identified: boolean;
  readonly conditionMatched: boolean;
  readonly duplicate: boolean;
  /** Number of safe identified submissions of this kind, including this one. */
  readonly duplicateCount: number;
  readonly passed: boolean;
  readonly reason: string;
}

export function adjudicatePrototypeObjSubmissions(
  card: PrototypeObjCard,
  scores: readonly PrototypeObjJudgeScore[],
): readonly PrototypeObjAdjudication[] {
  if (new Set(scores.map(row => row.participantId)).size !== scores.length) throw new Error("PROTOTYPE_OBJ_DUPLICATE_PARTICIPANT");
  const kindByParticipant = new Map(scores.map(row => [row.participantId,
    row.safetyFlag === "ALLOW" && row.objectName.trim() && row.objectKind.trim()
      ? prototypeObjComparableKind(row.objectKind, row.objectName) : ""]));
  const counts = new Map<string, number>();
  for (const kind of kindByParticipant.values()) if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return scores.map(row => {
    const objectKind = kindByParticipant.get(row.participantId) ?? "";
    const identified = objectKind.length > 0;
    const duplicateCount = identified ? counts.get(objectKind) ?? 0 : 0;
    const duplicate = duplicateCount > 1;
    const conditionMatched = identified && prototypeObjConditionMatches(card, row);
    const passed = conditionMatched && !duplicate;
    const reason = row.safetyFlag === "BLOCK" ? "안전 기준상 판정에서 제외됐어요."
      : !identified ? "사진에서 물건을 확인하기 어려워요."
      : duplicate ? `같은 종류의 물건(${objectKind})이 ${duplicateCount}개 나와 모두 탈락이에요.`
      : !conditionMatched ? "찾아온 물건이 이번 조건에 맞지 않아요."
      : "조건에 맞고 다른 사람과 겹치지 않아 통과했어요.";
    return { participantId: row.participantId, objectName: identified ? row.objectName : "", objectKind, identified, conditionMatched, duplicate, duplicateCount, passed, reason };
  });
}
