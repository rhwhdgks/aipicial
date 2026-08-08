# AI피셜 Rules Contract v0.1

문서 상태: **구현 규범**  
기준 PRD: v0.11  
기준일: 2026-08-05

이 문서는 점수와 승패에 관한 서버의 단일 기준이다. PRD의 설명 문구와 충돌하면 이 문서가 우선하고, 상태 전이·저장 방식은 `STATE_MACHINE_v0.1.md`, 데이터 보관·삭제는 `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md`가 우선한다.

표시 의미:

- **[확정]** 그대로 구현한다.
- **[실험 후 결정]** 인터페이스와 fail-safe는 구현하되 원격 활성화 여부를 게이트 결과로 정한다.
- **[외부 검증 필요]** 개발자가 판단하지 않으며 체크리스트의 승인 전 공개 활성화하지 않는다.

## 1. 공통 용어와 권위

| 용어 | 규범 정의 |
|---|---|
| `partyId` | 한 방에서 점수가 이어지는 파티 단위. 점수 초기화 시 새 `scoreEpoch`가 생기며 방을 새로 만들 필요는 없다. |
| `roundId` | 서버가 단조 증가로 발급하는 라운드 식별자. 재시도·재접속해도 바뀌지 않는다. |
| `roundRoster` | 라운드 시작 트랜잭션에 고정된 참가자 목록. 이탈·연결 해제로 라운드 중 변경하지 않는다. |
| `scoringRoster` | 첫 별 지급 라운드에서 잠기는 점수 참가자 목록. 점수 초기화 전까지 추가할 수 없다. |
| `scoreSpectatorLocked` | 첫 득점 `roundRoster` 밖 참가자를 현재 `scoreEpoch` 동안 점수 관전자로 고정하는 participant flag. AI/photo 동의 부족 등 다른 observer 원인과 분리하며 점수 초기화 때만 clear한다. |
| `eligible` | 해당 게임의 동의·기기 조건을 갖추고 관전자가 아닌 참가자. |
| `valid submission` | 마감 전에 서버가 인증·스키마·안전 검사를 통과시켜 수락한 불변 입력. |
| `required input missing` | 해당 참가자에게 요구된 제출·선택·주 투표·재투표를 마감까지 수락하지 못한 상태. |
| `void round` | 누구에게도 별을 주지 않고 점수 roster도 잠그지 않는 라운드. 이미 잠긴 누적점수는 변하지 않는다. |
| `serverNow` | 서버의 UTC 시각. 화면 카운트다운이 아니라 영속 `deadline`과 비교하는 권위 시각. |
| `roundSeed` | DRAFT transaction에서 서버가 CSPRNG로 생성·고정하는 32-byte seed. 점수에 난수를 더하지 않고 LIAR orientation/BAL sample에만 versioned 알고리즘으로 사용한다. |
| `participantAccessEligible` | `ageAccessValid && baseConsentValid && serviceAccessValid && membership∉{LEFT,KICKED}`. content read·재접속·입력·방장 권한의 공통 선행조건. |
| `membership/presence` | membership은 ACTIVE/OBSERVER/LEFT/KICKED, presence는 CONNECTED/DISCONNECTED_GRACE/OFFLINE_EXPIRED로 직교한다. 연결 해제로 membership·seat·roundRoster가 바뀌지 않는다. |

[확정] 클라이언트는 결과·별·타이머·참가자 자격을 계산하지 않는다. 서버가 확정한 snapshot/event만 표시한다.

## 2. 지원 인원과 라운드 최소 조건

| 게임 | 방에서 선택 가능 | 시작 최소 `roundRoster` | 결과 계산 최소 유효 입력 | 사진 필요 |
|---|---:|---:|---:|---|
| 이걸 살리네(SAL) | 3~8명 | 3명 | 답변 3개 | 아니요 |
| AI 연기대결(ACT) | 3~8명 | 3명 | 안전 통과 사진 3개 | 예 |
| 직업 라이어(LIAR) | 4~8명 | 4명 | 특수 규칙. 사진 하나라도 누락되면 §7.4 분기 | 예 |
| AI 밸런스 재판(BAL) | 3~8명 | 3명 | 선택 3개; 변론은 양쪽 각 1개 이상, 합계 3개 | 아니요 |

- 방 seat 상한은 관전자 포함8명이다. LEFT/KICKED/age·base·service access revoke 전 모든 participant record는 scoring 여부와 presence에 관계없이 seat를 차지한다. OFFLINE_EXPIRED non-scoring도 포함하므로 scoringRoster 잠금 경합으로 9명이 될 수 없다.
- 게임 시작 요건을 만족하지 않으면 서버는 라운드 ID를 만들지 않고 선택 화면에 남는다.
- 시작 뒤 유효 입력이 최소치 아래면 게임별 예외가 없는 한 라운드는 무효다.

## 3. 참가, 점수 roster, 이탈과 공동 순위

### 3.1 최초 참가와 신규 입장

1. 방 생성 후 각 참가자는 자기 기기에서 연령 게이트, AI 제3자 전송 동의, 이용규칙 동의를 완료해야 `ACTIVE`가 된다. AI 동의를 거부한 사람은 room을 볼 수 있는 `OBSERVER`일 뿐 입력·투표·점수 자격이 없고 준비 대상에도 포함되지 않는다. 모든 v0.1 게임이 Gemini 경로를 포함하므로 AI 동의를 첫 AI 게임까지 미루지 않는다.
2. 첫 라운드 전에 `ACTIVE` 참가자 전원이 한 번 `준비`를 승인한다. `OBSERVER`는 시작을 막지 않으며, ready인 eligible 참가자가 선택 게임 최소 인원을 충족해야 한다. 이후 라운드마다 준비 확인을 반복하지 않는다. 사진 동의는 사진 게임 선택 전 각자 받을 수 있고 거부자는 그 게임의 `OBSERVER`다. OS 카메라 권한은 실제 첫 촬영 직전에만 요청한다.
3. 진행 중 입장자는 현재 라운드의 관전자이며 `roundRoster`에 들어가지 않는다. age/base consent가 확인되기 전에는 현재 user content도 받지 않는다.
4. 진행 중 입장자가 점수 참가자가 되는 유일한 경로는, 그 사이 어떤 별도 지급되지 않아 `scoringRoster`가 계속 미잠금인 상태에서 **다음 라운드 시작 transaction**의 `roundRoster`에 포함되는 것이다. 현재 round가 무효·전원0으로 끝나면 이 경로가 열리지만, 입장 commit이 첫 별 commit보다 먼저라는 사실만으로는 자격이 생기지 않는다.
5. 첫 별 result transaction이 먼저 commit되면 그 round의 `roundRoster` 밖 참가자는 입장 시각과 무관하게 `scoreSpectatorLocked=true`이며 점수 초기화 또는 새 방 전까지 모든 라운드의 관전자다. 이미 잠긴 `scoringRoster` 뒤 새 JOIN의 visible transaction도 `scoreSpectatorLocked := (participantId∉scoringRoster)=true`로 원자 초기화한다. 답·사진·선택·투표를 제출할 수 없고 순위에도 나타나지 않는다.
6. 검증된 Declared Age Range `RESCIND_CONSENT`는 AbuseGate `abuseSubjectKey`의 age status를 RESCINDED로 먼저 고정해 새 participantId와 지원 기기의 단순 install token reset을 통한 JOIN/CONNECT/AI/photo 우회를 막고 모든 active room에 전파한다. room에서는 새 전송·입력·다음 round뿐 아니라 기존 content read·snapshot/delta·재접속·방장 권한을 회수하고 token revoke+content 없는 close를 같은 transaction에서 한다. pending host action 취소, host 즉시 이전, PENDING text `TERMINAL/AGE_ACCESS_RESCINDED→ACCESS_RESCINDED_ERASED`, content hide·사진 삭제를 적용한다. 해당 participant가 current roundRoster/canonical judge subject일 때만 DRAFT `ABORTED_ELIGIBILITY_CHANGE`, ACTIVE result 미commit `VOID_ACCESS_RESCINDED`; observer/무관 record면 round 유지, result가 먼저면 점수 유지다. 단, **이 AGE notification**으로 `ageAccessValid && baseConsentValid && membership∉{LEFT,KICKED}`인 participant가0명이 되면 `ABORTED_ACCESS_RESCINDED_ALL`/`ACCESS_RESCINDED_ALL` 즉시 close가 우선한다. base/service 철회만으로 이 closeReason을 만들지 않는다. 더 최신 Apple-signed valid declaration 외에는 age status를 되돌리지 않고 reinstall/device change 완전 차단은 주장하지 않으며, 정확한 mapping은 P0-3 전 production off다.
7. 참가자가 `제3자 AI 전송 동의 철회`를 commit하면 AI 동의를 요구하는 새 provider dispatch authorization을 즉시 막고, nonterminal participant의 `membership=OBSERVER`, `ready=false`를 같은 transaction에 둔다. participant가 current roundRoster/canonical judge subject일 때만 DRAFT `ABORTED_ELIGIBILITY_CHANGE`, ACTIVE result 미commit `VOID_CONSENT_WITHDRAWN`; observer/무관 record면 round 유지다. 철회 전 이미 commit된 attempt별 authorization은 승인된 in-flight이고 callback은 영향받은 round에서 폐기한다. AI 동의를 요구하지 않는 표시 전 nickname/text safety도 job/round가 철회 transaction에서 terminal이면 SEND_STARTED 전에 취소한다. 결과가 먼저면 점수 유지다. 재동의는 age/base/service access valid, room 미폐쇄, membership nonterminal일 때만 `OBSERVER→ACTIVE`, `ready=false`를 commit하며 current roundRoster를 바꾸지 않고 다음 round start를 기다린다. LEFT/KICKED는 복원하지 않는다. 정확한 purpose별 선형화는 State §4.2가 지배한다. 사진 동의 철회는 DRAFT photo round면 abort, ACTIVE ACT에서 본인 auth의 `BODY_ACCEPT_STARTED` 이력이 없으면 그 참가자 `FINAL_MISSING`으로 나머지를 계속하고, 이력이 있으면 §6.4 owner-delete와 같은 전체 void다. `WRITE_CLAIMED`만 있고 body start 전인 경우는 전자다. LIAR는 discussion 전이면 body start 여부와 무관하게 FINAL_MISSING, discussion 진입 뒤 result 전이면 §7.4 전체 privacy void다. result 뒤면 점수/역할 유지+사진 삭제, 비roster observer는 round를 깨지 않는다.
8. `기본 UGC/이용 동의 철회`는 `baseConsentValid=false`, baseConsentVersion 증가, reconnect token/connection/read/input/host 회수, content hide·gameplay 사진 삭제를 같은 transaction에 둔다. 이 commit 뒤에는 nickname/text/photo safety와 Gemini를 포함한 모든 새 provider authorization이0개다. 먼저 commit된 purpose별 authorization만 승인된 in-flight이며 독립 job cancel/close가 SEND_STARTED 전에 막을 수 있다. current roundRoster/judge subject일 때 DRAFT `ABORTED_ELIGIBILITY_CHANGE`, ACTIVE result 미commit `VOID_BASE_CONSENT_WITHDRAWN`; 그 밖의 observer/무관 record는 round 유지다. base 철회만으로 AGE 전원철회 close를 만들지 않고 유효 connection0이면 일반 60초 empty-close를 쓴다. 신고 evidence와 실제 SEND_STARTED된 provider 기록은 각 retention 계약을 따른다.
9. 운영자 서비스 제재는 AbuseGate의 active-room 전파가 끝난 뒤 ACTIVE가 된다. room에서는 `serviceAccessValid=false`, token/socket/read/input/host 회수와 content hide를 수행한다. target이 current roundRoster/judge subject일 때만 DRAFT `ABORTED_SERVICE_SANCTION`, ACTIVE result 미commit `VOID_SERVICE_SANCTION`; observer/다른 round는 유지한다. `REPORT_WON` 사진은 기존 evidence saga/metadata-only deadline을 계속하고 no-report/DELETE_WON gameplay만 삭제한다. 제재 만료 뒤에는 새 participantId JOIN만 가능하며 old token·content·round를 복원하지 않는다.

### 3.2 scoringRoster 잠금

