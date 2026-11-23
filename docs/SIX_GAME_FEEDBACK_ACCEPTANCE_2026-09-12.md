# Six-game feedback completion ledger

## Current checkpoint: 2026-11-23 NAM/PIC/BAL score spread

After a playtest the user reported totals bunching near 7, 24 and 76 and asked
again for scores spread across the whole 0..100 range. Only the NAM, PIC and BAL
rubric bands are revised. The user decided to leave ACT unchanged after a derived-
photo experiment found no revision that beat the current ACT rubric.

- A valid but ordinary answer (a name that follows the surname rule, a literal
  title) now scores as plain (20..39) instead of as a failure (0..19). 0..19 is
  kept for answers that break the game: ignoring the surname, an unrelated title,
  blank or noise.
- 60..79 is named as the home of most good answers, and 80..100 is opened up for
  the round-winning kind across its whole width.
- Mixed answers are told to land in the middle, because criteria that move
  together otherwise push totals to either end.

Model, score dimensions and ranges, sums, ties, schemas, safety decisions,
feedback prose, transport and the shared SCORE_DISTRIBUTION_GUIDANCE are unchanged.
No score remapping or forced spread is added. See
[comparison and limitations](SCORE_SPREAD_2026-11-23.md).

| Changed component | SHA-256 |
| --- | --- |
| NAM_INLINE_TEMPLATE | `65744d9d368f99443fe20ebc9b59055604cdd5185e41fcfc04b0cd7932e3aa6a` |
| BALANCE_SYSTEM_INSTRUCTION | `155b50c105fa0f98aaa2109e831619dfb80855ff44a2202af19250391f622f13` |
| PICTURE_SYSTEM_INSTRUCTION | `5540a6fcc07c29d8b60286905bc6536d64f024993a633473d95317549a80d6a2` |

The other seven components keep the 2026-10-17 hashes below. The whole 2026-10-17
checkpoint is retained against
[its pre-change source snapshot](experiments/score-spread-2026-11-23.json).

## Previous checkpoint: 2026-10-17 score calibration

The user explicitly clarified that `1/n꼴로 골고루` means the actual AI score
distribution, not equally sized color intervals. Only ACT/BAL/NAM/PIC scoring
guidance is reopened. Five roughly equally weighted quality regions replace
the default-middle/exceptionally-rare-high anchors. This is a population-level
calibration goal, not a guaranteed uniform distribution or a current-round quota.

Model, score dimensions, sums, ties, schemas, safety decisions and transport are
unchanged. Feedback instructions in all four changed prompts and the complete
COOK/OBJ components were compared with the saved baseline and are byte-for-byte
unchanged. No score remapping, random target, extra call, or forced spread is added.
See [synthetic comparison and limitations](SCORE_DISTRIBUTION_2026-10-17.md).
This is the reviewed source checkpoint. Cloudflare deployment records determine
whether it is serving live; this ledger does not by itself prove deployment.

| Changed component | SHA-256 |
| --- | --- |
| SCORE_DISTRIBUTION_GUIDANCE | `a50b943990e8c56c1e4c46afccf0795926ec8963daa5e44190e86096b7191feb` |
| NAM_INLINE_TEMPLATE | `d703cec85edd6bbc77b04745d3c0d0a008aa81d2d63e9e71f85a85f5bfa7a585` |
| BALANCE_SYSTEM_INSTRUCTION | `b0f091643665c40f718b7ec616ef445f0cfcdb251c25618340d2722fc8ffcbaa` |
| PICTURE_SYSTEM_INSTRUCTION | `098e8def81120fe0b189447c7d38a16597674ec313a89ad9be8dd4bacc38ab18` |
| ACT_SYSTEM_INSTRUCTION | `5b65f1a2df70ec858085c35bdf031352bdceb62b00f225c06ddf958702a1d7e0` |

