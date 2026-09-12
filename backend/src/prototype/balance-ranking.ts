/** Individual competition ranks, matching the other score-based games. */
export function rankPrototypeBalanceScores<T extends { total: number; seat_ordinal: number }>(
  scores: readonly T[],
  soloPractice: boolean,
): (T & { competitionRank: number; stars: number })[] {
  const sorted = [...scores].sort((left, right) =>
    right.total - left.total || left.seat_ordinal - right.seat_ordinal);
  let previousTotal: number | null = null;
  let previousRank = 0;
  return sorted.map((score, index) => {
    const competitionRank = score.total === previousTotal ? previousRank : index + 1;
    previousTotal = score.total;
    previousRank = competitionRank;
    const stars = soloPractice ? 0
      : competitionRank === 1 ? 5 : competitionRank === 2 ? 3 : competitionRank === 3 ? 2 : 1;
    return { ...score, competitionRank, stars };
  });
}