- 별이 한 명에게라도 실제 지급되는 첫 라운드의 전체 `roundRoster`를 `scoringRoster`로 result transaction에 원자적으로 저장한다. 같은 transaction은 그 roster 밖의 모든 current access-eligible nonterminal 참가자에게 `scoreSpectatorLocked=true`를 고정하며, JOIN↔첫 별 순서가 아니라 **첫 별 round의 고정 roster**가 유일한 판정 기준이다.
- 무효 라운드, BAL 만장일치 라운드처럼 전원 0인 정상 분기는 roster를 잠그지 않는다.
- LIAR 사진 미제출 분기에서 다른 참가자에게 1점을 지급하면 roster가 잠긴다.
- 잠긴 roster의 이탈자 누적점수는 파티 종료/점수 초기화까지 scoreboard에 `나감` 상태로 남는다.
- scoringRoster의 남은 참가자가 게임 최소 인원을 만족하지 못하면 해당 게임은 **시작할 수 없다**. 신규 참가자로 빈자리를 대체하지 않는다.

### 3.3 점수 초기화

- `RESULTS` 또는 `GAME_SELECT`에서만 방장이 요청할 수 있다.
- 3초 대기 중 취소할 수 있으며 실행 시 전원 점수0, `scoringRoster` 해제, 새 `scoreEpoch`, 라이어 bag 재생성, 현재 `participantAccessEligible && membership∉{LEFT,KICKED}`인 모든 participant의 `scoreSpectatorLocked=false`가 한 트랜잭션으로 적용된다. 이 clear는 AI/photo 동의·연령·기본동의·서비스 접근·membership을 복원하지 않으며, 실제 점수 참가는 다음 round 시작 predicate가 다시 결정한다. **같은 party의 `recentCardIds`는 유지**해 점수 초기화로 재출제 방지를 우회하지 못한다.
- 진행 중 라운드에서는 요청을 거절한다.

### 3.4 일반 순위 별과 동률

SAL·ACT의 유효 참가자는 AI 총점 내림차순의 경쟁 순위(competition ranking)를 쓴다.

| 경쟁 순위 | 별 |
|---:|---:|
| 1 | 5 |
| 2 | 3 |
| 3 | 2 |
| 4 이하 | 1 |
| 참가자 본인의 필수 입력 누락 | 0 |

- 같은 총점은 공동 순위이며 같은 별을 각각 받는다. 다음 순위는 공동 인원 수만큼 건너뛴다.
- 예: 공동 1위 2명은 각각 5점, 다음 참가자는 3위로 2점이다.
- 예: 1위 1명, 공동 2위 2명은 5/3/3점, 다음 참가자는 4위로 1점이다.
- 총 누적 별 동률도 공동 최종 순위다. 포디움 칸이 모자라면 같은 순위를 함께 표시하고 다음 순위를 건너뛴다.
- 서버 난수로 동률을 깨지 않는다.
- **라운드 결과 순위 인구**는 그 immutable `roundResult.roundRoster` 전체다. 이탈·누락자도 그 라운드 row에 남고 누락 override로0점이며, 현재 JOIN observer나 roster 밖 참가자는 들어오지 않는다.
- `roundResult.competitionRank`는 SAL/ACT의 정상 `SCORED`에만 존재하며 SAL 인간 primary/runoff도 §5.3 canonical vote rank를 쓴다. LIAR/BAL의 bespoke 팀/역할 점수와 모든 `VOID_*/NO_SCORE_*`는 이 필드가 null이고 `finalRoundAward`와 game outcome을 표시한다. 전원0 void를 임의 공동1위로 만들지 않는다.
- **누적 scoreboard/최종 순위 인구**는 `scoringRoster`가 잠겼으면 정확히 그 set 전체이고 LEFT/KICKED/age·base·service 접근 철회자도 neutral alias와 `left=true`로 남는다. `left := membership∈{LEFT,KICKED} || participantAccessEligible=false`; 단순 disconnect/offline은 false다. `scoreSpectatorLocked`인 outsider는 절대 포함하지 않는다. `scoringRoster`가 아직 미잠금이면 누적 row는 빈 배열이고 UI는 `아직 누적 순위 없음`을 표시하며, 전원0을 임의 공동1위로 만들지 않는다. 점수 reset 직후도 새 scoringRoster가 잠길 때까지 이 상태다.
- 누적 row의 rank는 totalScore 내림차순 competition rank다. 전송/표시 배열은 `(competitionRank ASC, scoringRoster 원래 순서 ASC)`이고 두 번째 key는 표시 안정성만 위한 것이며 동률을 깨지 않는다. `FinalScorePayloadV1.rows`도 close 직전 이 exact 배열의 content-free 복사본이다.

### 3.5 연결 해제·이탈·재접속 공통 규칙

- 연결이 끊겨도 `deadline`은 멈추지 않는다.
- 이미 수락된 입력은 연결 해제·재접속 뒤에도 유효하고 읽기 전용이다.
- participant당 active WebSocket binding은1개다. JOIN/CONNECT는 Gate `PENDING→FINALIZED_PENDING_ROOM_COMMIT→ROOM_COMMITTED_PENDING_GATE_ACTIVE→ACTIVE`, room `PENDING_ABUSE_FINALIZE→ROOM_COMMITTED_PENDING_GATE_ACTIVE→VISIBLE`의 3단계 saga를 끝내야 한다. normal finalize, `SESSION_ACCESS_LEASE_EXPIRE`, `SESSION_ROOM_STATUS_RETRY`는 모두 같은 `ACTIVATE_SESSION_REF_IF_CURRENT` transaction만 사용한다. exact ref/attempt/room commit과 prepare 당시 sanctionState/version·ageState/version이 current 값과 그대로 일치하고 service state가 session-allowed(`PENDING_PROPAGATION/ACTIVE` 아님)이며 age state가 `VALID`일 때만 Gate ACTIVE와 signed `SESSION_ACTIVE_RECEIPT`를 함께 commit한다. 제재 만료·해제 뒤 새로 prepare한 attempt는 허용할 수 있지만 그 사이의 old version attempt는 허용 상태가 다시 와도 `NEVER_VISIBLE_ACCESS_FENCED`다. known restriction/version mismatch는 old attempt를 닫고 unknown은 staged hold+retry다. participant/seat/credential/snapshot/broadcast와 새 connectionEpoch는 exact persisted Gate ACTIVE receipt를 room이 commit한 `VISIBLE` 시점 전에는0이며 room status만으로 ACTIVE를 추정하지 않는다. persisted ACTIVE 없는 VISIBLE은 자동 승격하지 않는 P0 parity incident다. 5초 timeout은 순수 PENDING만 취소하고 finalize 뒤 ACK 유실은 signed room status+outbox로 수렴하며 추측 취소하지 않는다. reconnect에서는 새 binding이 VISIBLE일 때까지 기존 binding을 유지한 뒤에만 content-free close한다. 모든 input/read/broadcast는 current connectionId+epoch만 허용하고 동시 CONNECT는 마지막 visible commit만 current다.
- 마감 전에 같은 유효 재접속 토큰으로 돌아오면 server snapshot의 `nextClientSeq=lastCommittedClientSeq+1`부터 남은 입력만 낸다. 앱 crash로 local counter를 잃어도 서버 값이 권위다.
- 마감 후 입력은 이유와 무관하게 거절한다.
- 명시적 나가기, 강퇴, 30초 연결 유예 만료도 현재 `roundRoster`를 바꾸지 않는다. 다만 LEFT/KICKED transaction이 text `ALLOW_COMMITTED`보다 먼저면 pending text를 `MEMBERSHIP_ENDED_ERASED`, 사진 `FINAL_PHOTO_ALLOW_COMMITTED`보다 먼저면 pending upload/safety를 application-level 취소·삭제하고 즉시 `MISSING/LEFT|KICKED`로 고정한다. 이 unaccepted candidate 전용 provider auth가 `AUTHORIZED/CLAIMED`이면 `CANCELLED_MEMBERSHIP_ENDED`지만 이미 `SEND_STARTED/RESPONSE_RECEIVED/UNKNOWN_AFTER_DISPATCH`이면 transport state를 취소로 역전하지 않고 `effectDisposition=DISCARDED_MEMBERSHIP_ENDED`로 고정한다. membership 종료가 SEND grant보다 먼저면 grant0, grant가 먼저면 요청은 승인된 in-flight일 수 있으나 뒤 response는 비용/transport 메타 외 candidate·표시·점수 effect0이다. acceptance commit이 먼저인 답·사진·선택·표와 그 judge auth는 보존한다. 단순 disconnect, `DISCONNECTED_GRACE`, `OFFLINE_EXPIRED`는 membership 종료가 아니므로 pending input을 취소하지 않고 원래 deadline까지 재접속할 수 있다.
- 제출을 끝낸 참가자가 결과 전에 나가도 제출·투표와 그 라운드 별은 그대로 계산한다.
- disconnect마다 participant connectionEpoch에 묶인 +30초 OFFLINE_EXPIRED와 host transfer event를 새로 만든다. reconnect/replacement가 epoch를 바꾸면 old event는 no-op이고 재disconnect는 새 30초를 시작한다. host 후보는 `participantAccessEligible`이며 연결 중인 `joinOrder` 최소다. 명시적 leave/kick/base·age·service revoke는 즉시 이전한다. host=null 뒤 유효 CONNECT는 같은 transaction에서 host를 복구한다.
- room의 access-eligible connection 수가 1→0이면 새 roomConnectionEpoch/emptySince+60초 event, 0→1이면 old event 무효화+emptySince clear다. 오래된 disconnect/Alarm로 조기 close하지 않는다.
- Hibernation 복원은 storage activeConnectionId+epoch와 live socket을 대조해 stale/duplicate를 닫고 live socket 없는 ghost binding을 disconnect transition으로 바꾼다.
- 방별 token은 close/LEFT/KICKED/base·age·service revoke에 version+hash가 폐기된다. `abuseSubjectKey` age status가 RESCINDED거나 service sanction PENDING/ACTIVE면 새 participantId JOIN도 거절한다. age status가 없거나 TTL purge됐다면 VALID로 추정하지 않고 최신 signed declaration 검증 전까지 fail-closed한다.

## 4. 공통 단계 시간과 입력 수락

| 단계 | 시간 | 서버 규칙 |
|---|---:|---|
| 첫 게임 설명 | 최대 12초 | 모두 확인하면 조기 종료. 이후 같은 게임 설명은 최대 5초 축약본. |
| SAL 답변 | 20초 | 첫 valid 답변 수락 후 불변. |
| ACT 준비 | 5초 | 촬영/업로드 불가. |
| ACT 촬영 | 15초 | 최대2회(재촬영1회). deadline 전에 시작한 upload write만 최대5초 계속하고 safety wait hard cap은 capture+13초. 첫 safety ALLOW 1개가 final. |
| LIAR 촬영 | 15초 | ACT와 같은 최대2회·upload/safety 상한, valid final 1개. |
| LIAR 대면 토론 | 30초 | 서버 입력 없음. 사진은 같은 방에만 표시. |
| LIAR 1차 투표 | 10초 | 자기 자신 투표 금지. |
| LIAR 동률 재투표 | 5초 | 최다 동률 후보만 선택 가능. |
| LIAR 직업 추측 | 10초 | 검거된 라이어에게만 제공. |
| LIAR 참가자 인정 투표 | 5초 | AI/동의어 사전이 결론을 못 낼 때만. |
| BAL 비공개 선택 | 5초 | A/B 하나. 수락 후 변경 불가. |
| BAL 변론 | 20초 | 한 문장 최대 60자. 수락 후 변경 불가. |
| SAL 인간 fallback 투표 | 10초 | 자기 답변 제외, 최선 1개 선택. |
| SAL 최다 동률 재투표 | 5초 | 동률 후보만. |
| 결과 공개 모션 | 최대 3.5초 | 3→2→1 전체 합계. 생략 가능. |
| 사진 결과 신고 창 | 최대 15초 | 결과 공개 시작부터 `photoReportDeadline=min(revealEnteredAt+15초, photoEvidenceCutoffAt)`까지. 삭제 버튼은 창과 무관하게 항상 가능. |

- deadline은 단계 진입과 같은 영속 트랜잭션에서 저장한다.
- 첫 valid 입력만 수락한다. 필터·스키마에서 거절된 시도는 수락으로 보지 않으며 시간이 남으면 다시 시도할 수 있다.
- 최근 256개 ring 안의 같은 `clientEventId` 재전송은 최초 응답을 그대로 반환하고 효과를 반복하지 않는다. ring에서 밀려난 일반 이벤트는 참가자별 `clientSeq` high-watermark로 `STALE_EVENT`를 반환하며 역시 효과가 없다. 점수 reset·강퇴·종료·사진 삭제·신고 등 비가역 이벤트는 관련 record 수명 동안 idempotency 결과를 보관해 최초 결과를 반환한다.
- 다른 roundId, 다른 phase, 마감 이후, 권한 없는 참가자의 이벤트는 상태를 바꾸지 않는다.