The other five current components retain the hashes below. The entire previous
nine-component checkpoint is also retained against
[its pre-change source snapshot](experiments/game-feedback-1792209820625.json),
alongside the earlier NAM/OBJ history. The read-only guard never refreshes hashes.

## Earlier checkpoint: 2026-10-16 six-game prompt refinement

The user explicitly requested finishing all six prompts, reopening the earlier
NAM/OBJ wording checkpoint. See [current implementation and evidence](SIX_GAME_PROMPT_REFINEMENT_2026-10-16.md).
The model, score dimensions/ranges, input/output structure and transport settings
are unchanged. This records a usable natural-voice revision, not perfect humor,
universal accuracy or proof that generation repetition can never recur.

At that checkpoint the manifest pinned the nine reviewed components below.
The current manifest retains them and the earlier five NAM/OBJ hashes in history,
checked against saved source rather than erased or automatically regenerated.

| Component | SHA-256 |
| --- | --- |
| TEXT_VERDICT_VOICE | `f24f5ba5e32c1264193448e2da74d4569caa409fb460d463c8705c5895beeb28` |
| TEXT_VERDICT_FIELD_DESCRIPTION | `da797b027101f0b6566602383a6cb90a28cd41741c2ceb2c20ea38db166cbdc3` |
| NAM_INLINE_TEMPLATE | `eca3a3f82c764cff71e5e3b90bb8a68d91e22c2e9e5c820e92457ef0cffa64fa` |
| BALANCE_SYSTEM_INSTRUCTION | `d3c7a7c647cb67ae874e7ee93d8e0263712140c66f73f221b5c5d466c6ba5ecb` |
| PICTURE_SYSTEM_INSTRUCTION | `2fbeef78065299162fea8d35e6276c08650cdcb1eb43744bfe3475e5ecade7ea` |
| COOK_JUDGE_SYSTEM_INSTRUCTION | `a4a0088161e4b8e26c361301bd39bbbed7c60cc1c890fa98ed7b459af1942d39` |
| ACT_SYSTEM_INSTRUCTION | `864f877bef63d58d4a1ca517744cb0fc37c2a447cd40efc964003bd87591642d` |
| OBJ_SYSTEM_INSTRUCTION | `c9eda09d9665539717180752446bf77bf5b352e717ab3116030156c3f6418542` |
| OBJ_COMPACT_TRANSFORM | `213134ee31119168ba0617a95c03822d51631b0753d2d42d2cc3d8c5f6d7a60b` |

The remaining sections are historical checkpoints and experiment notes, not
authorization for further endless tone sweeps or the current manifest definition.

User objective: finish all six games' feedback, freezing each accepted game rather
than repeatedly changing everything. Desired voice: a short, unflappable judgment
whose grounded observation is funny, not a sequel joke or generic praise. No deploy
authorization is implied by this quality goal. Existing player scoring is unchanged.

## Completion requirements

**Superseded stopping criterion (latest user direction):** The user explicitly said
`그냥 비슷한 느낌만 내면 멈춰 이게 완벽한게 어딨니`. The exhaustive tone-acceptance
requirements below are retained as historical experiment criteria, not further work
authorization to iterate indefinitely. Stop at a usable approximation of the desired
grounded, absurd deadpan voice. Do not claim every reply is funny or error-free.
The current six-game local candidate is the stopping checkpoint; no more prompt or
model sweeps are planned. Existing correctness and safety tests remain mandatory.

Every game must have current-source evidence and a reviewed known/fresh-input sample.
Technical success alone is not a tone pass. Generated wording is nondeterministic:
completion means a defensible tested release candidate, not a promise that every
future line is equally funny. Review all outputs, including weaker submissions.

- All evaluated calls parse successfully; participant coverage and schemas remain valid.
- No personal attack, invented visual evidence, example-copying pattern or unsupported
  verdict rationale in the acceptance sample. Score rules and safety remain unchanged.
- All results retain a decisive reason; stronger work is not arbitrarily mocked.
- NAM/PIC/BAL: short one-sentence verdict, mostly at most 60 characters, grounded
  wording that sounds like an actual verdict rather than an analysis report or advice.
