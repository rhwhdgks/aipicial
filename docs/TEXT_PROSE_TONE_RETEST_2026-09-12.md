# Text feedback tone retest — 2026-09-12

Eight real logical calls / eight HTTP requests succeeded; no hedge or rate limit.
Same synthetic two-answer cases as the first comparison; one pair per game.
Baseline remains deployed commit `7d7cf78`, candidate is the current shorter,
tone-refined worktree. This is not a paired comparison against the intermediate
short-only prompt; its prior outputs are historical context, not a controlled
isolation of the latest tone edit. Exact inputs, source hashes and responses:
[raw report](experiments/text-prose-1789215013199.json).

| Game | Baseline ms | Candidate ms | Baseline lengths | Candidate lengths |
| --- | --- | --- | --- | --- |
| NAM | 1512 | 1119 | 34 / 25 | 23 / 14 |
| PIC | 1421 | 1366 | 36 / 33 | 46 / 38 |
| BAL | 1546 | 1542 | 37 / 31 | 34 / 34 |
| COOK | 1233 | 1383 | 51 / 51 | 45 / 48 |

Lengths count characters including spaces. All candidate outputs are within the
60-character target; not all are shorter than baseline. Adapter-only timing does
not include room/UI work. One pair does not establish a performance improvement.

## Manual review

- NAM: `마감임박은 급박한 상황을 재치있게 살렸어.` / `마민수는 평범해서 아쉽네.`
  Inflated praise is absent, but these are plain assessments, not strong punchlines.
  Both still start with the complete name despite instructions, and use casual
  endings unlike PIC's polite endings. Concision is not proof of increased fun.
- PIC: the stronger title gets `회의실 책상에 앉은 모습에서 현실 직장인의 여름 에어컨 갈등을 재치 있게 짚었네요.`
  Grounded explanation survives, but it is longer and more explanatory than baseline.
- BAL: `의복 조절의 한계를 들어 겨울의 우위를 설득력 있게 제시했다.`
  The logic survives; phrasing remains somewhat formal. No clear humor improvement.
- COOK forced FAIL: `단맛이 끓으면서 김치의 유기산과 충돌해 냄비를 끈적한 용암으로 변질시키므로 탈락이에요.`
  Subjectively the visible absurd consequence is more game-like than baseline's
  fermentation explanation; some technical language remains intentionally. This is
  invented game reasoning, not food-science guidance. Conventional PASS and both
  fixed verdict markers remain correct.

Scored games retain stronger/weaker order, with totals differing by up to 11 points.
COOK PASS/FAIL matches the intended assignments in both profiles. No safety or
diverse holdout dataset was used. Do not claim all four games became funnier.

Recommendation: cooking direction looks promising; avoid adding more blanket
style restrictions to NAM/PIC, which can flatten humor. Show actual examples to the
user before further prompt changes. No prompt changes, commit or deployment were
made during this retest. 105 targeted regression tests, typecheck and diff checks
passed on the tested worktree.