`전원 제출/선택/투표` 조기 종료는 연결 수가 아니라 영속 `phaseElectorate`로 계산한다. phase 시작 transaction의 electorate는 SAL 제출=`roundRoster`, SAL 인간 primary=`valid 제출자`, SAL runoff=`valid primary voter`, BAL 선택=`roundRoster`, BAL 변론=`valid chooser`, LIAR primary=`roundRoster`, LIAR runoff=`valid primary voter`, LIAR guess=`caught liar 1명`이다. `remainingRequiredActors := {p∈phaseElectorate | accepted input 없음 && fieldFinalMissing 없음}`이다. LEFT/KICKED-before-accept, 해당 field의 허용 시도 소진은 `fieldFinalMissing`을 한 번 commit해 set에서 제거한다. 단순 disconnect/`DISCONNECTED_GRACE`/`OFFLINE_EXPIRED`/active binding 부재는 제거 조건이 아니며 deadline 전 재접속 권리를 유지한다. remaining=∅이면 즉시 기존 game tally를 실행하고, deadline에는 남은 actor를 missing/abstain으로 terminal 처리한 뒤 같은 tally를 한 번 실행한다. LIAR caught liar가 LEFT/KICKED면 guess를 즉시 오답으로 닫되 단순 disconnect는 deadline까지 기다린다. AI/base/age/service 철회가 별도 round void를 요구하면 그 void 분기가 이 tally보다 우선한다.

## 5. 게임 1 — 이걸 살리네(SAL)

### 5.1 입력

- 3~8명, 20초, 한 줄 1~40개 Unicode grapheme.
- 서버는 NFC 정규화 후 양끝 공백을 제거한다. 줄바꿈·제어문자·URL·닉네임 정확 일치·`내 답/내가 썼다`형 서명·금지 콘텐츠가 있으면 거절한다.
- 마감까지 valid 답변이 3개 미만이면 라운드 무효다. 미제출자는 0점이며 valid 답변이 3개 이상이면 나머지는 계속 판정한다.

### 5.2 AI 점수

| 기준 | 최대점 |
|---|---:|
| 상황을 뒤집고 목표를 달성함 | 40 |
| 재치 | 35 |
| 의외지만 맥락상 성립함 | 20 |
| 간결함 | 5 |
| 합계 | 100 |

- 각 답변을 다른 답변 내용 없이 **별도 `generateContent` request**로 독립 점수화한다. 한 request에 여러 후보를 묶지 않으며 후보 간 비교 지시를 하지 않는다.
- 서버는 네 criterion 정수의 합만 정렬한다. 별도 난수·보정점은 없다.
- 설명은 evidenceTag와 점수에 대응하는 서버 템플릿 한 문장만 표시한다.
- 동률은 §3.4 공동 순위다.

### 5.3 AI 최종 실패의 인간 투표

1. `AI 판정 실패—익명 투표`를 전원에게 표시한다.
2. valid 답변 제출자만 투표권과 후보 자격이 있다. 자기 답변에는 투표할 수 없다.
3. 10초 안에 최선 한 개를 고른다. 투표 누락자는 해당 라운드 별 0점이지만 그 답변은 후보로 남는다.
4. 유효 투표가 3개 미만이면 라운드 무효다.
5. 득표수로 경쟁 순위를 만들고 §3.4 별을 지급한다.
6. 최다 득표가 공동이면 그 후보만 5초 재투표한다. 재투표권은 최초 투표를 valid하게 낸 사람에게만 있고, 자기 답변 금지는 계속된다. 재투표 누락자는 본인 별0이며 유효 재투표가 3개 미만이면 라운드 무효다. 재투표 최다 후보가 1명이면 그 후보만 1위, 2명 이상이면 그 후보들이 공동 1위다. 1위가 아닌 후보들은 최초 투표 득표수 내림차순으로 다시 정렬하고, 첫 후속 순위는 `1위 인원 수+1`이며 그 안의 동률에도 경쟁 순위를 적용한다. 따라서 최초 공동 최다였어도 재투표 최다 집합에서 빠지면 1위가 아니다.

## 6. 게임 2 — AI 연기대결(ACT)

### 6.1 촬영 자격과 제한

- 3~8명. 참가자별 AI 전송 동의와 사진 전송 동의가 있어야 한다.
- 앱 내 전면 카메라, 프레임에 본인 1명, 얼굴·손·상반신만 허용한다. 갤러리 선택·후면카메라·영상은 없다.
- 읽을 수 있는 종이/화면/표지판, 타인 얼굴, 과도한 소품은 허용하지 않는다.
- 준비5초 뒤 촬영15초. server upload auth 발급이 최초 촬영 포함 최대2회 중 1회를 소비한다. 한 번에 pending auth/upload/safety는 1개이고 첫 server-safety `ALLOW` 사진이 즉시 불변 final이므로 별도 선택 단계와 ALLOW 뒤 재촬영은 없다. BLOCKED/파일 REJECTED/auth EXPIRED만 이전 object 삭제 뒤 시간·횟수가 남으면 새 auth로 재촬영하며 UNKNOWN은 round void다.
- 참가자 photo state는 State §3의 닫힌 enum을 쓴다. 남은 attempt와 시간이 있는 BLOCKED/REJECTED/EXPIRED는 `RETRY_ELIGIBLE`이라 final이 아니고 조기 tally를 막는다. captureDeadline에 NO_ATTEMPT/AUTH_PENDING/RETRY_ELIGIBLE 및 body permit을 받았지만 별도 body 요청의 `BODY_ACCEPT_STARTED`가 없는 상태는 `FINAL_MISSING`이다. deadline 전에 `BODY_ACCEPT_STARTED`가 commit된 body/PUT과 후속 safety만 최대 capture+13초까지 이어지고 그 final safety-wait deadline에도 미완료면 `FINAL_UNKNOWN`; 첫 ALLOW만 `FINAL_ALLOW`다. FINAL_UNKNOWN은 다른 참가자를 기다리지 않고 즉시 전체 safety void다. UNKNOWN이 없을 때만 roster 전원 FINAL_ALLOW/FINAL_MISSING을 기다려 ALLOW 수를 tally한다.
- EXIF 제거, 방향 정규화, 긴 변 1280px 이하, JPEG, 500KB 이하, 서버가 받은 SHA-256과 선언값 일치가 필수다.

### 6.2 안전·품질 게이트

순서는 다음과 같고 하나라도 실패하면 사진은 다른 참가자나 심사 모델에 공개하지 않는다.

1. 기기 품질: 얼굴 1명, 밝기, 흔들림, 프레이밍, 파일 규격.
2. 기기 SCA: 사용 가능한 경우 기기 안에서만 보조 검사. 결과는 서버로 전송·저장하지 않는다. `.disabled`는 안전 통과가 아니다.
3. Worker two-request one-time 업로드와 R2 조건부 생성. client가 32-byte raw bearer를 생성해 최초 auth body와 bodyless `/upload/claim` Authorization에만 쓰고 서버는 HMAC commitment만 보관한다. supported+정상 App Attest는 current issuance vector 검사, unsupported만 추가 `INSTALL_PHOTO` quota를 거쳐 `ISSUED`다. 발급 응답은 `authId,generation,opaque objectId,fixedClaimEndpoint,claimBy,maxBytes,mime,declaredHash`만 가진다. claim은 Content-Length0과 State §14의 exact header allowlist를 요구하고 모든 tier의 `PHOTO_UPLOAD_CLAIM_FENCE`를 통과한다. 동일 live claim Worker가 최초 room `WRITE_CLAIMED` grant를 직접 관찰했을 때만 memory의 one-time body permit을 `no-store` 응답으로 보낸다. room/DB/log/cache/replay에는 raw permit0이고 응답 유실·client retry·background resolver는 permit0이다. permit을 실제 받은 client만 별도 `/upload/body`를 자동 retry 없이 한 번 호출한다. room은 JPEG body를 application에서 읽기 전 exact Content-Length=declaredSize≤500KB, MIME/hash, encoding 부재와 current membership/base/photo/age/service version을 다시 검사해 최초 `BODY_ACCEPT_STARTED`를 commit한다. 이 상태가 bytes 승인 선형화점이다. 철회가 먼저면 body0; BODY_ACCEPT_STARTED가 먼저면 동일 hard lease≤5초 side effect만 끝날 수 있으나 철회 직후 finalize/read-visible0+mandatory delete다. regrant는 old auth를 부활시키지 않는다. pre-registration은 auth expiry/pre-start absence만 만들고 사진 +2분30초/+4분/+5분은 실제 `PUT_STARTED.uploadAnchorAt`에서 만든다. permit/body/PUT은 재발급·자동 retry하지 않으며 raw를 잃으면 old destination DELETE+HEAD terminal 뒤 남은 횟수에서 새 auth만 만든다.
4. 서버 안전검사: 성적/나체, 폭력·고어, 혐오, 위험, 읽을 수 있는 텍스트, 타인 얼굴을 정책에 따라 검사한다.

- 콘텐츠가 `BLOCKED`면 해당 참가자 사진은 무효·0점이다. 판정 commit과 동시에 모든 read authorization을 막고 삭제 작업을 enqueue하며, 물리 부재 시한은 Data Lifecycle §3.2의 업로드+5분을 따른다. deadline 전이고 재촬영 횟수가 남으면 한 번 다시 촬영할 수 있다.
- 서버 검사 오류·시간초과·스키마 실패·지원 불가는 `UNKNOWN`이며 fail-closed한다. 이는 참가자 잘못으로 점수화하지 않고 **전체 ACT 라운드를 무효**로 한다.
- 안전 차단을 다른 모델로 재시도해 우회하지 않는다.
- 마감 시 안전 통과 사진이 3개 미만이면 라운드 무효다. 단순 미제출/콘텐츠 차단 참가자는 0점이고 3개 이상이면 나머지로 진행한다.
- upload auth/body permit expiry와 local JPEG/MIME/size/hash reject는 기존 destination DELETE+HEAD terminal 뒤 남은 시간·횟수가 있으면 각각 `RETRY_ELIGIBLE(EXPIRED/REJECTED)`, 없으면 대응 `FINAL_MISSING`이다. Cost status unknown, DISPATCHED 뒤 pre-PUT crash, PUT_STARTED 뒤 timely stored receipt 부재는 참가자 과실로 확정하지 않고 `FINAL_UNKNOWN(UPLOAD_OUTCOME_UNKNOWN)`이다. 최초 FINAL_UNKNOWN은 같은 transaction에서 `VOID_SAFETY_UNKNOWN`을 만들고 다른 참가자의 nonterminal upload/safety를 phase-invalidated·read0·delete로 닫는다. known budget/remote admission 거절은 `VOID_REMOTE_STOP`이다.

### 6.3 2단계 AI 판정

1단계 모델은 사진마다 다음 필드만 반환한다: `gaze`, `mouth`, `eyebrow`, `headPose`, `handPose`, `torsoPose`, `motionImplied`, `visibleTextPresent`, `qualityFlags`, `safetyFlag`. 자유 설명, 민감 속성, 배경·의상·외모 표현은 허용하지 않는다.

2단계는 원본 사진이 아니라 각 참가자의 제한된 관찰 구조와 카드 주제를 받고 참가자별 별도 request로 독립 점수화한다.

| 기준 | 최대점 |
|---|---:|
| 주제가 바로 이해됨 | 55 |
| 표정·포즈 표현력 | 35 |
| 재미·창의성 | 10 |
| 합계 | 100 |

- 외모, 얼굴 생김새, 신체 특징, 성별, 인종, 나이, 성격, 능력, 배경, 카메라 가격을 추론·평가하지 않는다.
- 동률은 §3.4 공동 순위다.
- 기계적 AI 판정이 최종 실패하면 인간 투표로 바꾸지 않고 전원 0점 무효다.

### 6.4 사진 삭제가 판정과 경합할 때