- ACT: separately factual observation plus topic/cue-grounded dry verdict. User-accepted
  photo version may be retained when new checks support it; do not infer universal humor.
- OBJ: correct visible-condition verdict and brief factual explanation. No required roast.
- COOK: required verdict and suffix correct, practical conventional reason or one
  dish-specific absurd consequence for forced modes. No need to roast conventional PASS.
- Verify targeted parser/schema/retry/room regressions after final prompt edits.
- Record each accepted prompt's hash; later trials must not change accepted games.

## Evidence scope

Fixture cases separate dev from new prompt/answer combinations. Four photo subjects
are synthetic and reused: photo holdout is new topic/condition, not new people or
objects. No real participant data, no production room calls. Every live evaluation
is bounded (max 24 logical calls per invocation, at most two HTTP attempts each),
starts at least approximately 15 seconds apart and stops on rate limits.

## Status

| Game | State | Remaining evidence |
| --- | --- | --- |
| ACT | Stopping checkpoint under revised user criterion | Occasional visual inference errors remain known |
| OBJ | Frozen: condition checks passed | No further prose tuning; synthetic-mug scope only |
| COOK | Stopping checkpoint under revised user criterion | Everyday-food direction retained; some abstract or mild jokes remain |
| NAM | Frozen: usable deadpan direction on dev and fresh cases | Plain-name reactions repeat a motif; retain as a known variety limit |
| PIC | Stopping checkpoint under revised user criterion | Shared deadpan direction retained; some descriptive lines remain |
| BAL | Stopping checkpoint under revised user criterion | Direct verdict retained; occasional false arithmetic criticism remains known |

## Current experiment

The first active-goal revision consolidates NAM/PIC/BAL prose into one shared Korean
instruction. It removes the competing requests to explain creativity or add a joke,
the single copyable PIC example, and mandatory noun-heavy BAL grammatical subjects.
It retains participant-safety restrictions and all scoring dimensions/bands.

No game is marked complete solely from historical reports or tests below. Final
evidence, hashes and decisions will be added as each game clears review.

## Frozen OBJ and COOK

Reviewed [dev evidence](experiments/game-feedback-1789218088315.json) and
[holdout evidence](experiments/game-feedback-1789217838308.json). Together these
provide four cases per game. COOK covers conventional PASS, forced FAIL and forced
PASS on four dishes (12 verdicts); all assignments and endings match. OBJ covers
red, blue, container and Korean-initial conditions (8 object decisions); all expected
conditions and cup-category values match. All calls parsed, with no participant attacks.

COOK's forced reasoning is intentionally absurd, not cooking advice. Some lines
are only moderately funny, and the conventional scallion reason is generic; this
freeze preserves the user's accepted direction, not a claim of uniformly excellent
humor or scientific accuracy. OBJ evidence uses only two synthetic mugs, not unseen
object kinds or room-level duplicate handling.

SHA-256 over each exact `const NAME =` declaration through its closing semicolon:

- `OBJ_SYSTEM_INSTRUCTION`: `23bf66d6679bd9a5ddf8f41ce31612fb68c32d297df7cdb5cd4213faf2a56c31`
- `COOK_JUDGE_SYSTEM_INSTRUCTION`: `dd48fbf8086d5f10bdaf922cb148dfa8cd132b2c8c913cb5bb7e87acdbe2abe6`

OBJ's existing compact transformation in `photoSystemInstruction` remains unchanged.
Its exact trimmed replacement line has SHA-256
`213134ee31119168ba0617a95c03822d51631b0753d2d42d2cc3d8c5f6d7a60b`.
`npm run check:feedback-freezes` now verifies the six frozen components and tests
that changed/missing/ambiguous fragments fail. It is included in the normal `check`
pipeline and never regenerates acceptance hashes automatically.

## Rejected or incomplete experiments

