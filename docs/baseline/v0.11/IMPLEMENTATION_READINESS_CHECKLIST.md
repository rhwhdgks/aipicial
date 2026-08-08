# AI피셜 Implementation Readiness Checklist

문서 상태: **단계 gate**  
기준일: 2026-08-05

체크는 문서 작성자가 낙관적으로 표시하지 않는다. 각 항목은 증거 URL/파일, 날짜, 승인자를 기록한 뒤에만 `[x]`로 바꾼다. 한 단계의 필수 항목이 열려 있으면 그 뒤 범위를 production/public flag로 켜지 않는다.

## 0. 현재 가능한 범위

| 범위 | 현재 상태 | 조건 |
|---|---|---|
| 문서 검토·fixture 설계 | 현재 가능 | 코드 없이 지금 가능 |
| room/DO/deadline/reconnect 기반 인프라 | 조건부 시작 가능 | 아래 A gate 전체 승인 |
| mock judge interface/scaffold | 조건부 시작 가능 | 아래 A gate 승인; playable round는 아님 |
| mock SAL 비사진 end-to-end vertical | 아직 금지 | 아래 A+B gate 승인 |
| 실제 Gemini internal benchmark adapter | 현재는 금지 | A+B gate 뒤 adult internal/synthetic data로만 제한 가능 |
| BAL production feature | 아직 금지 | blind test와 AI benchmark 뒤 remote flag 판단 |
| 실제 participant photo upload/ACT/LIAR | 아직 금지 | C gate 전부 완료 |
| 신고 evidence 암호화 interface/metadata-only branch | 조건부 설계·검증 가능 | A 승인 뒤 일반 개발은 mock adapter만. C5/P0-2 closure용 격리 staging KMS+synthetic/non-user evidence bytes만 Security·Privacy 사전 승인 아래 허용; 실제 사용자 evidence·production key·production capture는 C5와 P0-2 모두 완료 전 금지 |
| 외부 TestFlight | 아직 금지 | D gate 전부 완료 |
| App Store 제출/public release | 아직 금지 | E gate와 open P0 6개 전부 완료 |

## A. 구현 시작 전

### A1. 명세

- [x] 원 PRD를 처음부터 끝까지 검토했다.
- [x] 최종 감사 문서를 처음부터 끝까지 검토했다.
- [x] 감사 launch blocker 12개와 중요 권고를 matrix에 추적했다.
- [x] random10, all ties, missing input, leave/reconnect/new joiner를 Rules Contract에 고정했다.
- [x] LIAR all outcome/score/photo/vote branch를 고정했다.
- [x] BAL team-size/unanimous/AB-BA/tie를 고정했다.
- [x] state/deadline/idempotency/late result/DO storage/Alarm을 고정했다.
- [x] membership/presence, single binding/connection·room epoch, hibernation ghost, nextClientSeq와 AbuseGate session/age/sanction/quota 계약을 고정했다.
- [x] gameplay/evidence/Google log와 report/delete race를 고정했다.
- [x] client-generated upload bearer/server HMAC, evidence envelope encryption과 분리 wrapped-DEK row·photo ciphertext object·encrypted text SQL row·metadata-only 실패 계약을 고정했다.
- [x] Gate/room 3단계 session visibility, attempt별 UNIQUE provider authorization, LEFT/KICKED pending-input acceptance 경계를 고정했다.
- [x] global EvidenceCoordinator의 photo `PHOTO_CRYPTO_AUTHORIZED→COPY_PUT_STARTED→seal`, GRACEFUL/EMERGENCY 선착순과 non-replay crypto/PUT permit·expiry/cleanup을 고정했다.
- [x] text evidence의 room-local `TEXT_PRE_REGISTER_INTENT` crash-safe outbox, global write-start/seal/no-future-write와 close fence를 고정했다.
- [x] exact `FinalScorePayloadV1`의 recipient·최대1회·논리 3.5초 expiry·물리 5분 purge와 upload response/timer anchor를 고정했다.
- [x] session single activation/current-access 재검사, provider dispatch 3-way·non-replay permit, membership/provider-state 단조성, `nicknameAttemptId`, `dispatchBindingDigest`, Abuse `RELEASED/REJECTED_ACCESS_FENCE_NO_SEND` terminal을 고정했다.
- [x] v0.11 동결본 재감사 P0 6·P1 4·P2 5건을 D-53~D-67로 각각 추적·반영했다.
- [x] card240 ID set을 기계 대조했다: 240개, duplicate0, missing0, 122/60/58.
- [x] 현재 Google/Apple/Cloudflare 공식 문서를 재확인했다.
- [ ] Product Owner가 PRD v0.11+Rules+State+Data+Card+Changelog+이 Readiness Checklist의 **7개 문서 전체**를 한 spec baseline으로 승인했다.  
  증거/승인자/날짜: ______

완료 표시 검증 manifest(사람의 baseline 승인을 대신하지 않음):

| 검증 | 증거 | 검증자·날짜 |
|---|---|---|
| 입력 문서 완독 대상 고정 | 원 PRD SHA-256 `180830934c34d0e94bbb63ae1ee478da10297d9cd25720267ac36781d559feac`; 감사 SHA-256 `dcaa40343c43d84ccc22d64ce3d2f5852e1affb9a896b3d8cb9cd9e5a72d5380` | 문서 작성자 Codex, 2026-08-05 KST |
| 감사 추적 | Changelog §1의 launch blocker12·중요/권고·구현 교차감사 ID 원장; 누락/중복0 | Codex+독립 교차감사, 2026-08-05 KST |
| 카드 기계 대조 | `CARD_AUDIT=240 PRD=240 MISSING=0 EXTRA=0 MISMATCH=0 DUP_A=0 DUP_P=0`; 유지122/수정60/대체58, 전부 플레이테스트 보류 | Codex+독립 parity 감사, 2026-08-05 KST |
| 문서 구조 대조 | 7개 산출물 Markdown table 열 불일치0; Rules/State result code set 일치 | Codex+독립 교차감사, 2026-08-05 KST |
| 공식 자료 | PRD §31의 Google/Apple/Cloudflare 1차 문서 URL과 기준일, Changelog G/AP/CF 결정 근거 | Codex, 2026-08-04 KST; 출시 직전 재확인 필수 |

#### A1.1 동결 snapshot과 검증 산식

이 manifest는 사람의 baseline 승인을 대신하지 않으며, 아래 7개 **논리 파일명**에 한정한다. 실제 파일명이나 순서를 추정하지 않는다.
IA-001/IA-002 종결 전 snapshot aggregate `cfce1ee6c51aad7ebfcec223ed0c57ab3af62e066cd544d1b17e1cfe7aa69710`은 history이며, 아래 manifest가 현재 동결 baseline이다.

| 논리명 | 파일 |
|---|---|
| PRD | `AI피셜_PRD_v0.11.md` |
| RULES | `RULES_CONTRACT_v0.1.md` |
| STATE | `STATE_MACHINE_v0.1.md` |
| DATA | `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md` |
| CARD | `CARD_AUDIT_APPLICATION.md` |
| CHANGELOG | `CHANGELOG_v0.10_to_v0.11.md` |
| READINESS | `IMPLEMENTATION_READINESS_CHECKLIST.md` |

재현 규칙은 다음과 같다.

1. 모든 파일은 UTF-8 bytes와 LF line ending으로 해시한다. 해시 알고리즘은 SHA-256이다.
2. PRD~CHANGELOG는 파일 bytes 그대로 해시한다.
3. READINESS의 normalized self-hash는 이 파일 전체에서 `CHECKLIST_NORMALIZED_SHA256`, `SNAPSHOT_AGGREGATE_SHA256`, `VERIFICATION_OUTPUT_SHA256`, `VERIFIED_SNAPSHOT_AGGREGATE_SHA256`의 `=` 오른쪽 64자리 소문자 hex만 각각 64개의 `0`으로 바꾼 bytes를 해시한다. 키 이름·개행·공백은 바꾸지 않는다.
4. aggregate 입력은 마지막 LF까지 정확히 다음 8줄이다: `AIPICIAL-SNAPSHOT-V1`, `PRD<TAB>PRD_SHA256 값`, `RULES<TAB>RULES_SHA256 값`, `STATE<TAB>STATE_SHA256 값`, `DATA<TAB>DATA_SHA256 값`, `CARD<TAB>CARD_SHA256 값`, `CHANGELOG<TAB>CHANGELOG_SHA256 값`, `READINESS<TAB>CHECKLIST_NORMALIZED_SHA256 값`. `<TAB>`은 U+0009 한 바이트이며 문자 `<TAB>`이 아니다. 이 bytes의 SHA-256이 `SNAPSHOT_AGGREGATE_SHA256`이다.
5. verification-output hash는 `VERIFICATION_OUTPUT_V1_BEGIN`부터 `VERIFICATION_OUTPUT_V1_END`까지 두 marker와 그 사이 모든 줄, 마지막 LF를 포함한 bytes의 SHA-256이다.
6. 검증기는 Python 3.12 표준 라이브러리 및 GNU coreutils 9.x와 동등한 SHA-256/UTF-8/LF 결과를 내야 한다. 다른 도구도 byte 결과가 같으면 허용한다.
7. 하나라도 hash·count·set이 다르면 `MECHANICAL_STATUS=PASS`는 무효이며 A gate는 다시 열린다. 문서를 수정하면 7개 snapshot 전체를 새로 계산한다.

```text
SNAPSHOT_MANIFEST_V1_BEGIN
HASH_ALGORITHM=SHA-256
BYTE_ENCODING=UTF-8
LINE_ENDINGS=LF
PRD_SHA256=ada40d9bb0e5d4ce55a374ab7f2d4b4b90ae2aefad16284ac3a09cfef586afea
RULES_SHA256=96da08815959df6ab75042813ead2a31e286f1be114eec79437f81ded9877c01
STATE_SHA256=c3cdd8810f877cf69b8def0232da251b114d83b8c952cbb1370ccf844e857ac6
DATA_SHA256=f4c3c384cb884a5c1b5d1ee979c88e2b0035b86b4e3440d277aaa6c22545167d
CARD_SHA256=b841d83f0776a55fcea534a7f0f1d57f0fa8a359eeb7bf4b75e60fc388f8642e
CHANGELOG_SHA256=53766aeeadfc9187b954c6abaf31083128f7dea9f065ca4f8c8021255c0c07c2
CHECKLIST_NORMALIZED_SHA256=977023f7b7ec8a4df0e27af8e2c12422d370abadd4ccd105a8ae54962456f598
SNAPSHOT_AGGREGATE_SHA256=4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c
VERIFICATION_OUTPUT_SHA256=1497ccd7ef084594ba581e1d409448228ada3b953e3918df1e9c0d6d369b9f16
SNAPSHOT_MANIFEST_V1_END
```

기계 검증 출력은 아래 고정 snapshot에만 유효하다. `AUDIT_REPLACEMENT_TEXT_DEVIATIONS=2`는 누락이 아니라 Card Audit §1·§6에 근거를 둔 ACT-027/BAL-036의 명시적 재작성 두 건이다.

