// Word filters. Nicknames are checked against a broad list and refused at entry.
// Answers are judged by Gemini, which also flags inappropriate ones; the short
// list below only backs that up when no AI judgement is available.

import {
  NICKNAME_ALLOWED_WORDS,
  NICKNAME_BLOCKED_SYMBOLS,
  NICKNAME_BLOCKED_WORDS,
} from "./nickname-words";

/** Letters only, lower case: spaces, digits, punctuation and symbols are dropped. */
export function normalizeForFilter(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}]/gu, "");
}

function containsBlocked(
  text: string,
  blocked: readonly string[],
  allowed: readonly string[],
): boolean {
  let normalized = normalizeForFilter(text);
  for (const word of allowed) normalized = normalized.replaceAll(word, "");
  return blocked.some((word) => normalized.includes(word));
}

export function prototypeNicknameIsBlocked(name: string): boolean {
  return NICKNAME_BLOCKED_SYMBOLS.some((symbol) => name.includes(symbol)) ||
    containsBlocked(name, NICKNAME_BLOCKED_WORDS, NICKNAME_ALLOWED_WORDS);
}

/** Only strong swearing, slurs and sexual terms, so funny answers are not caught. */
const SEVERE_ANSWER_WORDS = [
  "씨발", "시발", "씨빨", "씨팔", "시팔", "ㅅㅂ", "ㅆㅂ", "개새끼", "개새기", "개색기", "병신", "븅신",
  "좆", "니애미", "니애비", "느금", "엠창", "한남충", "김치녀", "맘충", "틀딱", "짱깨", "쪽바리",
  "보지", "자지", "섹스", "강간", "야동", "창녀", "fuck", "shit", "bitch", "nigger", "nigga", "rape", "porn",
] as const;

export function prototypeAnswerIsSevere(answer: string): boolean {
  return containsBlocked(answer, SEVERE_ANSWER_WORDS, NICKNAME_ALLOWED_WORDS);
}