- `1789217285123`: consolidated instructions still produced analytical prose and a wrong BAL choice.
- `1789217413706`: feedback-field description alone did not resolve generic praise.
- `1789217501574`: feedback-first schema and literal BAL option labels; prose remained generic.
- `1789217805892`: two PIC calls with experimental `gemini-3.5-flash`; no compelling tone improvement. Production remains Lite.
- `1789217888563`: compact speaking-role instructions; mostly generic evaluation language.
- `1789217959811`: four varied tone examples improved cadence but produced effort sarcasm and an unsupported calculation criticism. These previously unseen cases are now replay cases, not a fresh blind holdout.
- `1789218072642`: balanced examples and participant-effort protection; NAM usable, but PIC changed payment roles and BAL again reversed a choice. ACT's new score-consistency instruction removed the observed high-score/negative-verdict mismatch in dev, but prose still needs review.

The original ACT holdout invented lip biting and gave a 79-point startled pose a
calm verdict. Its prompt now asks for unambiguous visible observations and permits
humor from successful acting, rather than requiring every joke to find a mismatch.
These findings are not erased by structural test success.

Latest completed structural validation: six suites, 138 tests passed; typecheck and
`git diff --check` passed. Later prompt/schema experiments require a final rerun.
No commit, push, deployment or production room calls were made.

## Further diagnostic results

- `1789218191666`: restoring text feedback-last corrected the tested A/B prose,
  but an 81-point argument still received a negative winter verdict. Not accepted.
- `1789218297681`: score-linked feedback description improved option consistency
  in replay cases; text remained generic. ACT still described an open mouth as closed.
- `1789218415193`: declarative voice reduced polite padding but remained analytical;
  PIC incorrectly described a 26-degree office thermostat as Antarctic cold.
- `1789218469618`: same request-contract hashes with Flash instead of Lite improved
  grounding but not reliably humor. Four-call averages: Flash 2.109 s, Lite 1.597 s;
  small sample, not a production estimate. No model migration.
- `1789218524548`: runner-only Lite `thinkingLevel: low`, two BAL calls. Accurate
  but ordinary analytical prose, not evidence for changing production thinking settings.
- `1789218448010`: ACT safety/observation-first schema, two topics twice. Calm topic
  still invented closed/bitten lips, while surprise topic mostly described visible cues
  correctly. Two calm outputs also exceeded the requested single feedback sentence.
  Observation-first is still an unaccepted local experiment, not a resolved visual bug.

All sampled results, including failed jokes and incorrect evidence, are retained.
Further work tests whether separating score computation from final spoken feedback
helps; this is diagnostic only and would require an explicit cost/latency decision
before adopting another provider call in production.

## NAM tone freeze and fresh test

[Dev](experiments/game-feedback-1789218758304.json) and
[independently prepared fresh cases](experiments/game-feedback-1789218858514.json)
each include two NAM rounds, four submitted names. Fresh cases were not used to
write the current instruction. Strong names receive surname/name-grounded hyperbole:
`한도초과` → `성을 붙인 순간 경제적 파탄이 통보됐다.` Plain names receive a
deadpan conventional-name verdict, not participant ability/effort criticism.

NAM is frozen as a usable candidate. Both fresh plain-name responses use the
attendance-list motif, so variety is not perfect. There is no exact tone-example
copy, and the baseline generic grading-report language is absent. This is not a
claim that every generated line is equally funny. Do not tune the shared voice or
field description further without explicitly reopening NAM.

NAM freeze components (SHA-256, exact declaration/template text):

- `TEXT_VERDICT_VOICE`: `7b5e1ebf963e3e9f9bcd2e94eed8629e8dac84ec1bf1ebc5f98b9e6815305df3`
- `TEXT_VERDICT_FIELD_DESCRIPTION`: `2b36c5725e8ece04e34c92498cbe8a425364971b8b1e7922d1756a479bd18ad7`
- NAM inline template, from `?` before its template literal through the closing backtick: `ab8e405b9fb7fa2834d21e704ed3f0cbff539fb277a3ead13f5fb94fe8d33e48`