```text
VERIFICATION_OUTPUT_V1_BEGIN
VERIFICATION_SCHEMA=parity-meta-v1
MECHANICAL_STATUS=PASS
VERIFIED_SNAPSHOT_AGGREGATE_SHA256=4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c
TABLE_COUNT=84
TABLE_BODY_ROWS=1249
TABLE_COLUMN_MISMATCH=0
CARD_IDS=240
CARD_MISSING=0
CARD_EXTRA=0
CARD_DUPLICATE_IDS=0
CARD_KEEP=122
CARD_MODIFY=60
CARD_REPLACE=58
CARD_PLAYTEST_HOLD=240
CARD_BEFORE_MISMATCH=0
CARD_AFTER_VERSION_MISMATCH=0
CARD_AUDIT_STATUS_MISMATCH=0
CARD_FINAL_TEXT_DUPLICATE_GROUPS=0
AUDIT_REPLACEMENT_TEXT_DEVIATIONS=2
AUDIT_MATRIX_ROWS=189
AUDIT_MATRIX_DUPLICATE_IDS=0
AUDIT_MATRIX_BAD_COLUMNS=0
RESULT_CODES_RULES=28
RESULT_CODES_STATE=28
RESULT_CODE_SET_DIFF=0
CURRENT_CROSS_REFERENCE_MISSING=0
SOURCE_PRD_SHA256=180830934c34d0e94bbb63ae1ee478da10297d9cd25720267ac36781d559feac
SOURCE_AUDIT_SHA256=dcaa40343c43d84ccc22d64ce3d2f5852e1affb9a896b3d8cb9cd9e5a72d5380
VERIFIED_BY=Codex+independent-post-P1-audit
VERIFIED_AT=2026-08-08T14:01:39+09:00
VERIFICATION_OUTPUT_V1_END
```

### A2. repository·변경 통제

- [ ] normative document version과 owner를 repository에 고정한다.
- [ ] rule change는 Rules/State/Data/Changelog를 함께 올리는 review template을 만든다.
- [ ] 구현 test fixture가 참조할 game/card/prompt/schema version naming을 확정한다.
- [ ] production remote config의 fail-safe default를 모두 off/$0으로 승인한다.

**A gate 통과 시 허용:** non-photo room infrastructure와 deterministic mock judge interface/scaffold. 실제 한 라운드가 끝까지 도는 SAL vertical은 B gate 전 금지.

## B. 비사진 수직 프로토타입 전에

### B1. golden rules

- [ ] 지원 인원 admission을 전수한다. SAL/ACT/BAL은 3·4·5·6·7·8명 accept, 2/9명 reject; LIAR는 4·5·6·7·8명 accept, 3/9명 reject다. scoringRoster가 잠겼으면 start eligibility는 current access/consent/game-eligible 참가자와 locked roster의 교집합이며 이 값이 game min 미만이면 round start를 거절한다. 3·4·5·6·7·8명 scoring/tie/roster도 모두 fixture로 둔다.
- [ ] round result rows=exact roundRoster, 누적/final rows=잠긴 exact scoringRoster, 미잠금/VOID-only/reset 직후 rows=[], scoreSpectatorLocked outsider0을 검증한다. locked LEFT/KICKED/age·base·service revoked는 neutral alias+left=true, disconnect/offline은 false이며 `(competitionRank,scoringRoster order)` 표시는 공동순위를 깨지 않아야 한다.
- [ ] immutable roundResult가 eventRing256 eviction·hibernation·redeploy 뒤 원문 재계산 없이 복원되는지 검증한다. State §3.1의 exact envelope, row field allowlist와 `SAL_RANK/ACT_RANK/LIAR_BRANCH/BAL_BRANCH/ZERO` closed union, payload code→variant 조합을 serialized golden fixture로 전수한다. ZERO reason은 `REQUIRED_INPUT_MISSING/OBSERVATION_POLICY_EXCLUDED/NO_SCORE/VOID`뿐이고 첫 reason만 missing override=true다. SAL fallback vote 누락 후보는 rank non-null+award0, ACT policy-excluded/missing은 서로 다른 ZERO reason+rank null, LIAR/BAL/VOID/NO_SCORE rank null이어야 한다. LIAR survivalCause/accused/guessResolution required-forbidden 조합과 role/effective-vote/primary/runoff/guess-missing별 branchAward·override row matrix를 전수한다. HIDDEN payload에는 actual liar/job refs0, REVEALED에는 세 필드 필수이고 PHOTO_MISSING은 exact FINAL_MISSING/FINAL_ALLOW partition·순서·row award parity·target null·vote/guess flags false·UNKNOWN0이어야 한다. SAL/ACT criterion·tag map의 exact candidate key set, 0표 key 포함, integer range/total sum, primary/runoff vote 합, runoffTopSet, excluded set disjoint/canonical, pinned template version을 검증하고 missing/extra/zero-key omission/range·sum mismatch를 모두 schema reject한다. BAL sample exact k/subset/order, personal map 전체 valid argument/range/sum, side argmax all-tie representatives, four rational team fields와 outcome/winner/tag/template parity 및 choice missing/argument missing/valid representative·nonrepresentative row matrix가 callback order와 무관해야 하며 missing/extra/wrong-order/range·sum·denominator mismatch를 거절한다. `scoringRosterLockReceipt/newlyLocked`는 first positive-award lock, already-locked, award-sum0 세 분기의 exact nullable 값과 roster mutation0/1을 JOIN/reset 경합까지 검증한다.
- [ ] seatOrdinal은 first VISIBLE commit에서 1부터 단조 발급되고 LEFT/KICKED 뒤 재사용0, reconnect/reset 불변이어야 한다. roundResult와 FinalScore의 neutralSeatAlias가 exact `참가자 {seatOrdinal}`이고 색상/nickname/재번호/additional format을 거절하는지 검증한다.
- [ ] AI persisted enum은 parent `jobLifecycle=PENDING/IN_FLIGHT/TERMINAL`, `orchestrationState=RESERVED/LITE_RUNNING/LITE_TALLY/FALLBACK_RUNNING`, `currentStage=ONE_STAGE/ACT_OBSERVATION/ACT_SCORE`, exact terminalReason, child `childLifecycle=PENDING/IN_FLIGHT/TERMINAL`, `childOutcome=NONE/SUCCEEDED/RETRY_ELIGIBLE/OBSERVATION_POLICY_BLOCK/PROVIDER_SAFETY_BLOCK/FAILED_FINAL/DISCARDED_LATE`만 허용한다. `CANCELLED/SUCCEEDED/FAILED_FINAL` lifecycle 별칭과 attempt authorization state의 child 중복 저장은 schema reject다. Lite timeout→immutable generation1 Flash replacement success/mechanical-fail/safety/crash/duplicate/late-Lite를 전수해 generation0 TERMINAL/RETRY_ELIGIBLE 비역전, slot replacement UNIQUE, parent Flash budget1을 검증한다. replacement safety는 SAFETY_FAILURE, ACT observation replacement policy block은 exact exclude+남은3 이상 score transition/미만 VOID_MIN_VALID이어야 한다. ACT observation은 normal/Flash 양쪽 모두 derived set/hash+`ACT_OBSERVATION→ACT_SCORE,LITE_RUNNING`+score child 생성을 한 transaction에 commit하고 전에는 score child0, 뒤에는 observation effect0이어야 한다. Flash 경로는 fallbackBudgetConsumed=true라 score fallback0이고 normal 경로는 budget이 남아야 한다. owner delete/phase move/room close와 terminal 뒤 late callback은 child transport/cost/outcome을 역전하지 않아야 한다.
- [ ] SAL normal/missing/tie/AI failure/human vote/quorum/runoff fixture를 만든다.
- [ ] BAL은 feature flag off 상태에서도 choice/unanimous/choice missing/argument missing/team tie 외 `k=1/k=2`, 3v1·4v2 unequal team, `BAL_SAMPLE_V1` deterministic sample, AB/BA 중 한 child failure→VOID_AI_FAILURE, personal child failure, representative tie, team-side A/B win을 전수한다. sample은 고정 roundSeed/roomId/roundId/roster/VA/VB의 golden vector를 두 독립 구현에서 대조하고, side/domain/counter/ID order 한 필드 변조·rejection-sampling 경계와 저장 시 roster-order serialization을 검증한다. missing argument는 개인0이지만 valid total/양쪽 조건을 다시 계산하고, team sample은 valid argument만 exact k명이어야 한다.
- [ ] host reset/kick/end 3초 pending와 host transfer fixture를 만든다. END는 first LOBBY/no-current-round, first GAME_SELECT, prior SKIPPED/ABORTED terminal GAME_SELECT에서 새 result/lifecycle mutation 없이 close한다. current DRAFT=`ABORTED_HOST_END`, ACTIVE result 미commit=`VOID_HOST_END`, RESULT_COMMITTED/REVEAL/PHOTO_REPORT_WINDOW/RESULTS=기존 result·score·roleVisibility 유지다. pending 중 result-first는 END를 취소하지 않고 preserve-close, END-first는 abort/void다. KICK/END/RESET pairwise competing request는 single pending slot의 `HOST_ACTION_PENDING`, 요청 binding disconnect/replacement는 모두 취소, RESET만 requested phase/scoreEpoch/guard exact인지 전수한다.
- [ ] duplicate clientEventId/Alarm/AI callback이 one-effect임을 fixture로 정의한다.
- [ ] participant당 동시 CONNECT2개·last-visible-commit winner, old socket replay0, `connectionEpoch` 재disconnect due-event fence, Hibernation ghost cleanup, room 0→1→0 epoch, snapshot `nextClientSeq` crash 복구 fixture를 만든다.
- [ ] JOIN/CONNECT Gate `PENDING→FINALIZED_PENDING_ROOM_COMMIT→ROOM_COMMITTED_PENDING_GATE_ACTIVE→ACTIVE`, room `PENDING_ABUSE_FINALIZE→ROOM_COMMITTED_PENDING_GATE_ACTIVE→VISIBLE`의 각 commit·outbox·ACK·5초 lease 경계에 crash를 넣는다. 순수 PENDING만 expiry cancel한다. 정상 응답·outbox·Alarm/status retry가 모두 동일한 single `ACTIVATE_SESSION_REF_IF_CURRENT` CAS를 호출하고 `COMMITTED_MATCH`/status만으로 ACTIVE를 추정하지 않으며, 그 transaction에서 current sanction NONE+exact version·age VALID+exact version을 다시 읽고 activation receipt를 최대1개만 만드는지 검증한다. room VISIBLE transaction도 exact ACTIVE receipt와 current local access/close를 재검사해야 한다. Gate ACTIVE receipt 전 seat/credential/snapshot/broadcast/binding 노출0, visible 뒤 Gate ref 취소0, late sanction/RESCIND 뒤 visible commit0, duplicate activation/visible0, orphan ref0이어야 한다.
- [ ] exact deadline에서 `<deadline`만 수락하고 `>=deadline`은 만료되는 fixture를 모든 입력/callback에 만든다.
- [ ] phaseElectorate/remainingRequiredActors를 SAL submission·human primary/runoff, BAL choice/argument, LIAR primary/runoff/guess에 전수한다. accepted 전 LEFT/KICKED/attempt exhaustion은 fieldFinalMissing으로 제거·조기 tally, disconnect/grace/OFFLINE/current binding0은 deadline까지 유지, deadline unresolved는 missing/abstain으로 exact once tally다. caught liar LEFT/KICKED는 즉시 wrong, disconnect는 기다리며, access/consent void가 먼저면 tally effect0이다.
- [ ] INSTRUCTIONS DRAFT skip이 새 roundId/card/seed를 만들고 role/bag/quota/cost를 소비하지 않는 fixture를 만든다. LIAR role assignment transaction은 `LIAR_BAG_V1` generation/seed/order/remaining 생성과 role consume를 원자 commit한다. commit 직전/직후 crash, duplicate, hibernation/redeploy, result/void 전 crash에도 같은 role·1회 소비여야 한다. rosterSignature 변경·bag 소진은 새 generation, n>1 직전 liar first 제외 MUST, score reset은 old generation fence+uninitialized 뒤 next exact roster 재생성, DRAFT skip은 bag effect0을 검증한다.
- [ ] LIAR `roundSeed`와 draftSelectionSeed는 각각 CSPRNG32 bytes이고 client/log0이어야 한다. LIAR_ORIENTATION_V1의 고정 input HMAC golden bit, A/B mapping, role+bag atomic commit, skip/abort effect0, void preserve를 검증한다.
- [ ] CARD_PICK_V1은 enabled+roundRoster 전원 minClient/schema compatible 후보, recent20 제외/fallback, `(cardId UTF-8 bytewise ascending, contentVersion uint64 ascending)` canonical order, rejection-sampled uniform index를 cross-implementation golden으로 검증한다. 같은 seed·candidate set은 저장소·프로세스·언어·map ordering과 무관하게 같은 `(cardId,contentVersion)`을 골라야 한다. `contentVersion`은 positive uint64이고 UI 표시는 `v{n}`이며, `(gameId,locale,cardId)`당 enabled version 최대1을 검증한다. activation/rollback은 old disable+target one enable 원자 transaction이고 commit 직전/직후 crash에도 복수 enabled 또는 의도하지 않은 enabled0이 selection read에 보이지 않아야 한다. invariant 위반은 카드 선택0+`CARD_REGISTRY_INVARIANT_VIOLATION`+운영 경보이고 DRAFT/result/seed/recent20 mutation0이어야 한다. `minClientBuildNumber/clientBuildNumber`는 canonical uint64 CFBundleVersion이며 9/10 경계, sign/dot/semver/overflow를 전수한다. schema set은 sorted unique uint이고 reconnect는 exact same 또는 `newBuild≥storedBuild && newSet⊇storedSet`만 두 필드 원자 upgrade 뒤 허용하며 downgrade/partial/incomparable/unknown은 비노출 차단한다. compatible 후보0은 `NO_COMPATIBLE_CARD`+GAME_SELECT 무변경이고 full-deck exhaustion을 가정하지 않아야 한다. recent20은 cardId만 추적한다. mid-round config 변경에도 pinned card/template/prompt version은 불변이다. incompatible observer/mid-round JOIN/nonroster reconnect의 모든 card-bearing snapshot/delta/broadcast는 cardId/text/options/roles/card-derived user content0+UPDATE_REQUIRED+input0이고 membership/scoreSpectatorLocked/result는 불변이어야 한다. compatible 다음 round 진입과 upgraded superset reconnect의 정상 projection도 검증한다.  
  IA-002 완료 증거/승인자/날짜(미승인 상태에서는 `[x]` 금지): cross-language/store/process golden ______ / activation·rollback crash fixture ______ / 운영 경보 fixture ______ / 승인자·날짜 ______