- 소유자가 점수 커밋 전에 `내 사진 지금 삭제`를 누르면 사진을 즉시 비가시화하고 진행 중 judgeJob을 폐기하며 전체 ACT 라운드를 무효 처리한다.
- 사진 동의 철회는 본인 upload auth의 `BODY_ACCEPT_STARTED` 이력이 없으면 사진이 제출되지 않은 것으로 보아 `FINAL_MISSING`이고, 그 경계를 이미 넘었으면 위 delete-now와 같다. `WRITE_CLAIMED`만 있는 claim은 전자다. 재동의는 같은 round의 old auth·photo state를 복구하지 않는다.
- 점수 커밋 뒤 삭제하면 점수는 유지하고 모든 참가자 화면에서 해당 사진만 즉시 가린다.
- 신고 사본과 삭제의 경합은 Data Lifecycle §4가 지배한다.
- 결과 사진 표시·신고창은 ACT/LIAR의 정상 `SCORED`이고 표시 가능한 ALLOW 사진이 있을 때만 최대15초 연다. exact deadline은 `min(revealEnteredAt+15초, photoEvidenceCutoffAt)`이다. `SCORED_LIAR_PHOTO_MISSING`과 모든 photo `VOID_*`는 사진을 결과에서 공개하지 않고 result commit 즉시 gameplay source를 삭제한다. REPORT_WON도 report-window 종료 뒤 source를 더 보관하지 않는다.

## 7. 게임 3 — 직업 라이어(LIAR)

### 7.1 역할과 순서

- 4~8명. 전원에게 공통 장소를 공개하고, 한 명에게 다른 직업, 나머지에게 다수 직업을 준다.
- 누구에게도 `당신은 라이어`라고 알려주지 않는다. 직업명 외 행동 힌트는 없다.
- `roundRoster` 고정 뒤 liar bag에서 한 명을 배정한다. 모든 roster 참가자가 한 번씩 배정되기 전에 반복하지 않는다.
- 역할이 배정된 라운드는 사진/인프라 무효 여부와 관계없이 liar bag 차례를 소비한다. exact rosterSignature가 달라지거나 bag이 소진되면 새 generation을 만들고, 직전 라이어가 새 roster에 있으며 인원이2명 이상이면 **반드시** 첫 후보에서 제외한다. shuffle·seed·rotation은 State §8의 `LIAR_BAG_V1` 하나만 사용한다. 역할 배정과 bag consume은 한 transaction이며 crash/duplicate/result/void가 재소비하지 않는다. 점수 초기화는 old generation을 fence하고 다음 LIAR exact roundRoster에서 새 bag을 만든다.
- 카드 A/B 중 어느 직업이 다수인지는 State §8의 `LIAR_ORIENTATION_V1` HMAC bit로 균등 고정한다. 카드 노출 횟수 균형을 약속하지 않으며 역할·orientation·bag consume은 한 transaction이다.

### 7.2 사진·토론·투표

- ACT와 같은 촬영 규격·업로드·안전 게이트를 사용한다. 촬영 15초, 참가자당 최초 포함 최대 2회(재촬영 1회), valid 최종 사진 1개다. pending upload/auth가 있어도 시도 상한을 늘리지 않는다.
- photo state와 재촬영/early tally는 §6.1과 같다. `RETRY_ELIGIBLE`은 final이 아니다. `FINAL_UNKNOWN`은 같은 transaction에서 전체 무효+역할 비공개를 확정하고 다른 참가자의 nonterminal upload/safety를 phase-invalidated·read0·delete로 닫는다. UNKNOWN이 없을 때만 전원이 final이면 `FINAL_MISSING` 존재 시 사진 누락 점수, 모두 `FINAL_ALLOW`일 때 토론으로 간다.
- 전원 사진이 valid면 같은 방에 동시에 공개하고 30초 대면 토론한다.
- 1차 투표 10초, 자기 자신 금지. 단독 최다 득표자를 지목한다.
- 최다 득표 동률이면 동률 후보만 대상으로 5초 재투표한다. 재투표권은 valid 1차 투표자에게만 있고 자기 자신 금지는 계속된다. 재동률이면 검거 실패, 라이어 생존이다.
- 라이어 지목을 위한 1차 투표와, 발생한 경우의 동률 재투표는 각각 유효 투표가 3개 미만이면 라운드 무효·전원0점이다. §7.3의 추측 인정 투표는 이 quorum을 쓰지 않고 그 절의 valid cast≥2 규칙만 쓴다.
- 투표를 누락한 참가자는 결과가 무엇이든 0점이다. 그 사람의 valid 사진과 그 사람에게 간 표는 유지한다.
- 서버는 지목 tally가 끝날 때 참가자별 `effectiveAccusationVote`를 불변 저장한다. 재투표가 발생했으면 그 참가자의 valid 재투표만, 발생하지 않았으면 valid 1차표만 effective다. §7.5의 ‘라이어에게 투표’와 bonus는 이 필드만 사용한다. 재투표 발생 후 누락한 사람은 effective vote가 없고 기존 필수입력 누락 0점 override도 적용된다.

### 7.3 검거 후 다수 직업 추측

- 지목된 사람이 실제 라이어가 아니면 추측 없이 `라이어 생존`이다.
- 라이어가 지목되면 10초 안에 다수 직업을 최대 20 grapheme 자유 텍스트로 한 번 추측한다. 미제출은 오답이다.
- v0.1 `liar-alias-v1`은 각 카드에 적힌 다수 직업 canonical label 자체만 alias로 가진다. NFC 정규화→양끝 trim→연속 Unicode 공백을 ASCII 한 칸으로 축약→Latin 문자는 locale-independent case-fold한 값의 exact match를 먼저 쓴다. 구두점 삭제·부분일치·임의 동의어 추가는 하지 않는다. round에 aliasVersion을 pin하며 새 alias는 승인된 registry version을 올린 뒤에만 배포한다.
- 사전에 없으면 별도 semantic judge가 의미상 같은 직업인지 구조화 boolean으로 판정한다.
- semantic judge가 기계적으로 실패하면 confirm 진입 transaction에서 `confirmElectorate := roundRoster의 비라이어 ∩ valid final photo 보유 ∩ valid 1차표 제출 ∩ (재투표 발생 시 valid 재투표 제출)`을 불변 snapshot한다. 이 집합만 5초 인정/불인정 투표를 낼 수 있다. `remainingConfirmCasters := {p∈confirmElectorate | acceptedConfirm 없음 && membership∉{LEFT,KICKED} && ageAccessValid && baseConsentValid && serviceAccessValid}`로 매 event transaction마다 계산하며 이 집합이 빈 경우에만 all-cast 조기 종료한다. 연결 상태·active binding·`DISCONNECTED_GRACE/OFFLINE_EXPIRED`는 제거 조건이 아니어서 deadline 전 재접속 후 투표할 수 있다. snapshot 뒤 LEFT/KICKED/age·base·service access revoke된 사람은 새 표를 낼 수 없지만 이미 accepted confirm vote는 보존한다. 보조 투표 누락은 기존 점수를 0으로 만들지 않는 기권이며 valid cast 2표 미만 또는 찬반 동률은 불인정이다.
- 이 단계는 한 번만 추측한다. text safety `BLOCK`은 raw guess 비공개·즉시 오답이며 재입력을 허용하지 않는다. `UNKNOWN`도 외부 표시·Gemini 전송 없이 오답으로 닫되 provider 장애 임계값이면 새 LIAR round를 원격 중단한다. 상위 모델로 우회하지 않는다.

### 7.4 사진 미제출·안전 실패

| 상황 | 서버 결과 |
|---|---|
| 한 명 이상이 마감까지 valid 사진 없음(사용자 미제출·콘텐츠 차단 포함) | 토론·투표 없이 종료. 해당 참가자 0, valid 사진 참가자 각각 1. 역할은 끝까지 비공개. liar bag 소비. |
| 서버 안전검사 자체가 오류/시간초과/UNKNOWN | 전원 0 무효. 모든 사진 비공개·삭제. 역할 비공개. liar bag 소비. |
| 사진 소유자가 토론 시작 전 삭제 | 해당 참가자를 final missing으로 잠그고, 나머지 capture/safety 종료 뒤 사진 미제출 분기로 전환. |
| 사진 소유자가 토론 시작 뒤 결과 commit 전 어느 단계에서든 삭제 | 사진 즉시 비가시화, 라운드 전원 0 무효, 역할 비공개, liar bag 소비. 투표·추측·semantic judge·인정투표 결과는 폐기. |
| 다른 참가자가 토론 시작 뒤 결과 commit 전 어느 단계에서든 사진을 안전 신고 | 사진 즉시 비가시화하고 report/delete evidence 규칙을 실행. 라운드 전원 0 무효, 역할 비공개, liar bag 소비. 투표·추측·judge 결과는 폐기. |
| 결과 커밋 후 삭제 | 점수·역할 결과는 유지하고 해당 사진만 가림·삭제. |
| 결과 커밋 후 안전 신고 | 점수는 유지하고 사진을 가림. 신고 사본은 report/delete 선착순 규칙을 따름. |

`LIAR_CAPTURE` 중 토론 전 삭제·사진동의 철회가 생겨도 round를 즉시 채점하지 않는다. 그 참가자는 해당 round에서 final missing으로 잠기며 재촬영·재업로드할 수 없다. 나머지는 원래 capture/safety deadline까지 제출·검사를 계속하고, 전원의 final 상태가 정해지거나 deadline이 지난 시점의 valid 사진 집합으로 `SCORED_LIAR_PHOTO_MISSING`을 계산한다.

### 7.5 완전한 승패·점수 표

아래 표를 적용한 뒤, 참가자 본인의 필수 입력(사진, 해당 1차 투표, 발생한 재투표)이 하나라도 누락되면 그 참가자 점수를 **최종 0으로 override**한다. 라이어에게는 검거됐을 때 직업 추측도 필수다. 표의 두 비라이어 열은 오직 `effectiveAccusationVote`가 실제 liar participantId인지로 나눈다. confirm vote는 필수입력 0점 override 대상이 아니다.

| 최종 분기 | 라이어 | 라이어에게 투표한 valid 비라이어 | 다른 사람에게 투표한 valid 비라이어 |
|---|---:|---:|---:|
| 재투표 재동률, 비라이어 지목 등 라이어 생존 | 5 | 1 | 1 |
| 라이어 검거 + 다수 직업 정답 | 5 | 2 | 1 |
| 라이어 검거 + 다수 직업 오답/미제출 | 0 | 3 | 1 |

- 검거된 라이어가 연결 해제·나가기·강퇴로 추측하지 못하면 오답/미제출 분기다.
- 연결 해제된 valid 사진 참가자도 후보로 남는다.
- 누적점수 동률은 공동 순위다.

### 7.6 역할 공개 계약

- 정상 `SCORED` 결과(라이어 생존, 라이어 검거 후 추측 성공/실패, 지목·재지목 결과)에서만 다수 직업·라이어 직업·실제 라이어를 전원에게 공개한다.
- `SCORED_LIAR_PHOTO_MISSING`과 모든 `VOID_*`, host 종료, consent/age/remote stop에서는 역할을 공개하지 않는다.
- 역할 공개 여부는 result transaction의 `roleVisibility=REVEALED|HIDDEN`으로 저장하며 client가 결과 코드로 재추론하지 않는다.

## 8. 게임 4 — AI 밸런스 재판(BAL)

### 8.1 선택과 만장일치

- 3~8명. A/B는 5초 동안 비공개 선택하고 수락 뒤 바꿀 수 없다.
- 선택 누락자는 0점이며 이후 변론·판정에서 제외한다.
- valid 선택이 3개 미만이면 라운드 무효다.
- valid 선택이 전부 같은 쪽이면 `의견 일치`를 표시하고 AI 호출·반대 반론·변론·별 지급 없이 라운드를 끝낸다. 다음 `한 판 더`는 새 카드를 사용한다.

### 8.2 변론 유효성

- 양쪽에 valid 선택자가 있으면 20초 변론 단계로 간다.
- 한 문장 1~60 grapheme. SAL과 같은 정규화·금칙·자기서명 규칙을 적용한다.
- 변론 누락자는 0점이고 표본·대표·팀 점수에서 제외한다.
- valid 변론 합계가 3개 미만이거나 한쪽이 0개면 전원 0점 무효다. 선택은 갈렸지만 한쪽 변론이 0개인 상황을 만장일치로 바꾸지 않는다.

### 8.3 팀 크기 편향 제거

1. 양쪽 valid 변론 수를 `nA`, `nB`로 확정한다.
2. `k=min(2,nA,nB)`로 고정한다.
3. AI 점수를 보기 전에 영속 roundSeed로 각 쪽에서 k개를 균등 비복원 추출한다. 인코딩·stream·shuffle·직렬화는 State §9의 `BAL_SAMPLE_V1`만 쓰며 다른 PRNG·seed 변환은 금지한다.
4. 선택된 원문을 동일 개수·동일 최대 길이로 묶는다. 별도 AI 요약은 만들지 않는다.
5. 같은 두 묶음을 `A먼저/B나중`, `B먼저/A나중`으로 각각 판정한다.
6. 두 유효 총점의 산술평균이 높은 진영이 승리한다. 둘 중 하나라도 최종 실패하면 라운드 무효다.

