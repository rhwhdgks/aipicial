# ACT / OBJ photo latency experiment — 2026-09-12

## Decision

- Keep the photo-cleanup scheduling improvement in the local candidate. It prevents
  slow retained-object deletion from blocking ACT/OBJ judging and result delivery.
- Keep shorter AI prose **opt-in for experiments**, not the production default.
  The sample suggests an ACT batch benefit, but does not establish equivalent judging
  quality or a consistent OBJ speedup.
- No commit, push or deployment was performed for this experiment.

## Real Gemini comparison

Baseline: `890761b663336e657da198eb585d8848de43ca1a`.
Model: `gemini-3.5-flash-lite`; medium media resolution; minimal thinking;
unchanged 5-second hedge and 40-second per-attempt timeout.
The output-token ceiling was unchanged. The candidate only targeted shorter prose:
ACT observation 40 characters, feedback one sentence / 60 characters; OBJ reason
one sentence / 45 characters. These are prompt targets, not new rejection rules.
Safety rules, score bands, condition rules and required fields were preserved.

Each game used one [generated test image](../tests/fixtures/photo-latency/README.md),
sent either once or four times with distinct synthetic participant IDs. Each size
had two baseline/candidate pairs, reversing call order in the second repetition.
There were 16 logical calls and 17 HTTP requests including a hedge. Fifteen logical
calls succeeded; the last baseline OBJ call returned `GEMINI_RATE_LIMITED`.
No additional live requests were made after that limit response.

Times below cover the real provider adapter including hedge behavior. They **do
not** include browser upload, R2, Durable Object scheduling, or the result reveal.

| Game / batch | Baseline successful calls | Compact successful calls | Interpretation |
| --- | --- | --- | --- |
| ACT / 1 image | 2.514, 2.242 s; mean **2.378 s** | 2.496, 2.223 s; mean **2.360 s** | Essentially unchanged |
| ACT / 4 identical images | 5.198, 4.360 s; mean **4.779 s** | 3.264, 2.953 s; mean **3.109 s** | About 35% faster in this small sample |
| OBJ / 1 image | 3.830, 2.812 s; mean **3.321 s** | 3.417, 1.786 s; mean **2.602 s** | Faster in two pairs, large variance |
| OBJ / 4 identical images | 2.368 s; second call rate-limited | 2.768, 2.421 s; mean **2.595 s** | No consistent benefit established; incomplete baseline |

The rate-limited response took 0.445 s and is **not** counted as a fast successful
judgment. ACT output tokens decreased from means 146.5 to 126 (one image) and 504
to 444 (four images), using completed responses with reported usage. Cancelled
hedge usage is unknown; these figures are not total billed usage.

## Quality limits

- All successful synthetic submissions returned ALLOW; this is not a safety-set evaluation.
- All successful OBJ responses identified the cup category and matched the red condition.
  The adapter does not resolve duplicate awards; passing this condition does not mean
  repeated mugs would receive game points.
- ACT paired totals differed by up to **9 points**. Baseline repeats also differed,
  so these differences cannot be attributed solely to the compact prompt.
- In one compact four-copy response, identical images received 86–91 points.
  There is no human gold score, blind preference test or diverse holdout set here.
- Two repetitions per size cannot establish median/p95 production latency, a
  guaranteed speedup, or unchanged quality. A 12-player room and real iPhone capture
  were not tested.

## Cleanup experiment

Photo cleanup is now single-flight. A durable alarm is persisted before background
work is registered. ACT/OBJ CAPTURING, JUDGING and RESULTS alarm processing does
not await that cleanup. Result broadcasts likewise precede cleanup completion.
Repeated alarms do not attach unbounded duplicate background continuations.

DELETE_PENDING objects remain inaccessible even while their bytes still exist.
Failures retain SQL retry state and the alarm. Physical deletion may finish after
the result is delivered; access is blocked before delivery, and cleanup starts
without an intentional new delay. Other lifecycle cleanup/tombstone rules remain.

ACT and OBJ regression tests deliberately hold R2 deletion unresolved, verify
Gemini and results can progress, fire a forced judging deadline and repeated
result alarms while deletion is still held, verify inaccessible pending photos,
then release a failed deletion and verify successful durable retry. These tests
prove removal of an artificial dependency, **not** that deletion was the dominant
bottleneck in recent production traffic. They do not simulate a process restart.

Final checks: 92 integration tests passed across `browser-prototype`,
`object-hunt-game`, and `text-judge-lease-race`; 89 adapter/condition tests passed
across `gemini-judge` and `object-hunt`. Typecheck and diff whitespace checks passed.
Workerd printed `deleteAllDurableObjects()` reset messages during test teardown;
the integration process exited successfully with no failed tests. This is not
evidence of a production deletion failure, nor a substitute for restart testing.

## Evidence and reproduction

- [Raw measured results](experiments/photo-judge-latency-2026-09-12.json): timings,
  usage metadata and synthetic judgment summaries; no keys or image bytes.
- [Synthetic images and exact generation prompts](../tests/fixtures/photo-latency/README.md).
- [Benchmark runner](../scripts/benchmark_photo_judge.mjs): requires explicit `--live`,
  uses at most two HTTP attempts per logical call and writes a new report file.
  Gemini calls are billable and bypass the app's room quota; do not run casually.
- `--dry-run` bundles locally without reading credentials or sending API requests.

For any later live comparison, pin the historical baseline with `--baseline-ref
890761b` and use a new `--out` path. Use the compact candidate only through the
benchmark's explicit profile; normal room requests keep the original prose style.
The runner now stops the remaining plan on a rate-limit response and preserves
its partial report rather than continuing to consume requests.