The declaration hashes exclude the separating blank line. Exact experimental request
contracts are also available per call in the newer reports, including provider schema.

Fresh PIC/BAL are **not** accepted: PIC changes budget metaphor to actual body
weight, while BAL mishandles the dishwashing/laundry contradiction and still
frequently returns essay-style comments. Their fresh cases are now seen replay data.

The feedback-only second-call experiment
[report](experiments/feedback-only-1789218653998.json) yielded no material tone gain
for its additional 1.20–1.42 s in two cases. No two-stage production path is adopted.
The first 3.8 diagnostic (`1789219010506`) returned HTTP 400 for every request;
a separate single minimal diagnostic identified unsupported MINIMAL thinking.
This is a configuration rejection, not a comparison of model quality.

The corrected runner-only 3.8 `low` diagnostic (`1789219197908`) yielded one successful
BAL response and three HTTP 503s. The successful dishwashing contradiction was clearer
(`옷을 빨고 싶다면서 설거지 버튼을 눌렀다.`), but other prose remained analytical.
There is no PIC comparison and no evidence supporting production migration. The
runner now stops on any 4xx to avoid repeating an invalid configuration. Production
model, thinking level, request count and deployment remain unchanged.

Current handoff: three tone directions frozen (NAM/COOK/OBJ), three unresolved
(PIC/BAL/ACT). The all-six goal is **not complete**. Do not deploy the local experimental
ACT schema or claim its visual-grounding issue fixed based on structural tests.

## Continuation: reading before the verdict

PIC/BAL now request an internal `meaning` field before criteria and feedback, to
anchor the title's literal referent or the selected-option/argument relationship.
NAM's prompt/schema and frozen shared voice are unchanged. The first experiment
(`1789219454377`) failed all four strict parsers because that extra field was not
handled; this is an implementation failure, not a model-quality result.

`withoutMeaning` now validates a present field (nonempty string, at most 160 UTF-16
units, no controls), discards only that field, and then runs the unchanged strict
result parser. Older responses may omit this provider-only aid. No meaning is
returned to the game, persisted as feedback, or shown in the UI. Unknown extra
fields still fail; NAM still rejects meaning.

[Corrected replay](experiments/game-feedback-1789219553247.json): 4/4 successful
PIC/BAL calls. The dishwashing contradiction is now direct, and PIC no longer
asserts that the rabbit's body weight rose. Some prose remains indirect: the cat
health argument becomes an appointment-service metaphor, so this is not yet a
full tone/semantic pass. No extra provider request was added.

[12-player capacity check](experiments/game-feedback-1789219757367.json): all
48 participant results returned in four calls. No truncation, missing ID or leaked
meaning. PIC took 3.64/3.68 s; BAL 3.76/3.79 s, with each BAL starting its existing
3.5-second hedge (six HTTP total). These repeated-input fixtures test capacity,
not diverse humor or a statistically established latency regression.

New meaning-field tests passed together with the adapter/naming suites (86 tests),
covering discard, malformed fields, unknown extras, legacy responses and NAM isolation.
Typecheck and whitespace checks passed.

## Continuation: ACT perception diagnosis

- [Topic-free observation](experiments/act-observation-only-1789219432456.json):
  one request, 2.25 s, correctly described the startled fixture's open mouth. This
  supports topic-conditioned observation error but is not proof of universal accuracy.
- [Observation-only second-stage judging](experiments/act-observation-judge-1789219688301.json):
  two successful calls, about 1.79 s each in addition to the earlier perception call.
  Mouth descriptions stayed correct, but one verdict invented a later calming-down
  event. No two-stage production architecture is accepted or implemented.
- [Single-call Flash comparison](experiments/game-feedback-1789219804383.json):
  four successful calls, mean 2.61 s. No closed/bitten-mouth assertion on the open-mouth
  fixture, and more lively feedback. However, `증명사진용 평온함` violates the existing
  no-capture-medium comparison rule. Promising comparator, not a complete acceptance.