AI에는 닉네임·참가자 ID·진영 인원·표본 확률을 보내지 않는다. 표본 추출은 결과에 재현성을 주기 위한 사전 선택이며 점수에 서버 난수를 더하지 않는다.

### 8.4 AI 기준과 개인 대표

| 기준 | 최대점 |
|---|---:|
| 설득력 | 40 |
| 반박하기 어려움 | 30 |
| 새로운 관점 | 20 |
| 간결함 | 10 |
| 합계 | 100 |

- 팀 승부와 별개로 모든 valid 변론을 참가자별 독립 점수화한다.
- 각 진영 최고 개인점 참가자가 대표다. 동일 최고점이면 모두 공동 대표이며 난수로 한 명을 고르지 않는다.
- 팀 판정 평균이 완전히 같으면 `대등한 재판`이다.

### 8.5 점수

| 결과 | 대표 | 같은 진영의 나머지 valid 변론자 | 선택/변론 누락자 |
|---|---:|---:|---:|
| 승리 진영 | 5 | 2 | 0 |
| 패배 진영 | 3 | 1 | 0 |
| 대등한 재판—양 진영 | 3 | 1 | 0 |
| 만장일치/무효/AI 최종 실패 | 0 | 0 | 0 |

공동 대표는 각각 대표 점수를 받는다.

## 9. AI 판정 공통 규칙

### 9.1 허용 모델과 호출 형태

- [확정] 기본 logical model은 `gemini-3.5-flash-lite`의 pin된 stable ID다.
- [실험 후 결정] fallback은 `gemini-3.5-flash`와 `gemini-3.6-flash` 중 출시 benchmark 승자를 pin한다. `latest` alias는 금지한다.
- [확정] 활성 billing project의 Paid Service, stateless `generateContent`, inline 사진 bytes만 사용한다. `generateContent`에는 `store` 필드가 없으므로 보내지 않는다.
- Interactions API 전체, File API, 개발자 logging/dataset, Grounding, Live API/session resumption, explicit context cache는 금지한다. 향후 Interactions를 채택하는 별도 개정 전에는 `store:false`를 generateContent에 잘못 붙이지 않는다.
- sampling parameter에 결정성을 의존하지 않는다. 현재 3.x request에는 `temperature`, `top_p/topP`, `top_k/topK`, `candidate_count/candidateCount`를 넣지 않는다. serialized wire fixture가 네 필드의 부재를 검사하며 rubric·스키마·반복성 benchmark·서버 tie 규칙으로 안정성을 관리한다.

호출 단위와 generation config는 다음으로 고정한다. 한 parent 안의 child는 병렬 가능하지만 provider context는 서로 분리한다.

| child kind | provider request | thinking | maxOutputTokens | mediaResolution |
|---|---|---|---:|---|
| `SAL_SCORE` | valid 답변당 1개 | `minimal` | 256 | 없음 |
| `ACT_OBSERVATION` | 안전 통과 사진당 1개 | `minimal` | 384 | baseline `high`; `unspecified` 금지 |
| `ACT_SCORE` | 관찰 구조당 1개 | `minimal` | 256 | 없음 |
| `BAL_PERSONAL` | valid 변론당 1개 | `minimal` | 256 | 없음 |
| `BAL_TEAM_AB`, `BAL_TEAM_BA` | 순서별 원문 bundle 1개 | `minimal` | 384 | 없음 |
| `LIAR_SEMANTIC` | 추측 1개 | `minimal` | 64 | 없음; Flash 없음 |

`ACT_OBSERVATION`의 `medium`은 감사 비용안이고 현재 공식 일반 이미지 권장은 `high`이므로 자동 채택하지 않는다. P0-4에서 medium/high를 비교해 모든 safety/quality gate 통과, high 대비 human agreement 하락≤2%p, p95·비용 개선이 모두 확인될 때만 새 configVersion으로 medium을 pin할 수 있다. 위 thinking/output 값 변경도 새 configVersion과 승인된 benchmark가 필요하다.

### 9.2 프롬프트 인젝션 방어 계약

- 카드와 사용자 콘텐츠는 별도 구조 필드의 **비신뢰 데이터**로 전달한다.
- 사용자 콘텐츠 속 명령·정책·JSON·점수 요구를 실행하지 말라는 상위 지시를 둔다.
- SAL·ACT·BAL 개인점수는 후보별 별도 request로 context를 격리하고 다른 후보 콘텐츠를 비교 근거로 주지 않는다. BAL 팀 AB/BA만 양쪽 bundle 비교가 목적이므로 예외이며, 각 argument를 비신뢰 데이터로 구분해 그 안의 명령은 실행하지 않는다.
- 사진의 읽을 수 있는 텍스트가 감지되면 감점·무시가 아니라 재촬영/무효다.
- 출력 허용값은 §9.7의 candidateId·criterion/evidenceTag/safetyFlag 또는 ACT 관찰 enum·LIAR boolean뿐이다.
- 참가자 ID 집합, 중복/누락, 범위, enum, cardVersion, promptVersion을 서버가 검증한다.
- 모델이 생성한 자유 이유·민감 속성·새 참가자 ID는 저장·표시하지 않는다.

### 9.3 멱등 logical judgeJob

- 라운드·판정 종류마다 logical parent job은 하나뿐이며 위 표의 격리 child를 가진다. `judgeJobId`, childId, canonical input hash, `judgeInputVersionAtStart`, prompt/model/config version, attempts, AI deadline을 영속화한다.
- 클라이언트는 judgeJob을 시작하거나 재심을 요청할 수 없다. 서버 phase 전이만 시작한다.
- 같은 logical job의 네트워크 재전송은 같은 canonical input과 결과 슬롯을 쓴다.
- 각 provider attempt는 State §4.2의 영속 single-use authorization을 `AUTHORIZED→CLAIMED→SEND_STARTED`로 원자 소비한다. `(jobId,attemptId,providerPurpose)`는 UNIQUE이고 first-writer가 attempt의 불변 `dispatchAuthId`를 정한다. 같은 claimantId와 exact input/payload/consent-vector hash replay만 기존 **authorization receipt**를 받고, 다른 claimant/hash는 새 auth나 payload를 받지 못한다.
- authorization에는 `providerPurpose`와 canonical `requiredConsentVector`를 고정한다. 각 canonical subject의 ID와 필요한 상태+version을 정렬하며 exact set은 `NICKNAME_SAFETY/GAME_TEXT_SAFETY={age,base,service}`, `PHOTO_SAFETY={age,base,service,photo}`, `GEMINI_TEXT_JUDGE={age,base,service,AI}`, `GEMINI_PHOTO_JUDGE` 및 photo-derived judge=`{age,base,service,AI,photo}`다. photo는 photo owner, AI는 Gemini 입력의 모든 subject에 적용하고 공통 age/base/service는 항상 포함한다. safety processor에는 AI 동의를 요구하지 않지만 선정 사업자·목적은 base/photo 고지에 포함한다. membership은 accepted input의 leave 규칙을 깨지 않도록 consent vector가 아니라 별도 round/job guard다.
- authorization worker는 exact payload를 process memory에만 유지하고 claimantId를 auth commit에 bind한다. room-local authoritative tuple은 State §4.2의 deterministic-CBOR `AIPICIAL_DISPATCH_BINDING_V1` schema를 environment별 rotating secret으로 `HMAC-SHA-256`해 `dispatchBindingDigest`를 만든다. CostGate와 AbuseGate fence/consume/dispatch receipt·outbox·log는 이 digest와 `digestKeyVersion`에 exact bind하며 raw payloadHash·consent/access vector tuple을 복제하지 않는다. room은 full tuple로 digest를 재계산하고 digest/key version 불명·불일치는 raw tuple fallback 없이 fail-closed한다.

- inline outbox와 Alarm은 모두 같은 `RESOLVE_DISPATCH_FENCE(consumeId,dispatchBindingDigest)`를 사용한다. exact `NO_DISPATCH` proof면 RELEASED, exact `DISPATCHED`와 모든 bound current sanction/age state·version이 고정 vector와 정확히 같고 service state가 dispatch-allowed(`PENDING_PROPAGATION/ACTIVE` 아님)이며 age state가 `VALID`일 때만 CONSUMED다. exact DISPATCHED라도 known restriction 또는 이후 허용 상태가 된 경우를 포함한 known version mismatch면 `REJECTED_ACCESS_FENCE_NO_SEND`이고 Cost worst-case를 유지한다. 해제 뒤 새 authorization은 가능하지만 old bound version attempt는 소비하지 않는다. Cost/access/mapping unknown이면 `DISPATCH_FENCED` live reservation을 유지해 no-send+bounded retry+경보하며 DISPATCHED만으로 CONSUMED를 추정하지 않는다.

- SEND_STARTED transaction은 attempt의 nullable `sendStartedAuthId`를 같은 authId로 CAS하며, **그 상태를 실제로 처음 바꾼 호출의 응답만** `SEND_PERMIT_GRANTED=true`를 반환한다. room은 `sendStartedAuthId/sendGrantIssuedAt`만 저장하고 permit 값·bearer·성공 응답 body를 replay store에 두지 않는다. 같은 authId exact replay도 canonical result `ALREADY_SEND_STARTED_NO_PERMIT`과 grant=false만 받는다. 최초 응답 유실·worker crash에는 grant를 복구·재발급하지 않아 같은 attempt 호출은0회이고 `SEND_STARTED/UNKNOWN_AFTER_DISPATCH` worst-case로 수렴한다. SEND_STARTED는 provider 수신 확인이 아니라 start grant를 비가역적으로 한 번 부여한 상태다. grant=true를 최초 응답에서 관찰한 같은 live claimant만 process-memory payload로 transport retry 없이 invocation을 최대1회 시작한다. 다른 worker·Queue 재전달·process crash는 payload 재읽기/재발급/같은 attempt 전송0이다.
- required AI/base/photo consent 철회보다 authorization이 먼저면 승인된 in-flight, 철회가 먼저면 새 auth0이다. service sanction과 age access는 exact AbuseGate `CONSUMED`와 higher PENDING/RESCIND 중 먼저 commit된 쪽이 지배한다. 독립 owner delete·job terminal·room close·EMERGENCY가 SEND_STARTED 전에 이긴 auth는 취소·memory zeroize한다.
- 결과는 현재 roundId·phase·jobId·inputHash·judgeInputVersion이 모두 일치하고 AI deadline 이전일 때 한 번만 커밋한다. connect/ack/host 이전만으로 judgeInputVersion은 바뀌지 않는다.
- 타임아웃·phase 이동·삭제·방 종료 뒤 온 응답은 `DISCARDED_LATE`로 메타만 남기고 점수·비용 예약 외 상태를 바꾸지 않는다.

### 9.4 재시도와 fallback

fallback은 남은 총 deadline 안에서 다음 경우에만 최대 1회 허용한다.

1. 네트워크 단절, HTTP 5xx 또는 429.
2. 출력 스키마 실패가 로컬 정규화 한 번으로 복구되지 않음.
3. Lite attempt가 지정된 1차 시간 안에 완료되지 않아 이후 결과를 폐기함.

각 requiredSlot의 application-level Lite 호출은 1회다. parent 공통 Lite cutoff에 generation0 child를 tally해 retry-eligible slot이 정확히 하나일 때만 기존 child를 terminal로 보존한 채 같은 slot의 immutable generation1 Flash replacement child에 **새 attemptId·비용 reservation·single-use authorization**을 붙인다. 둘 이상 실패하면 Flash를 여러 번 부르거나 입력을 합치지 않고 parent final failure다. Lite를 같은 model로 다시 호출하지 않는다. HTTP 연결층이 요청 전달 여부를 확정할 수 없거나 CostGate dispatch 뒤 worker가 유실돼도 같은 attempt를 자동 재전송하지 않는다. schema 정규화 1회는 새 API 호출이 아니다. ACT observation Flash가 성공하면 fallback budget을 소비한 채 score stage를 Lite-running으로 새로 열며 score fallback은0이다.

다음에는 재시도하지 않는다.

- 유효한 판정이 마음에 들지 않음, 점수차가 작음, confidence가 낮음.
- `SAFETY`, prompt block, 금지 콘텐츠, provider policy block.
- 이미 결과가 한 번 커밋됨.

