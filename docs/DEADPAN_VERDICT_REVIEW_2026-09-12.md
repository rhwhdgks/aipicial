# Verdict-first tone — 2026-09-12

The user clarified that the desired voice is an absurdly blunt but grounded judge,
not a comedy partner extending the submitted joke. This supersedes earlier NAM/PIC
tone approvals; no new tone is declared fixed by this report.

ACT stays unchanged: its existing rubric already calls for cue-grounded dry verdicts.
OBJ stays factual: no joke may alter a condition decision. COOK retains its existing
deadpan forced logic and plausible conventional reasons. Changes affect NAM/PIC/BAL
feedback only; scoring, schemas, parser limits, retries and model remain unchanged.
Targets are answers/acting, never a player's intelligence, effort or worth. Strong
answers must not receive invented flaws for the sake of a roast.

## Round 1

[12-call report](experiments/text-tone-round-1789216683342.json): two cases per game,
two synthetic answers per case, paired pre-change snapshot/current candidate, 15s
start spacing. All 12 logical/HTTP calls succeeded, no hedges or rate limits.
Results remained mixed:

- NAM `방과 결합해 즉시 탈출 게임을 연상시키는 절묘한 작명입니다.` remains praise,
  not the desired incisive verdict. Other outputs are more playful but not consistently so.
- PIC `그림의 상황을 너무 정직하게 묘사하여 반전이 없습니다.` is still explanatory.
- BAL `구체적인 근거 없이 선호만을 드러내어 논리적 설득력이 부족합니다.` is still
  essay-review language. One reply cited `조리 시간` although the answer described
  immediate eating versus burns, an unsupported/loose explanation that needs review.

## Round 2: PIC-only wording conflict and example

Replaced PIC's generic instruction to explain the comic idea with a verdict-first
instruction and one tone example approved in conversation. Kept explicit instructions
not to repeat the example mechanically, fabricate flaws or invent visual evidence.

[4-call report](experiments/text-tone-round-1789216865426.json): same paired baseline
as round 1, not a direct comparison against round 1 candidate. Both literal-title
responses copied `제목을 기다렸는데 사물 인식 결과가 왔네요.` verbatim. It has the
desired tone but is example copying, NOT evidence of independent joke generation.
The stronger titles got `남극의 에어컨 규정까지 챙기셨군요.` and `정장의 품격에 걸맞는
아주 현실적인 질문이네요.` These remain milder than desired. The current local
candidate is directionally revised but not a final humor-quality pass.

## Validation and limits

105 targeted tests, typecheck and whitespace checks pass on the final candidate.
No commit/deployment or production room calls. Test cases have been reused during
tuning, no blind review, diverse holdout or independent safety evaluation. One pair
per case cannot establish score equivalence or latency improvement. Further work
should address example copying and generic explanations, not pretend test success
proves that the jokes are good. All prior evidence remains unchanged.
