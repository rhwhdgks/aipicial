# Text-game prose comparison — 2026-09-12

Eight real adapter calls / eight HTTP requests succeeded, with two synthetic answers
per game and one baseline/candidate pair each. No hedge or rate limit occurred.
Baseline `7d7cf78`; candidate source hashes and exact inputs are recorded in the
[raw report](experiments/text-prose-1789212948107.json). Starts were approximately
15 seconds apart. Same model, score rules, schemas, token ceilings and retry settings;
only result-prose instructions changed. No production room or deployment was used.

| Game | Baseline time | Candidate time | Observation |
| --- | --- | --- | --- |
| NAM | 1.239 s | 1.196 s | Already short; little length improvement |
| PIC | 1.401 s | 1.222 s | 51/46 characters became 30/30; comic connection retained |
| BAL | 1.517 s | 1.521 s | Shorter reasoning; effectively identical latency |
| COOK | 1.317 s | 1.836 s | Shorter sentences, but slower in this pair |

## Wording review

- NAM candidate: `마감임박은 직장인의 공감을 완벽히 저격한 압권의 유머네요.`
  This is still generic inflated praise and repeats the full answer; the instruction
  alone did not eliminate those habits. The plain-name negative remained lower-scored.
- PIC candidate: `남극 환경을 직장인 에어컨 갈등으로 엮어 재치 있어요!`
  It keeps the specific reinterpretation without retelling the entire scene. Literal
  caption stays lower-scored. The tone is still praise rather than a dry punchline.
- BAL candidate: `의복 조절의 한계를 지적한 트레이드오프 분석이 명확하다.`
  The decisive reasoning survives, but `트레이드오프 분석` remains unnecessarily technical.
  The unsupported preference remains lower-scored (baseline 10, candidate 23).
- COOK candidate: `카카오의 유지방이 끓는 국물 위로 떠올라 붉은 고추기름의 대류 현상을 교란하므로 탈락이에요.`
  Verdict markers and assigned PASS/FAIL match in both profiles. The negative is an
  intentionally absurd game explanation, not a factual food-science claim. Both
  profiles still sound technical; the candidate does not become a crisp punchline.

All candidate results fit the advisory 60-character target in this sample. Scored
games preserve the stronger/weaker ordering, but totals vary; no score-equivalence
claim. One pair per game cannot establish a speed gain or robust quality improvement.
This is mainly a readability comparison, not a production latency benchmark.

## Recommendation

Keep the shorter direction, especially PIC/BAL, but do not claim every game is now
natural or funnier. A separate, user-approved wording refinement could discourage
inflated praise and technical jargon in NAM/COOK/BAL without shortening further.
No additional prompt changes or deployment were made as part of this comparison.

Runner: [benchmark_text_prose.mjs](../scripts/benchmark_text_prose.mjs), default
dry-run, explicit `--live`, maximum 8 logical / 16 HTTP calls, stop on HTTP 429.
Calls are billable and bypass room quota; each live run writes a new evidence file.