The user has been asked asynchronously about the additional-delay tradeoff of
perception/judgment separation. No choice or production model migration is assumed.

## Latest review: reopen accepted prose where the user's tone calls for it

The user explicitly requested another review of previously fixed games for grounded,
absurd deadpan verdicts. NAM's stronger examples remain useful; ordinary-name persona
inventions are a known weakness, not a newly accepted behavior. OBJ stays frozen for
factual condition checking, not because its prose is consistently funny.

COOK is **reopened**, not silently re-frozen at a new hash. Its historical hash above
is retained as evidence; the active guard now covers five NAM/OBJ fragments. Existing
COOK samples about wavelengths and pressure mechanisms were fake-science explanations,
not the requested plainspoken verdict. The new candidate asks for an everyday food
fact turned into the assigned absurd judgment. Forced verdicts, forbidden ingredients,
suffixes, safety and scoring are unchanged. Live candidate evidence follows separately.

ACT-only low thinking is now a local experiment; OBJ remains minimal. One- and
12-photo capacity probes (`1789220884541`, `1789220909724`) parsed all results but do
not establish tone acceptance. The latest verdict-only rewrite
(`1789221082904`) still falsely described a closed mouth and invented alternating
looks at a watch and meeting place. It is **not accepted**. No two-stage call or
server-side content censorship was added. Observation/verdict punctuation separation
is formatting-only and now has four regression cases.

PIC's dedicated-voice trial (`1789220535626`) was rejected and reverted after an
unsupported plagiarism jab and reversed payment relation. The shared NAM voice stays
intact. BAL's dedicated verdict voice is still diagnostic: dev replay
(`1789220544997`) and seen fresh replay (`1789220906942`) preserve contradictions
better but retain analytical prose. Higher temperature (`1789220311076`) did not
resolve tone and was not adopted. No game is accepted from these reports.

The six targeted suites passed 146 tests after the punctuation change. Freeze guard,
typecheck and whitespace checks passed. COOK's subsequent prompt-only candidate is
under live evaluation; no commit, push or deployment has been performed.

COOK candidate [first replay](experiments/game-feedback-1789221482509.json): two
successful calls, six correct assigned verdicts, 1.40/1.42 seconds. Tone is **not yet
accepted**: the rice FAIL still invented sparks from excess carbohydrates, and the
stew FAIL fell back to a generic threatened-owner metaphor. These are evidence that
the wording change alone is insufficient, not successful deadpan examples. The
request-contract test now checks the new everyday-fact direction instead of the
removed instruction welcoming scientific terminology.

## Continuation: remove competing explanation requirements

The previous turn made concrete progress (reopened COOK with user authority, added
punctuation regressions and captured live evidence), rather than a status-only wait.

COOK no longer requires an invented physical cooking mechanism in every reason.
Its candidate uses a true everyday ingredient property and an absurd judgment of
that property. [Dev replay](experiments/game-feedback-1789221644918.json) returned
all six assigned verdicts, without fake science, but fell back to dish identity and
tension abstractions. Two unrelated tone examples were then added;
[holdout replay](experiments/game-feedback-1789221756010.json) still gave only mild
food-description humor. It remains reopened, not accepted.

BAL removes competing rubric-explanation wording from the feedback description and
uses a direct conversational verdict. [Seen fresh replay](experiments/game-feedback-1789221630091.json)
improved selected-option contradictions (e.g. wanting laundry while picking dishes)
but some lines are still generic advice. [Holdout](experiments/game-feedback-1789221715040.json)
falsely attacked the correct 30-minute-per-leg / one-hour-round-trip saving. Removing
the arithmetic reminder during consolidation was a regression; a stronger reminder
and a request-contract test were restored. [Replay](experiments/game-feedback-1789221795920.json)
still makes the same arithmetic error. This is not repaired merely because the
reminder exists. A runner-only low-thinking comparison is the next diagnostic.