- [ ] AI·기본·사진 동의/연령 접근 철회와 service sanction, provider dispatch/result/report commit의 양방향 경합 fixture를 만든다. canonical subject ID와 각 state+version을 정렬한 exact vector는 `NICKNAME_SAFETY/GAME_TEXT_SAFETY={age,base,service}`, `PHOTO_SAFETY={age,base,service,photo}`, `GEMINI_TEXT_JUDGE={age,base,service,AI}`, `GEMINI_PHOTO_JUDGE`/photo-derived=`{age,base,service,AI,photo}`여야 하며 공통 age/base/service를 어떤 purpose에서도 생략할 수 없다. photo는 owner, AI는 Gemini 입력의 모든 subject에 적용하고 multi-subject canonical hash를 검증한다. nickname/text safety는 AI consent 없이 base safety 고지로 가능하다. AI withdrawal은 nonterminal `ACTIVE→OBSERVER`+ready=false, regrant는 access-valid `OBSERVER→ACTIVE`+ready=false이며 current roundRoster 복귀0, LEFT/KICKED 복원0인지 전수한다. 철회 전 commit된 auth만 승인된 in-flight, 철회 뒤 새 auth0, service는 CONSUMED-vs-sanction 순서, callback 폐기를 검증한다. current roundRoster/judge subject만 DRAFT abort/ACTIVE void이고 observer·무관 record는 round 유지인지 확인한다. 연령 철회는 current socket read/snapshot/delta 차단, reconnect token version/hash revoke, content 없는 generic close frame, actor/target pending host action 취소, access-eligible host 즉시 이전, 후보0에서 host=null, 60초 내 유효 reconnect의 host 복구까지 전수 검증한다. `REPORT_WON`은 base/age/service revoke 뒤에도 evidence saga/metadata-only deadline을 계속하고 no-report/DELETE_WON만 direct delete여야 한다.
- [ ] 사진 동의 철회와 phase/result/body 경합은 product boundary까지 전수한다. ACT `BODY_ACCEPT_STARTED` 이력0(WRITE_CLAIMED만 포함)→본인 FINAL_MISSING+다른 capture/safety 계속, 이력1+result 전→VOID_PHOTO_REMOVED, LIAR는 discussion 전 body 여부 무관 FINAL_MISSING+나머지 계속, discussion 이후 result 전→VOID_PHOTO_REMOVED+HIDDEN, result-first→score/role 유지+사진 delete, observer/nonroster→round effect0이다. withdraw↔WRITE_CLAIMED↔BODY_ACCEPT_STARTED↔phase↔result의 exact 양순서에서 pre-body는 body0, post-body는 기존 claimHardEnd까지만 side effect+finalize/read0+mandatory delete여야 한다.
- [ ] provider worker가 exact payload를 process memory에만 두고 `(jobId,attemptId,providerPurpose)` UNIQUE first-writer auth, immutable `dispatchAuthId`, exact claimant/input/payload/vector hash replay, nullable `sendStartedAuthId` winner를 쓰는지 검증한다. `dispatchBindingDigest`는 room에서 `HMAC-SHA-256(K_dispatch[environment,digestKeyVersion], deterministic-CBOR(["AIPICIAL_DISPATCH_BINDING_V1",environment,reservationId,consumeId,authId,claimantId,jobId,attemptId,providerPurpose,logicalOperationKind,logicalOperationId,payloadHash,requiredConsentVectorHash,abuseAccessVectorHash]))`의 domain 뒤 13-field exact formula로 계산해야 한다. RFC 8949 deterministic mode, byte-string ID/hash, versioned integer enum을 고정하며 raw inputHash는 room-only이고 digest input에서 제외한다. CostGate·AbuseGate receipt/outbox/log에는 `dispatchBindingDigest/digestKeyVersion`과 필요한 opaque ID/state/timestamp만 있고 raw payloadHash·consent/access vector·claimant tuple은0이어야 한다. 13개 field 각각의 order/value, domain, environment, `digestKeyVersion`을 하나씩 변조한 replay는 모두 send0이고 unknown digest key/version에는 raw tuple fallback0이어야 한다. auth 거절/claim 실패/process crash/owner delete/close에서 memory zeroize, Queue·DB·log payload0, 재읽기·재발급·same-attempt send0이어야 한다.
- [ ] DRAFT에 pin된 `templateRegistryVersion`이 SAL/ACT/BAL judge job과 immutable payload version의 유일한 권위이고 hibernation/redeploy·mid-round registry 변경에도 불변인지 검증한다. unknown/mismatch version은 schema failure다.
- [ ] `dispatchAuthorization` 전/후 철회, 5초 unused expiry, CostGate dispatch 직후 crash를 주입해 철회 선형화와 provider 재전송0회를 검증한다.
- [ ] Queue duplicate·동시 worker에서 `AUTHORIZED→CLAIMED→SEND_STARTED` winner가 정확히1명인지 검증한다. **최초 winner 응답만** usable one-time permit을 포함하고 exact replay·응답 재요청·동시 loser는 `ALREADY_SEND_STARTED_NO_PERMIT`만 반환해야 한다. permit 응답 유실·지연·process kill·payload 유실 뒤 permit/payload 재발급·DB/Queue 재읽기·자동 HTTP/SDK retry0, 동일 live claimant의 provider invocation 최대1이어야 한다. claim 전 crash, CostGate dispatch 전후 crash, send 직후 crash, callback 유실 각각에서 `EXPIRED_UNUSED/ABANDONED_AFTER_COST_DISPATCH/UNKNOWN_AFTER_DISPATCH`와 비용 상태가 계약과 일치해야 한다.
- [ ] AbuseGate `DISPATCH_FENCED` resolver에서 Cost lookup의 signed `DISPATCHED`, generation-qualified `NO_DISPATCH`, `UNKNOWN` 세 결과를 전수한다. DISPATCHED는 같은 AbuseGate transaction의 current sanction/age exact 재검사 뒤 `CONSUMED` 또는 `REJECTED_ACCESS_FENCE_NO_SEND`, NO_DISPATCH만 `RELEASED`, UNKNOWN은 terminal로 추정하지 않고 fenced hold/retry여야 한다. higher PENDING/ACTIVE sanction·RESCINDED/higher age가 먼저면 network send0이고, CostGate DISPATCHED만으로 CONSUMED/RELEASED를 추정하지 않으며 terminal이 뒤집히지 않아야 한다.
- [ ] LEFT/KICKED↔text safety ALLOW와 photo finalize/safety ALLOW 모든 commit 순서를 검증한다. AI consent에 의한 nonterminal `ACTIVE↔OBSERVER`와 달리 terminal membership은 같은 participant에서 `ACTIVE/OBSERVER→LEFT|KICKED`로만 단조이며 reconnect/rejoin/callback으로 복원0, 재입장은 새 participantId만 허용한다. membership 종료가 먼저면 `MEMBERSHIP_ENDED_ERASED` 또는 `MISSING/LEFT|KICKED`+원문/object 삭제·late gameplay effect0, `ALLOW_COMMITTED/FINAL_PHOTO_ALLOW_COMMITTED`가 먼저면 입력 보존이다. 아직 `AUTHORIZED/CLAIMED`인 auth만 `CANCELLED_MEMBERSHIP_ENDED`가 되고 `SEND_STARTED/RESPONSE_RECEIVED/UNKNOWN_AFTER_DISPATCH`·비용 terminal은 덮어쓰기/역전0이어야 한다. disconnect/OFFLINE_EXPIRED는 pending을 취소하지 않아야 한다.

### B2. architecture assumptions

