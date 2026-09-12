# Photo judge mixed-control follow-up — 2026-09-12

## Decision

Keep compact prose opt-in. The synthetic sample favors shorter ACT responses on
average, but not every repetition. OBJ gains are small and inconsistent. No
production default, commit, push or deployment was changed in this follow-up.

## Method

Baseline commit: `890761b663336e657da198eb585d8848de43ca1a`. Candidate is the
same opt-in compact prose adapter as the [first experiment](PHOTO_JUDGE_LATENCY_EXPERIMENT_2026-09-12.md).
Model, image resolution, output ceiling, safety/score rules and 5-second hedge /
40-second attempt timeout are unchanged.

- ACT: startled adult and neutral adult, each repeated twice in a four-image batch.
- OBJ: red mug and blue mug, each repeated twice; condition is `빨강이 주된 색인 물건`.
- Three repetitions per game/profile; paired inputs and IDs identical. Input and
  profile order reversed in round 2. Round 3 uses round 1 order.
- Twelve logical calls, twelve HTTP requests, all successful; no hedge or 429.
  Starts were approximately 15 seconds apart (wall-clock stamps 14,999–15,001 ms).
- All four images are generated fixtures, inspected and encoded at 640 px / JPEG
  0.82. No player photos used. Only two unique images per game, not four real players.

## Measured adapter latency

Times include provider request/parse; exclude capture, upload, R2, room scheduling,
cleanup and result reveal. Each profile has only three observations per game.

| Game | Baseline, rounds 1/2/3 | Compact, rounds 1/2/3 | Means | Sample change |
| --- | --- | --- | --- | --- |
| ACT | 4.427 / 3.847 / 2.682 s | 3.666 / 2.536 / 3.156 s | 3.652 → 3.119 s | 14.6% lower |
| OBJ | 2.699 / 2.864 / 2.294 s | 2.056 / 2.975 / 2.237 s | 2.619 → 2.423 s | 7.5% lower |

Sample medians: ACT 3.847 → 3.156 s; OBJ 2.699 → 2.237 s. Neither establishes
production median/p95. Compact was slower in ACT round 3 and OBJ round 2.
ACT output tokens per batch: baseline 539/548/552, compact 458/450/448.
OBJ: baseline 366/386/354, compact 354/364/353. These are returned output tokens,
not a pricing estimate. Average combined ACT feedback length: 103.5 → 63.75
characters; OBJ reason: 25.17 → 19.83 characters.

## Quality observations

- OBJ: all 24 returned entries match expected red-pass / blue-fail, with category
  `컵`. Naming varies between `머그` and `머그컵`. These are repeated judgments of
  two images, not 24 independent examples. Room duplicate awards were not tested.
- ACT: all six batches rank both startled copies above both neutral copies.
  Baseline startled scores 89–92, neutral 4–8; compact startled 86–91, neutral 4–5.
- Largest paired participant score difference is 6 points. Identical copies in one
  baseline batch differ by 3 points; compact copies match within each batch here.
  Across repeats, the same compact startled fixture still spans 5 points. This
  does not establish score equivalence or isolate prompt effects from variability.
- All 48 entries return ALLOW; no disallowed-content or borderline safety set was
  included, so this is not evidence of safety equivalence.
- Manual prose review: OBJ reasons identify the decisive color. ACT compact prose
  generally retains pose/expression cues, but some feedback is generic or overstated
  (for example describing a neck-reaching pose as `쥐어뜯는 동작`). Both styles use
  figurative commentary; no human gold scores or blinded quality ratings exist.

## Checks and evidence

- 89 adapter/condition tests passed in `gemini-judge.test.ts` and `object-hunt.test.ts`.
- Typecheck, runner syntax and diff whitespace checks passed.
- Dry-run assertions verified call budgets, all fixture presence, paired identical
  inputs, stable participant IDs and reversed order. No API calls in dry-run.
- The earlier 92-test cleanup integration result remains separate prior evidence;
  this follow-up made no production-source changes and did not repeat that suite.
- [Raw report](experiments/photo-judge-latency-mixed-2026-09-12.json)
- [Generated fixtures and exact prompts](../tests/fixtures/photo-latency/README.md)
- [Runner](../scripts/benchmark_photo_judge.mjs)

Reproduction (billable, at most 24 HTTP requests; new output path required):

```sh
node scripts/benchmark_photo_judge.mjs --live --suite mixed --rounds 3 --copies 4 --interval-ms 15000 --baseline-ref 890761b --env-file backend/.dev.vars --out /tmp/llmgame-photo-judge-mixed-NEW.json
```

Further useful evidence would be diverse acting quality levels, other OBJ condition
types, and full room timings. This run does not justify promising faster iPhone
end-to-end results or deploying compact prose as the default.