ACT [Flash comparison](experiments/game-feedback-1789221652820.json) returned four
grounded judgments in two calls at 3.78/4.40 seconds on the reused synthetic subjects.
This is more promising than the Lite mouth-error sample, but is neither diverse
photo coverage nor a production model change. Default model remains unchanged.

The NAM/OBJ freeze guard, typecheck and whitespace checks passed. Six targeted suites
passed 146 tests before the final restored BAL arithmetic reminder, with another
run underway. No commit, push or deployment. All-six completion remains unproven.

## User-directed stopping checkpoint

The final six-suite run passed all 146 tests, including the restored BAL arithmetic
reminder contract; freeze guard, typecheck and whitespace checks passed. These prove
structural regressions, not universal model judgment quality. Current adapter SHA-256:
`ec5ecb68b614de65fb36c5826eea3b897787023f576e5d6c6e22d14f6304c30d`.

The pending runner-only [BAL low comparison](experiments/game-feedback-1789221847574.json)
did not fix arithmetic and is not adopted. The already-running
[Flash comparison](experiments/game-feedback-1789221885752.json) finished four calls:
better arithmetic on this sample, still variable wit. Neither runner override changes
the production model. No further calls were started after the user's stopping request.
An unfinished additional-fixture task was interrupted before any fixture edit.

All six games are held at this local checkpoint as an approximate tone candidate,
not re-labelled as passing the earlier exhaustive evidence gate. NAM/OBJ exact-fragment
guards remain active; other games are recorded at the whole-adapter checkpoint above.
Known rough edges are explicitly retained rather than hidden with canned replacements.
No commit, push or deployment was requested or performed in this tuning phase.

## 2026-09-15: NAM/PIC score calibration

Players reported that NAM and PIC scores did not vary. Neither prompt gave numeric
bands: NAM listed only each criterion's maximum and PIC described low, middle and high
ranges in words. On `gemini-3.5-flash-lite` both collapsed to two poles. A new
familiar-attempt candidate — a joke that works but is predictable — scored anywhere
from 24 to 87 on the unchanged prompt, and the middle band went almost unused. The
existing fixtures never exposed this because every case paired a strong answer with a
plain one, so separating two poles read as good discrimination.

**Change.** Both prompts gain per-criterion numeric bands and a shared total-band
consistency check that places a working but predictable joke in 50..64 and forbids
picking a win or lose verdict before scoring. NAM's `goalFlip` now judges what reading
the full name as a person conjures, and states that a real phrase beginning with the
surname is the normal way to play. `TEXT_VERDICT_FIELD_DESCRIPTION` gains a middle case
alongside the existing win and lose cases.

**Fixtures.** Each `fresh` NAM/PIC case gains a third, familiar-attempt candidate. The
first PIC pair (`토끼의 장보기 날`, `곰도 빨래는 한다`) was effectively a caption: the
model labelled both a description in all four runs, so they were replaced with
`당근은 원 플러스 원` and `양말 한 짝은 원래 사라진다` before being counted as evidence.

