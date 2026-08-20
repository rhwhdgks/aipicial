const prototypeAnswerSegmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

export function normalizePrototypeAnswer(
  value: string,
  maximumGraphemes: number,
): string | null {
  const normalized = value
    .normalize("NFC")
    .replace(/https?:\/\/[^\s]+|www\.[^\s]+/giu, " ")
    .replace(/[\u0000-\u001f\u007f]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  if (
    normalized.length === 0 ||
    [...prototypeAnswerSegmenter.segment(normalized)].length > maximumGraphemes
  ) {
    return null;
  }
  return normalized;
}
