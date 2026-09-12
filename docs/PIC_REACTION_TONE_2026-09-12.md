# PIC reaction-style comparison

Only the PIC tone paragraph changed from the pre-run source snapshot at
`/tmp/llmgame-tone-round-152OGb/pic-baseline.ts`; a source comparison verified all
other game instructions, score rules and transport code unchanged. The candidate
adds one off-test style demonstration (dog, broken alarm clock, Monday title) to
distinguish a comeback from an explanation. It explicitly forbids copying that
example and treating an imagined consequence as a visible image fact.

Four live calls / four HTTP requests succeeded; no hedges or rate limits. Two
previously used cases with two synthetic answers each, identical A/B inputs and
alternating profile order. These are not unseen holdout cases. Scene text only,
no uploaded photos or production room. [Raw results](experiments/text-tone-round-1789215786207.json)
include exact inputs, source hashes, scores and wording.

## Observed candidate wording

- Penguins in a meeting; `남극 지점도 에어컨은 26도` → `남극에서도 절전은 철저하네요.`
- Literal penguin title → `보이는 그대로를 적으셨군요.`
- Suited cat at a register; `츄르로 결제되나요` → `정장까지 차려입고 츄르를 찾으시네요.`
- Literal cat title → `보이는 그대로를 정직하게 적으셨네요.`

Decision: retain the candidate for user review. The stronger titles now get short
reactions rather than explanations of why they are witty. Literal-title responses
remain generic and similar to each other; this is not a complete humor-quality
pass. Both profiles preserve stronger/plain ordering, but scores vary. Humor
assessment is subjective and based on just two cases, not a blinded review.

Adapter timings: penguin baseline 1634 ms / candidate 994 ms; cat baseline 1063 ms /
candidate 1218 ms. No consistent speed improvement can be concluded. 36 naming and
hedge tests passed; typecheck and diff checks passed. No commit or deployment.