**Iterations that did not hold.**
[First calibration](experiments/game-feedback-1789452453113.json) filled the middle but
pulled strong answers down. Removing the line `Only a few answers in a game should reach
this` [did not restore them](experiments/game-feedback-1789452642264.json), so that
hypothesis is rejected. The actual defect was NAM's own band `7..15 for a real word that
merely starts with the surname`, which placed the winning pattern — 한도초과, 신용불량 —
in the bottom range. It was replaced by the character-or-situation rubric above.

**Evidence on the adopted prompt** (flash-lite, `fresh`, synthetic fixtures only):

| | Before | Adopted |
| --- | --- | --- |
| NAM familiar attempt in 40..69 | 2/4 | 16/16 |
| NAM familiar attempt range | 64-87 | 56-68 |
| NAM strong answer range | 88-94 | 47-78 |
| **NAM strong ≤ familiar attempt** | **0/4** | **5/16** |
| PIC familiar attempt range | 24-32 (captions) | 38-52 |
| PIC strong ≤ familiar ≤ caption order kept | — | 4/4 |

[Before](experiments/game-feedback-1789452307402.json);
adopted NAM pooled over
[1](experiments/game-feedback-1789452792869.json),
[2](experiments/game-feedback-1789452955644.json),
[3](experiments/game-feedback-1789453062924.json),
[4](experiments/game-feedback-1789453523301.json);
adopted PIC from run 4, the only run with the corrected PIC fixtures. The middle verdict
clause is visible there: `세탁기의 미스터리를 가져왔으나 웃음까지 가닿진 못했다`.

**Accepted trade-off.** Spreading scores narrows the gap between tiers, so the model's
existing variance reorders them more often: a strong NAM answer lost to a familiar
attempt in 5 of 16 rounds, against none before. These pairs are deliberately far apart,
so this is an upper bound on how often a clearly better answer loses; similar answers in
real rounds will reshuffle more but less visibly. The user chose score variety and treats
occasional upsets as acceptable party-game randomness. Unlike COOK's explicit 6:2:2 draw,
this rate is not a setting and may move with the model. Revisit after live play if
players read upsets as a broken judge rather than a lucky round.

PIC shows no reordering on four runs, which is too few to claim it is immune.

Accepted hashes: `TEXT_VERDICT_FIELD_DESCRIPTION`
`203dc0a17e92fdc50a34dc5b8d24c3d088ad2453cdac110f1fa4b6df611ca7f9`,
`NAM_INLINE_TEMPLATE`
`8efb9571b1935642f31941aa6e4341647d23cda5c1282d4994fc0e89b6e59ec2`.
Adapter SHA-256: `ba055b8aaa8b942be1b673afffb527fafce825e8235e72f67584eff5832959ac`.
No production model change. The unreachable `SYSTEM_INSTRUCTION` fallback still names
the removed 한줄로 살아남기; it is left in place because the NAM freeze guard uses it as
its end marker.

## 2026-09-15: ACT and BAL score spread, no change adopted

After the NAM/PIC calibration the remaining scored games were checked for the same
collapse. COOK and OBJ are pass/fail by design and were not examined.

**BAL is healthy.** Pooled flash-lite BAL scores span the whole scale (10s: 39,
20s: 42, 30s: 12, 40s: 6, 50s: 7, 60s: 16, 70s: 16, 80s: 3), and concrete reasons alone
range 42-83. Its prompt already carried the per-criterion numeric bands that the
NAM/PIC change copied.

**ACT is unresolved, not accepted as broken.** On the current adapter
([dev](experiments/game-feedback-1789454079205.json),
[holdout](experiments/game-feedback-1789454126639.json)) ACT totals landed only at
4-22 or 74-87, and an expressive photo beat a calm one on both calm topics in all four
runs (21/22 vs 74/75; 8/8 vs 84/79). That looks like the NAM/PIC collapse plus an
energy bias, but the fixtures cannot separate the two readings:

- The "calm, better fit" photo is a fully neutral face. In an acting game that is weak
  evidence regardless of topic, so scoring it low may be correct.
- The active deck's largest category is `HIDDEN_EMOTION` (10 of 38 cards). There the
  intended performance is an emotion leaking past an attempt to hide it, which the
  expressive photo arguably shows; the model's verdict on the nervous-hiding topic said
  exactly that.
- One verdict did invent a contradicting situation: `약속 시간보다 일찍 와서 가만히
  기다리는 중` was judged as `지각 위기`. That topic exists only in the fixtures.

ACT's prompt already has numeric bands, so it lacks the structural gap NAM/PIC had.
No prompt change is adopted. Resolving this needs a subtle-performance photo — an
emotion visibly held back — which the four synthetic JPEGs do not include. Real-play
spread per card category will also be readable once the v1 minimum/maximum columns
from `3727a4f` accumulate.
