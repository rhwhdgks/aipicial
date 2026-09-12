# Per-game tone selection — 2026-09-12

## Scope and outcome

ACT, OBJ and COOK were frozen. Only three NAM/PIC/BAL tone paragraphs differed
from the pre-round source snapshot; a source comparison verified all other code,
scoring rules, schemas, retries and budgets were identical.

Twelve live logical calls / twelve HTTP requests succeeded without hedges or 429.
Each game used two cases (previous example and a new example), two synthetic answers
per case, and one call per profile. A/B order alternated by case. Neutral participant
IDs p1/p2 avoided exposing intended answer quality to the model. No production rooms,
participant data or deployment were involved. Starts were approximately 15 seconds apart.

Baseline is the local pre-round snapshot, not the older deployed prompt:
`/tmp/llmgame-tone-round-152OGb/baseline.ts`. Both profiles used unchanged current
dependencies. Source hashes, inputs and complete results are in the
[raw report](experiments/text-tone-round-1789215452854.json).

## Selection

- NAM: retain the reaction-style tone paragraph provisionally. For 마감임박 the
  candidate produced `퇴근 직전의 심장이 저절로 쫄깃해지는 이름이네요.` and for
  마민수 `너무 평범해서 동네 형을 부르는 줄 알았어요.` These are more game-like
  than a generic evaluation of humor. New 방탈출 received `자물쇠를 풀기보다 문을
  박차고 나갈 기세네요.` However 방민수 received `흔한 이름이라 숨을 곳이 마땅치
  않네요.`, a weak connection, possibly influenced by the neighboring escape answer.
  This is an improvement candidate, not proof that every response is good.
- PIC: reject this round's tone change and restore its pre-round paragraph. The
  candidate still said `보이는 그대로의 설명이라 웃음을 주기는 조금 아쉽습니다.`
  and `정장 차림으로 츄르 결제를 묻는 고양이의 모습이 능청스럽네요.` No clear
  improvement over the baseline's explanatory tone. Prior short-prose work remains.
- BAL: reject this round's tone change and restore its pre-round paragraph. It still
  used `겨울 선택의 실효성을 잘 설명했습니다` and `단순한 기호 외에 구체적인
  근거가 부족합니다`, not the desired direct everyday response. Prior short-prose
  work remains; do not equate changing sentence endings with a successful tone fix.
- ACT / OBJ / COOK: untouched throughout this round.

## Timing and limits

| Case | Baseline ms | Candidate ms |
| --- | --- | --- |
| NAM previous | 1346 | 1331 |
| NAM new | 1289 | 1231 |
| PIC previous | 1080 | 1258 |
| PIC new | 1229 | 1435 |
| BAL previous | 1467 | 1420 |
| BAL new | 1431 | 1319 |

All scored pairs preserved intended stronger/plain ordering. Scores still vary;
for example BAL new p1 changed 45 to 62. No human gold, blind reviewer panel,
safety holdout or repeated per-case sampling; these results cannot establish stable
score calibration, latency gains or general humor quality. PIC used supplied scene
text, not new image inputs. Timing is adapter-only.

105 regression tests passed on the experimental candidate. After selectively
restoring PIC/BAL, all 83 directly affected adapter/naming tests passed again,
along with typecheck and diff whitespace checks. Do not deploy
the all-three candidate from the raw report: the final worktree intentionally keeps
only its NAM change. Further PIC/BAL experiments remain open.