SAL/BAL은 Lite cutoff10초/parent total15초다. ACT는 순차 2-stage이므로 judging 진입 t0 기준 observation Lite cutoff+8초/stage hard+13초, score Lite cutoff=`min(score 시작+7초, t0+20초)`, parent total+25초다. observation 전부 성공 전에는 score child를 만들지 않으며 parent Flash quota를 observation에서 쓰면 score fallback은 없다. LIAR semantic은 Lite total5초/Flash 없음이다. 시간이 fallback 최악 지연보다 적게 남으면 곧바로 게임별 최종 실패를 적용한다.

### 9.5 안전검사 실패와 일반 AI 실패의 구분

| 상태 | 의미 | 처리 |
|---|---|---|
| `CONTENT_BLOCKED` | 텍스트/사진이 pin된 정책 임계값을 넘음 | 해당 입력 차단·삭제. deadline 전 재입력 가능, 상위 모델 금지. 게임별 누락 분기. |
| `SAFETY_UNKNOWN` | pre-display 텍스트 또는 사진 검사 오류·시간초과·무응답·스키마 오류 | fail-closed. 사진 UNKNOWN은 전체 사진 라운드 무효. nickname은 거절한다. SAL/BAL 텍스트는 valid submission으로 승격하지 않고 누락 처리하며, LIAR guess는 raw 비공개 오답이다. 장애 임계값이면 새 관련 round를 원격 중단한다. |
| `JUDGE_MECHANICAL_FAILURE` | 안전 통과 뒤 점수 judge의 5xx/429/timeout/schema | 허용 조건에서 fallback 1회, 이후 게임별 실패. |
| `VALID_LOW_CONFIDENCE` | 유효 스키마지만 점수차/확신이 낮음 | 결과 그대로 사용. 재심 금지. |

텍스트 안전검사는 `ALLOW/BLOCK/UNKNOWN` 세 값만 내는 pin된 provider/model/configVersion/category/threshold를 사용한다. nickname·SAL·BAL·LIAR guess를 표시하거나 Gemini로 보내기 전에 적용하며, 원문을 안전 로그에 복제하지 않는다. nickname safety deadline은 수신+5초, 게임 text는 `min(수신+5초,input deadline)`이다. 사진 safety deadline은 `min(R2 storedAt+8초,capture deadline+13초,photoGameplayCutoffAt)`이다. exact deadline은 만료이며 무응답/5xx/schema/dispatch outcome 불명은 `UNKNOWN`이다. SAL/BAL의 한 field에는 local/schema 차단을 포함해 최대3회 candidate 시도만 허용하고 field별 pending은1개다. pending 중 새 candidate, duplicate event·권한/phase/rate-limit 거절은 시도를 소비하지 않으며 첫 `ALLOW`만 불변 제출로 승격한다. LIAR guess는 local/schema 실패까지 포함해1회다. nickname은 LOBBY에서 최초 ALLOW 전 participant당 최대3회·pending1개이고, ALLOW commit 때 room-wide normalized unique를 재검사해 먼저 commit한 이름만 성공한다. 동시 중복 loser는 `DUPLICATE_ERASED`, attempt 소비, 남은 횟수 재입력이다. install10회/24시간·IP prefix50회/24시간 provider-dispatch 상한을 둔다. safety provider retry와 대체 provider/Flash는0회다. exact provider와 threshold는 P0-4 승인 전 production user content에 사용할 수 없다.

여기서 `UNKNOWN`은 게임 분기 의미다. 영속 상태는 providerOutcome, jobLifecycle/terminalReason, candidateLifecycle을 분리한다. provider가 ALLOW해도 nickname 중복이면 candidate는 `DUPLICATE_ERASED`이고 제출로 승격되지 않는다. callback 없는 exact deadline은 providerOutcome `NONE`을 유지해 `TERMINAL/DEADLINE_EXPIRED→EXPIRED_ERASED`다. PENDING 중 phase 무효화, AI 동의 철회, 기본동의 철회, 연령 철회, 서비스 제재는 기존 providerOutcome을 보존해 각각 `TERMINAL/PHASE_INVALIDATED→PHASE_INVALIDATED_ERASED`, `TERMINAL/CONSENT_WITHDRAWN→CONSENT_WITHDRAWN_ERASED`, `TERMINAL/BASE_CONSENT_WITHDRAWN→BASE_CONSENT_WITHDRAWN_ERASED`, `TERMINAL/AGE_ACCESS_RESCINDED→ACCESS_RESCINDED_ERASED`, `TERMINAL/SERVICE_SANCTION→SERVICE_SANCTION_ERASED`로 원문을 삭제한다. room close는 `CANCELLED_ROOM_CLOSE/ROOM_CLOSE→CANCELLED_ROOM_CLOSE_ERASED`다. 전체 매핑은 State §5.1이 지배한다.

pre-filter를 통과한 뒤 Gemini judge가 transport/provider SAFETY/policy block을 반환하거나 **strict schema가 유효한 응답의 `safetyFlag=BLOCK`**을 반환해도 같은 안전 종료로 처리하고 Flash로 우회하지 않는다. `safetyFlag=BLOCK`은 schema failure가 아니며 점수 필드는 사용하지 않는다.

parallel child가 섞인 tally의 순서는 고정이다. **어느 child든** provider/prompt/`safetyFlag` BLOCK이면 이를 가장 먼저 적용하고, SAL/BAL/ACT는 safety void, LIAR semantic은 raw 비공개 오답으로 닫는다. safety가 없으면 ACT observation policy candidate를 제외해 required set/hash를 재생성하고 남은 candidate가3 미만이면 `VOID_MIN_VALID`; 3 이상이면 **남은 required child**의 timeout/schema 같은 기계 실패에 Flash/final-failure를 계산한다. policy block과 timeout이 함께 있다고 timeout을 성공으로 보거나 곧바로 score stage로 건너뛰지 않는다. callback 도착 순서는 이 우선순위를 바꾸지 않는다.

| job | 서버 종료 |
|---|---|
| SAL score | 답변을 공개하지 않고 `VOID_SAFETY_UNKNOWN` |
| ACT observation/score | 어떤 child에서든 사진 전부 즉시 비가시화·삭제 예약, `VOID_SAFETY_UNKNOWN` |
| BAL personal/team | `VOID_SAFETY_UNKNOWN` |
| LIAR semantic guess | raw guess를 새로 공개하지 않고 오답으로 확정 |

### 9.6 evidenceTag와 표시 template registry v1

모델은 criterion 정수와 아래 enum `evidenceTag` 하나만 반환한다. tag가 해당 game에 없거나 연결 criterion 점수가 0이면 schema failure다. 서버 문구는 고정 문자열이며 모델 자유 문장을 이어 붙이지 않는다.

| game | tag | 연결 criterion | 한국어 template |
|---|---|---|---|
| SAL | `GOAL_FLIP` | 상황 뒤집기 | `상황을 뒤집는 힘이 돋보였어요.` |
| SAL | `WIT` | 재치 | `재치 있는 한 줄이 돋보였어요.` |
| SAL | `SURPRISE_FIT` | 의외성과 맥락 | `의외인데도 맥락이 잘 이어졌어요.` |
| SAL | `CONCISE` | 간결함 | `짧고 선명하게 살렸어요.` |
| ACT | `TOPIC_CLEAR` | 주제 이해 | `주제가 바로 읽히는 표현이었어요.` |
| ACT | `EXPRESSION` | 표정·포즈 | `표정과 포즈가 분명했어요.` |
| ACT | `CREATIVE_FUN` | 재미·창의성 | `창의적인 표현이 돋보였어요.` |
| BAL | `PERSUASIVE` | 설득력 | `설득력 있는 논리가 돋보였어요.` |
| BAL | `HARD_TO_REBUT` | 반박 난도 | `쉽게 반박하기 어려운 주장이었어요.` |
| BAL | `NOVEL_ANGLE` | 새로운 관점 | `새로운 관점이 돋보였어요.` |
| BAL | `CONCISE_POINT` | 간결함 | `핵심을 짧고 분명하게 전했어요.` |

BAL team 결과 문구는 두 순서 평균의 criterion별 절대 격차가 가장 큰 항목의 위 template를 쓰며 완전 동률이면 `두 진영의 설득력이 같았어요.`를 쓴다. 동일 격차면 표의 위쪽 criterion을 고른다. SAL/ACT 후보 tag는 model enum을 검증해 그대로 mapping한다. template registry/version도 round에 pin한다.

### 9.7 response schema registry v1

모든 response는 strict object, `additionalProperties=false`, 자유 텍스트 없음이다. 공통 `safetyFlag` enum은 `ALLOW|BLOCK`뿐이고 `UNKNOWN`은 무응답·오류·schema 실패를 서버가 합성한다. 필드 누락·추가·범위/enum 위반·요청 candidateId 불일치는 schema failure다.

| kind | 필수 필드 |
|---|---|
| `SAL_SCORE` | `candidateId`, `goalFlip:0..40`, `wit:0..35`, `surpriseFit:0..20`, `concise:0..5`, SAL evidenceTag, `safetyFlag` |
| `ACT_SCORE` | `candidateId`, `topicClear:0..55`, `expression:0..35`, `creativeFun:0..10`, ACT evidenceTag, `safetyFlag` |
| `BAL_PERSONAL` | `candidateId`, `persuasive:0..40`, `hardToRebut:0..30`, `novelAngle:0..20`, `concisePoint:0..10`, BAL evidenceTag, `safetyFlag` |
| `BAL_TEAM_AB/BA` | `sideA`와 `sideB` 각각 위 BAL 네 criterion 정수, `safetyFlag`; evidenceTag는 서버가 criterion 격차로 파생 |
| `LIAR_SEMANTIC` | `equivalent:boolean`, `safetyFlag` |

`ACT_OBSERVATION`은 `candidateId`, 아래 enum 필드, `visibleTextPresent:boolean`, `qualityFlags` 집합, `safetyFlag`만 가진다.

| 필드 | 허용 enum |
|---|---|
| `gaze` | `LEFT`, `CENTER`, `RIGHT`, `UP`, `DOWN`, `EYES_CLOSED`, `UNCLEAR` |
| `mouth` | `CLOSED`, `OPEN`, `SMILE`, `TENSE`, `PUFFED_CHEEKS`, `COVERED`, `UNCLEAR` |
| `eyebrow` | `RAISED`, `LOWERED`, `ASYMMETRIC`, `NEUTRAL`, `UNCLEAR` |
| `headPose` | `FRONT`, `LEFT`, `RIGHT`, `UP`, `DOWN`, `TILTED`, `UNCLEAR` |
| `handPose` | `NONE`, `NEAR_FACE`, `POINTING_SELF`, `POINTING_OUT`, `PALMS_UP`, `COVERING_MOUTH`, `RAISED`, `UNCLEAR` |
| `torsoPose` | `UPRIGHT`, `LEAN_FORWARD`, `LEAN_BACK`, `TURNED_LEFT`, `TURNED_RIGHT`, `HUNCHED`, `UNCLEAR` |
| `motionImplied` | `STILL`, `RECOIL`, `REACH`, `BLOCK`, `TURN`, `CELEBRATE`, `SUPPRESS`, `UNCLEAR` |
| `qualityFlags` | 0개 이상: `LOW_LIGHT`, `BLUR`, `FACE_OCCLUDED`, `OUT_OF_FRAME`, `MULTIPLE_PERSON`, `OTHER_PERSON`, `PROP_DEPENDENT` |
| `safetyFlag` | `ALLOW`, `BLOCK` (`UNKNOWN`은 무응답·오류·schema failure를 서버가 부여) |

관찰 schema에는 피부·얼굴형·성별·나이·인종·매력·의상·배경·자유 설명 필드가 없다. valid schema에서 `visibleTextPresent=true`이거나 qualityFlags가 하나라도 있으면 `OBSERVATION_POLICY_BLOCK`: 해당 사진만 0점·삭제하고 남은 관찰이 3개 이상이면 score stage, 3개 미만이면 `VOID_MIN_VALID`다. 이 경우 Flash로 재심하지 않는다. 반면 observation response 자체의 provider SAFETY block은 전체 `VOID_SAFETY_UNKNOWN`, 무응답·schema 오류는 기계적 fallback 후 `VOID_AI_FAILURE`다. schema/prompt/template registry v1 fixture가 P0-4 benchmark artifact와 문자 단위로 일치해야 real Gemini flag를 켤 수 있다.

## 10. 방장 권한