- [ ] SQLite-backed DO와 Hibernation WebSocket 지원을 target account에서 확인한다.
- [ ] persistent fields와 per-participant secret snapshot redaction review를 끝낸다.
- [ ] deadline+every-event overdue+client expiry+Alarm fallback design review를 끝낸다. 모든 owner의 overdue batch가 `(dueAt ASC, canonicalPriority ASC, stableDueEventId ASC)`이고 priority는 equal-time에만 적용되는지, registry 밖 kind/priority mismatch가 fail-closed인지 검증한다.
- [ ] Alarm60초 지연, hibernation, redeploy fault plan을 준비한다. 서로 다른 `t1<t2`의 PHASE_DEADLINE/HOST_ACTION_COMMIT을 한 번에 overdue로 만들었을 때 반드시 t1이 먼저이며, exact 동시각에는 State §11.3의 close/privacy→host action→AI/safety→phase 순서가 재기동·duplicate delivery에도 같은 결과인지 fixture로 고정한다.
- [ ] AbuseGate도 독립 `(dueAt,abusePriority,stableDueEventId)` registry를 전수한다. PHOTO_UPLOAD_CLAIM_FENCE_EXPIRE가 equal-time 최우선이고 sanction/session/dispatch/status/fanout/quota/orphan/TTL 순서가 State §13.2와 exact인지, 서로 다른 dueAt에는 priority가 순서를 뒤집지 않는지, unknown kind/default priority0, duplicate/hibernation/redeploy에서 same PENDING claim만 EXPIRED_UNUSED+no-body인지 검증한다.
- [ ] host end/current room epoch emptySince+60초/max-age/last-age-access-rescind의 네 불변 `closeReason`, 대응 DRAFT abort/ACTIVE void, exact age predicate, access-rescind payload0, connected max-age `FINAL→CLOSING_DELETE→CLOSED`를 검증한다. `logicalCloseAt`부터 일반 gameplay/content read와 code/reconnect는0이되, HOST_END/MAX_AGE의 content-free `FinalScorePayloadV1` one-shot sender만 exact 예외여야 한다. 이 payload는 exact schema·current recipient tuple·전송 전 marker·binding당 최대1회·ACK/reconnect/replay0이고 EMPTY/AGE-all은 생성0이어야 한다. fake clock `expiresAt-ε/=expiresAt/+ε`에서 exact deadline부터 새 send/read/snapshot/delta/reconnect가0이고 Alarm60초 지연·hibernation·redeploy·raw row 잔존이 논리 접근을 연장하지 않아야 한다. MAX_AGE 처리 지연을 logicalClose+3.5초 미만/정확히/초과, +5분, +10분에 주입해 생성조건 `serverNow<logicalClose+3.5초`, `expiresAt=min(createdAt+3.5초,logicalClose+3.5초)`, `physicalPurgeDeadline=min(createdAt+5분,logicalClose+10분)`, late payload0, +10분 P0를 검증한다. 전원 marker 또는 expiry handler의 즉시 purge, 독립 purge verify, room close+5분 verify/+10분 absence와 deadline 잔존 P0를 별도 검증한다. client는 disk/cache0, 수신+3.5초 또는 화면 종료 중 빠른 memory purge이고 server expiresAt을 schema 밖에서 추정하지 않는다. `ACCESS_RESCINDED_ALL`은 검증된 AGE notification만 만들고 base/service removal의 binding0은 새 room epoch 일반 EMPTY_TIMEOUT이어야 한다. room-local terminal+`CLOSE_DRAIN_INTENT`→외부 CostGate/AbuseGate/upload/evidence CAS→receipt 전부 수신→allowlist delete 순서여야 한다. close drain은 provider의 RESERVED/DISPATCHED×SEND_STARTED, UPLOAD_BASE의 RESERVED/DISPATCHED, EVIDENCE_OPTION의 RESERVED+valid continuation/RESERVED+NO_FUTURE/DISPATCHED, TEXT_EVIDENCE의 reservation 전 `TEXT_PRE_REGISTER_INTENT`/RESERVED+handoff/RESERVED+metadata-only/DISPATCHED를 각각 fixture로 두며 upload/evidence costKind에 SEND_STARTED를 적용하지 않는다. evidence는 최종7일 삭제가 아니라 photo sealed/global-delete ownership 또는 crypto permit terminal+wrapped-DEK row/photo ciphertext object 부재를 포함한 `NO_FUTURE_EVIDENCE_PUT`, text `TEXT_ROW_SEALED` ownership 또는 generation-qualified `NO_TEXT_ROW_WRITE` handoff까지만 room close가 기다린다. SQL lookup not-found만으로 no-future-write를 추정하면 실패다. AbuseGate `END_ACTIVE_ROOM_REF`를 포함한 receipt 전 allowlist 삭제0, close+5분 row0, +10분 absence, +30일 due-event→`PURGE_CLOSED_TOMBSTONE` mapping이 성립해야 한다.
- [ ] Base32/deep token과 AbuseGate의 install5/IP20/IP+code5 per10min 원자 bucket, code 변경·동시 요청 우회, generic error를 검증한다. 동일 requestId+same hash one-effect/different hash reject, multi-limit strike1, active block counter 증가0, strike1/2/3+=30초/5분/30분, rolling24시간 reset, current+previous UTC IP HMAC epoch 합산, exact `Retry-After`, server sleep0이어야 한다.
- [ ] seat cap은 presence와 무관하게 `participantAccessEligible`인 visible ACTIVE/OBSERVER record와 같은 접근 predicate를 만족하는 staged JOIN의 합계8이다. scoringRoster/연결 변화로9가 되지 않고 LEFT/KICKED 또는 age/base/service 철회가 즉시 seat를 해제하는 fixture를 만든다. 진행 중 JOIN→first-score, first-score→JOIN의 두 순서에서는 entrant가 first-score roundRoster 밖 `scoreSpectatorLocked=true`이고, JOIN→전원0/무효→scoringRoster 미잠금 next-round start 순서에서만 새 roundRoster에 들어가야 한다. reset transaction은 current access-eligible nonterminal 전원의 flag를 clear하되 AI/photo/age/base/service/membership observer 원인은 복원하지 않으며, reset 직전/직후 JOIN·disconnect/reconnect에서도 next-round start predicate가 유일한 roster 결정점인지 검증한다.
- [ ] USD ledger reservation과 remote switches의 safe default를 확인한다.
- [ ] singleton CostGate가 여러 방의 day/month worst-case reservation을 직렬화하고 `RESERVED→DISPATCHED→RECONCILED`, 2분 TTL `EXPIRED`, 명시 취소 `RELEASED`, late reconcile을 구분해 검증한다.
- [ ] CostGate 자체 SQLite due-event/earliest Alarm이 `COST_RESERVATION_EXPIRE`를 유일하게 실행하는지 검증한다. duplicate delivery·Hibernation/redeploy·내부60초 지연·handler 중간 실패에서도 RESERVED만 한 번 EXPIRED되고 DISPATCHED/terminal은 역전되지 않으며 pending retry가 self-reschedule돼야 한다.
- [ ] dispatch 직후 process crash/응답 유실은 2분 뒤 release되지 않고 worst-case가 day/month 합계에 남는 fixture를 만든다.
- [ ] AbuseGate의 `(abuseOperationId,scopeKind,scopeKey)` identity가 configVersion/parallel child/Flash로 중복되지 않는지 검증한다. round는 `logicalRoundId`, photo는 `uploadAuthId`, LOBBY nickname은 room-issued immutable `nicknameAttemptId`를 쓴다. nicknameAttemptId는 normalized 후보+owner/contentVersion/provider job에 bind하고 same client event만 같은 ID, 새 candidate는 새 ID이며 install이 선택하거나 합성 logicalRoundId로 여러 후보를 합칠 수 없어야 한다. multi-subject BAL version vector와 `dispatchBindingDigest/digestKeyVersion`도 exact bind한다. `RESERVED→DISPATCH_FENCED→{CONSUMED→SEND_STARTED | RELEASED | REJECTED_ACCESS_FENCE_NO_SEND}` 각 crash에서 quota·cost·network send가 각각 최대1회이며 Gate 불명은 fail-closed여야 한다.
- [ ] round/DRAFT에는 비용 reservation이 없고 stage child/safety/photo auth 또는 valid text report에만 batch/group/`TEXT_EVIDENCE`가 생기는지 검증한다. photo group의 UPLOAD_BASE/EVIDENCE_OPTION dispatch·expiry(2분/예외3분)·`NO_FUTURE_EVIDENCE_PUT` release·terminal HEAD reconcile을 fixture로 만든다. TEXT_EVIDENCE는 `(caseId,generation)` unique, expiry `min(report+5초,reserve+2분)`, KMS wrap+row create/storage+bounded review만 child actual, revoke/delete/verify는 operation actual이어야 한다. report window 전 `sourceReadCompletedAt+sourceCommitment+COPY_AUTHORIZED` continuation은 OPTION을 조기 release하지 않고 raw source hash는 영속0이며, 어느 DISPATCHED child도 RELEASED/EXPIRED로 역전이하지 않고 mandatory privacy delete overrun은 계속되어야 한다.
- [ ] 승인된 `RATE_LIMIT_CONFIG_v1` 전 production safe default가 `$0`·public newRoom/AI/upload admission0인지, 비승인 route/global/concurrency/CPU 값을 개발자가 임의로 열 수 없는지 검증한다.
- [ ] 90% 새 photo DRAFT·Flash, projected 100%의 모든 새 AI/text·photo safety/gameplay upload/photo EVIDENCE_OPTION/text TEXT_EVIDENCE create reservation과 billable DRAFT admission 차단을 costKind 전수 검증한다. INSTRUCTIONS 직전 재검사와 active text-safety 거절의 nickname/SAL/BAL/LIAR 분기, 신고/hide·기존 key/object/SQL-row mandatory 삭제 지속도 검증한다.
- [ ] clientSeq high-watermark와 비가역 event idempotency record가 256-event ring eviction 뒤 replay도 막는 fixture를 만든다. app local seq 유실은 snapshot `nextClientSeq=lastCommitted+1`로 복구하고 old connection epoch/같은 seq 다른 eventId는 effect0이어야 한다.

### B3. real Gemini를 붙이기 전

- [ ] 활성 Cloud Billing project가 Paid Service임을 증명한다.
- [ ] developer logs/datasets, File, Interactions state, Grounding, Live, explicit cache가 off/미사용임을 설정 audit한다.
- [ ] stateless generateContent request schema에 `store` 필드가 없고 Interactions를 전혀 사용하지 않음을 확인한다.
- [ ] child topology, ACT 2-stage cutoff, thinking=minimal, child별 maxOutputTokens, mediaResolution high/medium benchmark config를 fixture와 일치시킨다.
- [ ] 모든 3.x serialized request에서 `temperature`, `top_p/topP`, `top_k/topK`, `candidate_count/candidateCount` 네 필드가 빠지고 SDK default도 wire에 삽입되지 않는 golden request fixture를 만든다.
- [ ] Rules §9.6~9.7 prompt/schema/template registry v1의 strict enum/range/additionalProperties=false fixture를 준비한다.
- [ ] prompt injection200 regression set과 output schema fixture를 준비한다.
- [ ] adult internal/synthetic text만 사용하고 real public user data를 쓰지 않는다.
- [ ] internal day/month budget을 사람이 승인한다.  
  승인액/승인자/날짜: ______

**B gate 통과 시 허용:** mock SAL end-to-end, 그 다음 성인 내부 데이터로만 real Gemini benchmark. Public Gemini flag는 계속 off.

## C. 사진 기능 전에

### C1. 제품·동의·정책

