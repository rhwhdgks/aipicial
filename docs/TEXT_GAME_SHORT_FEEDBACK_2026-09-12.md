# Short result prose for NAM, PIC, BAL and COOK

Following approval of the ACT/OBJ result style, the other four games now request
one Korean sentence targeting at most 60 characters including spaces.

- NAM: decisive full-name sound or wordplay, or why the joke missed, with a short playful remark.
- PIC: decisive comic reinterpretation or missed connection, grounded in the supplied scene.
- BAL: decisive logical strength or weakness; a dry remark is optional, never forced.
- COOK: one concrete food/ingredient reason with its comic turn and existing final
  `통과예요.` / `탈락이에요.` marker included in the target length.

The length is a generation target, not truncation or a new rejection threshold.
Existing score rubrics, safety instructions, verdict assignment, response schemas,
parser length limits, token budgets, retries and timeouts are unchanged. Other
fallback text and ACT/OBJ prompts are unchanged. The implementation is local until
a separately requested deployment; mocked request tests do not prove live wording
quality, exact length compliance or latency gains.

Tone refinement: remove inflated praise and explanations without a comic payoff,
not humor itself. In forced COOK verdicts, familiar scientific terms may support
an immediately understandable deadpan absurd claim; avoid stacked jargon, not
all scientific language. Conventional verdict reasons remain plausible. This
supersedes the briefly considered blanket discouragement of science-like wording.