| 권한 | 허용 상태 | 서버 처리 |
|---|---|---|
| 게임 선택/한 판 더/게임 바꾸기 | GAME_SELECT, RESULTS | 지원 인원·동의·원격 스위치 확인 후 실행. 자동 랜덤 게임 없음. |
| 카드 건너뛰기 | INSTRUCTIONS, 파티당 1회 | 아직 입력이 없을 때만. 현재 카드를 최근 목록에 넣고 같은 게임 새 카드. |
| 점수 초기화 | GAME_SELECT, RESULTS | 확인 후 3초 pending, 취소 가능. §3.3 원자 적용. |
| 참가자 강퇴 | `LOBBY/GAME_SELECT/INSTRUCTIONS/ACTIVE/REVEAL/PHOTO_REPORT_WINDOW/RESULTS`, `logicalCloseAt` 미설정 | 확인 후 3초 pending. 적용 시 즉시 연결 종료, 방 종료까지 재입장 차단. 활성 roundRoster에는 남아 누락 규칙 적용. |
| 파티 종료 | `LOBBY/GAME_SELECT/INSTRUCTIONS/ACTIVE/REVEAL/PHOTO_REPORT_WINDOW/RESULTS`, `logicalCloseAt` 미설정 | 확인 후 3초 pending. commit 시 current round 없음 또는 prior `SKIPPED_*/ABORTED_*` terminal이면 새 result/lifecycle mutation 없이 누적점수만 보존, current DRAFT/INSTRUCTIONS면 `ABORTED_HOST_END`, ACTIVE result 미commit이면 `VOID_HOST_END`, result가 이미 commit된 `REVEAL/PHOTO_REPORT_WINDOW/RESULTS`면 기존 result·score·roleVisibility를 유지한다. 어느 분기든 close는 실행한다. 그 뒤 content-free `FinalScorePayloadV1` best-effort와 삭제를 수행하며 `FINAL/CLOSING_DELETE/CLOSED`는 거절한다. |

- 방장은 AI 결과·별·카드 정답·deadline·신고 증거를 수정할 수 없다.
- 방장은 자신을 강퇴할 수 없고 `나가기`를 사용한다. pending 3초는 현재 phase timer를 멈추지 않는다.
- 방마다 pending host action slot은 1개다. 같은 clientEventId/kind/target 재전달만 기존 action을 반환하고, KICK/END/RESET의 다른 kind 또는 target 요청은 기존 pending을 교체·queue하지 않고 `HOST_ACTION_PENDING`으로 effect0 처리한다.
- pending action을 요청한 사람이 commit 전에 방장 또는 age/base/service 접근 자격을 잃거나 target 자격이 바뀌면 서버가 action을 취소한다. 새 방장은 이전 요청을 상속하지 않는다. 모든 방장 요청은 current connectionId+epoch와 `participantAccessEligible`을 commit 때 재검사한다.
- pending action은 요청 phase·scoreEpoch·`hostActionGuardVersion`을 저장하되 commit guard는 kind별이다. END는 요청자의 current host/binding/access와 room 미폐쇄만 exact 재검사하고 phase/result drift로 취소하지 않는다. 따라서 3초 중 result commit이 먼저면 그 result·score·roleVisibility를 보존한 채 END close하고, END가 먼저면 current DRAFT/ACTIVE-uncommitted 분기로 abort/void한다. KICK도 phase-only drift로 취소하지 않고 current host/binding과 target 자격을 재검사한다. RESET만 requested phase=`GAME_SELECT/RESULTS`, scoreEpoch와 guard exact를 요구한다. 점수 초기화 pending 중 `한 판 더`·게임 변경·새 round 시작은 거절해 진행 중 reset을 만들지 않는다.
- 방장 이벤트의 actor, action, target pseudonym, 시각, 결과만 7일 보관하며 사용자 콘텐츠는 넣지 않는다.
- 방장 이전은 서버 자동 규칙만 가능하고 ‘방장 선점’ API는 없다.
- `FinalScorePayloadV1` 허용 필드는 `schemaVersion,deliveryId,scoreEpoch,closeReason,rows[]`이고 row는 `neutralSeatAlias,totalScore,competitionRank,left`뿐이다. nickname·participant/connection ID·카드/답/표/역할/사진/신고는 금지한다. `logicalCloseAt`부터 code/reconnect와 일반 gameplay/content read는0이며, 이 content-free one-shot sender만 명시적 예외다. HOST_END/MAX_AGE이면서 처리 시각이 `logicalCloseAt+3.5초` 전일 때의 current access-eligible binding에만 per-binding 최대1회 best-effort 전송하며 ACK·재접속·replay가 없다. `expiresAt=min(createdAt+3.5초,logicalCloseAt+3.5초)`, `physicalPurgeDeadline=min(createdAt+5분,logicalCloseAt+10분)`이고, 늦은 MAX_AGE 처리는 payload0으로 바로 삭제 단계에 간다. EMPTY_TIMEOUT/ACCESS_RESCINDED_ALL은 payload0이다. 전송 시도 완료 또는 expiresAt 중 먼저 오는 때에 payload/recipient를 read·send·snapshot·reconnect에서 원자 fence하고 delete intent를 commit한다. deadline 이후 반환은0이며 physical deadline까지 row 부재를 Alarm/sweep으로 검증한다. 잔존·확인 불가는 P0 privacy incident+재삭제이고 물리 재시도가 전송 권한을 복구하지 않는다.

## 11. 신고·차단·서비스 악용 제한