- [ ] 각 participant의 Google AI explicit consent 최종 한국어 문구를 법률 승인받는다.
- [ ] base/photo/AI consent에 purpose별 실제 사업자 이름을 쓴다. base는 nickname/text safety, photo는 photo safety·same-room display·screenshot 한계·gameplay5분·evidence7일, AI는 Google Gemini와 ZDR 미승인 시 현재 55일 보관·flag content의 승인된 직원 수동 검토·앱 삭제 불가 및 ZDR 상태를 최신 공식/계약 근거에 맞춰 포함한다.
- [ ] consent version/withdrawal/future transfer block flow를 UX·server 양쪽에서 승인한다.
- [ ] camera permission 문구와 capture visual indicator를 승인한다.
- [ ] 타인 얼굴/visible text/props/외모 평가 금지 안내를 승인한다.

### C2. server safety

- [ ] server image safety의 exact provider/model/version/category/threshold를 지정한다.
- [ ] text pre-display safety의 exact provider/model/version/category/threshold와 ALLOW/BLOCK/UNKNOWN을 지정한다.
- [ ] nickname 수신+5초, game text `min(수신+5초,input deadline)`, photo `min(storedAt+8초,capture+13초,photoGameplayCutoffAt)` safety deadline과 `SEND_STARTED` 무응답 UNKNOWN, exact-deadline late callback 폐기, provider retry0을 fault fixture로 검증한다.
- [ ] 모든 billable text/photo safety call이 singleton CostGate reservation/dispatch ledger에 들어가는지 검증한다. provider가 지원되지 않으면 production flag를 off한다.
- [ ] safety provider의 법인·처리국가·DPA·보관/학습·삭제를 동의/Data/App Privacy에 반영한다.
- [ ] Gemini custom safety settings를 명시하고 default OFF에 의존하지 않는다.
- [ ] SCA가 `.disabled`인 path와 기기 결과 non-transmission을 검증한다.
- [ ] BLOCKED와 UNKNOWN을 분리하고 UNKNOWN100% fail-closed를 검증한다.
- [ ] safety block에 Flash/model fallback이 0회인지 검증한다.
- [ ] nickname/text/AI template/photo 각각의 contentRef report를 검증한다. nickname 중립 alias, result 뒤 text hide+점수 유지, SAL_HUMAN_VOTE/SAL_RUNOFF/LIAR_CONFIRM_VOTE 신고의 `VOID_REPORTED_UGC`+LIAR hidden, template explanation hide+score 유지, 5초 text evidence handoff 실패의 metadata-only, room-close 경합에서 원문 유실/잔존 없음이 fixture와 일치해야 한다.
- [ ] text field별 pending1, attempt atomic counter, local/schema가 소비하는 경우와 duplicate event/auth/phase/rate-limit이 소비하지 않는 경우, callback 순서 불변, SAL/BAL 최대3회, LIAR1회 오답, nickname room3회/install10/IP50 per24h를 검증한다. providerOutcome/jobLifecycle/terminalReason/candidateLifecycle은 별도 column+enum이고 ALLOW+nickname 중복, BLOCK, provider UNKNOWN, CostGate 거절, callback 없는 deadline, phase invalidation, LEFT/KICKED, AI/base consent withdrawal, age access rescind, service sanction, remote stop, room close의 State §5.1 mapping을 전수 fixture로 만든다. 특히 기존 providerOutcome 보존과 `PHASE_INVALIDATED_ERASED/MEMBERSHIP_ENDED_ERASED/CONSENT_WITHDRAWN_ERASED/BASE_CONSENT_WITHDRAWN_ERASED/ACCESS_RESCINDED_ERASED/SERVICE_SANCTION_ERASED`, membershipEndReason, 원문 삭제, late callback no-op을 확인한다. 서로 같은 pending nickname은 room-wide ALLOW commit 선착순 winner1, loser `DUPLICATE_ERASED`+attempt 소비여야 한다.
- [ ] nickname provider quota fixture는 room-issued `nicknameAttemptId`를 normalized candidate/owner/contentVersion/provider job에 bind한다. local/schema reject와 provider 미dispatch는 quota0, same clientEvent/duplicate worker는1회, 새 후보는 새 nicknameAttemptId이며 LOBBY에 합성 round ID를 쓰거나 client가 ID를 선택해 10/50 상한을 합치거나 우회하지 못해야 한다.
- [ ] 모든 judge kind에서 valid schema `safetyFlag=BLOCK`이 점수를 사용하지 않고 provider SAFETY와 같은 game별 terminal을 만들며 Flash0인지 검증한다. parallel child에 safety+schema/timeout, safety+ACT `OBSERVATION_POLICY_BLOCK`, policy block+mechanical failure가 함께 있을 때 callback 순서와 무관하게 safety→ACT policy candidate 제외/required-set 재생성→남은 required child의 mechanical retry/failure 순서인지 전수한다. `{policy block+1 timeout+3 success}`는 한 timeout fallback 후에만 score stage, `{policy block+2 timeout}`은 Flash0 AI failure, `{safety+policy+timeout}`은 즉시 safety terminal이어야 한다. LIAR semantic만 safety를 raw 비공개 오답으로, SAL/BAL/ACT는 `VOID_SAFETY_UNKNOWN`으로 닫아야 한다.
- [ ] unsafe/edge/adversarial test set의 recall·false-positive acceptance criterion을 Product/Safety가 승인한다.
- [ ] server safety가 전용 moderation으로 충분한지 외부/독립 review한다.

### C3. upload·access

- [ ] direct R2 presigned PUT을 사용하지 않음을 architecture review한다.
- [ ] Worker auth가 room/round/participant/authId/generation/attempt/claimBy/JPEG/declaredSize≤500KB/SHA-256과 issuance access vector를 bind한다. client CSPRNG32 raw bearer는 최초 authenticated body와 bodyless claim Authorization만, server는 HMAC/commitment만 저장하고 raw 응답·DB·log·Queue0이어야 한다. generation preregistration 뒤 supported current vector→ISSUED, unsupported만 PENDING_LOW_TRUST_QUOTA→INSTALL_PHOTO CONSUMED→ISSUED 순서이고 receipt 전 credential/attempt0이다.
- [ ] issued response는 exact `authId,generation,opaque objectId,fixedClaimEndpoint,claimBy,maxBytes,mime,declaredHash`만 허용한다. bucket/key/path/presigned URL/query secret/region/account/fixedBodyEndpoint는0이다. duplicate same commitment는 same metadata, different commitment는 reject다.
- [ ] `/upload/claim`은 application header allowlist `Authorization: Upload`, `X-Upload-Auth-Id/Generation`, `X-Declared-Mime/Size/SHA256`, `X-App-Attest-Challenge-Id/Assertion`, `Content-Length:0`뿐이고 body·Transfer-Encoding·Content-Encoding·Trailer는 거절한다. 모든 tier가 PHOTO_UPLOAD_CLAIM_FENCE를 통과하며 PENDING status poll은 same live Worker/same claimant만 expiresAt 전 가능하다. HTTP/Worker 종료, client retry/new claimant, background CONSUMED에는 grant0이고 old auth expiry/delete 뒤 새 auth만 가능해야 한다.
- [ ] room 최초 WRITE_CLAIMED CAS response는 raw permit이 아니라 `BODY_PERMIT_GRANT=true`뿐이고, 그 grant를 직접 관찰한 same live Worker만 memory raw를 HTTPS `schemaVersion/bodyPermit/bodyPermitExpiresAt/fixedBodyEndpoint`로 한 번 반환한다. `Cache-Control:no-store`, Worker Cache API/CDN/cache/replay/response·header·trace·application log0, iOS cache-disabled ephemeral memory-only와 BODY start/expiry/phase-exit zeroize를 검증한다. response-loss/duplicate/status/client retry는 `ALREADY_WRITE_CLAIMED_NO_BODY_PERMIT`+raw0이다.
- [ ] `/upload/body`는 permit을 받은 client가 자동 retry 없이 한 번만 호출한다. application header allowlist는 `Authorization: BodyPermit`, `X-Upload-Auth-Id`, `X-Upload-Generation`, `X-Declared-SHA256`, `Content-Type`, `Content-Length`뿐이다. extra application header와 Content-Encoding/Transfer-Encoding/Trailer를 거절하고, application read 전 exact size≤500KB/JPEG/hash를 검사해 500KB+1에서 abort한다. room BEGIN CAS는 current membership/base/photo/age/service/switch/round와 issuance version exact를 재검사해 최초 BODY_ACCEPT_STARTED만 read를 허용한다. duplicate/response-loss/replay body read0이며 target Workers streaming/prebuffer 계측을 release gate로 둔다.
- [ ] WRITE_CLAIMED는 permit reservation, BODY_ACCEPT_STARTED는 bytes 승인 선형화점이다. withdraw/revoke/room close/remote-off가 먼저면 WRITE_CLAIMED 포함 revoke+generation fence+body0; BODY_ACCEPT_STARTED가 먼저면 `postBodyRevoked/readVisible=false/deleteAfterLease=true`로 기존 claimHardEndsAt까지만 side effect, finalize0+mandatory delete이며 close drain이 terminal DELETE+HEAD/Cost receipt를 기다린다. claimHardEndsAt=`min(writeClaimedAt+5초,receipt expiry,claimBy,captureDeadline+5초)`이고 body start에서 연장0이다. deadline -ε/= /+ε, slow/drip body, withdrawal·close·remote-off 직전/직후를 fake clock으로 전수한다.
- [ ] pre-registration에는 auth expiry/pre-start absence만 있고 photo +2:30/+4/+5 timer0이다. exact Cost DISPATCH receipt와 body-start receipt 뒤 global PUT_STARTED/uploadAnchorAt/writeLeaseEndsAt 및 세 photo event가 한 transaction에 처음 생긴다. Cost dispatch 직전/직후 crash·status unknown, PUT-start response loss, lease 전/후 callback에서 object/cost one-effect를 검증한다. only timely STORED_PENDING_FINALIZE receipt가 recovery finalize되고 단순 HEAD/late callback은 delete다.
- [ ] room participantPhotoStates가 exact current auth/generation/claimant receipt와 함께 `BODY_PERMIT_ISSUED→BODY_ACCEPT_STARTED→PUT_STARTED→STORED_PENDING_FINALIZE`로 단조 투영되는지, CAS 직전/직후 crash·old generation·terminal state·duplicate/response loss에서 stage drift와 권한 재발급이0인지 검증한다.
- [ ] gameplay JPEG의 모든 Worker byte view/reference가 PUT callback·local reject·Cost reject/unknown·claimHardEndsAt·round terminal·Worker 종료 중 가장 이른 때 해제되고 mutable buffer는 best-effort overwrite되는지 failure-path 계측한다. runtime 완전 zeroization은 합격 주장에 쓰지 않고 trace/exception/Queue copy0을 별도 검증한다.
- [ ] terminal mapping을 전수한다. auth/permit/claim expiry→RETRY_ELIGIBLE(EXPIRED) 또는 EXPIRED_ATTEMPTS_EXHAUSTED missing, local JPEG/MIME/size/hash reject→RETRY_ELIGIBLE(REJECTED) 또는 대응 missing, safety block→BLOCKED retry/missing, Cost status unknown·DISPATCHED-prePUT crash·PUT_STARTED no timely stored→FINAL_UNKNOWN(UPLOAD_OUTCOME_UNKNOWN)+즉시 전체 safety void, known Cost admission reject→VOID_REMOTE_STOP이다. retry는 DELETE+HEAD terminal 전 새 auth0이고 every terminal이 early tally/void를 exactly once 재평가한다.
- [ ] ACT/LIAR auth 발급 최대2회·pending1·first safety ALLOW final lock·SELECT_FINAL_PHOTO0, finalize/ALLOW current membership/access/version/postBodyRevoked=false를 검증한다. LEFT/KICKED-first는 FINAL_MISSING(LEFT/KICKED)+delete, late callback effect0이다. old bearer/permit/auth reuse, consumed/revoked/expired/generation/cross-room/user/hash/MIME/size mismatch는 모두 reject다. process kill로 raw를 잃으면 server replay0, old destination DELETE+HEAD 뒤에만 새 auth다.
- [ ] process kill/redeploy/timeout 10,000건에서 claimHardEndsAt/writeLeaseEndsAt 뒤 late object resurrection0을 증명한다. 증명 실패 시 photo flag는 off다.
- [ ] R2 gameplay/evidence bucket이 private이고 custom domain/cache가 없다.
- [ ] participant-scoped read가 다른 room/photo에 접근하지 못한다.

