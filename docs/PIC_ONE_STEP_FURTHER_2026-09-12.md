# PIC one-step-further trial — 2026-09-12

User rejected the earlier reaction-only tone as insufficiently funny. Change only
PIC tone to accept the title's joke and add one concrete consequence or reversal,
not merely describe the scene or praise the title. No target-answer examples were
embedded. Score rules, other games, transport and parsers remain unchanged.

Two iterations, each four real logical/HTTP calls on the same two synthetic cases
with two answers each. Baseline is the reaction-style source snapshot at
`/tmp/llmgame-tone-round-152OGb/pic-escalation-baseline.ts`. Both iterations compare
against that baseline, not directly against each other. No independent holdout,
no safety set and no production rooms. Both preserve stronger/plain score order.

## Iteration 1

[Evidence](experiments/text-tone-round-1789215951724.json).
Candidate cat-title reply: `츄르로 계산하면 잔돈 대신 하품을 받게 됩니다.`
The reply adds a new consequence, but its connection is loose. A literal-title
reply ended with `옆자리 동료의 조는 모습이라도 상상해 보세요.`, unwanted coaching.
Therefore add explicit no-coaching/no-improved-answer advice and short-clause guidance.

## Iteration 2 — current local candidate, not approved/fixed

[Evidence](experiments/text-tone-round-1789216004660.json).
Candidate examples:

- `남극의 회의실에서도 규정 온도를 지켜야 하니 서류 대신 부채를 쥐여줘야겠군요.`
- `정장 차림으로 츄르를 내밀면 편의점 점장도 당황해서 외상으로 처리해 드릴 거예요.`
- Literal cat title: `있는 그대로를 적어두니 증명사진을 찍으러 온 서류처럼 너무 정직해서 오히려 웃음기가 사라지네요.`

The candidate now extends premises, but still overexplains; the literal-title
comparison is awkward. Do not label this a humor-quality pass. Fictional extensions
are jokes, not claims that a fan, convenience-store manager or other added details
are visible in the image. No observed coaching in iteration 2, which is not proof
of reliable adherence. Both cases have been used repeatedly during tuning.

Candidate adapter times in iteration 2 were 1937 / 1496 ms; no speed improvement
claim. 36 naming/hedge regression tests, typecheck and diff checks passed on the
final local candidate. No commit or deployment; other fixed games remain unchanged.