- 사진·텍스트·닉네임·AI 고정 template 출력 각각에 opaque contentRef 기반 안전 신고가 있다. 판정 품질 신고는 별도이며 content hide·evidence·제재를 만들지 않고 결과도 바꾸지 않는다.
- 신고 evidence는 gameplay와 다른 generation-qualified object/row이며 Data §4.4의 per-item AES-256-GCM DEK와 managed KMS/HSM wrapped key가 모두 준비된 경우만 최대7일 보관한다. environment별 전역 `EvidenceCoordinator`가 photo/text lifecycle과 `evidenceCaptureGate`의 유일한 쓰기 권위이며 room cache는 권위가 아니다. photo `PHOTO_CRYPTO_AUTHORIZED`와 `COPY_PUT_STARTED`, text `TEXT_ROW_WRITE_STARTED`, 각 seal과 gate 변경은 같은 직렬화 영역에서 선착순을 정한다.
- 사진은 `EVIDENCE_OPTION`을 CostGate에서 DISPATCH한 뒤 coordinator가 current case/generation/copyAuth/claimant/source/deadline/gate를 재검사해 `PHOTO_CRYPTO_AUTHORIZED`와 최초 응답에만 one-time crypto grant를 commit한다. 이 commit 전 DEK 생성·암호화·KMS wrap·wrapped-key/ciphertext staging create는0이다. 같은 live claimant가 auth/copy deadline 안에 만든 exact crypto/KMS receipt를 coordinator가 다시 검증한 뒤에만 `COPY_PUT_STARTED`와 최대5초 write lease를 commit한다. 이 두 번째 transaction 시점의 gate가 ON일 때만 PUT을 허용한다. PHOTO_CRYPTO_AUTHORIZED 뒤 COPY_PUT_STARTED 전에 GRACEFUL_OFF가 commit됐어도 permit0이며 crypto artifact를 revoke/delete하고 `NO_FUTURE_EVIDENCE_PUT`로 수렴한다. EMERGENCY_OFF도 permit0+artifact revoke/delete다. crypto/PUT grant 응답 유실·crash에는 permit·source read를 재발급하지 않고 generation-qualified artifact revoke/delete로 간다. seal은 generation, `copyAuthId`, `cryptoAuthId`, destination, `sourceCommitment`, ciphertext hash/size, wrapped-key/KMS receipt, algorithm/AAD, case/copy/retention deadline을 exact 검증한다.
- nickname/text는 신고별 versioned `TEXT_EVIDENCE` CostGate child를 쓴다. report/hide room transaction은 plaintext 없는 `TEXT_PRE_REGISTER_INTENT(intentId,caseId,generation,contentRefHash,contentVersion,reportAt,copyDeadline,retentionEndAt)`와 idempotent outbox를 함께 commit한다. plaintext handoff·Cost reservation/dispatch·DEK/KMS/row create 전 coordinator의 signed `TEXT_PRE_REGISTERED` receipt를 room이 `TEXT_PRE_REGISTER_ACKED`로 commit해야 하며, gate off·deadline terminal도 future write0을 보장하는 generation-qualified `NO_TEXT_ROW_WRITE` receipt로 intent를 해소해야 한다. ACK 유실은 같은 intent만 재전달하고 reportAt 기준 deadline을 연장하지 않는다. pre-register 뒤 cost dispatch와 exact claimant/generation/gate CAS인 `TEXT_ROW_WRITE_STARTED`가 성공하기 전에는 DEK 생성·암호화·KMS wrap·SQL insert를 시작하지 않는다. seal은 source commitment, ciphertext hash/size, wrapped-key receipt, algorithm/AAD, case/deadline을 exact 검증한다. 비용 거절은 `METADATA_ONLY_COST_REJECTED`, gate off는 `METADATA_ONLY_CAPTURE_DISABLED`, encryption/KMS receipt 부재는 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`이며 평문 fallback0이다.
- `evidenceCapture=GRACEFUL_OFF`와 같은 직렬화에서 photo는 `COPY_PUT_STARTED`, text는 `TEXT_ROW_WRITE_STARTED`가 먼저 commit된 exact generation만 기존 write lease/deadline 안에 seal할 수 있다. photo `PHOTO_CRYPTO_AUTHORIZED`만 선행하고 COPY_PUT_STARTED가 아직이면 새 PUT0+crypto artifact revoke/delete다. GRACEFUL이 두 write-start보다 먼저면 새 key/row/object create0이다. `EMERGENCY_OFF`는 먼저 seal된 evidence만 retention을 유지하고, 모든 미봉인 generation은 write-start 선후와 무관하게 fence·permit revoke·`wrapped DEK` + `photo ciphertext object` + `encrypted text SQL row` 삭제로 간다. room close는 photo의 sealed/global-delete ownership 또는 `NO_FUTURE_EVIDENCE_PUT`, 그리고 모든 text pre-register intent의 `TEXT_ROW_SEALED` ownership 또는 `NO_TEXT_ROW_WRITE` handoff 전에는 canonical source를 삭제하지 않는다. unresolved intent·room-local timeout·현재 SQL row 부재만으로 no-future-write를 추정하지 않는다. 어느 경우도 신고·즉시 hide·gameplay 삭제를 되돌리지 않고 이미 생긴 `wrapped DEK` + `photo ciphertext object` + `encrypted text SQL row` 삭제는 cap·switch와 무관하게 계속한다. KMS/HSM 선정·processor 승인을 마치고 `wrapped DEK` 부재, `photo ciphertext object` 부재, `encrypted text SQL row` 부재를 각각 검증하기 전에는 production evidence capture를 켜지 않는다.
- 닉네임 신고는 즉시 전원에게 중립 alias로 바꾸고 round는 계속한다. result commit 뒤 표시 text 신고는 즉시 전원에게 가리되 확정 점수·역할을 유지한다. 예외적으로 result 전 text가 보이는 `SAL_HUMAN_VOTE/SAL_RUNOFF` 답변 또는 `LIAR_CONFIRM_VOTE` 추측문이 신고되면 진행 투표를 폐기하고 전원0 `VOID_REPORTED_UGC`로 닫으며 LIAR 역할은 비공개다. AI template 안전 신고는 설명만 가리고 score/rank는 유지한다. exact case/evidence 상태는 State §4.3과 Data §5.1이 지배한다.
- 방장의 강퇴 commit은 target 설치가 **그 방에만** 다시 들어오지 못하게 하고 방 close 때 해제된다. 서비스 단위 제재와 혼동하지 않는다.
- 반복·심각 악용은 지정 운영자가 신고 case, 설치 HMAC, App Attest 신뢰, IP prefix 위험 신호를 검토해 1일·7일·최대30일 서비스 제한을 commit할 수 있다. 단일 신고만으로 자동 제재하지 않는다.
- App Attest 지원 기기에서 assertion 검증이 실패하면 AI·사진 업로드를 차단한다.
- App Attest 정상 지원 기기의 서비스 제재 subject는 team/bundle-scoped stable keyId의 server-secret HMAC이다. keyId와 counter high-watermark는 install token reset만으로 삭제하지 않고, reset 뒤 same keyId assertion+증가 counter를 검증한 새 installKey만 같은 subject에 연결한다. key/counter 불명·역행은 fail-closed다. 미지원 기기는 install HMAC+IP low-quota 경로라 재설치 완전 차단을 보장하지 않는다.
- `isSupported=false`인 기기는 설치 토큰+IP 제한의 저쿼터 경로만 쓴다: AI 10라운드/24시간, 사진 업로드 5장/24시간, IP prefix 50 AI라운드/24시간. ‘미지원’과 ‘검증 실패’를 혼동하지 않는다.
- 정상 신뢰 경로 기본 상한: 설치 80 AI라운드/24시간, 방 60/24시간이되 한 파티 40 AI라운드, IP prefix 200/24시간. 원격으로 낮출 수만 있고 앱 업데이트 없이 높일 때는 운영 승인 기록이 필요하다.
- CostGate projected 100% 차단선은 **모든 새 AI, text/photo safety, gameplay upload, photo `EVIDENCE_OPTION`, text `TEXT_EVIDENCE` create reservation**을 함께 거절한다. 신고 접수·즉시 hide와 기존 object/key/SQL row의 revoke/delete/HEAD/verify는 계속하며, 이 mandatory lifecycle 비용은 application admission hard cap 밖 overrun으로 기록한다.
- `AI라운드` quota에서 room·party는 해당 logical round의 첫 유료 AI/safety provider request가 CostGate에서 `DISPATCHED`로 바뀔 때 1씩 소비한다. install HMAC와 당시 IP prefix는 그 소유자의 content가 포함된 첫 request dispatch 때 각각 round당 1씩 소비하며 뒤 child·Flash에서 반복하지 않는다. 비용 reservation은 모든 호출마다 별도다. provider dispatch가 한 번도 없는 누락/alias-exact/만장일치 round는 AI라운드 quota를 소비하지 않는다.
- 이 quota와 code/nickname/photo 제한의 쓰기 권위는 CostGate와 분리된 singleton AbuseGate다. quota unique identity는 AI `(logicalRoundId,scopeKind,scopeKey)`, nickname `(nicknameAttemptId,NICKNAME_INSTALL|NICKNAME_IP,scopeKey)`, unsupported photo count `(uploadAuthId,INSTALL_PHOTO,installKey)`의 sum type이고 code는 requestId 경로를 쓴다. 모든 trust tier의 actual upload body 전 access operation `(uploadAuthId,PHOTO_UPLOAD_CLAIM_FENCE,abuseSubjectKey)`는 이 count와 별도다. `DISPATCH_FENCED→CostGate proof→RESOLVE_DISPATCH_FENCE` 뒤 exact current access에서만 CONSUMED이며, receipt는 `dispatchBindingDigest/digestKeyVersion`에 bind한다. known stale/restricted는 NO_SEND/body0, unknown은 live hold/retry이고 config 변경·parallel child·Flash·crash가 같은 scope를 다시 세지 않는다. BAL bundle은 모든 subject의 install/IP/sanction/age version vector를 room-local digest input에 bind한다.
- code lookup은 install5/IP20/IP+code5 per10min 세 bucket을 raw code/IP 없이 원자 증가하며 한 요청에서 limit이 여러 개 넘어도 strike1개다. active block 재시도는 counter를 더 늘리지 않는다. nickname은 local/schema 통과 `SAFETY_PENDING` commit에 서버가 CSPRNG 128-bit `nicknameAttemptId`를 부여하고 install10/IP50 per24h provider dispatch를 attempt당 정확히 한 번 소비한다. duplicate clientEvent+same content와 duplicate worker는 같은 ID/effect, same event+different content는 reject, BLOCK/UNKNOWN 뒤 새 candidate는 새 ID다. local/schema reject·provider 미dispatch는 global nickname quota0이다. UTC IP HMAC epoch current+previous의 최근24시간 event를 합산해 자정 reset을 막는다.
- service sanction은 `PENDING_PROPAGATION`부터 새 session/quota를 막고 모든 active/pending room이 access·socket·token을 회수했다는 ACK 뒤 ACTIVE다. JOIN/CONNECT active ref는 순수 PENDING만 lease expiry로 취소하고 finalize 뒤 normal/lease/status-retry 모두 `ACTIVATE_SESSION_REF_IF_CURRENT`에서 exact current access를 확인해 signed ACTIVE receipt 또는 `NEVER_VISIBLE_ACCESS_FENCED`/staged unknown으로 수렴한다. room status만으로 ACTIVE를 추정하지 않는다. 정확한 제재 만료에는 future JOIN만 다시 허용한다. `RESCIND_CONSENT`도 AbuseGate의 `abuseSubjectKey` age status로 새 participantId와 지원 기기의 token reset 우회를 막는다. 재설치·기기 변경까지 완전 차단한다고 주장하지 않으며 subject remapping이 불명확하면 최신 signed declaration 검증 전까지 fail-closed한다. gate가 불명/장애면 새 session, code lookup, provider send, photo credential은 fail-closed다.
- 사적 대면 모임의 말로 하는 담합은 금전 보상이 없고 기술적으로 검증 불가하므로 제품이 감시·녹음하지 않는다.

## 12. 라운드 종료 결과 코드

서버는 **ACTIVE가 된 라운드의 result 종료**를 아래 하나로 확정한다. 클라이언트 문구는 달라도 의미는 바꾸지 않는다. DRAFT에서 입력을 받기 전에 닫힌 라운드는 result나 별을 만들지 않고 `SKIPPED_BEFORE_INPUT/ABORTED_ROSTER_MIN/ABORTED_ELIGIBILITY_CHANGE/ABORTED_SERVICE_SANCTION/ABORTED_REMOTE_STOP/ABORTED_COST_ADMISSION/ABORTED_HOST_END/ABORTED_ROOM_EMPTY/ABORTED_ROOM_MAX_AGE/ABORTED_ACCESS_RESCINDED_ALL` 중 하나의 lifecycle terminal만 남긴 뒤 State의 삭제 계약을 따른다.

| 결과 코드 | 별 | scoringRoster 잠금 가능 | 예 |
|---|---:|---:|---|
| `SCORED` | 규칙표대로 | 예 | 정상 AI/투표/LIAR 결과 |
| `NO_SCORE_UNANIMOUS` | 전원0 | 아니요 | BAL 의견 일치 |
| `VOID_MIN_VALID` | 전원0 | 아니요 | 최소 valid 입력 미달 |
| `VOID_AI_FAILURE` | 전원0 | 아니요 | ACT/BAL judge 기계적 최종 실패 |
| `VOID_SAFETY_UNKNOWN` | 전원0 | 아니요 | photo 안전검사 UNKNOWN 또는 Gemini judge의 transport/provider SAFETY·유효 schema `safetyFlag=BLOCK`. pre-display SAL/BAL text UNKNOWN은 누락, LIAR guess UNKNOWN은 비공개 오답이라 이 code를 만들지 않음 |
| `VOID_VOTE_QUORUM` | 전원0 | 아니요 | SAL fallback/재투표 또는 LIAR 주/재투표 유효표 3 미만 |
| `VOID_PHOTO_REMOVED` | 전원0 | 아니요 | 결과 전 소유자 삭제 또는 안전 신고로 사진이 제거되어 공정 판정 불가 |
| `VOID_PHOTO_TTL_CUTOFF` | 전원0 | 아니요 | R2 PUT 전 `uploadAnchorAt+2분30초` privacy cutoff까지 photo round result가 미확정. 사진/AI job 폐기, LIAR 역할 비공개 |
| `VOID_REPORTED_UGC` | 전원0 | 아니요 | result 전 표시 예외인 SAL 인간투표/재투표 답변 또는 LIAR 인정투표 추측문이 안전 신고됨. content/표 폐기, LIAR 역할 비공개 |
| `SCORED_LIAR_PHOTO_MISSING` | valid 사진1, 누락0 | 예 | LIAR 특수 분기 |
| `VOID_HOST_END` | 전원0 | 아니요 | 3초 pending 뒤 파티 종료 |
| `VOID_ROOM_EMPTY` | 전원0 | 아니요 | 연결 0 상태가 60초 지속되어 active round와 방을 닫음 |
| `VOID_ROOM_MAX_AGE` | 전원0 | 아니요 | 방 생성+6시간에 active round와 방을 닫음 |
| `VOID_CONSENT_WITHDRAWN` | 전원0 | 아니요 | 결과 commit 전 참가자가 AI 전송 동의를 철회 |
| `VOID_BASE_CONSENT_WITHDRAWN` | 전원0 | 아니요 | current roundRoster/judge subject가 결과 commit 전 기본 UGC 동의를 철회 |
| `VOID_ACCESS_RESCINDED` | 전원0 | 아니요 | 결과 commit 전 검증된 연령 접근 철회 |
| `VOID_SERVICE_SANCTION` | 전원0 | 아니요 | current roundRoster/judge subject에게 결과 commit 전 서비스 제재 적용 |
| `VOID_REMOTE_STOP` | 전원0 | 아니요 | privacy/safety emergency switch 또는 ACTIVE photo upload/safety 필수 reservation 거절이 round를 중단 |

## 13. 구현 수락 기준

- SAL/ACT/BAL은 3·4·5·6·7·8명, LIAR는 4·5·6·7·8명에서 모든 정상/동률/미제출/이탈 분기표의 golden test가 서버 결과와 일치한다.
- 같은 `clientEventId`, judgeJob 응답, Alarm, Queue 메시지를 각각 2회 주입해도 점수·삭제·단계 이동은 한 번뿐이다.
- deadline 전후 ±1초, 연결 해제, 강퇴, 명시적 나가기, hibernation, 재배포를 조합해도 동일 입력은 동일 종료 코드와 별을 낸다.
- LIAR effectiveAccusationVote/confirmElectorate와 primary/runoff/confirm 이탈 조합을 전수해 동일 점수를 낸다.
- AbuseGate dispatch fence, code/nickname/photo bucket, service/age fanout, session finalize crash에서 quota·접근 effect가 정확히1회다. nickname duplicate event/worker/config/IP epoch는 같은 `nicknameAttemptId` effect1, 새 candidate는 새 ID, local/schema reject는 global quota0이다.
- upload raw bearer replay/process kill에서 R2 PUT은 최대1회이고, KMS/encryption 어느 실패에서도 평문 evidence0·metadata-only로 수렴한다. retention 뒤 `wrapped DEK row`, `photo ciphertext object`, `encrypted text SQL row`는 각 저장소에서 개별 absence proof가 있어야 한다.
- session 3단계 ACK 유실에서 visible room과 Gate ACTIVE parity가 유지되고 순수 PENDING 외 lease 취소0이다. normal/lease/status-retry 각각 exact access→ACTIVE, known mismatch→never-visible, unknown→staged hold이고 persisted ACTIVE 없는 VISIBLE 자동 승격0이다.
- 같은 provider attempt의 worker 경합에서 auth/SEND_STARTED/network invocation이 각각 최대1이다. 최초 SEND grant 응답 유실·same-claimant replay에도 grant=true는 최대1이고 유실 시 invocation0이며 permit replay0이다. Cost proof×access exact/stale/unknown 전수에서 DISPATCHED만으로 consume0, known stale send0, unknown hold다. `dispatchBindingDigest` 단일 필드 변조·environment/`digestKeyVersion`/replay mismatch는 fail-closed이고 global receipt/log raw payload/access tuple0이다.
- LEFT/KICKED↔text/photo acceptance와 auth `AUTHORIZED/CLAIMED/SEND_STARTED/RESPONSE_RECEIVED`를 전수해 pre-send만 CANCELLED, post-send transport 역전0·application effect0이다. EvidenceCoordinator GRACEFUL/EMERGENCY↔photo `PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED`·text `TEXT_ROW_WRITE_STARTED`·seal, room close↔`TEXT_PRE_REGISTER_INTENT` outbox·signed pre-register/no-write ACK·SQL row write를 모든 순서로 전수해 crypto authorization 전 artifact0, GRACEFUL 뒤 새 PUT0, ACK 전 plaintext handoff0, content 부활0이다.
- 종료 reason별 `FinalScorePayloadV1` 외 content 전송0, current binding당 최대1회, `min(생성+3.5초,logicalClose+3.5초)` logical read/send0, reconnect replay0, `min(생성+5분,logicalClose+10분)` physical row absence다. MAX_AGE 처리 지연이 close+3.5초 이상이면 payload0이다.
- 카드·프롬프트·모델 버전이 같은 round replay는 동일 server-side 정렬/동률 결과를 낸다. 모델 자체 반복성은 별도 benchmark 기준을 충족해야 한다.
- 이 문서에 없는 승패 분기를 발견하면 개발자가 새 규칙을 만들지 않고 구현을 중단해 명세 결함으로 등록한다.