### C4. App Attest·abuse

- [ ] supported device challenge/assertion/counter/replay/production environment를 검증한다.
- [ ] supported-but-validation-failed와 isSupported=false를 구분한다.
- [ ] App Attest 정상 지원 기기의 stable keyId HMAC `abuseSubjectKey`와 counter high-watermark가 install token reset만으로 삭제되지 않고, same keyId assertion+monotonic counter 검증 뒤 새 installKey가 기존 subject와 다시 연결되어 active service sanction을 우회하지 못하는지 검증한다. key 불명·counter 역행은 fail-closed이고 unsupported 재설치 완전 차단은 주장하지 않으며 install/IP low quota가 적용돼야 한다.
- [ ] unsupported low quota 10 AI/5 photo/IP50과 normal quota를 검증한다.
- [ ] install raw Keychain/server HMAC, analytics separation, quota counter48h/sanction30d를 검증한다.
- [ ] singleton AbuseGate가 CostGate와 storage/access/log export까지 분리되어 있고 raw IP/code/nickname/content나 USD/provider payload를 반대 ledger에 복제하지 않는지 검증한다.
- [ ] room/party/install/IP AI scope와 unsupported-only `INSTALL_PHOTO`, nickname install/IP quota를 atomic reserve/consume하며 configVersion은 identity가 아니라 evaluated value인지 검증한다. 모든 tier의 `PHOTO_UPLOAD_CLAIM_FENCE`는 unsupported count와 별도 access operation이고 current sanction/age와 auth/generation/claimant/version을 bind하는지 확인한다.
- [ ] service sanction `PENDING_PROPAGATION`이 새 session/quota를 막고 모든 `PENDING/FINALIZED_PENDING_ROOM_COMMIT/ROOM_COMMITTED_PENDING_GATE_ACTIVE/ACTIVE` room ref ACK 뒤 ACTIVE가 되는지, duplicate/lower/expired/revoked version이 no-op인지 검증한다. 비노출 restriction은 `NEVER_VISIBLE_ACCESS_FENCED`, 순수 lease expiry는 `NEVER_VISIBLE_EXPIRED/CANCEL_PENDING`, visible ref removal 또는 room `CLOSING_DELETE/CLOSED/NOT_FOUND`는 Gate `ENDED_ROOM`으로만 수렴해야 한다. 6시간 sweep은 이 terminal-proof orphan만 삭제하고 status unknown ref는 차단+경보를 유지해야 한다. current roster/judge subject만 abort/void, observer/무관 round 유지, 만료 후 new JOIN만 허용/old token 복원0이어야 한다.
- [ ] abuseSubject-level age `VALID/RESCINDED`와 monotonic ageGateVersion이 새 participantId와 지원 기기 install token reset의 JOIN/CONNECT/AI/photo 우회를 막고 all active refs fanout하는지 검증한다. 더 최신 valid Apple declaration 외에는 복구0, 복구 뒤에도 old room token/content/round 부활0이어야 한다. reinstall/device change는 signed remapping 실패 시 fail-closed하고 완전 차단을 주장하지 않는다.
- [ ] State §13의 AbuseGate record-kind별 active/closed enum을 Data §7~§8과 기계적으로 대조하고, 각 terminal의 재진입0·duplicate receipt effect1·due-event no-op·정확한 TTL을 fixture로 검증한다. quota dispatch의 `CONSUMED/RELEASED/REJECTED_ACCESS_FENCE_NO_SEND`를 서로 합치거나 `DISPATCH_FENCED` unknown을 terminal로 닫아서는 안 된다.
- [ ] service restriction와 support/appeal path를 운영 review한다.

### C5. deletion·evidence

- [ ] **IA-001 격리 staging 승인:** C5/P0-2 closure에만 쓰는 staging KMS와 synthetic/non-user evidence bytes의 Security·Privacy 사전 승인을 받는다. owner, provider·법인·지역/DPA 상태, staging account·bucket·database·key namespace/IAM/network의 production 분리, synthetic dataset provenance, 최대 보관·삭제 시각, 세 저장계층 absence proof를 artifact에 기록한다. 실제 사용자 evidence·production key/credential·production capture는 C5와 P0-2가 모두 닫힐 때까지0이며 이 예외로 external TestFlight/public/production photo를 켜지 않는다.  
  IA-001 완료 증거/승인자/날짜(미승인 상태에서는 `[x]` 금지): Security owner ______ / Privacy owner ______ / 승인 artifact ______ / 환경 경계 증거 ______ / synthetic provenance ______ / 삭제·absence 결과 ______ / 날짜 ______
