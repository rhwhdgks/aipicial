# Short photo-judgment prose — local adoption

Following the mixed-control experiment, the user approved short result prose for
ACT (사진대결) and OBJ (찍어와). The adapter now defaults to compact prose when
`responseStyle` is omitted. Explicit `standard` remains available for comparisons.
Earlier experiment reports describe their original snapshots, not this later decision.

- ACT: factual observation targets 40 characters; one feedback sentence combining
  a specific reason and punchline targets 60 characters. The displayed result still
  combines observation and feedback; it is not capped at 60 characters overall.
- OBJ: one decisive visible-condition reason targets 45 characters.
- Targets guide generation, not truncation or new response rejection rules.
- Score criteria, safety handling, schemas, image settings, token ceilings, hedge
  and timeout behavior are unchanged. Scores may still vary between AI calls.
- Photo captioning and other games are unchanged.

This is a local code change, not a deployment. Existing uncommitted photo-cleanup
work remains separate. The historical baseline benchmark stays pinned to `890761b`.