- [ ] gameplay/evidence separate bucket/key/access/encryption role을 확인한다.
- [ ] selected managed KMS/HSM의 법인·지역·DPA·KEK backup/rotation/destroy/access-log/SLA/비용을 P0-2에 승인하고, photo ciphertext object·encrypted text SQL row별 CSPRNG256-bit DEK + AES-256-GCM + unique nonce + canonical AAD(contractVersion/case/generation/contentType/evidence-secret HMAC sourceCommitment/hashVersion), 별도 restricted key store의 wrapped-DEK row를 security review한다. 짧은 text raw SHA-256 영속0이어야 하며 provider 미선정/미승인 상태에서는 production evidence capture가 off/metadata-only인지 확인한다.
- [ ] raw DEK/KEK/plaintext가 app/DO/R2/SQL/log/Queue/disk에 없고 encryption/wrap receipt 실패는 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`·평문 write0·hide/gameplay delete 유지로 수렴하는지 fault fixture로 검증한다.
- [ ] nickname/text report는 room DO의 한 transaction에서 전원 hide, `REPORT_PENDING`, deterministic case/lifecycle/generation, content-free `TEXT_PRE_REGISTER_INTENT`, at-least-once outbox, copy deadline을 함께 commit한다. transaction 전 crash는 모두0, commit 뒤 crash는 hide+intent+outbox가 함께 남아야 한다. EvidenceCoordinator의 signed `TEXT_PRE_REGISTERED` receipt를 room이 `TEXT_PRE_REGISTER_ACKED`로 commit하기 전 plaintext handoff와 CostGate reservation은0이고, timeout/unknown은 metadata-only 성공이 아니라 pending+retry다. 이후 CostGate reservation→exact source/claimant `TEXT_COPY_AUTHORIZED`→DISPATCH receipt→authoritative gate/current generation CAS `TEXT_ROW_WRITE_STARTED` 순서이며 write-start 전 DEK/암호화/KMS wrap/wrapped-DEK row/encrypted text SQL row insert0이어야 한다. 최초 write-start 응답만 usable permit을 주고 replay·응답 유실·crash에는 permit/plaintext/DEK를 재발급하지 않는다. callback은 exact hash/size/wrapped-key/AAD/case/deadline으로 `TEXT_ROW_STORED_PENDING_SEAL→TEXT_ROW_SEALED`만 허용한다. cap 거절=`METADATA_ONLY_COST_REJECTED`, gate off=`METADATA_ONLY_CAPTURE_DISABLED`, encryption failure=`METADATA_ONLY_ENCRYPTION_UNAVAILABLE`, duplicate one-effect와 late-generation wrapped-DEK row/encrypted text SQL row 삭제를 검증한다.
- [ ] singleton EvidenceCoordinator에서 gate change와 photo `PHOTO_CRYPTO_AUTHORIZED→COPY_PUT_STARTED`, text `TEXT_ROW_WRITE_STARTED`, 양쪽 seal의 모든 순서를 전수한다. GRACEFUL_OFF보다 photo crypto authorization이 늦으면 DEK/암호화/KMS/wrapped-DEK row0이고, crypto authorization은 앞섰지만 PUT-start가 늦으면 permit revoke와 잠재 wrapped-DEK row/photo ciphertext object 삭제다. GRACEFUL_OFF보다 photo PUT-start 또는 text write-start가 앞선 exact generation만 lease 안에 seal한다. EMERGENCY_OFF보다 먼저 seal된 evidence만 retention을 유지하며 그 밖의 미봉인 generation은 fence·auth/permit revoke와 wrapped-DEK row, photo ciphertext object 또는 encrypted text SQL row 삭제여야 한다. `photoSafety/photoUpload` off는 evidence gate로 쓰지 않고 `allUserContent=EMERGENCY`가 evidenceCapture EMERGENCY를 먼저 commit해야 한다.
- [ ] room close와 text lifecycle crash/reorder 10,000건에서 reservation 없는 `TEXT_PRE_REGISTER_INTENT`도 close drain에 포함하고 restricted plaintext read를 즉시 막는다. close fence 뒤 stale outbox/pre-register가 generation을 다시 열 수 없어야 하며, canonical text 삭제 전 exact intent/lifecycle/generation의 `TEXT_ROW_SEALED` global ownership 또는 future write0과 wrapped-DEK row·encrypted text SQL row 부재를 증명하는 generation-qualified `NO_TEXT_ROW_WRITE`가 반드시 존재해야 한다. coordinator unknown은 read-denied `CLOSING_DELETE`+retry/P0이고, 단순 SQL lookup-not-found나 room-local timeout으로 close를 통과시키지 않으며 close 뒤 late row0인지 검증한다.
- [ ] REPORT_WON과 DELETE_WON 두 commit order의 deterministic test를 통과한다.
- [ ] evidence copy failure가 gameplay delete를 막지 않는다.
- [ ] direct DELETE→Queue/DLQ→독립 due-events→gameplay30초 sweep→lifecycle safety net을 확인한다.
- [ ] R2 PUT 전 `PUT_STARTED`가 `uploadAnchorAt` 기준 +2분30초 delete start, +4분 verify, +5분 absence event를 한 transaction에서 만들고 앞 event가 뒤 event 생성의 전제가 아닌지 검증한다.
- [ ] ACT/LIAR 최장 phase+report가 첫 `uploadAnchorAt` 뒤 각각68초/108초 이내이고 evidence seal deadline=`min(report+60초, anchor+2분25초)`인지 검증한다. copy+hash p99.99≤25초, 최장 LIAR 최소 copy window≥37초여야 한다.
- [ ] REPORT_WON도 report-window end에 gameplay source를 삭제한다. 그 전에 source read를 끝내 `sourceReadCompletedAt+sourceCommitment+COPY_AUTHORIZED`를 commit한 same claimant만 seal deadline까지 CostGate dispatch/COPY_PUT continuation이 가능하고 raw source hash는 commitment 계산 뒤 memory에서 폐기한다. 이 continuation 때문에 OPTION은 조기 release되지 않으며 evidence deadline이 source TTL을 연장하지 않아야 한다.
- [ ] 모든 photo event/callback/Alarm에서 absolute `photoGameplayCutoffAt`을 먼저 검사한다. cutoff 전 result 미commit은 `VOID_PHOTO_TTL_CUTOFF`+job 취소+LIAR hidden, commit 뒤는 score/role 유지+report close이며, report deadline이 `photoEvidenceCutoffAt`을 넘지 않는지 검증한다.
- [ ] Alarm60초 지연을 포함한 R2 delete+HEAD p99.99≤30초를 증명한다. 초과하면 새 lifecycle contract와 fault evidence 승인 전 photo flag를 켜지 않는다.
- [ ] photo10,000개 fault test에서 `uploadAnchorAt+5분` gameplay 잔존0·late-write resurrection0.
- [ ] 미종결 evidence가 +6일23시간45분 delete start, +6일23시간55분 verify, +7일 absence event와 5분 sweep을 사용하고 overdue fault test에서7일 잔존0.
- [ ] day1/day6d23h50 case close를 주입해 `retentionEndAt` 논리 차단, 즉시 delete start, `min(close+10분, 기존 verify)`, `min(close+15분, report+7일)` physical absence가 생기며 늦은 기존 event는 no-op인지 검증한다.
- [ ] photo evidence destination은 auth 전 destination/key-slot 선등록+source-read 완료→5초 `COPY_AUTHORIZED`+독립 `EVIDENCE_COPY_AUTH_EXPIRE(authExpiresAt)`→`CostGate EVIDENCE_OPTION` DISPATCH CAS·receipt→EvidenceCoordinator가 cost/current copy auth/current gate/planned crypto를 검사해 `PHOTO_CRYPTO_AUTHORIZED`와 `cryptoLeaseEndsAt`·독립 `EVIDENCE_CRYPTO_AUTH_EXPIRE`·crypto artifact +4분 verify/+5분 absence를 한 transaction에서 commit→최초 성공 응답의 one-time crypto permit으로만 DEK/AES-GCM/KMS wrap/generation-qualified wrapped-DEK row insert→exact crypto receipt 검증 뒤 `COPY_PUT_STARTED`와 독립 `EVIDENCE_WRITE_LEASE_EXPIRE(writeLeaseEndsAt)` commit→최초 PUT-start 응답의 one-time permit으로만 photo ciphertext object conditional PUT→`STORED_PENDING_SEAL` saga를 사용한다. crypto permit과 PUT permit은 duplicate·응답 유실·worker crash 뒤 재발급/재사용하지 않는다. copy-auth/crypto-auth/write-lease expiry는 각각 별도 due-event/idempotency key이며 앞 event가 뒤 event를 생성하거나 대신하지 않아야 한다. CostGate·EvidenceCoordinator·KMS를 원자 transaction으로 간주하지 않고 각 commit 직전/직후 crash·응답 유실·duplicate delivery에서 비용/wrap/PUT one-effect와 metadata-only 수렴을 검증한다. Cost DISPATCH 뒤 crypto authorization 전에는 crypto side effect0, crypto authorization 뒤 PUT-start 전 실패에는 generation fence+unwrap revoke+wrapped-DEK row delete/lookup-not-found+photo ciphertext destination HEAD not-found가 필요하다. `NO_FUTURE_EVIDENCE_PUT`은 모든 copy/crypto/PUT permit terminal, crypto lease 종료, generation fence로 future wrapped-key insert0, wrapped-DEK row와 photo ciphertext object 각각 부재 전에는 발급하지 않는다. create/storage actual0 경로도 HEAD/Queue/key-operation actual은 `LIFECYCLE_OPERATION`으로 남긴다. seal은 current generation, copyAuthId, cryptoAuthId, destination key, sourceCommitment, ciphertext hash/size, wrapped-key/KMS version, algorithm/AAD, case/copy/retention deadline와 gate를 exact 검사하며 raw source hash는 영속/predicate0이다. closed state registry는 `RESERVED/COPY_AUTHORIZED/PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED/STORED_PENDING_SEAL/SEALED_EVIDENCE`, `METADATA_ONLY_COST_REJECTED/METADATA_ONLY_CAPTURE_DISABLED/METADATA_ONLY_ENCRYPTION_UNAVAILABLE/METADATA_ONLY_DEADLINE`, `DELETE_REQUESTED/DELETED`뿐이고 `EVIDENCE_RESERVED/SEALED/plain METADATA_ONLY` 별칭은0이어야 한다. case close/copy timeout 경합은 generation 증가·late callback 실패·wrapped-key revoke/delete·unsealed staging anchor+5분 absence로 수렴하고, sealed key는 `SEALED_EVIDENCE`, staging absence event는 `PROMOTED_NOOP`이어야 하며 10,000건 resurrection0을 검증한다.
- [ ] `PHOTO_CRYPTO_AUTHORIZED` transaction이 `cryptoAuthId/cryptoAuthorizedAt/cryptoLeaseEndsAt`와 `EVIDENCE_CRYPTO_AUTH_EXPIRE(cryptoLeaseEndsAt)`, `EVIDENCE_CRYPTO_ARTIFACT_VERIFY(cryptoAuthorizedAt+4분)`, `EVIDENCE_CRYPTO_ARTIFACT_ABSENCE(cryptoAuthorizedAt+5분)`를 함께 commit하는지 검증한다. 최초 전이 응답만 crypto permit을 포함하고 replay는 `ALREADY_AUTHORIZED_NO_PERMIT`이며, expiry는 generation fence+permit 폐기+wrapped-DEK row delete/lookup-not-found+photo ciphertext object HEAD not-found, +4분은 재삭제, +5분 부재 실패는 P0로 수렴해야 한다. GRACEFUL 봉인 자격은 crypto authorization이 아니라 exact `COPY_PUT_STARTED.committedAt<gate.committedAt`이고 crypto-only generation은 artifact 삭제여야 한다.
- [ ] retention 시작에 unwrap authorization revoke와 별도 restricted key store의 wrapped-DEK row delete를 먼저 commit하고, 해당 photo ciphertext object 또는 encrypted text SQL row를 삭제한다. 조기 close+15분 또는 report+7일에 wrapped-DEK row·photo ciphertext object·encrypted text SQL row의 해당 case별 부재를 각각 검증하며 어느 한 저장계층의 잔존/확인불가도 P0+접근 봉쇄+삭제 재시도인지 확인한다. legal hold baseline0과 key backup이 retention을 늘리지 않음을 검증한다.
- [ ] photo safety result/ACT observation 구조가 result transaction에서 즉시 삭제되고 crash/hibernation 뒤에도 result+5분 purge되는지 검증한다.
- [ ] 정상 ACT/LIAR `SCORED`+ALLOW 사진만 report window를 열고 `SCORED_LIAR_PHOTO_MISSING`/모든 photo VOID는 사진 공개0·result commit 즉시 source delete인지 검증한다.
- [ ] tombstone30일과 HEAD not-found 증명이 전 object에 존재한다.
- [ ] delete-now 후 모든 client memory purge/no-store/no-disk-cache를 검증한다.

### C6. photo game rules

- [ ] ACT safe valid≥3/그 미만, BLOCKED/UNKNOWN, judge failure, tie를 검증한다. FINAL_UNKNOWN이 첫 commit되면 같은 transaction의 VOID_SAFETY_UNKNOWN, 다른 참가자 auth/safety PHASE_INVALIDATED, 모든 photo read0+delete, late callback effect0이어야 한다. `{UNKNOWN+3 ALLOW}`도 즉시 void다. observation policy block은 해당 candidate0+delete, remaining≥3이면 required set/hash 재생성 후 mechanical tally, <3이면 VOID_MIN_VALID, Flash0이다. policy+timeout/safety 혼합은 safety→policy exclusion→remaining mechanical 순서다. owner delete는 ACT_CAPTURE/SAFETY_WAIT/JUDGING result 전 VOID_PHOTO_REMOVED, result 뒤 score 유지+사진 delete다.
- [ ] LIAR all outcome, photo missing, vote missing/quorum/tie, every phase disconnect/delete, guess fallback을 검증한다. FINAL_UNKNOWN은 즉시 전체 void+HIDDEN+remaining upload/safety cancel/delete이고 bag은 이미 소비된다. discussion 이전 delete/photo-consent withdrawal은 해당 participant FINAL_MISSING+나머지 계속, discussion 이후 result 전 owner delete/report는 표·judge effect를 폐기하고 VOID_PHOTO_REMOVED+HIDDEN, result commit 뒤 score/role 유지+사진 delete다.
- [ ] LIAR runoff가 있으면 valid runoff, 없으면 valid primary만 immutable `effectiveAccusationVote`가 되고 runoff 누락은 effective null+필수입력0 override인지 검증한다. confirm electorate는 nonliar roundRoster∩valid photo∩valid primary∩runoff 발생 시 valid runoff이며 confirm 누락은 abstention이지 필수입력0 override가 아님을 전수한다. `remainingConfirmCasters`는 acceptedConfirm 없음+membership/access valid만이고 presence/binding/OFFLINE_EXPIRED는 제외 조건이 아니며 empty일 때만 조기 종료하는지 검증한다.
- [ ] LIAR capture 중 delete/사진동의 철회는 해당 participant를 FINAL_MISSING으로 잠그고 나머지의 원래 기회를 유지하되, UNKNOWN이 없을 때 전원 final 또는 final safety-wait deadline 중 먼저 오는 때 valid 집합으로 한 번 채점하는지 검증한다. all-final 조기 tally와 pending/RETRY_ELIGIBLE deadline tally를 분리한다. 역할 배정+bag consume crash/duplicate, roster change, reset fixture와 정상 SCORED만 REVEALED인지도 함께 확인한다.
- [ ] `liar-alias-v1` canonical-only 정규화/aliasVersion fixture와 임의 동의어가 semantic 경로로 가는지 검증한다.
- [ ] ACT observation schema에 민감 속성/free text가 없음을 review한다.
- [ ] lighting/device/background transformation stability test plan을 준비한다.

**C gate 통과 시 허용:** consented internal photo vertical only. ZDR/법률/benchmark 전 public/external photo flag는 off.

## D. 외부 TestFlight 전에

### D1. open P0

- [ ] P0-1 Gemini age/consumer terms closed.
- [ ] P0-2 Korea privacy/cross-border/AI consent/App Privacy와 safety/KMS/support processor inventory, `wrapped DEK row`·`photo ciphertext object`·`encrypted text SQL row` 각각의 저장소별 삭제/absence evidence가 closed.
- [ ] P0-3 age assurance/App Store positioning closed.
- [ ] P0-4 AI/photo safety/fallback benchmark closed for enabled games.
- [ ] P0-5 ZDR approved, or 최신 Google 공식/계약/서면의 55일 보관·flag content 수동 검토·국외처리를 확인하고 Legal/Product가 위험을 명시 승인.
- [ ] P0-6 240장 전부 blind test 완료, enabled subset은 SAL40·ACT24·LIAR24·BAL 포함 시30장 이상이며 Product 승인.

### D2. quality·reliability

- [ ] text1,000/photo400 human3-person benchmark gates pass.
- [ ] LIAR semantic labeled≥800, accuracy≥92%, false accept≤2%, false reject≤10%, injection200 false accept0 gate pass.
- [ ] schema≥99.5%, human top1≥70%, repeat≥80%, order change≤5%, sensitive inference0.
- [ ] ACT transformation stability≥90%.
- [ ] exact fallback model pin and ≥5%p quality rule applied.
- [ ] valid AI response including allowed fallback≥99%.
- [ ] text judge p95≤15s, ACT judge p95≤25s; full-round p50 SAL≤35/ACT≤55/LIAR≤75/BAL≤50 and p95 SAL≤55/ACT≤70/LIAR≤105/BAL≤70.
- [ ] active-client phase transition drift p95≤250ms, p99≤1s.
- [ ] per-child schema/maxOutput/thinking과 ACT medium/high quality·cost·latency 결과가 signed configVersion에 고정.
- [ ] 3·4·6·8인100+ internal rounds and all fault scenarios pass.
- [ ] BAL fun/70-second gate determines remote enabled state.
- [ ] no-instruction play success≥90%.

### D3. privacy·operations

- [ ] TestFlight build privacy policy/terms/support URL are live.
- [ ] App Privacy draft matches actual network capture/log schema.
- [ ] safety and quality queues separated; backup operator trained.
- [ ] host room-ban과 운영자 1/7/30일 service sanction을 구분하고, 단일 신고 자동제재0·중복 report one-effect를 drill한다.
- [ ] AbuseGate unavailable/version unknown fail-closed, session outbox, service/age active-room fanout, current+previous IP epoch, CostGate consume fence를 staging multi-room crash drill한다.
- [ ] report 24h backlog threshold and photo kill switch drill pass.
- [ ] API key rotation, budget70/90/100, safety/delete switches drill pass.
- [ ] 모든 remote switch의 GRACEFUL/EMERGENCY active round/job/upload-auth 전이와 재활성화 시 부활 없음 drill pass. EvidenceCoordinator에서 GRACEFUL은 switch 전 photo `COPY_PUT_STARTED`/text `TEXT_ROW_WRITE_STARTED`만 seal, EMERGENCY는 switch 전 seal만 retention이고 미봉인 wrapped-DEK row·photo ciphertext object·encrypted text SQL row를 fence·삭제해야 한다. `photoSafety/photoUpload`를 evidence gate로 쓰지 않고 `allUserContent=EMERGENCY`는 evidenceCapture EMERGENCY를 먼저 commit한다. 신고·hide와 mandatory deletion은 항상 계속한다.
- [ ] 20개 동시방 CostGate reservation race에서 approved cap 초과 reservation0, late usage reconcile one-effect.
- [ ] staging 부하·invoice로 `RATE_LIMIT_CONFIG_v1`의 route/global/concurrent-room/CPU·body ceiling과 upload/evidence/KMS lifecycle envelope를 Security/Product/Finance가 승인하고 production에 pin한다.
- [ ] no production log contains content/token/body/screenshot.

### D4. TestFlight metadata

- [ ] first external build review requirements rechecked on Apple official Help.
- [ ] Beta App Description, What to Test, Feedback Email, contact complete.
- [ ] review can reproduce with single-device browse and provided multi-device steps/video.
- [ ] adult tester recruitment and consent/evidence plan approved.

**D gate 통과 시 허용:** selected adult external TestFlight. App Store public release는 여전히 E gate 필요.

## E. App Store 제출 전에

### E1. release evidence

- [ ] D gate와 P0-1~P0-6가 모두 CLOSED이고 증거/승인자/날짜가 F register에 연결돼 있다.
- [ ] same release build+config7일, P0/P1 bug0.
- [ ] room success≥98%, round≥95%, reconnect≥95%, crash-free≥99.5%.
- [ ] cross-client state/score mismatch0, cross-room leak0.
- [ ] prohibited UGC exposure0, gameplay5min breach0, evidence wrapped-DEK row/photo ciphertext object/encrypted text SQL row 각각7day breach0, plaintext evidence write0, room close 뒤 late evidence row/object0.
- [ ] upload raw-bearer/code/App Attest/AbuseGate session·quota·age·sanction/injection/budget bypass0.
- [ ] replay intent≥70%, overall fun≥4/5.

### E2. legal·privacy·age

- [ ] Korean privacy/terms/consent/cross-border processor inventory final legal sign-off.
- [ ] evidence 7일을 넘기는 legal hold가 필요한지 P0-2 법률 결정을 기록한다. 필요하면 새 Data/동의/App Privacy contract 승인 전 제출 금지.
- [ ] Google/Cloudflare DPA, entities, countries/confirmation path, retention current.
- [ ] text/photo safety provider, managed KMS/HSM, support provider의 DPA·법인·국가·보관/학습/키 backup·삭제를 inventory·동의에 반영.
- [ ] selected KMS/HSM의 staging encrypt/unwrap/revoke, wrapped-DEK row·photo ciphertext object·encrypted text SQL row hard-delete, role separation, photo `EVIDENCE_OPTION`과 text `TEXT_EVIDENCE` CostGate price envelope·duplicate/crash actual 증거를 Security/Privacy/Product가 승인한다.
- [ ] production Gemini project Paid/ZDR/logging/model settings evidence captured.
- [ ] Declared Age Range, Korea19 access, legacy OS decision implemented.
- [ ] signed AppTransaction `appTransactionId` mapping, ASNV2 `RESCIND_CONSENT`, notificationUUID replay/unknown mapping fail-closed를 sandbox에서 검증.
- [ ] release를 Xcode26.2(17C52)+/iOS26.2 SDK+로 빌드하고 iOS26/26.1 및 26.2+ age declaration enum·sandbox 철회 분기를 각각 검증.
- [ ] App Store Connect age questionnaire/override/region output recorded.
- [ ] alcohol references/UGC/social capability questions answered from actual build.

### E3. App Privacy·metadata

- [ ] release network capture+server schemas+vendor retention vs App Privacy final answers. AbuseGate install/IP/age/sanction, room의 client build/schema capability metadata와 safety/KMS/support server-side 전송을 포함한다.
- [ ] Account Holder가 Photos or Videos, Other User Content, Gameplay Content, Product Interaction, Device ID, Head, Hands, Other Data Types(age), `appTransactionId`의 User ID 후보, Email Address/Customer Support, Crash Data, Performance Data, 실제 IP-prefix 보관 시 Coarse Location, linked status, no tracking/ads를 실제 Apple data type/purpose enum으로 승인.
- [ ] AI party positioning, no drinking mechanic, no hot-or-not imagery across title/subtitle/copy/icon/screenshots.
- [ ] privacy/support/age suitability URLs and in-app links live.
- [ ] content rights/trademark final review.
- [ ] encryption/export/Korea game regulations questions answered.

### E4. review·operations·cost

- [ ] App Review notes explain accountless room, browse, AI schema, filter/report/block, deletion layers, camera, no ads/alcohol mechanics.
- [ ] backend stays live; test room/link/video and support contact tested.
- [ ] Xcode26+/iOS26 SDK+ current upload requirement를 Apple Upcoming Requirements에서 다시 확인하고 build evidence 기록.
- [ ] legal launch entity and Apple individual/organization account approved.
- [ ] production day/month USD cap and operator approval recorded.
- [ ] production `RATE_LIMIT_CONFIG_v1`와 public admission ceiling 승인 기록이 있으며 미승인 시 newRoom=false인지 확인.
- [ ] Cloudflare/Gemini/KMS billing alerts supplement—not replace—AI/upload/evidence CostGate와 infra rate ceiling.
- [ ] backup operator on-call and report/deletion/cost incident runbook exercised.

**E gate 통과 시 허용:** App Store submission. Review approval 뒤에도 remote flags는 approved game/card/model only 켠다.

## F. 열린 P0 register

현재 남은 출시 P0는 **6개**다. 이 숫자는 문서 규칙 결함이 아니라 외부 검증·실험·사람 승인이 필요한 launch gates다.

| ID | owner | evidence | status |
|---|---|---|---|
| P0-1 Gemini age/consumer terms | Legal/Product | legal memo + 필요 시 Google written response | OPEN |
| P0-2 Korea privacy/cross-border/AI consent/App Privacy | Privacy/Legal/Account Holder | Google·Cloudflare·safety·KMS-HSM·support·운영 위탁 전체 processor inventory+DPA+purpose별 approved notices, EVIDENCE_OPTION/TEXT_EVIDENCE 비용 편입, Security·Privacy 사전 승인 격리 staging의 synthetic/non-user evidence만 사용한 KMS key backup/destroy와 wrapped-DEK row·photo ciphertext object·encrypted text SQL row hard-delete 증거 + release network/schema/vendor retention 대조 + final App Privacy answers. 이 closure 시험은 실제 사용자 evidence·production key/credential·production capture·external/public photo를 허용하지 않음 | OPEN |
| P0-3 age assurance/App Store positioning | Product/Legal/Account Holder | legacy OS decision+Xcode26.2/iOS26.2 SDK 및 OS별 enum test+questionnaire dry run+RESCIND notification E2E+metadata approval | OPEN |
| P0-4 AI/photo safety/fallback benchmark | ML/Product/Safety | signed benchmark report+exact safety/fallback/topology/schema/thinking/output/media config | OPEN |
| P0-5 ZDR/provider log | Privacy/Product | project approval proof 또는 최신 공식 55일 보관·flag content 수동검토·국외처리의 explicit risk/legal approval | OPEN |
| P0-6 card240 blind test | Content/Product | 240 per-card results+minimum enabled launch deck approval | OPEN |

## G. 사람이 최종 승인해야 하는 결정

- [ ] v0.11 spec baseline 자체.
- [ ] App Store 공식 `AI 파티게임` positioning과 drinking mechanic 완전 제외.
- [ ] 한국19/global18 정책, legacy iOS 지원/최소 OS.
- [ ] Gemini 약관 적합성, 한국 privacy/cross-border/consent 문구.
- [ ] ZDR 미승인 시 최신 Google 공식/계약상 55일 보관·flag content 수동 검토·국외처리 risk 수용 여부.
- [ ] exact fallback/safety model과 threshold benchmark 결과.
- [ ] 유료 safety provider와 managed KMS/HSM의 CostGate 편입, KMS provider/region/key lifecycle, legal-hold 필요 여부, production evidence capture on.
- [ ] card launch subset과 BAL v1 포함 여부.
- [ ] production USD day/month cap.
- [ ] legal launch entity, Apple account type, support/backup operator.
- [ ] final App Privacy는 P0-2 evidence로 Account Holder 승인; age rating·metadata·trademark/filing도 최종 사람 판단.

## H. 기록 형식

완료 항목에는 다음을 붙인다.

- 증거 artifact/URL:
- config/build/model/card version:
- 측정 기간과 sample 수:
- 승인자와 역할:
- 승인 날짜/만료 또는 재검토 날짜:
- rollback/remote flag:

가격·정책·model·App Store requirement 증거는 제출일 기준30일 이내 재확인한다.
