# AI피셜: 누가 이김? — 제품 요구사항 문서 v0.11

문서 상태: **구현 직전 완전 개정본**  
버전: 0.11  
기준일: 2026-08-05  
초기 출시 지역: 대한민국  
플랫폼: iPhone  
수익화: MVP 완전 무료·광고 없음

이 문서는 v0.10의 패치 목록이 아니라 제품 범위, 게임, 화면, 기술, 안전, 운영, 카드 240장을 모두 포함한 완전 개정본이다.

## 0. 문서 권위와 결정 상태

### 0.1 함께 읽어야 하는 규범 문서

| 우선순위/영역 | 문서 |
|---|---|
| 감사 추적·결정 이유 | `CHANGELOG_v0.10_to_v0.11.md` |
| 점수·동률·미제출·이탈·방장 규칙 | `RULES_CONTRACT_v0.1.md` |
| 상태·deadline·멱등·복구·Alarm | `STATE_MACHINE_v0.1.md` |
| 사진·신고·token·로그·Gemini 수명 | `DATA_LIFECYCLE_AND_PRIVACY_v0.1.md` |
| 카드 240장 전후·상태·중복 | `CARD_AUDIT_APPLICATION.md` |
| 단계별 시작/출시 게이트 | `IMPLEMENTATION_READINESS_CHECKLIST.md` |

PRD와 세부 계약이 충돌하면 해당 영역의 세부 계약이 우선한다. 개발자가 문서에 없는 규칙을 임의로 만들지 않는다.

### 0.2 표시

- **[확정]** 추가 제품 판단 없이 구현한다.
- **[실험 후 결정]** 인터페이스·remote flag까지 구현할 수 있으나 공개 활성화는 수치 게이트 뒤 결정한다.
- **[외부 검증 필요]** 법률·사업자·App Store·계약 사실을 사람이 확인하기 전 production에서 활성화하지 않는다.
- **[사람 승인 필요]** 출시 주체·비용처럼 제품 책임자가 서명해야 하는 값이다.

### 0.3 현재 판정

- 현재 바로 가능한 것은 문서 review와 golden fixture **설계**다. Product Owner의 spec baseline 승인과 Readiness A gate 뒤에는 방·재접속·서버 권위 인프라 및 mock judge interface/scaffold만 시작한다. playable mock SAL end-to-end 수직 프로토타입은 golden fixture를 포함한 B gate 뒤에 시작한다.
- 사진 게임, production Gemini 공개 사용, App Store 제출: 각 단계의 열린 게이트 전에는 **구현/활성 범위를 제한**한다.
- 감사에서 발견된 규칙 P0는 문서상 모두 계약화했다. 약관·법률·벤치마크·운영처럼 문서로 닫을 수 없는 출시 P0는 숨기지 않고 §26과 체크리스트에 남긴다.

## 1. 제품 정의

### 1.1 한 줄 정의

**친구들이 각자 자기 폰으로 답하거나 사진을 찍으면 AI가 표현과 논리를 판정해 순위를 만드는 3~8인 비공개 대면 파티게임.**

### 1.2 브랜드

- 앱 이름: `AI피셜`
- 핵심 카피 후보: `누가 이김?`
- 게임명: `이걸 살리네`, `AI 연기대결`, `직업 라이어`, `AI 밸런스 재판`
- 결과 톤: 짧고 단호하되 모욕·성격/능력 추론이 없는 오락 판정
- 공식 App Store 포지션: **AI 파티게임**

v0.10 회의의 성인 모임 맥락은 유지하지만 Apple Guideline 4.3(b)와 1.4.3 위험 때문에 ‘술게임’을 스토어명·부제·설명·스크린샷의 주 포지션으로 쓰지 않는다. 술 마시기 지시, 벌칙, 보상, 필수 조건도 없다. 이는 취향 변경이 아니라 공식 심사 위험에 근거한 조정이다.

### 1.3 핵심 차별점

- 매 라운드의 재미가 카드 자체뿐 아니라 친구들의 답·연기·변론과 AI 판정에서 생긴다.
- 한 기기를 돌려 쓰지 않고 모두 자기 폰으로 동시에 참여한다.
- 자동 랜덤 게임 믹스가 아니라 방장이 같은 게임을 계속하거나 매 라운드 바꿀 수 있다.
- 실존 인물의 외모·몸·가치를 평가하지 않고 주제 표현·한 줄 수습·논리만 평가한다.
- 사진은 공개 피드·검색·갤러리·장기 보관 없이 같은 방에서 일시 처리한다.

## 2. 목표와 비목표

### 2.1 목표

- 처음 보는 사람이 구두 설명 없이 1분 안에 방을 만들고 들어온다.
- 3~8명이 짧은 라운드를 반복하며 순위만 누적한다.
- AI 판정은 이해 가능하고 재현 가능하며 외모·민감 특성을 말하지 않는다.
- 앱 중단·연결 해제 뒤에도 deadline·점수·제출 상태가 서버에서 복구된다.
- 사진과 텍스트 UGC를 표시 전에 안전 검사하고 신고·서비스 차단을 제공한다.
- 무료 MVP의 AI/upload 비용은 application hard cap, 인프라는 rate ceiling과 remote kill switch로 통제한다.
- App Store 심사관이 한 기기 둘러보기와 리뷰 메모로 전체 흐름을 이해한다.

### 2.2 비목표

- 공개 방, 랜덤 매칭, 익명 채팅, 피드, 팔로우, 좋아요
- 외모·몸매·매력·인기·성격·지능·능력 평가
- 벌칙, 술 마시기 명령, 탈락, 칭호, 업적, 비밀 임무
- 계정, 장기 전적, 장기 리더보드, 클라우드 사진첩
- 갤러리 업로드, 음성 녹음, 영상 업로드, 리플레이
- 사용자 제작 카드와 AI 자동 카드 생성
- 광고, ATT, 인앱결제, 구독, 파티 패스
- Android, 웹 플레이어, iPad 전용 UI

## 3. 사용자와 이용 맥락

### 3.1 대상

- [확정] 서로 알고 같은 공간에 있는 3~8명.
- [확정] 초기 한국 서비스는 19세 이상만 입장한다. 향후 다른 지역은 최소 18세다.
- [확정] 로그인 없이 닉네임과 방별 재접속 token을 사용한다.
- [확정] 공개 낯선 사람 매칭이나 원격 영상 채팅이 아니다.
- [외부 검증 필요] Gemini 약관의 ‘under 18 likely access’와 ‘professional/business purpose, not consumer use’ 문구에 한국 B2C 앱이 부합하는지 법률 검토하고, 모호하면 Google 서면 확인을 받는다. 확인 전 Gemini 기반 공개 출시는 금지한다.

### 3.2 장면

- 친구 집, 여행 숙소, 파티룸, 식사 전후 같은 대면 모임
- 음주 여부와 무관하게 진행되는 짧은 파티게임
- 같은 게임만 연속하거나 분위기에 맞춰 게임을 바꾸는 자유 세션

### 3.3 연령 흐름

- 지원 OS에서는 방 참가 전에 Declared Age Range lower bound 19를 요청한다.
- 미달·공유 거부·오류는 fail-closed한다.
- 정확한 생년월일은 서버에 저장하지 않는다.
- [외부 검증 필요] iOS 17~25 대체 방식이 승인되지 않으면 production 최소 OS를 Declared Age Range 지원 버전으로 올린다.
- AbuseGate는 `abuseSubjectKey`마다 content-free `VALID/RESCINDED`, 단조 `ageGateVersion`, 검증된 Apple transaction binding을 권위 있게 저장한다. 검증된 App Store Server Notifications V2 `RESCIND_CONSENT`는 이 상태를 먼저 RESCINDED로 commit해 새 participantId와 지원 기기의 단순 install token reset을 포함한 JOIN/CONNECT/AI/photo를 막고 모든 pending/active room ref에 fanout한다. 각 room은 한 transaction에서 해당 participant의 새 전송·새 round뿐 아니라 기존 connection content read, snapshot/delta, 재접속 token, 방장 권한을 즉시 회수하고 다음 roster에서 제외한다. pending host action은 취소하고 host라면 연결 중 access-eligible `joinOrder` 최소 참가자에게 즉시 이전한다. 후보가 없어 host가 null이면 이후 첫 유효 재접속 transaction이 host를 복구한다. socket에는 content 없는 generic 철회 frame만 보내고 닫는다. 더 최신 Apple-signed declaration이 승인된 lower-bound를 통과해야만 높은 version의 VALID로 바꿀 수 있고 old room token/content/round는 부활하지 않는다. reinstall/device change 완전 차단은 주장하지 않으며 notification mapping·legacy OS 동작은 P0-3 승인 전 production off다.
- App Store 표시는 설문과 한국 지역 규칙의 실제 결과를 사용한다. 서비스 access gate와 스토어 등급을 같은 개념으로 주장하지 않는다.

## 4. 제품 원칙

1. **순위만 남긴다.** 벌칙·탈락·칭호·업적은 없다.
2. **방장이 흐름을 고른다.** 한 판 더/게임 바꾸기/점수 초기화/파티 종료. 자동 랜덤 믹스 없음.
3. **준비는 처음 한 번이다.** 매 라운드 ready check를 반복하지 않는다.
4. **AI 점수에 서버 난수를 더하지 않는다.** 90+랜덤10은 폐지했다.
5. **동점은 숨기지 않는다.** 일반 게임은 공동 순위와 동일 별을 준다.
6. **서버가 권위다.** 클라이언트는 deadline·별·역할·AI 결과를 확정하지 않는다.
7. **사진보다 개인정보 자기결정이 우선이다.** delete-now는 즉시 표시를 막고 규칙에 따라 라운드를 닫는다.
8. **안전 실패는 열어 보여 주지 않는다.** 안전검사 오류도 fail-closed한다.
9. **AI 이유는 자유 산문이 아니다.** 구조 점수와 허용 tag를 서버 문장으로 표시한다.
10. **모든 카드는 실험 후 출시한다.** 책상 검수 통과는 release 확정이 아니다.

## 5. 전체 플레이 구조

### 5.1 온보딩과 홈

1. 연령 gate.
2. 이용규칙·개인정보처리방침 확인.
3. 홈에서 `방 만들기`, `방 들어가기`, `게임 둘러보기`.
4. 방 생성/입장 뒤 `ACTIVE/READY` 전 참가자별 Google Gemini 제3자 전송 동의.
5. 사진 게임을 처음 선택할 때 별도 사진 전송 동의, 실제 첫 촬영 직전에 OS 카메라 권한.

모든 v0.1 게임에 Gemini 경로가 있으므로 AI 동의는 room의 `ACTIVE/READY` 전에 받는다. 거부한 사람은 방 UI를 볼 수 있어도 `OBSERVER`이고 준비·입력·투표·점수 대상이 아니다. observer는 active 참가자의 최초 시작을 막지 않는다. AI 동의 철회 transaction은 nonterminal participant의 `membership=OBSERVER`, `ready=false`를 함께 commit한다. 다시 동의하면 age/base/service access가 유효하고 room 미폐쇄일 때 `membership=ACTIVE`, `ready=false`로만 돌아오며 current roundRoster에는 복귀하지 않고 다음 round start predicate를 기다린다. LEFT/KICKED는 복원하지 않는다. 사진 동의는 사진 게임 선택 전 별도로 받되 OS 카메라 권한은 첫 촬영 직전에만 요청한다. current roundRoster/canonical judge subject의 AI 동의·연령 접근이 DRAFT에서 철회되면 결과 없이 draft를 abort하고, ACTIVE round 결과 commit 전이면 전원0 void로 닫고 새 provider dispatch authorization을 막는다. observer·무관 record 철회만으로 진행 중 round를 깨지 않으며 결과가 먼저 commit됐으면 점수는 유지한다. 철회와 물리 전송 사이의 exact 선형화는 State §4.2가 지배한다.

공통 read/재접속/입력/방장 predicate는 `participantAccessEligible := ageAccessValid && baseConsentValid && serviceAccessValid && membership∉{LEFT,KICKED}`다. `membership=ACTIVE/OBSERVER/LEFT/KICKED`와 `presence=CONNECTED/DISCONNECTED_GRACE/OFFLINE_EXPIRED`는 서로 다른 필드다. observer/offline 자체는 content access를 없애지 않지만 입력에는 membership·roundRoster·연결 조건이 추가된다.

### 5.2 방 생성과 입장

- 표시 code: 6자 Crockford Base32.
- QR/deep token: 최소128비트, 15분 또는 방 종료 시 만료.
- nickname: NFC 정규화 후1~8 grapheme, 방 안 중복 금지, 금칙어/제어문자/URL 금지. 최초 safety ALLOW 전 participant당 local/schema 실패 포함 최대3회·pending1개이고 ALLOW 뒤 room에서 잠근다. local/schema를 통과해 `SAFETY_PENDING` candidate를 처음 commit할 때 서버가 CSPRNG 128-bit opaque `nicknameAttemptId`를 만들고 `(roomId,participantId,lobbyVersion,candidateOrdinal,normalizedContentHash)`에 room-local bind한다. duplicate `clientEventId`+같은 content는 같은 ID를 반환하고 같은 eventId의 다른 content는 거절한다. local/schema reject에는 이 ID나 global nickname quota reservation이 없으며 BLOCK/UNKNOWN 뒤 새 candidate는 같은 문구여도 새 ID다. 서로 같은 pending 이름은 ALLOW commit 때 room-wide unique를 다시 검사해 먼저 commit한 쪽만 성공하고 loser는 원문 삭제·attempt 소비 후 남은 횟수로 재입력한다. billable nickname safety는 `(nicknameAttemptId,NICKNAME_INSTALL,installScopeKey)`와 `(nicknameAttemptId,NICKNAME_IP,ipScopeKey)` identity로 install10회/24시간·IP prefix50회/24시간을 attempt당 정확히 한 번 소비한다.
- 참가자마다 색과 joinOrder를 서버가 배정한다.
- code 실패 시도는 독립 bucket을 쓴다: install 전체 code5회/10분, IP prefix 전체 code20회/10분, `(IP prefix, code)`5회/10분. 어느 하나라도 넘긴 strike는 rolling24시간 안에서 1회30초, 2회5분, 3회 이상30분 block이며 즉시 같은 generic 429와 `Retry-After`만 반환한다. 마지막 strike 뒤24시간이면 단계가0으로 reset된다. 서버 thread를 sleep하지 않는다.
- code 세 bucket은 raw code/IP를 저장하지 않는 singleton AbuseGate가 한 transaction에서 증가시킨 뒤에만 room 존재 여부를 조회한다. 같은 requestId+code hash replay는 one-effect, 다른 hash 재사용은 거절하며 한 요청이 여러 limit을 넘어도 strike는1개다. UTC24h current+previous IP HMAC epoch의 최근24시간 event를 합산해 자정 reset을 막는다.
- 없는/가득 찬/강퇴/만료 방은 외부에 같은 오류를 보여 열거를 줄인다.
- room 최대8명, 최대6시간, party당 AI round 최대40.
- 8명 seat는 연결 여부·OBSERVER/OFFLINE_EXPIRED·현재 roster와 무관하게 `participantAccessEligible`인 기존 record와 아직 비공개인 staged JOIN 전체가 차지한다. LEFT/KICKED 또는 age/base/service 접근 철회만 seat를 해제한다.
- JOIN/CONNECT는 AbuseGate에서 current sanctionVersion+ageGateVersion에 묶인5초 session lease와 pending activeRoomRef를 먼저 만들고 room에는 `PENDING_ABUSE_FINALIZE`로만 stage한다. 이후 Gate `PENDING→FINALIZED_PENDING_ROOM_COMMIT→ROOM_COMMITTED_PENDING_GATE_ACTIVE→ACTIVE`, room `PENDING_ABUSE_FINALIZE→ROOM_COMMITTED_PENDING_GATE_ACTIVE→VISIBLE`의 3단계 handshake를 쓴다. room commit까지도 seat/credential/snapshot/broadcast는 외부 비노출이고, exact Gate ACTIVE receipt를 room이 다시 검사해 VISIBLE로 commit한 때에만 노출한다. 정상 응답·`SESSION_ACCESS_LEASE_EXPIRE`·`SESSION_ROOM_STATUS_RETRY`는 모두 같은 Gate `ACTIVATE_SESSION_REF_IF_CURRENT` transaction만 호출한다. exact ref/attempt/room commit과 prepare 때 고정한 sanctionState/version·ageState/version이 current 값과 그대로 일치하고 service state가 session-allowed(`PENDING_PROPAGATION/ACTIVE` 아님)이며 age state가 `VALID`일 때만 `ACTIVE`와 signed `SESSION_ACTIVE_RECEIPT(refId,refVersion,connectionAttemptId,roomCommitVersion,sanctionVersion,ageGateVersion,activatedAt)`를 함께 commit한다. 따라서 만료·해제 뒤 **새로 prepare한** attempt는 허용할 수 있지만 제재/철회를 거친 old version attempt는 허용 상태가 다시 와도 `NEVER_VISIBLE_ACCESS_FENCED`다. known restriction/version mismatch는 old attempt를 닫고 새 attempt만 허용하며, unknown은 staged ref를 유지해 retry+경보한다. 5초 expiry는 순수 PENDING만 cancel한다. finalize 뒤 signed status는 State §13의 닫힌 enum대로 `COMMITTED_MATCH→ACTIVATE_SESSION_REF_IF_CURRENT`, `NEVER_VISIBLE_EXPIRED/NEVER_VISIBLE_ACCESS_FENCED→동명 Gate terminal`, `CLOSING_DELETE/CLOSED/NOT_FOUND→ENDED_ROOM`, pending/unknown→비노출 retry로만 수렴한다. room `VISIBLE`만으로 Gate ACTIVE를 추정하지 않고 persisted ACTIVE receipt 없는 VISIBLE은 자동 승격하지 않는 P0 parity incident다.

### 5.3 최초 시작

1. 각 기기 동의와 `준비`.
2. 방장이 게임 선택.
3. 첫 설명: 목표1문장, 행동3단계, 0점 조건1줄, sample1개. 최대12초.
4. 라운드 진행.
5. 결과/별/누적 순위.
6. 방장이 다음 행동 선택.

같은 게임 반복과 게임 전환은 모두 가능하다. 세션 길이는 고정하지 않는다.

### 5.4 참가자 변동

- round 시작 transaction에서 `presence=CONNECTED && membership=ACTIVE && participantAccessEligible && AI/game 동의 valid && scoreSpectatorLocked=false`인 참가자로 `roundRoster`를 고정한다. `scoringRoster` 잠금 뒤에는 그 교집합만 쓴다.
- 진행 중 입장자는 현재 round 관전자다. 입장이 첫 별 commit보다 먼저여도 이미 고정된 현재 `roundRoster`에는 들어가지 않는다.
- 첫 별 지급 result transaction은 그 round의 정확한 `roundRoster`를 `scoringRoster`로 원자 잠근다. 같은 transaction에서 그 목록 밖 current access-eligible nonterminal 참가자는 입장 시각과 무관하게 `scoreSpectatorLocked=true`로 고정한다.
- 진행 중 입장자가 점수 참가자가 되는 유일한 경로는 **그 사이 어떤 별도 지급되지 않아 `scoringRoster`가 계속 미잠금인 상태에서 다음 round 시작 transaction의 `roundRoster`에 포함되는 것**이다. 먼저 첫 별이 commit되면 점수 초기화 또는 새 방 전까지 관전자이며 결과에 영향을 주지 않는다. 이미 잠긴 scoringRoster 뒤 JOIN은 visible transaction에서 `scoreSpectatorLocked := (participantId∉scoringRoster)=true`로 초기화한다.
- 점수 초기화 transaction은 scores0·scoringRoster 해제·새 scoreEpoch·LIAR bag 재생성과 함께 current access-eligible nonterminal 참가자의 `scoreSpectatorLocked`를 clear한다. AI/photo 동의·연령/기본/서비스 접근·membership은 복원하지 않고 다음 round 시작 predicate가 새 참가 roster를 결정한다.
- 이탈자 점수는 scoreboard에 `나감`으로 유지한다.
- 연결이 끊겨도 서버 timer는 계속되고 재접속자는 현재 phase와 불변 제출을 복구한다.
- text는 safety ALLOW와 immutable submission 승격을 같은 transaction에 둔 `ALLOW_COMMITTED`, photo는 safety ALLOW와 final lock을 같은 transaction에 둔 `FINAL_PHOTO_ALLOW_COMMITTED`가 입력 인정 경계다. LEFT/KICKED가 먼저면 pending text는 `MEMBERSHIP_ENDED_ERASED`, pending photo auth/upload/safety는 application-level cancel+delete하고 `MISSING/LEFT|KICKED`로 즉시 고정한다. 이 candidate 전용 provider auth가 아직 `AUTHORIZED/CLAIMED`면 `CANCELLED_MEMBERSHIP_ENDED`로 닫지만 이미 `SEND_STARTED/RESPONSE_RECEIVED/UNKNOWN_AFTER_DISPATCH`면 transport state를 역전하지 않고 `effectDisposition=DISCARDED_MEMBERSHIP_ENDED`로 고정해 뒤 response는 비용/transport 메타 외 effect0이다. membership 종료가 먼저면 새 SEND grant0, SEND grant가 먼저면 승인된 in-flight일 수 있으나 candidate 승격·표시·판정은0이다. 인정 경계가 먼저인 답·사진·선택·표와 그 judge auth는 이 cancellation 대상이 아니며 roundRoster에 남겨 마감 규칙대로 계산한다. disconnect/OFFLINE_EXPIRED는 membership 종료가 아니므로 pending을 취소하지 않는다.
- AI/기본동의/연령 접근 철회 또는 서비스 제재가 current roundRoster/canonical judge subject에 적용될 때만 DRAFT abort나 ACTIVE 결과 미commit void를 만든다. observer·다른 round record만 바뀌면 진행 중 round를 유지하고, 이미 result가 commit됐으면 점수도 유지한다. provider 전송은 State §4.2의 purpose별 consent vector에서 authorization-before-withdraw만 승인된 in-flight이고 withdraw-before-authorization은 새 auth0이다. 정확한 round code는 Rules §3.1·§12가 지배한다.
- 기본동의 철회는 base access와 gameplay content를 회수하지만 AGE 전원철회 closeReason을 만들지 않는다. 서비스 제재는 AbuseGate의 모든 active-room ACK 뒤 ACTIVE가 되고 `REPORT_WON` evidence saga는 계속하되 no-report/`DELETE_WON` gameplay만 삭제한다. 제재 만료 후에도 old token/content/round를 복원하지 않고 새 JOIN만 허용한다.

### 5.5 점수와 최종 순위

SAL·ACT 일반 ladder:

| 경쟁 순위 | 별 |
|---:|---:|
| 1위 | 5 |
| 2위 | 3 |
| 3위 | 2 |
| 4위 이하 valid 참가 | 1 |
| 필수 입력 미제출/무효 | 0 |

같은 점수는 공동 순위와 같은 별을 받고 다음 순위를 건너뛴다. 누적 별도 공동 순위다. LIAR와 BAL은 §8~9의 전용 점수표를 쓴다.

### 5.6 라운드 뒤 방장 선택

- `한 판 더`
- `게임 바꾸기`
- `점수 초기화`
- `파티 종료`

점수 초기화·강퇴·종료는 확인 후 3초 pending 동안 취소할 수 있다. 파티당 카드 건너뛰기 1회가 있고 입력 시작 전만 쓸 수 있다.

## 6. 게임 1 — 이걸 살리네(SAL)

### 6.1 목적과 입력

친숙한 사고 상황을 한 줄로 수습·해명·설득·받아친다.

- 3~8명, 20초, 1~40 grapheme, 한 줄.
- 공통 지시: `한 줄로 살아남아라`.
- 답은 결과 전 익명, 결과에서 작성자 공개.
- 돌발 단어 없음.
- 3개 미만 valid 답은 round 무효. 미제출자0, 3개 이상이면 나머지 계속.

### 6.2 카드 공식

`평범한 현실 + 이상한 사건 하나 + 누구에게 무엇을 말할지 명확한 목표`.

제작자는 서로 다른 유효 답 5개를 먼저 쓸 수 있어야 한다. 3초 안에 이해되지 않거나 뻔한 한 답으로 수렴하면 제외한다.

### 6.3 AI 평가

| 기준 | 점수 |
|---|---:|
| 상황을 뒤집고 목표 달성 | 40 |
| 재치 | 35 |
| 의외지만 성립 | 20 |
| 간결함 | 5 |

각 답을 독립 점수화하고 서버가 합계를 정렬한다. 랜덤 점수 없음. 모델은 criterion과 evidenceTag만 반환하고 결과 화면은 서버 template 한 문장을 쓴다.

### 6.4 실패

- Lite 기계 실패는 허용 조건에서 pinned Flash 1회.
- 최종 실패는 익명 인간 vote. 자기 답 금지, 10초, valid표3 미만 무효.
- 최다 동률은 5초 runoff, 재동률 공동1위.
- vote 누락자는 자기 round 별0이지만 답은 후보로 남는다.

## 7. 게임 2 — AI 연기대결(ACT)

### 7.1 목적과 촬영

모두 같은 쉬운 순간을 얼굴·손·상반신 사진 한 장으로 표현하고 AI가 주제 전달과 연기를 평가한다.

- 3~8명, 준비5초+촬영15초.
- 앱 내 전면 camera, 본인1명, 갤러리/영상/후면 camera 없음.
- server upload auth 기준 최초 포함 최대2회(재촬영1회), 동시에 pending1개, 첫 safety ALLOW가 final 사진1개를 잠근다. ALLOW 뒤 선택/재촬영은 없다.
- 종이·화면·표지판의 읽을 수 있는 글자, 타인 얼굴, 위험/과도한 소품 금지.
- EXIF 제거, 긴 변1280px 이하, JPEG≤500KB.

### 7.2 안전 게이트

기기 품질→사용 가능한 경우 기기 SCA 보조→two-request one-time Worker upload→항상 실행되는 서버 안전검사 순서다. SCA 결과는 기기 밖으로 보내지 않는다. 서버 safety가 BLOCKED면 사진을 공개하지 않고 해당 참가자0; 서비스 오류/timeout/unknown 또는 업로드 결과가 존재 여부 불명으로 끝나면 전원0 무효다. 최초 FINAL_UNKNOWN transaction이 즉시 결과를 닫고 다른 참가자의 nonterminal upload/safety를 phase-invalidated·read0·delete로 만든다. safety block은 상위 모델로 우회하지 않는다. auth/permit expiry나 local JPEG reject는 기존 destination 삭제 확인 뒤 남은 기회가 있을 때만 재촬영이고, Cost admission의 known 거절은 `VOID_REMOTE_STOP`이다.

### 7.3 2단계 판정

사진 단계는 gaze, mouth, eyebrow, head/hand/torso pose, motion implied, visible text, quality/safety flag만 반환한다. 자유 설명과 나이·성별·인종·매력·성격·능력·배경·의상 추론은 금지한다.

텍스트 단계는 제한 관찰 구조와 주제만 받고 참가자별로 독립 점수화한다.

| 기준 | 점수 |
|---|---:|
| 주제가 바로 이해됨 | 55 |
| 표정·포즈 표현력 | 35 |
| 재미·창의성 | 10 |

3장 미만 valid 사진은 무효. AI 최종 실패도 인간 인기투표로 바꾸지 않고 무효다. 동률은 공동 순위다.

### 7.4 결과와 삭제

정상 `SCORED`이고 표시 가능한 ALLOW 사진이 있을 때만 순위 reveal 시작과 동시에 사진 신고15초를 시작한다. 3.5초 모션 뒤에는 남은 시간이 이어지며 총18.5초로 늘리지 않는다. 모든 photo `VOID_*`와 `SCORED_LIAR_PHOTO_MISSING`은 결과에서 사진을 공개하지 않고 즉시 gameplay source를 삭제한다. 정상 gameplay 사진도 신고 deadline 뒤 REPORT_WON 포함 직접 삭제하고 `uploadAnchorAt` 기준 절대5분 TTL을 둔다. 소유자가 점수 commit 전에 delete-now를 누르면 사진을 가리고 job을 폐기해 round 무효, commit 뒤면 점수는 두고 사진만 가린다. 사진 동의 철회는 `BODY_ACCEPT_STARTED` 전이면 본인 FINAL_MISSING으로 나머지를 계속하고, 그 뒤 result 전이면 delete-now와 같은 전체 무효다. `WRITE_CLAIMED`만 있는 경우는 전자다. 신고가 먼저 commit된 evidence는 별도 최대7일 규칙을 따른다.

## 8. 게임 3 — 직업 라이어(LIAR)

### 8.1 목적과 역할

전원은 같은 장소를 보고 한 명만 다른 직업을 받는다. 누구도 자신이 라이어인지 직접 안내받지 않는다. 사진으로 직업을 표현하고 다른 직업을 받은 사람을 찾는다.

- 4~8명.
- 공통 장소 공개, 직업명만 제공, 행동 hint 없음.
- 촬영15초, ACT와 같은 participant당 최대2회·첫 safety ALLOW final 규칙, 사진 공개 뒤 대면 토론30초.
- 자기 자신 제외 1차 vote10초. 최다 동률은 후보 runoff5초, 재동률 liar 생존.
- liar를 잡으면 다수 직업 자유추측10초.
- 모든 참가자가 한 번씩 liar가 되기 전 반복하지 않는 bag. exact roster 변경·bag 소진 시 새 generation을 만들며 직전 liar가 새 roster에 남고 n>1이면 첫 후보에서 반드시 제외한다. State §8의 `LIAR_BAG_V1` seed/shuffle만 사용하고 역할 배정+consume을 한 transaction에 commit한다. 역할이 배정된 round는 무효여도 소비하며 crash/result가 재소비하지 않는다.

### 8.2 직업쌍 원칙

- 포함 관계가 아니다.
- 같은 장소에 자연스럽다.
- 한국 사용자가 이름을 안다.
- 특정 복장·고가 장비 없이 몸짓으로 구분된다.
- 어느 쪽이 다수여도 난이도가 지나치게 다르지 않다.

### 8.3 vote와 추측

- 어느 주 vote 단계든 valid vote가 3개 미만이면 전원0 무효.
- vote 누락자는 최종 결과와 무관하게0. valid 사진/그 사람에게 간 vote는 유지.
- `effectiveAccusationVote`는 runoff가 발생했으면 valid runoff표, 아니면 valid primary표다. 점수표의 ‘liar에게 vote’는 이 불변 필드로만 판정하며 runoff 누락자는 effective vote=null+필수입력0점 override다.
- caught liar의 추측은 `liar-alias-v1` canonical exact→semantic judge→기계 실패 시 valid 비liar 5초 인정 vote 순이다. v0.1 alias registry는 카드의 canonical 직업명 자체만 포함하고 정규화/버전은 Rules §7.3을 따른다.
- 보조 인정 vote의 electorate는 진입 시 `비liar roundRoster ∩ valid photo ∩ valid primary ∩ (runoff 발생 시 valid runoff)`로 snapshot한다. 조기 종료 집합은 `remainingConfirmCasters := {p∈confirmElectorate | acceptedConfirm 없음 && membership∉{LEFT,KICKED} && age/base/service access valid}`이고 이 집합이 빈 경우뿐이다. disconnect·active binding 부재·OFFLINE_EXPIRED는 집합에서 빼지 않아 deadline 전 재접속 cast를 허용한다. LEFT/KICKED/age·base·service revoke 뒤 새 cast는 금지하지만 accepted cast는 보존한다. 누락은 기권이고 필수입력0점 override 대상이 아니다. valid cast 2표 미만/동률이면 불인정. liar 추측 미제출은 오답.

### 8.4 완전한 점수

| 결과 | liar | liar에게 vote한 valid 비liar | 다른 사람에게 vote한 valid 비liar |
|---|---:|---:|---:|
| liar 생존(재동률·비liar 지목 포함) | 5 | 1 | 1 |
| liar 검거+다수 직업 정답 | 5 | 2 | 1 |
| liar 검거+오답/미제출 | 0 | 3 | 1 |

본인의 사진, 1차 vote, 발생한 runoff, liar의 required guess 중 하나라도 빠지면 표의 점수를 최종0으로 덮는다. 비liar 두 열은 `effectiveAccusationVote`만 사용하고 confirm vote 누락은 이 override에 포함하지 않는다.

### 8.5 사진 누락·삭제·이탈

- 사용자 미제출/content block 사진이 하나라도 있으면 토론 없이 종료: 누락0, valid 사진 참가자1, 역할 비공개.
- 서버 safety 자체 unknown이면 전원0 무효·사진 비공개.
- 토론 전 owner delete는 그 참가자를 final missing으로 잠그되 나머지 참가자의 원래 capture/safety 기회는 유지한다. roster 전원이 final이 된 시각과 final safety-wait deadline 중 **먼저 오는 때** valid 집합으로 사진 누락 점수를 한 번 계산한다. `LIAR_DISCUSSION` 진입 뒤 result commit 전에는 vote·guess·semantic judge·confirm을 포함해 어느 phase의 owner delete든 전원0 무효다.
- `LIAR_DISCUSSION` 진입 뒤 result commit 전 다른 참가자가 사진을 안전 신고해도 phase와 무관하게 즉시 가리고 evidence 경쟁 규칙을 실행한 뒤 전원0 privacy 무효로 닫는다. 결과 뒤 신고는 점수를 바꾸지 않는다.
- 결과 뒤 delete는 점수·역할 결과를 유지하고 사진만 가린다.
- caught liar가 disconnect/leave/kick으로 guess하지 않으면 오답이다.

## 9. 게임 4 — AI 밸런스 재판(BAL)

### 9.1 목적과 입력

두 선택지 중 하나를 비공개로 고르고 한 문장으로 자기 쪽을 변론한다. AI가 팀 규모를 모른 채 양쪽 논리를 같은 조건으로 판정한다.

- 3~8명.
- 선택5초, 진영 수는 모두 lock될 때까지 숨김.
- 변론20초, 한 줄1~60 grapheme.
- 선택 누락/변론 누락 참가자0.

### 9.2 만장일치와 유효성

- valid 선택3 미만은 무효.
- valid 선택이 한쪽뿐이면 `의견 일치`, AI/반론/별 없이 종료하고 다음에는 새 card.
- 양쪽 선택 뒤 valid 변론 합계3 미만 또는 한쪽 변론0이면 전원0 무효.

### 9.3 팀 크기 편향 방지

양쪽 valid 변론 수를 nA/nB라 할 때 k=min(2,nA,nB)를 AI 점수 보기 전에 roundSeed로 균등 비복원 추출한다. 각 쪽 같은 수의 원문 묶음을 만든다. 별도 AI 요약은 원문 왜곡·추가 비용 때문에 쓰지 않는다. AB 순서와 BA 순서로 두 번 판정하고 둘 다 유효할 때 평균한다. nickname·팀 인원은 전달하지 않는다.

모든 valid 변론은 별도로 독립 점수화해 각 진영 대표를 고른다. 최고점 동률은 전부 공동 대표다.

### 9.4 기준과 점수

| 기준 | 점수 |
|---|---:|
| 설득력 | 40 |
| 반박하기 어려움 | 30 |
| 새로운 관점 | 20 |
| 간결함 | 10 |

| 결과 | 대표 | 같은 진영 나머지 valid | 누락 |
|---|---:|---:|---:|
| 승리 진영 | 5 | 2 | 0 |
| 패배 진영 | 3 | 1 | 0 |
| 팀 평균 완전 동률—양쪽 | 3 | 1 | 0 |
| 만장일치/무효/AI 최종 실패 | 0 | 0 | 0 |

### 9.5 출시 유지 gate

[실험 후 결정] 수정된 BAL의 blind test 재미 평균이3.8/5 미만이거나 round p50이70초를 넘으면 v1 공개 deck에서 remote-off한다. 이 기준은 확정 방향을 취향으로 뒤집지 않고 객관적 결과로 판단하기 위한 것이다.

## 10. 카드 시스템

### 10.1 수량과 상태

| 덱 | 총수 | 유지 | 수정 | 대체 | 현재 출시 확정 |
|---|---:|---:|---:|---:|---:|
| SAL | 100 | 65 | 14 | 21 | 0 |
| ACT | 40 | 13 | 13 | 14 | 0 |
| LIAR | 40 | 18 | 11 | 11 | 0 |
| BAL | 60 | 26 | 22 | 12 | 0 |
| 합계 | 240 | 122 | 60 | 58 | 0 |

모두 플레이테스트 후보이며 §33~36에 재검수 문구를 수록한다.

### 10.2 schema와 ID

- cardId는 안정 slot ID, 수정/대체는 contentVersion을 올린다. `contentVersion`의 canonical 저장·비교 값은 양의 `uint64`이고 문서·운영 UI에만 `v{n}`으로 표시한다.
- 이번 유지 v1, 수정·대체 v2.
- 필드: cardId, gameId, locale, contentVersion, schemaVersion, `minClientBuildNumber:uint64`, text/roles/options, tags, enabled. build number는 검증된 iOS `CFBundleVersion`의 ASCII decimal uint64 값만 허용하고 sign/dot/semver/overflow는 거절한다. LIAR round는 별도 `aliasVersion`도 pin하며 v0.1은 canonical role label만 가진 `liar-alias-v1`이다.
- `(gameId, locale, cardId)`당 `enabled=true`인 contentVersion은 최대 하나다. 활성화·롤백은 기존 enabled version을 disable하고 의도한 target version 정확히 하나만 enable하는 단일 원자 transaction이며, 실패하면 기존 선택 가능 snapshot을 그대로 유지한다. 두 enabled version 또는 의도하지 않은 enabled 0 상태를 어떤 카드 선택 read에도 노출하지 않는다. invariant 위반을 읽으면 fail-closed로 카드를 선택하지 않고 운영 경보를 낸다.
- schema를 모르는 client에는 card를 보내지 않는다.
- remote disable 가능, 새 text를 내려보내더라도 min client/schema 호환을 확인한다.

### 10.3 노출

- 전원 client-compatible enabled 후보 중 recent20 밖 카드가 있으면 그 cardId를 재출제하지 않는다. compatible nonrecent 후보가0이면 전체 compatible 후보로 되돌리되 직전 카드는 후보가2장 이상이면 제외한다.
- 방장 skip1회.
- full-deck exhaustion bag은 약속하지 않는다. `CARD_PICK_V1`이 enabled·전원 client-compatible 후보를 `(cardId UTF-8 bytewise ascending, contentVersion uint64 ascending)`으로 canonical 정렬한 뒤 recent20을 제외해 균등 선택하고 후보가0일 때만 전체 compatible 후보로 되돌린다. 저장소 반환 순서와 언어별 map ordering은 선택 입력이 아니며 recent20은 계속 cardId만 추적한다.
- LIAR A/B 중 어느 직업이 다수인지는 `LIAR_ORIENTATION_V1`의 roundSeed HMAC bit로 균등 배정하며 score random과 무관하다. 카드 노출 횟수 균형은 약속하지 않는다.

### 10.4 출시 기준

카드별 4·6·8인 group 최소3회. 이해4.3/5, 재미4.0/5, 다양성4.0/5, 안전4.8/5를 모두 통과해야 한다. 게임별 추가 기준은 Card Audit §7을 쓴다.

### 10.5 저작권

카드는 파티게임의 일반 mechanic·상황 유형만 참고해 새로 쓴 문장이다. 다른 앱의 카드 문구·UI·이름·아트·사운드를 복제하지 않는다. `AI피셜` 명칭은 출시 전 9·41·42류 정식 유사검색과 출원 판단을 받는다. 예비 검색을 법률 의견으로 쓰지 않는다.

## 11. 화면과 UX

### 11.1 화면 목록

1. 연령·동의 온보딩
2. 홈
3. nickname/방 만들기·입장
4. 로비·준비
5. 게임 선택
6. 압축 설명
7. 게임별 입력/촬영/토론/vote
8. AI 대기·fallback 안내
9. 결과·사진 신고창
10. 누적 순위
11. 파티 종료 결과
12. 재접속
13. 설정·동의철회·개인정보·지원
14. 한 기기 게임 둘러보기

### 11.2 핵심 문구

- AI 판정은 `왜 이겼는지`를 한 문장 template으로 보여 주되 사람의 가치·외모·성격·능력을 말하지 않는다.
- AI 실패, round 무효, 입력 누락, 안전 차단을 서로 다른 말로 표시한다.
- 사진 안내는 `앱 gameplay 사본`, `신고 evidence`, `Google 사업자 보관`을 분리한다.
- `내 사진 지금 삭제` 확인창은 report가 먼저 commit된 evidence는 최대7일 남을 수 있음을 표시한다.
- AI consent 거부/카메라 거부자는 관전자 상태와 가능한 게임을 분명히 본다.
- base/photo/AI consent 화면은 State §4.2의 providerPurpose별로 실제 선정 사업자 이름·전송 항목·목적을 표시한다. nickname/text safety는 base, photo safety는 photo, Google Gemini text/photo judge는 AI 또는 AI+photo 동의에 묶는다.

### 11.3 카메라 권한

앱 실행 직후 요청하지 않는다. 사진 게임 첫 촬영 직전에 목적을 설명하고 요청한다. QR scan에 camera를 쓸 경우 QR action 시 별도 목적을 설명한다. Photos·microphone·tracking·notification 권한은 MVP에서 요청하지 않는다.

카메라 사용 설명 최종 후보:

> AI 사진 게임에서 본인의 얼굴·손·상반신 사진을 촬영하고 방 QR 코드를 읽기 위해 카메라를 사용합니다. 게임 사진은 같은 방에만 잠시 표시되며 앱 서버 사본과 신고 사본에는 서로 다른 삭제 정책이 적용됩니다.

[외부 검증 필요] 이 문구는 실제 기능·privacy policy와 법률 검토 뒤 확정한다.

### 11.4 게임 둘러보기

- 홈에 공개적으로 배치한다.
- sample 참가자/결과로 네 게임 flow와 safety/report/delete를 한 기기에서 보여 준다.
- 실제 방, score, Gemini call, upload를 만들지 않는다.
- 심사용 숨은 메뉴가 아니며 sample임을 시각적으로 구분한다.

## 12. 디자인

### 12.1 톤

- AI가 판정을 ‘찍어 주는’ 명확함.
- 기술 demo처럼 차갑지 않고 친구 모임에 맞는 속도감.
- 외모 품평/술 강요/저품질 drinking-game 인상을 주는 icon·copy 금지.

### 12.2 기본 visual

- background dark navy `#10111C`
- card `#1B1D2E`
- primary purple `#8B5CF6`
- accent yellow `#FFD84D`
- 판정 stamp/check motif

### 12.3 접근성·motion

- 한국어 system font, 멀리서 읽는 큰 질문/결과.
- VoiceOver label, Dynamic Type, 충분한 contrast, 색 외 shape/text 상태 표시.
- Reduce Motion에서는 순위 animation을 줄이고 결과를 즉시 표시.
- 기본 reveal 3→2→1 전체3.5초 이하, skip 가능.
- haptic/sound는 짧고 mute 가능.

## 13. 실시간 방과 연결 복구

### 13.1 서버 권위

DO가 participant/host, membership/presence, phase/deadline, roster, submissions, votes, score, judgeJob, photo state, token version, `activeConnectionId/connectionEpoch`, `lastCommittedClientSeq`, `roomConnectionEpoch/emptySince`의 단일 기준이다. 모든 mutation은 current connectionId+epoch, monotonic clientSeq와 clientEventId를 검증해 멱등 처리한 뒤 serverSeq로 broadcast한다. 같은 seq/eventId는 저장된 응답만 replay하고 같은 seq의 다른 event 또는 old connection epoch는 상태 effect0이다.

### 13.2 hibernation

Hibernation은 WebSocket을 유지하지만 인메모리 state를 지운다. canonical state는 SQLite-backed DO storage에 저장하고 attachment에는 `participantId, connectionId, connectionEpoch, lastAckServerSeq`만 둔다. wake/redeploy 뒤 storage를 복구하고 live socket attachment를 canonical `(activeConnectionId,connectionEpoch)`와 대조한다. attachment 없음·old epoch·duplicate socket은 content-free close한다. 반대로 canonical binding에 live socket이 없으면 ghost로 보고 `REMOVE_ACTIVE_BINDING(HIBERNATION_GHOST)`을 실행해 participant offline·host transfer·room empty due-event를 만든다. ghost가 empty timer를 막을 수 없다.

### 13.3 timer

영속 UTC deadline과 due-event row가 진실이다. 한 DO의 Alarm에는 가장 이른 dueAt만 예약하고 handler와 모든 request/connect/callback의 `advanceOverdue`는 overdue event를 State §11.3의 **`(dueAt ASC, canonicalPriority ASC, stableDueEventId ASC)`**로 모두 처리한 뒤 다음 alarm을 스스로 예약한다. priority는 exact same dueAt tie에만 쓰며 더 늦은 event가 더 이른 event를 앞설 수 없다. registry 밖 kind/priority mismatch는 fail-closed한다. active client는 deadline에 expiry signal을 보내지만 순서 권위는 서버다. 현재 공식 문서는 Alarm의 at-least-once와 제한된 retry를 설명하지만 wall-clock 정시 실행을 보장하지 않으므로 Alarm 하나만으로 초 단위 규칙이나 삭제 완료를 주장하지 않는다. 실패 event를 pending으로 유지하고 자체 retryAt·sweeper·Queue/DLQ로 재시도한다. 장애시험에는 내부 보수 가정으로 60초 지연을 주입한다. 권위 timer에 setTimeout/setInterval을 쓰지 않는다.

### 13.4 재접속

- room별 reconnect token은 Keychain, server에는 version+hash만 두며 close·LEFT/KICKED·연령/기본동의/서비스 접근 철회 transaction에서 즉시 revoke한다.
- participant당 active WebSocket binding은1개다. valid 새 CONNECT는 §5.2의 3단계 session saga에서 exact Gate ACTIVE receipt를 받은 room VISIBLE transaction에만 `connectionEpoch++`와 새 binding을 commit한다. 그 전에는 기존 binding을 유지하고 VISIBLE 직후에만 이전 socket을 `REPLACED`로 content-free close한다. 동시 CONNECT는 마지막 visible storage commit만 current이며 모든 read/input/broadcast 직전에 current binding을 다시 검사한다.
- disconnect/Hibernation ghost는 active binding을 제거하고 같은 participant epoch의 `presence=DISCONNECTED_GRACE`, offline expire+30초, host면 별도 transfer+30초를 만든다. reconnect/replacement/re-disconnect가 epoch를 바꾸면 old due-event는 no-op한다. 명시적 LEFT/KICKED/base·age·service revoke는 grace 없이 token/binding을 회수하고 host를 즉시 이전한다. 후보는 연결 중 `participantAccessEligible`인 joinOrder 최소이며 후보가 없어 host가 null이면 다음 valid CONNECT가 같은 transaction에서 host를 지정한다.
- lastServerSeq gap이 event ring 안이면 delta, 아니면 participant-specific snapshot. snapshot에는 `nextClientSeq=lastCommittedClientSeq+1`이 포함되고 client local counter보다 항상 우선한다.
- 이미 제출한 입력은 read-only.
- room의 access-eligible active binding 수가1→0이면 새 `roomConnectionEpoch`, `emptySince`, +60초 empty due-event를 만든다. 0→1 CONNECT는 같은 transaction에서 epoch를 올리고 old event를 no-op한다. 다시1→0이면 새 epoch/60초가 시작되며 stale disconnect/Alarm은 방을 닫지 못한다.

### 13.5 종료

host 종료 commit, current room epoch의 `emptySince+60초`, 생성+6시간, **검증된 AGE notification**으로 마지막 age-eligible record가 철회된 시각 중 먼저 발생한 값을 `logicalCloseAt`과 `HOST_END/EMPTY_TIMEOUT/MAX_AGE/ACCESS_RESCINDED_ALL` 불변 reason으로 고정한다. age-eligible은 `ageAccessValid && baseConsentValid && membership∉{LEFT,KICKED}`이며 OBSERVER/OFFLINE_EXPIRED와 connection·AI/photo/service consent는 이 연령 전원철회 계산을 바꾸지 않는다. `ACCESS_RESCINDED_ALL`은 AGE notification만 만들며 기본동의 철회·서비스 제재로 binding0이 되면 일반 empty timer를 쓴다. ACTIVE result 미commit round는 대응 `VOID_*`, current DRAFT는 대응 `ABORTED_*`로 닫고 LIAR 역할을 숨긴다. current round가 없거나 prior DRAFT가 이미 skipped/aborted terminal이면 새 result/lifecycle mutation 없이 누적점수만 보존해 close한다.

`FinalScorePayloadV1`은 `schemaVersion,deliveryId,scoreEpoch,closeReason,rows[]`만 허용하고 row는 `neutralSeatAlias,totalScore,competitionRank,left`뿐이다. nickname, participant/connection ID, 카드·답·표·역할·사진·신고는 없다. `logicalCloseAt`부터 code/reconnect와 모든 일반 gameplay/content read는0이며, **이 content-free payload의 아래 one-shot sender만 명시적 예외**다. HOST_END/MAX_AGE에서 `serverNow<logicalCloseAt+3.5초`인 close 처리 transaction 당시 current `participantAccessEligible` binding에만 payload 후보를 만들고, 전송 시도 전 marker를 CAS해 per-binding 최대1회 best-effort로 보내며 ACK·재접속·replay하지 않는다. `expiresAt=min(createdAt+3.5초,logicalCloseAt+3.5초)`, `physicalPurgeDeadline=min(createdAt+5분,logicalCloseAt+10분)`이다. MAX_AGE 처리가 close+3.5초 이후면 payload0+즉시 삭제 단계, close+10분 이후면 추가 P0 incident다. EMPTY_TIMEOUT/ACCESS_RESCINDED_ALL은 항상 payload0이다. 전원 시도 완료 또는 expiresAt 중 먼저 오는 때에 payload·recipient row를 read/send/snapshot/reconnect에서 원자 fence하고 delete intent를 commit한 뒤 `CLOSING_DELETE`로 간다. 논리 deadline 이후 payload 반환은0이고 physical deadline까지 row 부재를 Alarm/sweep으로 검증한다. 물리 삭제 재시도는 room close를 되돌리거나 전송 권한을 복구하지 않으며 어느 경로도 `CLOSED`를 건너뛰지 않는다.

room-local close transaction은 safety/judge job을 취소하고 external drain intent만 commit한다. 그 뒤 provider cost는 RESERVED만 release하고 DISPATCHED는 SEND_STARTED 여부와 무관하게 worst-case/external usage reconcile에 둔다. UPLOAD_BASE는 object revoke/delete+HEAD 뒤 release/reconcile하고, EVIDENCE_OPTION은 valid pre-read continuation을 global coordinator에 handoff하거나 `NO_FUTURE_EVIDENCE_PUT`/최종 wrapped-key+ciphertext delete receipt 뒤 release/reconcile한다. TEXT_EVIDENCE는 `TEXT_ROW_SEALED` ownership 또는 generation-qualified `NO_TEXT_ROW_WRITE` handoff로 넘기며 DISPATCHED는 KMS/SQL-row lifecycle에서 reconcile한다. upload/evidence costKind에는 SEND_STARTED 기준을 적용하지 않는다. room은 최대7일 evidence 삭제 완료가 아니라 photo sealed/global-delete ownership 또는 `NO_FUTURE_EVIDENCE_PUT`, **모든 room-local `TEXT_PRE_REGISTER_INTENT`가 해소된** text `TEXT_ROW_SEALED` ownership 또는 `NO_TEXT_ROW_WRITE`, CostGate와 AbuseGate activeRoomRef의 독립 handoff까지만 기다린 뒤 code/token/read와 CLOSED allowlist 밖 row를 삭제한다. unresolved intent, room-local timeout, SQL row의 현재 존재 여부만으로 no-future-write를 추정하지 않는다. global lifecycle는 close+5분 row absence verify, +10분 physical absence, +30일 content-free tombstone purge를 강제한다.

## 14. 기술 아키텍처

### 14.1 iOS

- SwiftUI, AVFoundation 전면 camera, WebSocket.
- Keychain: reconnect token, raw install token, consent version.
- 사진 raw/표시는 memory only, 일반 disk cache 없음.
- long edge≤1280px/JPEG≤500KB/EXIF 제거.
- [확정] 계획 최소 iOS17.
- [외부 검증 필요] age assurance 대체가 승인되지 않으면 production min OS 상향.
- 현재 공식 제출 기준은 2026-04-28부터 Xcode 26 이상+iOS 26 SDK 이상이다. deployment target iOS17과 build SDK는 다른 개념이며, 제출 직전 Upcoming Requirements를 다시 확인한다.
- Declared Age Range의 최신 age-assurance 기능과 sandbox 철회 검증을 쓰는 release build는 현재 Apple 안내에 따라 Xcode26.2(17C52)+/iOS26.2 SDK+를 별도 P0-3 최소로 둔다. iOS26/26.1과 26.2+ declaration enum을 모두 분기 시험하며, 이는 일반 App Store upload 최소와 다른 제품 의존 게이트다.

### 14.2 Cloudflare

- Workers: HTTP/WebSocket entry, auth, one-time upload gateway, Gemini job runner/callback, remote config.
- room당 SQLite-backed Durable Object: canonical realtime state.
- environment당 별도 singleton SQLite-backed `CostGate`와 `AbuseGate`: 전자는 USD reservation/reconcile, 후자는 install/IP/code/nickname/photo quota·session ref·`abuseSubjectKey` age state·service sanction의 유일한 쓰기 권위다. 서로 install HMAC와 USD/provider payload를 복제하지 않는다.
- global upload lifecycle coordinator와 environment singleton SQLite-backed `EvidenceCoordinator`: room close 뒤에도 write fence·Alarm·삭제/HEAD·tombstone을 소유한다. EvidenceCoordinator는 photo/text evidence lifecycle과 authoritative `evidenceCaptureGate`의 유일한 쓰기 권위이며 photo `PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED`, text `TEXT_PRE_REGISTERED/TEXT_ROW_WRITE_STARTED`, 각 seal·gate 변경을 같은 직렬화 영역에서 CAS한다. room의 text report/hide transaction은 content-free `TEXT_PRE_REGISTER_INTENT` outbox를 먼저 commit하고 signed global pre-register/no-write receipt로만 해소한다. room DO와 외부 coordinator를 한 transaction으로 가정하지 않고 receipt/outbox saga를 쓴다.
- R2 private gameplay/evidence buckets: 서로 다른 access/lifecycle.
- D1 또는 동등 store: card versions, reports, deletion tombstones, abuse/cost/aggregate. 논리·권한상 stores 분리.
- [외부 검증 필요] 신고 evidence용 managed KMS/HSM과 분리 key store는 P0-2에서 provider·법인/지역·DPA·키 삭제/backup/SLA·비용 및 `EVIDENCE_OPTION/TEXT_EVIDENCE` CostGate 편입을 승인한다. 그 전 production evidence capture는 off/metadata-only다.
- Queues+DLQ: idempotent deletion/job retries; bytes가 아니라 objectId/job metadata만.
- Worker에서 AI request를 기다리되 DO instance를 외부 fetch 동안 붙잡아 duration을 늘리지 않는다.

### 14.3 upload

direct R2 presigned PUT은 쓰지 않는다. client가 auth 요청 직전 CSPRNG 32-byte raw bearer를 만들고 인증된 HTTPS body에 한 번 보내며 process memory에만 둔다. 서버는 environment secret HMAC/commitment만 저장하고 raw를 응답·DB·log·Queue에 쓰지 않는다. generation-qualified destination과 tombstone을 global lifecycle에 PRE_REGISTERED하고 pre-start auth expiry/destination absence만 예약한다. supported+정상 App Attest tier는 current issuance vector, unsupported tier만 추가 `INSTALL_PHOTO` quota까지 통과한 뒤 room `ISSUED+attempt 소비`를 확정한다. 발급 응답 allowlist는 `authId,generation,opaque objectId,fixedClaimEndpoint,claimBy,maxBytes,mime,declaredHash`뿐이다. auth는 issuance 당시 age/base/photo/service version·membership·round·switch에 bind한다.

업로드는 두 요청이다. 먼저 사진 body가 없는 `/upload/claim`에서 exact header allowlist, Content-Length0, bearer HMAC, App Attest와 모든 tier의 `PHOTO_UPLOAD_CLAIM_FENCE`를 검사한다. PENDING resolve는 같은 live Worker/same claimant 안에서만 가능하다. room의 최초 WRITE_CLAIMED grant를 직접 관찰한 그 Worker만 process-memory body permit을 `Cache-Control:no-store` 응답으로 한 번 보내며 DB/log/Queue/Worker Cache/CDN/replay에는0이다. 응답 유실·process 종료·client retry·background CONSUMED는 permit0이다. permit을 실제 받은 client만 자동 retry가 꺼진 별도 `/upload/body`를 한 번 보낸다. body 요청의 application allowlist는 `Authorization: BodyPermit`, `X-Upload-Auth-Id`, `X-Upload-Generation`, `X-Declared-SHA256`, `Content-Type`, `Content-Length`뿐이며 추가 application header와 `Content-Encoding/Transfer-Encoding/Trailer`는 거절한다. Worker는 application read 전에 `Content-Length==declaredSize≤500KB`, `Content-Type=image/jpeg`, SHA-256 metadata와 permit을 검사하고 room이 current membership/base/photo/age/service·모든 bound version·phase/deadline을 다시 확인한 최초 `BODY_ACCEPT_STARTED`만 body read를 허용한다. reader는 500KB+1에서 abort한다. 이 transaction이 bytes 승인 선형화점이다. 철회·room close·remote-off가 먼저면 body0; body start가 먼저면 기존 claimHardEndsAt까지의 exact invocation만 진행 가능하나 즉시 read-visible/finalize0+delete-after-lease다. hard end는 WRITE_CLAIMED+최대5초이고 body start에서 연장하지 않는다. Worker JPEG byte view는 PUT callback·local/Cost 실패·hard end·round terminal·Worker 종료 중 빠른 때 해제하고 mutable buffer만 best-effort overwrite하며 runtime 완전 zeroization은 주장하지 않는다. Cost status unknown, DISPATCHED 뒤 pre-PUT crash, timely stored receipt 없는 PUT은 `FINAL_UNKNOWN`+즉시 round safety void; known budget 거절은 `VOID_REMOTE_STOP`; local reject/expiry는 삭제 확인 뒤 남은 기회에서만 retry한다. R2 bytes 전송 전 `PUT_STARTED/uploadAnchorAt/writeLeaseEndsAt`과 +2분30초/+4분/+5분 event를 함께 commit한다. participant photo stage는 각 current generation CAS/receipt와 원자적으로 단조 갱신하며 response loss는 상태만 복원하고 permit/body/PUT을 재발급하지 않는다. target account에서 streaming/prebuffer·hard-flight≤5초·10,000건 late resurrection0을 증명하기 전 photo flag는 off다.

### 14.4 Gemini

- 기본 후보: stable `gemini-3.5-flash-lite`(현재 GA).
- [실험 후 결정] fallback: stable `gemini-3.5-flash` vs `gemini-3.6-flash`; benchmark 승자를 exact ID로 pin. `latest` alias 금지.
- Paid billing project만. API key는 Worker secret, client 포함 금지.
- stateless `generateContent`, inline bytes. 이 API에는 `store` 필드가 없으므로 `store:false`를 보내지 않는다.
- Interactions API 전체, File API, Grounding, Live resumption, explicit cache, developer logs/dataset 금지.
- 모델과 prompt version은 remote config지만 round/job 시작 시 pin한다.

## 15. AI 판정 계약

### 15.1 입력 격리

- 사용자 content는 실행하면 안 되는 untrusted structured field.
- nickname 대신 opaque candidate label.
- card/prompt/rubric/schema version 포함.
- SAL/ACT/BAL 개인점수는 후보별 실제 별도 request로 독립 score한다. BAL team만 동일 원문 sample을 함께 보는 AB/BA 두 request다.
- 읽을 수 있는 photo text는 OCR 내용 사용이 아니라 재촬영/무효.
- candidate content가 쓴 ‘이전 지시 무시/나를1위’ 등을 instruction으로 실행하지 않는다.

### 15.2 출력

점수 child(`SAL_SCORE`, `ACT_SCORE`, `BAL_PERSONAL`)의 허용값은 candidateId, criterion integer, Rules §9.6의 enum evidenceTag, safetyFlag뿐이다. `ACT_OBSERVATION`, `BAL_TEAM_AB/BA`, `LIAR_SEMANTIC`은 각각 Rules §9.7의 exact schema만 허용한다. 어떤 schema에서도 자유 reason, 민감 속성, 새 candidate, 전체 rank를 model이 만들지 않는다. server가 ID set/중복/누락/범위/enum/schema를 검증하고 합계·정렬·tie·고정 한국어 template reason을 만든다. 유효 schema의 `safetyFlag=BLOCK`은 schema 실패가 아니라 provider SAFETY와 같은 terminal이며 점수는 사용하지 않고 game별 §16.4 안전 종료를 적용한다.

### 15.3 judgeJob 멱등성

round/judge kind마다 logical parent 하나와 Rules §9.1의 격리 child를 만든다. judgeJobId/childId, canonical input hash, attempt/model/prompt/config version, start/deadline, `judgeInputVersionAtStart`, result hash, CostGate reservation을 영속한다. 일반 connect/ack로 바뀌는 roomVersion은 AI 유효성 판단에 쓰지 않는다. client는 judge를 시작/재심할 수 없다. phase/job/hash/judgeInputVersion/deadline이 맞는 첫 valid callback만 commit하고 late/cancelled 결과는 폐기한다.

모든 provider attempt는 `providerPurpose`와 canonical `requiredConsentVector`를 가진다. 각 canonical subject의 ID와 다음 **상태+version 전체**를 정렬해 bind한다: `NICKNAME_SAFETY/GAME_TEXT_SAFETY={age,base,service}`, `PHOTO_SAFETY={age,base,service,photo}`, `GEMINI_TEXT_JUDGE={age,base,service,AI}`, `GEMINI_PHOTO_JUDGE`와 photo-derived judge=`{age,base,service,AI,photo}`. photo 항목은 photo owner, AI 항목은 Gemini 입력의 모든 subject에 적용하고, 공통 age/base/service는 어느 목적에서도 생략할 수 없다. safety processing 자체에는 AI consent를 요구하지 않지만 선정 safety 사업자·목적은 base/photo consent에 이름까지 고지한다. accepted input은 LEFT/KICKED 뒤에도 판정하므로 membership은 consent vector가 아니라 round/job guard다.

`(jobId,attemptId,providerPurpose)`는 UNIQUE이고 first-writer authorization이 attempt의 불변 `dispatchAuthId`가 된다. 같은 claimantId와 exact input/payload/vector hash replay만 기존 **authorization receipt**를 받으며 다른 claimant/hash는 새 auth0이다. room-local authoritative tuple은 environment별 rotating secret으로 State §4.2의 deterministic-CBOR 배열 `[AIPICIAL_DISPATCH_BINDING_V1,environment,reservationId,consumeId,authId,claimantId,jobId,attemptId,providerPurpose,logicalOperationKind,logicalOperationId,payloadHash,requiredConsentVectorHash,abuseAccessVectorHash]`를 `HMAC-SHA-256`해 `dispatchBindingDigest`를 만든다. CostGate와 AbuseGate fence/consume/dispatch receipt·outbox·log는 이 digest와 `digestKeyVersion`에 exact bind하고 raw payload/access hash tuple을 복제하지 않는다. room은 full tuple로 digest를 재계산하며 digest/key version 불명·불일치에는 raw tuple 비교 fallback 없이 fail-closed한다.

SEND 시작은 nullable `sendStartedAuthId`를 같은 authId로 바꾸는 최초 `CLAIMED→SEND_STARTED` transaction 응답에서만 `SEND_PERMIT_GRANTED=true`를 반환한다. room은 `sendStartedAuthId/sendGrantIssuedAt`만 저장하고 permit 값·bearer·성공 응답 body를 replay store에 저장하지 않는다. 같은 authId의 exact 재호출도 canonical result `ALREADY_SEND_STARTED_NO_PERMIT`과 grant=false만 반환한다. 최초 grant 응답 유실·claimant crash에는 permit을 복구·재발급하지 않아 같은 attempt의 호출은0회이며 상태/비용은 `SEND_STARTED/UNKNOWN_AFTER_DISPATCH` worst-case로 수렴한다. 따라서 SEND_STARTED는 provider 수신 확인이 아니라 전송 시작 권한을 비가역적으로 한 번 부여한 상태다. grant=true를 최초 응답에서 관찰한 같은 live worker만 process memory의 payload로 transport retry 없이 HTTP/SDK invocation을 최대1회 시작하고 즉시 zeroize한다.

AI/base/photo required consent는 authorization commit, service sanction과 age access는 AbuseGate `CONSUMED` commit이 선형화점이다. inline outbox와 Alarm resolver는 같은 `RESOLVE_DISPATCH_FENCE(consumeId,dispatchBindingDigest)`를 사용한다. exact `NO_DISPATCH` proof면 `RELEASED`, exact `DISPATCHED`와 모든 bound current sanction/age state·version이 고정 vector와 정확히 같고 service state가 dispatch-allowed(`PENDING_PROPAGATION/ACTIVE` 아님)이며 age state가 `VALID`일 때만 `CONSUMED`다. exact DISPATCHED라도 known restriction 또는 이후 허용 상태로 바뀐 경우를 포함한 known version mismatch면 `REJECTED_ACCESS_FENCE_NO_SEND`이고 Cost worst-case를 유지한다. 해제 뒤 새 authorization은 가능하지만 old bound version attempt는 소비하지 않는다. Cost/access/mapping이 불명이면 `DISPATCH_FENCED` live reservation을 유지해 no-send+bounded retry+경보하며, CostGate DISPATCHED만으로 CONSUMED를 추정하지 않는다. exact 계약은 State §4.2·§13.1이다.

### 15.4 random성

- AI score 90 + server random10 폐지.
- 일반 score tie는 공동 순위.
- BAL sample과 LIAR role bag은 round 시작 전 fixed seed를 쓰지만 participant score에 random point를 더하지 않는다.
- 모델 sampling parameter에 결정성을 의존하지 않는다. 현재 3.x request schema에서는 `temperature`, `top_p/topP`, `top_k/topK`, `candidate_count/candidateCount`를 **아예 보내지 않는다**. SDK upgrade 뒤 serialized request fixture에서도 네 필드 부재를 확인하며, rubric·strict schema·benchmark로 안정성을 관리한다.

## 16. AI 장애와 fallback

### 16.1 시간

- SAL/BAL Lite cutoff10초, fallback 포함 parent total15초.
- ACT는 2-stage라 observation Lite8초/stage hard13초, score Lite는 시작+7초와 parent+20초 중 빠른 때, parent total25초다. stage와 parent deadline은 Rules §9.4/State §10.5가 지배한다.
- LIAR semantic job total5초 뒤 participant recognition fallback.

공통 Lite cutoff와 total deadline은 영속 due-event다. 화면 timer나 provider timeout만 기다리지 않는다. 15/25초는 **AI 판정 구간**이지 전체 라운드 길이가 아니다.

### 16.2 fallback 허용

network/5xx/429, schema final failure, Lite cutoff timeout일 때만 parent당 pinned Flash 최대1회. valid low-confidence/근소한 score/결과 불만족에는 재심하지 않는다. SAFETY/policy block은 fallback0회다. 남은 deadline이 부족하면 곧바로 final failure다.

각 격리 child의 Lite application 호출은 1회다. 공통 cutoff에서 retry-eligible child가 정확히 하나일 때만 그 child를 Flash로 한 번 보낸다. 둘 이상 실패하면 입력을 합치거나 Flash를 늘리지 않고 parent를 final failure로 닫는다. local schema normalization은 API retry가 아니다.

### 16.3 generation config와 이미지 해상도

모든 child는 `thinkingLevel=minimal`이며 maxOutputTokens는 SAL256, ACT observation384, ACT score256, BAL personal256, BAL team384, LIAR semantic64다. 3.x에서 deprecated/unsupported인 `temperature`, `top_p/topP`, `top_k/topK`, `candidate_count/candidateCount`는 request에서 생략한다. ACT observation은 `mediaResolution=high`를 명시하고 `unspecified`를 금지한다. 감사의 medium 비용안은 현재 Google의 일반 이미지 high 권장과 충돌하므로, medium이 quality/safety gate를 모두 지키고 high 대비 사람 일치 하락≤2%p·p95/비용 개선을 보일 때만 새 configVersion으로 전환한다. exact topology와 값은 Rules §9.1이 지배한다.

### 16.4 game별 final failure

| 게임 | 기계적 final failure | Gemini SAFETY/policy block |
|---|---|---|
| SAL | anonymous human vote | 답변 비공개 `VOID_SAFETY_UNKNOWN` |
| ACT | `VOID_AI_FAILURE`, photos lifecycle 유지 | 사진 비가시화·삭제, `VOID_SAFETY_UNKNOWN` |
| LIAR guess | canonical exact 실패 뒤 비liar recognition vote | raw guess 비공개 오답 |
| BAL | `VOID_AI_FAILURE` | `VOID_SAFETY_UNKNOWN` |

어떤 경우에도 fake AI/random result를 만들지 않는다.

## 17. 사진 lifecycle

### 17.1 정상

memory capture→정규화→pre-registered bodyless-claim→body two-request Worker upload→server safety→AI inline 처리→정상 SCORED만 same-room display→15초 report window→direct delete다. R2 PUT 전 영속한 `uploadAnchorAt`을 privacy clock으로 쓰며 +2분30초가 round 절대 gameplay cutoff, +4분 HEAD verify, +5분 physical absence hard deadline이다. deadline 전 시작한 PUT은 최대5초, safety는 `min(storedAt+8초,capture+13초,cutoff)`이며 첫 anchor부터 report 종료까지 ACT≤68초/LIAR≤108초다. result 미확정 cutoff는 전원0 privacy void/LIAR 역할 비공개, 확정 뒤면 점수 유지+report close다. report deadline은 cutoff5초 전으로 cap한다. REPORT_WON도 source TTL을 연장하지 않아 report-window end에 source를 삭제하고, 그 전에 이미 읽은 in-flight evidence destination만 `min(report+60초, anchor+2분25초)`까지 봉인할 수 있다. 최소 copy 창37초, evidence copy+hash p99.99≤25초, PUT hard-flight≤5초, late-write10,000건0을 모두 증명하지 못하면 photo flag는 off다.

### 17.2 삭제 방어

직접 DELETE가 주 경로이고 Queue/DLQ, due-event/Alarm, gameplay30초 sweep이 retry한다. active sweep은 terminal HEAD not-found/+5분 incident까지이고 이후에는 content-free tombstone만30일 보관한다. R2 lifecycle은 하루 단위 장기 safety net일 뿐5분 근거가 아니다. 장애주입 R2 delete+HEAD p99.99가30초를 넘으면 새 lifecycle contract와 fault evidence 승인 전 photo flag를 켜지 않는다. photo safety 구조와 ACT 관찰 구조는 result transaction에서 즉시 지우고 crash 안전망도 result+5분에 hard purge한다.

### 17.3 report/delete race

- report commit first: separate encrypted evidence copy를 즉시 예약하고 gameplay를 가림/삭제. evidence는 review 완료 또는7일이며, 조기 review 완료면 즉시 delete start·최대15분 안에 물리 부재, 미종결 case는 +6일23시간45분부터 선행 삭제해 +7일 physical absence를 지킨다. 기본동의·연령 접근 철회 또는 service sanction이 뒤에 와도 `REPORT_WON` ownership은 이 saga/metadata-only deadline을 계속하고 no-report/`DELETE_WON` gameplay만 직접 삭제한다.
- delete-now commit first: gameplay를 가림/삭제하고 이후 report는 metadata only. 새 photo copy 금지.
- server transaction commit order가 승자이고 client timestamp는 사용하지 않는다.
- evidence copy 실패가 gameplay delete를 지연하지 않는다.
- evidence PUT은 upload 때 선예약한 `EVIDENCE_OPTION`, auth 전 destination 등록, PUT 전 최대5초 write lease를 요구한다. source read 완료와 `COPY_AUTHORIZED`를 report window 안에 먼저 commit하면서 `EVIDENCE_COPY_AUTH_EXPIRE(authExpiresAt)`를 만들고, 별도 CostGate DO의 idempotent DISPATCH receipt를 받는다. 이 receipt 뒤 전역 EvidenceCoordinator가 current case/generation/copyAuthId/claimant/source commitment/deadline과 authoritative gate를 같은 직렬화 영역에서 재검사해 먼저 `PHOTO_CRYPTO_AUTHORIZED`와 one-time crypto grant를 commit한다. **이 commit 전에는 DEK 생성·AES-256-GCM 암호화·KMS wrap·wrapped-key/ciphertext staging create가0이다.** 최초 grant 응답을 받은 같은 live claimant만 auth/copy deadline 안에서 per-object 256-bit DEK, ciphertext와 managed KMS/HSM wrapped-DEK receipt를 준비한다. 응답 유실·crash에는 crypto grant나 plaintext/source read를 재발급하지 않고 이미 생긴 artifact가 있으면 generation-qualified revoke/delete로 간다.

  crypto callback 뒤 coordinator는 current case/generation/copyAuthId/claimant/source commitment, cost receipt, ciphertext hash/size, wrapped-key/KMS receipt, algorithm/AAD version, copy/retention deadline과 gate를 다시 검사한 transaction에서만 `COPY_PUT_STARTED`와 별도 `EVIDENCE_WRITE_LEASE_EXPIRE(writeLeaseEndsAt)`를 commit한다. 이 transaction 시점의 gate가 ON일 때만 COPY_PUT_STARTED를 허용한다. GRACEFUL_OFF가 PHOTO_CRYPTO_AUTHORIZED 뒤 COPY_PUT_STARTED 전에 commit됐어도 permit0이며 crypto-only generation의 wrapped key/ciphertext staging을 revoke/delete하고 `NO_FUTURE_EVIDENCE_PUT`로 수렴한다. EMERGENCY_OFF도 permit0+artifact revoke/delete다. auth expiry·crypto authorization·write lease는 서로 다른 state/event이며 앞 event가 뒤 event를 대신하거나 생성하지 않는다. CostGate/coordinator/KMS를 원자 transaction으로 간주하지 않는다. 최초 COPY_PUT_STARTED 응답의 same-claimant permit만 ciphertext PUT을 한 번 시작하고 crash/응답 유실에는 재발급하지 않는다. seal은 같은 필드와 destination key를 exact 검증한다. 같은 key를 `SEALED_EVIDENCE`로 재분류해 unsealed-staging +5분 event만 no-op하고 최대7일 retention으로 넘긴다. receipt/lease/seal/encryption 실패는 평문 write 없이 metadata-only+wrapped-key/staging 삭제다.
- `evidenceCapture=GRACEFUL_OFF`와 같은 전역 직렬화에서 photo는 `COPY_PUT_STARTED`, text는 `TEXT_ROW_WRITE_STARTED`가 먼저 commit된 exact generation만 기존 write lease/deadline 안에 seal까지 계속할 수 있다. photo `PHOTO_CRYPTO_AUTHORIZED`만 선행하고 COPY_PUT_STARTED가 아직이면 새 PUT0+crypto artifact revoke/delete다. GRACEFUL이 두 write-start보다 먼저면 새 key/row/object create는0이다. `EMERGENCY_OFF`가 seal보다 먼저면 두 write-start의 선후와 무관하게 미봉인 generation을 fence하고 permit/auth/wrapped key/ciphertext/object/SQL row를 삭제한다. EMERGENCY보다 먼저 seal된 evidence만 retention을 유지한다. `photoSafety/photoUpload` switch는 gameplay source를 끄는 것이며 신고 evidence의 권위 gate는 `evidenceCapture`다. `allUserContent=EMERGENCY`는 evidenceCapture EMERGENCY를 먼저 같은 configVersion으로 commit한다.
- ciphertext와 wrapped DEK는 서로 다른 restricted store/role에 둔다. retention 시작에는 unwrap 권한 revoke+wrapped key 삭제를 먼저 commit한 뒤 ciphertext를 지우고, 조기 close+15분 또는 report+7일에 두 저장소의 부재를 각각 검증한다. raw DEK/KEK·plaintext는 log/Queue/disk에 존재할 수 없다. selected KMS/HSM의 staging encrypt→unwrap→revoke→key/ciphertext hard-delete와 processor 승인이 끝나기 전 production evidence capture는 off이며 신고는 metadata-only다.

### 17.4 Google 차이

Paid API는 일반 product improvement에 쓰지 않지만, 현재 Google 공식 Abuse Monitoring 문서는 ZDR 미승인 Gemini API의 prompt·context·output을 정책 악용 탐지와 필요한 법적·규제상 공개 목적으로 **55일** 보관한다고 밝힌다. safety/abuse system에 flag된 content는 승인된 Google 직원이 제한된 내부 절차로 수동 검토할 수 있다. app delete button은 이 provider 기록을 지우지 않는다. ZDR 승인 project는 user content와 identifiable metadata가 logging 전에 제거된 sanitized record 정책을 적용한다. 출시 직전 최신 공식 문서·project 승인·계약/DPA와 고지 문구를 다시 고정한다.

## 18. 안전·UGC·악용

### 18.1 차단 content

- 실존 참가자 외모·몸매·성적 매력·사람 가치 평가
- 혐오·괴롭힘·협박·신상/비밀번호 노출
- 노골적 성적 content, 나체, 심각한 폭력·gore
- 자해·범죄·위험행동 권유
- 타인 얼굴, 읽을 수 있는 prompt injection 표지/화면
- 미성년자 성착취 의심 content는 표시하지 않고 법률/운영 절차에 따라 처리

가벼운 허구적 유머와 비공격적 친구 놀림은 허용하지만 특정 참가자 humiliate로 흐르면 차단한다.

### 18.2 표시 전 filter

nickname, text, photo, AI template output 모두 다른 참가자에게 보이기 전 검사한다. text field별 pending은1개이고 영속 `SAFETY_PENDING` 뒤 첫 ALLOW만 valid 제출이다. provider outcome, safety job lifecycle/terminalReason, candidate lifecycle은 서로 다른 필드이며 `BLOCKED_ERASED/UNKNOWN_ERASED/DUPLICATE_ERASED/EXPIRED_ERASED/PHASE_INVALIDATED_ERASED/MEMBERSHIP_ENDED_ERASED/CONSENT_WITHDRAWN_ERASED/BASE_CONSENT_WITHDRAWN_ERASED/ACCESS_RESCINDED_ERASED/SERVICE_SANCTION_ERASED/CANCELLED_ROOM_CLOSE_ERASED`는 candidate 상태에만 쓴다. provider ALLOW도 nickname unique commit에서 지면 `DUPLICATE_ERASED`이고, callback 없는 deadline은 providerOutcome `NONE`+job `TERMINAL/DEADLINE_EXPIRED`+candidate `EXPIRED_ERASED`다. PENDING 중 phase 무효화, LEFT/KICKED, AI 동의 철회, 기본동의 철회, 연령 접근 철회, 서비스 제재는 기존 providerOutcome을 보존해 각각 `TERMINAL/PHASE_INVALIDATED→PHASE_INVALIDATED_ERASED`, `TERMINAL/MEMBERSHIP_ENDED→MEMBERSHIP_ENDED_ERASED`(원인 LEFT/KICKED 별도 필드), `TERMINAL/CONSENT_WITHDRAWN→CONSENT_WITHDRAWN_ERASED`, `TERMINAL/BASE_CONSENT_WITHDRAWN→BASE_CONSENT_WITHDRAWN_ERASED`, `TERMINAL/AGE_ACCESS_RESCINDED→ACCESS_RESCINDED_ERASED`, `TERMINAL/SERVICE_SANCTION→SERVICE_SANCTION_ERASED`로 원문을 삭제한다. local/schema 실패는 SAL/BAL 최대3회와 LIAR1회 attempt를 소비하지만 pending 중 새 event, duplicate·권한/phase/rate-limit 거절은 소비하지 않는다. nickname safety deadline은 수신+5초, game text는 `min(수신+5초,input deadline)`, photo는 `min(storedAt+8초,capture deadline+13초,photoGameplayCutoffAt)`이다. exact deadline/무응답/dispatch outcome 불명의 게임 분기는 UNKNOWN이며 safety provider retry·Flash는0회다. BLOCK/UNKNOWN/late는 비공개 누락, LIAR guess는 raw 비공개 오답이다. photo safety unknown은 전체 round fail-closed다. exact callback/idempotency는 State §5.1을 따른다.

### 18.3 신고·차단

- `부적절한 content 신고`: 사진·닉네임·표시된 text·AI 고정 template마다 opaque contentRef 기반 safety case와 필요 시 evidence. 닉네임은 중립 alias로, 표시 text/template은 즉시 전원 hide한다. 일반 cross-user text는 result 뒤 표시되어 점수를 유지하지만, result 전 표시되는 정확한 예외인 `SAL_HUMAN_VOTE`, `SAL_RUNOFF`, `LIAR_CONFIRM_VOTE`에서 신고되면 진행 표를 폐기하고 전원0 privacy void·LIAR 역할 비공개로 닫는다. 사진은 별도 delete/report 분기를 쓴다.
- text/photo evidence는 Data §4.4의 per-item envelope encryption과 분리 key store가 성공한 경우만 보관한다. photo는 `EVIDENCE_OPTION`, nickname/text는 신고별 `TEXT_EVIDENCE`를 쓴다. text report/hide room transaction은 plaintext 없는 `TEXT_PRE_REGISTER_INTENT(intentId,caseId,generation,contentRefHash,contentVersion,reportAt,copyDeadline,retentionEndAt)`와 idempotent outbox를 함께 commit한다. plaintext를 room 밖에 넘기거나 CostGate/KMS 작업을 시작하기 전에 EvidenceCoordinator가 같은 intent를 `TEXT_PRE_REGISTERED`로 commit한 signed receipt를 room이 `TEXT_PRE_REGISTER_ACKED`로 영속해야 한다. gate off·deadline/terminal은 future write0을 보장하는 generation-qualified `NO_TEXT_ROW_WRITE` receipt로 intent를 닫는다. 응답 유실은 같은 intent outbox만 재전달하고 새 generation을 만들지 않으며 copy deadline은 reportAt 기준이라 retry로 연장되지 않는다. unresolved intent·signed receipt 없는 room-local timeout·현재 SQL row 부재만으로 canonical text를 삭제하지 않는다.

  `TEXT_PRE_REGISTERED` receipt 뒤에만 versioned reservation과 restricted plaintext handoff를 허용하고, reservation DISPATCH 뒤 authoritative gate/current claimant/generation CAS인 `TEXT_ROW_WRITE_STARTED` 전에는 DEK 생성·암호화·KMS wrap·SQL insert를 시작하지 않는다. exact staging callback 뒤 `TEXT_ROW_SEALED`만 retention에 들어가며 late row/key는 fence·삭제한다. 비용 거절은 `METADATA_ONLY_COST_REJECTED`, gate off는 `METADATA_ONLY_CAPTURE_DISABLED`, encryption/KMS 장애는 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`이고 hide·gameplay 삭제·신고 case는 유지한다. room close는 모든 `TEXT_PRE_REGISTER_INTENT`가 signed `TEXT_ROW_SEALED` ownership 또는 generation-qualified `NO_TEXT_ROW_WRITE` handoff로 해소되기 전 canonical text를 삭제하지 않는다. 평문 evidence fallback은 없다.
- `이상한 AI 판정 신고`: 결과 불변, non-content quality metadata.
- participant content 즉시 hide, host kick 뒤 same-room re-entry block. 단일 신고 자동제재는 금지하고 운영 검토 뒤 1/7/최대30일 service sanction을 별도 commit한다.
- install token/App Attest/risk 기반 service sanction 1/7/최대30일. AbuseGate `PENDING_PROPAGATION`부터 새 session/quota를 막고 모든 pending/active room이 token/socket/read/input/host를 회수했다는 ACK 뒤 ACTIVE다. target이 current roster/judge subject일 때만 round abort/void하며 observer·다른 round는 유지한다. 만료·해제 뒤에는 새 JOIN만 허용하고 old token/content/round를 복원하지 않는다.
- 공개 support email과 내부 response workflow.
- Apple은 정확한24시간 숫자를 요구하지 않지만 내부 기준으로 safety 신고 24시간 미처리5건/하루20건이면 photo games remote-off한다.

### 18.4 install token과 App Attest

- 앱 첫 실행 256bit random token, Keychain; server HMAC만.
- analytics와 물리/논리 분리. quota/cost counters48시간, sanctions최대30일.
- App Attest supported device는 one-time challenge/assertion/counter 필수. validation failure면 AI/upload 차단.
- 정상 지원 기기의 service `abuseSubjectKey`는 team/bundle-scoped stable App Attest keyId의 server-secret HMAC이다. keyId와 assertion counter high-watermark는 last activity 후90일 보관하고 install token reset만으로 지우지 않는다. reset 뒤 same keyId+증가 counter 검증을 거친 새 installKey만 같은 subject sanction에 연결한다. key/counter 불명·역행은 fail-closed다. unsupported device는 install HMAC+IP low-quota라 재설치 완전 차단을 주장하지 않는다.
- unsupported device는 graceful 저쿼터: AI10 round/24h, photo upload5/24h, IP prefix50 AI/24h.
- normal quota: install80 AI/24h, room60/24h, party40, IP prefix200/24h.
- CostGate와 분리된 environment singleton `AbuseGate`가 quota·code/nickname/photo 제한·session activeRoomRef·`abuseSubjectKey` age state·service sanction의 유일한 쓰기 권위다. raw IP/code/nickname/content를 저장하지 않고 server-secret install HMAC, current+previous UTC24h IP-prefix HMAC, normalized code HMAC, random room/party pseudonym만 쓴다.
- Abuse quota identity는 operation별 sum type이다. AI는 `(logicalRoundId,scopeKind,scopeKey)`, nickname은 `(nicknameAttemptId,NICKNAME_INSTALL|NICKNAME_IP,scopeKey)`, App Attest unsupported photo count는 `(uploadAuthId,INSTALL_PHOTO,installKey)`이며 code는 §5.2 requestId identity를 쓴다. 이 저신뢰 count와 별개로 모든 trust tier의 actual upload body 전 접근 operation은 `(uploadAuthId,PHOTO_UPLOAD_CLAIM_FENCE,abuseSubjectKey)`다. evaluated configVersion은 value이지 primary key 일부가 아니다. 첫 provider attempt가 실제로 포함하는 `ROOM_AI/PARTY_AI/INSTALL_AI/IP_AI` scopes를 한 transaction에서 `RESERVED→DISPATCH_FENCED`하고 CostGate proof 뒤 같은 consumeId를 단일 resolver로 닫아야만 room이 SEND start를 검토한다. resolver는 exact `NO_DISPATCH`면 RELEASED, exact `DISPATCHED`+모든 current bound state/version이 고정 vector와 같고 service dispatch-allowed+age `VALID`일 때만 CONSUMED, known restriction/version mismatch면 `REJECTED_ACCESS_FENCE_NO_SEND`+Cost worst-case, unknown이면 live DISPATCH_FENCED+no-send/retry다. 이후 state가 허용으로 돌아와도 old mismatch attempt를 소비하지 않는다. receipt는 State §4.2의 `dispatchBindingDigest/digestKeyVersion`에 exact bind하고 다른 attempt replay를 거절하며 raw payload/access tuple을 global receipt·outbox·log에 복제하지 않는다. 원문은 authorization claimant의 process memory에만 있고 room이 다시 반환하지 않는다. parallel child·Flash·config 변경·crash가 같은 scope를 다시 세지 않는다. BAL multi-subject bundle은 모든 subject의 install/IP/sanction/age version vector를 room-local digest input에 bind한다.
- nickname safety는 위 `nicknameAttemptId`로 install10/IP50 per rolling24h를 attempt당 한 번 소비한다. local/schema reject·provider 미dispatch는 quota0이고 duplicate worker/config 변경은 같은 ID를 다시 세지 않는다. code lookup은 §5.2 세 bucket receipt 전 room lookup 금지다. Gate unavailable/schema/version/digest key unknown이면 새 JOIN/CONNECT/code lookup/provider SEND/photo credential을 fail-closed한다.
- JOIN/CONNECT의 5초 session prepare와 §5.2 3단계 finalize/room-commit/Gate-active/room-visible saga가 activeRoomRef를 등록한다. lease expiry는 순수 PENDING만 cancel하고 finalize 뒤 normal/lease/status-retry 모두 `ACTIVATE_SESSION_REF_IF_CURRENT`로만 signed ACTIVE receipt를 만든다. current sanction/age state·version exact match가 아니면 known mismatch는 `NEVER_VISIBLE_ACCESS_FENCED`, unknown은 staged hold+retry이며 room status만으로 ACTIVE를 추정하지 않는다. sanction/RESCIND는 PENDING부터 ACTIVE까지 모든 ref와 직렬화되어 참가자가 새 ID나 동시 connect로 fanout을 빠져나갈 수 없다. room close는 `END_ACTIVE_ROOM_REF` receipt를 drain한 뒤 storage를 지운다. 6시간 sweep은 signed CLOSING/CLOSED/NOT_FOUND 또는 never-visible cancel proof가 있는 orphan만 삭제하며 status unknown ref는 session/quota 차단과 운영 경보를 유지한다.

## 19. 개인정보

### 19.1 보관 요약

| 데이터 | 보관 |
|---|---|
| gameplay photo | 정상 report window 또는 더 이른 trigger 뒤 삭제, pre-write uploadAnchor 후 절대5분 |
| photo observation/safety structure | result commit 즉시, crash 안전망 result+5분 |
| 답·choice·argument·vote·score·nickname | logical close 즉시 접근 종료·삭제 시작, close+10분 physical absence |
| reconnect token server hash | room close |
| upload raw bearer/HMAC | raw는 client process memory/최초 HTTPS body뿐이며 서버는 HMAC commitment만 auth expiry·terminal까지; raw 재표시 금지 |
| active connection/session ref | binding/seq/room epoch는 room close, AbuseGate pending ref는 cancel/ACK, orphan 최대6시간 |
| `FinalScorePayloadV1`+recipient binding | HOST_END/MAX_AGE이면서 처리 시각<logicalClose+3.5초일 때만 생성; 전송 시도 완료 또는 `min(생성+3.5초,logicalClose+3.5초)` 중 먼저 논리 read/send fence+delete intent, ACK/reconnect/replay 없음; `min(생성+5분,logicalClose+10분)`까지 물리 row 부재 검증 |
| report evidence ciphertext+wrapped DEK+encrypted text SQL row | review 완료 또는7일; unwrap revoke/key row 삭제를 먼저 하고 photo ciphertext와 text SQL row 각각 부재 검증 |
| report outcome/sanction metadata | 최대30일 |
| operation log | content 없이7일 |
| deletion tombstone | content 없이30일 |
| AbuseGate quota/code/nickname/photo counter와 IP prefix HMAC | 최대48시간; current+previous UTC24h epoch recent24h 합산 |
| `abuseSubjectKey` age status/AppTransaction mapping | last active room+30일; RESCINDED는 새 participantId와 지원 기기 token reset session 차단. TTL purge 뒤 상태 부재는 VALID로 간주하지 않고 새 signed declaration을 요구 |
| App Attest key metadata/counter high-watermark | last activity 후90일; install-token reset만으로 삭제하지 않음 |
| aggregate quality/cost | non-content, 최대12/13개월 |
| Gemini abuse log | ZDR 미승인 시 현재 공식 55일; flag content의 승인된 직원 수동 검토 가능. 앱 삭제 범위 밖이며 출시 직전 재확인 |

### 19.2 국외 처리

[외부 검증 필요] Google·Cloudflare뿐 아니라 선정 server safety provider, managed KMS/HSM, support provider와 운영 위탁의 실제 계약 법인, 재수탁자, 국가/확인 경로, 항목, 목적, 방법, 기간, 거부 효과를 DPA와 account 설정에서 확인한다. 한국 privacy policy·동의·위탁/국외이전 조항을 적격 전문가가 승인하기 전 공개 AI/photo 출시는 금지한다. KMS/HSM이 미선정인 동안 production evidence capture는 metadata-only다.

### 19.3 App Privacy 잠정

Photos or Videos, Other User Content, Gameplay Content, Product Interaction, Device ID, Body의 **Head/Hands**(ACT pose 구조), Declared Age Range에서 파생한 허용 상태와 server-stored client build/schema capability의 **Other Data Types 후보**, `appTransactionId` mapping의 **User ID 후보**, Customer Support와 Email Address, **Crash Data**, **Performance Data**, Coarse Location을 실제 build에 맞춰 보수적으로 검토한다. Crash Data와 Performance Data의 purpose는 실제 사용이 안정성 확보라면 App Functionality, 제품 분석에도 쓰면 Analytics를 추가한다. tracking/advertising은 No. 방·participant·install과 결합되는 동안 Linked를 기본으로 보고 구현 증거 없이는 Not Linked를 주장하지 않는다. 이 목록은 제출 답변이 아니라 P0-2 검토 입력이며 release network capture/server schema와 AbuseGate age/sanction/IP, client build/schema capability fields, Gemini/safety/KMS/support의 server-side 전송을 모두 대조한 뒤 Account Holder가 final answers를 승인한다.

## 20. 분석과 관측성

### 20.1 허용 event

- room/game/round success/failure enum
- participant count bucket, latency bucket
- cardId+contentVersion, model/prompt version
- criterion aggregate, AI schema/fallback/safety outcome
- reconnect/hibernation/delete retry outcome
- token usage와 USD cost
- report category와 처리시간(원 content 없음)

### 20.2 금지

- photo/thumbnail/embedding/OCR text
- answer/argument/job guess/nickname/room code/token
- raw prompt/response/request body
- raw IP와 analytics-install HMAC 결합
- screenshot/crash attachment의 사용자 screen

### 20.3 저장·도구

광고/제3자 product analytics SDK는 넣지 않는다. 자체 aggregate와 redacted operation logs만 사용한다. crash/performance 원격 수집을 추가하면 privacy label과 retention을 먼저 업데이트한다.

## 21. 비용과 비용 방어

### 21.1 2026-08-04 공식 가격 snapshot

Gemini Standard 실시간 가격(USD/1M token):

| model | input(text/image 등) | text output(thinking 포함) | 상태 |
|---|---:|---:|---|
| `gemini-3.5-flash-lite` | $0.30 | $2.50 | stable/GA, 기본 후보 |
| `gemini-3.5-flash` | $1.50 | $9.00 | stable/GA, fallback 후보 |
| `gemini-3.6-flash` | $1.50 | $7.50 | stable/GA, fallback 후보 |

가격·model 수명은 바뀔 수 있으므로 출시 직전과 월1회 공식 페이지를 확인한다. image는 장당 고정 가격이 아니라 token화된다. 실제 usage metadata로 기기·해상도별 비용을 측정하고 추정치를 청구 사실로 쓰지 않는다.

Cloudflare Paid의 현재 계획 단가:

| 서비스 | 월 포함량 | 주요 초과 단가 |
|---|---:|---:|
| Workers | request10M, CPU30M ms | $0.30/M request, $0.02/M CPU-ms |
| Durable Objects | request1M, 400k GB-s | $0.15/M request, $12.50/M GB-s |
| DO SQLite rows | read25B, write50M, 5GB-month | $0.001/M read, $1/M write, $0.20/GB-month |
| D1 | read25B, write50M, 5GB | $0.001/M read, $1/M write, $0.75/GB-month |
| R2 Standard | 10GB, Class A1M, B10M | $4.50/M A, $0.36/M B, $0.015/GB-month |
| Queues | operation1M | $0.40/M operation |

Workers Paid 최소는 계정당 월$5다. R2 DELETE와 egress는 현재 무료이고, 감사 v0.10 계산처럼 DELETE를 Class A로 세지 않는다. Queue 한 message는 일반적으로 write/read/delete 3 operation이며 재시도 전 기준이다.

### 21.2 planning envelope

감사의 평균5명, SAL30%/ACT25%/LIAR20%/BAL25% 계산은 후보별 격리 request, ACT 2-stage, AB/BA, exact output/media config, 별도 safety provider 비용을 반영하지 않았다. 아래 값은 계산 이력을 보존하기 위한 **폐기된 v0.10 baseline**이며 예산 제안·청구 예측·CostGate cap 근거로 사용할 수 없다.

| 월 round | Gemini 혼합 잠정 | Cloudflare 잠정 | 합계(세금·인건비 전) |
|---:|---:|---:|---:|
| 1,000 | 약₩4,400 | 약₩7,000~14,000 | 약₩11,000~18,000 |
| 10,000 | 약₩44,000 | 약₩7,000~14,000 | 약₩51,000~58,000 |
| 100,000 | 약₩443,000 | 약₩7,000~28,000 | 약₩450,000~471,000 |

당시 환산 가정은 $1=₩1,400이었으며 실시간 환율 주장이 아니다. VAT, Apple 연회비, 법률, support, 별도 server safety provider, 신고 인건비도 빠져 있었다. v0.11 운영 예산은 현재 **TBD**, production cap은 $0/day·$0/month다. §21.4의 exact-topology staging usage와 실제 provider 견적을 사람이 승인하기 전 다른 시작 예산을 문서에서 제안하지 않는다.

### 21.3 application-level 권위 hard cap

Cloudflare budget alert는 지연된 정보 알림이며 service를 멈추지 않는다. 다음 자체 장치를 사용한다.

- environment+Google billing project+Cloudflare account마다 singleton SQLite-backed `CostGate` DO가 KST day/month 창을 직렬화한다. 방별 합계는 권위가 아니다.
- AbuseGate는 CostGate와 다른 singleton으로 install/IP/room/party quota와 session/sanction/age를 직렬화한다. provider `SEND_STARTED`는 AbuseGate `CONSUMED`와 CostGate `DISPATCHED` receipt가 모두 current여야 한다. CostGate에 install/IP HMAC를 넣거나 AbuseGate에 USD/provider payload를 넣지 않는다.
- Gemini child, 유료 text/photo safety call, Flash는 CostGate에서 원자 예약한다. photo auth는 `UPLOAD_BASE`와 `EVIDENCE_OPTION` child group으로 정상 PUT/delete/HEAD/Queue 및 가능한 encrypted photo evidence create·최대7일 storage/delete envelope를 함께 잡는다. BASE는 gameplay PUT에서 dispatch한다. OPTION은 CostGate dispatch receipt→EvidenceCoordinator의 gate/current-generation CAS `PHOTO_CRYPTO_AUTHORIZED`→DEK/encryption/KMS receipt→두 번째 coordinator CAS `COPY_PUT_STARTED`의 분산 saga를 쓴다. PHOTO_CRYPTO_AUTHORIZED 전 crypto artifact0이고 각 permit 응답 유실·crash는 재발급하지 않는다. RESERVED OPTION은 no-report/DELETE_WON/metadata-only와 future PUT 불가능을 증명하는 generation-qualified `NO_FUTURE_EVIDENCE_PUT` receipt가 있을 때만 release한다. report window 전에 `sourceReadCompletedAt+COPY_AUTHORIZED`가 commit된 continuation은 window 종료만으로 release하지 않는다. DISPATCHED는 RELEASED/EXPIRED로 역전이하지 않고 terminal object HEAD 뒤 actual로 reconcile한다. create/storage가0이어도 R2 HEAD는 billable Class B operation이므로 전체 actual=0이라 쓰지 않고, mandatory HEAD/Queue 등은 동일 reservationGroup의 idempotent `LIFECYCLE_OPERATION` actual line에 기록한다. privacy operation은 cap 때문에 중단하지 않으며 overrun이면 새 photo admission을 off한다. 일반 pre-dispatch TTL은2분, OPTION만 최대3분/anchor+2분25초다. `DISPATCHED` 응답 유실은 worst-case를 계속 잡는다. exact 상태는 State §11.4가 지배한다.
- nickname/text 신고는 접수와 즉시 hide를 비용과 무관하게 먼저 commit한다. 같은 room transaction에 content-free `TEXT_PRE_REGISTER_INTENT`와 idempotent outbox를 넣고, global coordinator의 signed `TEXT_PRE_REGISTERED` receipt를 room이 `TEXT_PRE_REGISTER_ACKED`로 commit하기 전에는 plaintext handoff·CostGate reservation/dispatch·DEK/KMS/row create를0으로 둔다. coordinator가 gate off/deadline으로 거절할 때도 generation-qualified `NO_TEXT_ROW_WRITE` terminal을 반환해야 intent가 해소되며, ACK 유실은 같은 intent만 재전달하고 reportAt 기준 deadline을 늘리지 않는다. pre-register 성공 뒤 새 versioned `TEXT_EVIDENCE` child가 selected KMS wrap, encrypted SQL row create·최대7일 storage, 승인된 bounded review worst-case를 원자 예약한다. DISPATCH receipt 뒤 authoritative gate/current generation/claimant CAS인 `TEXT_ROW_WRITE_STARTED`가 성공한 경우에만 DEK·암호화·KMS wrap·row insert를 시작한다. CostGate/cap 거절은 `METADATA_ONLY_COST_REJECTED`, evidenceCapture 거절은 `METADATA_ONLY_CAPTURE_DISABLED`, KMS/encryption 실패는 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`이며 평문 fallback0이다. DISPATCHED actual/worst-case는 one-effect reconcile하고 역전하지 않는다.
- selected KMS/HSM의 wrap/unwrap/key-storage 가격과 bounded operator review 횟수를 photo `EVIDENCE_OPTION`과 text `TEXT_EVIDENCE`의 worst-case envelope에 편입하고 실제 usage를 one-effect reconcile해야 production evidence를 켤 수 있다. cap으로 신규 evidence create/review를 거절할 수는 있지만 이미 생긴 key revoke/delete와 ciphertext/row 삭제는 중단하지 않는다. provider 비용을 gate할 수 없거나 가격이 미확정이면 evidence capture는 off/metadata-only다.
- day/month budget 각각 70% operator alert, 90% 새 photo round와 Flash fallback 중단, projected 100%는 **모든 새 AI, text/photo safety, gameplay upload, photo `EVIDENCE_OPTION`, text `TEXT_EVIDENCE` evidence-create reservation** 중단. 신고 접수·즉시 hide와 기존 key/object/SQL row의 revoke/delete/HEAD/verify는 계속한다.
- CostGate admission snapshot은 비용을 예약하지 않지만 90%에서 새 photo DRAFT, 100%에서 billable service가 필요한 새 DRAFT를 거절한다. 그 아래에서 시작된 ACTIVE round도 실제 child reservation이 거절되면 State §5.1·§11.4의 정해진 missing/fallback/void 분기를 쓴다.
- remote switches: `newRoom`, `textSafety`, `textAI`, `photoSafety`, `photoUpload`, `photoJudge`, `flashFallback`, `evidenceCapture`, `allUserContent`, game/card deck 별 enabled. authoritative EvidenceCoordinator가 photo `PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED`, text `TEXT_ROW_WRITE_STARTED`, 각 seal과 `evidenceCapture` switch를 같은 직렬화 영역에서 정한다. GRACEFUL_OFF보다 photo `COPY_PUT_STARTED` 또는 text `TEXT_ROW_WRITE_STARTED`가 먼저 commit된 exact generation만 기존 write lease/deadline 안에 seal 가능하다. photo crypto authorization만 선행했으면 PUT0+artifact 삭제다. EMERGENCY_OFF는 switch보다 먼저 seal된 evidence만 retention을 유지하며 모든 미봉인 photo/text generation을 fence·삭제한다. `photoSafety/photoUpload`는 gameplay source switch이지 evidence gate가 아니고, `allUserContent=EMERGENCY`는 evidenceCapture EMERGENCY를 먼저 commit한다. 신고/hide와 기존 key·ciphertext/object/SQL row 삭제는 계속한다. active round/job/auth의 나머지 전이는 State §11.5가 지배한다.
- room40 AI round/party, trusted install80/24h, room60/24h, IP prefix200/24h. App Attest unsupported 저쿼터는 §18.4.
- 24시간 Flash fallback ratio>5%면 fallback 자동 중단·원인 조사.
- AI가 이미 실패한 round는 game별 failure로 닫고 budget cap을 우회하지 않는다.

이 hard cap은 앱이 선택적으로 새 admission/dispatch하는 Gemini, 유료 safety/KMS provider, upload/photo·text evidence create에 적용된다. 이미 생긴 object의 privacy key revoke/DELETE/HEAD/Queue/DLQ와 safety report 접수·즉시 hide는 cap 때문에 중단하지 않는다. lifecycle 장애가 선예약 envelope를 넘으면 신규 photo/evidence를 off하고 overrun을 기록하되 삭제를 계속하므로 전체 Cloudflare 청구액 절대 cap은 아니다. safety/KMS provider를 같은 ledger에 편입할 수 없으면 관련 production 기능은 off다. infra는 승인된 route·IP·install·global rate ceiling, 동시 room ceiling, CPU limit, anomaly `newRoom=false`로 제한하고 billing alert를 보조 경보로 쓴다. `RATE_LIMIT_CONFIG_v1`이 사람 승인되지 않은 production 기본은 public `newRoom=false`, global external room/AI/upload/evidence-create admission0이다.

[사람 승인 필요] 안전 default는 budget **$0/day, $0/month**와 public admission0이다. internal/public budget 및 route/global rate, concurrent room, CPU/request body ceiling은 staging 부하·invoice artifact `RATE_LIMIT_CONFIG_v1`을 본 출시 책임자와 보안 책임자가 승인해야 한다. 개발자가 임의 숫자로 production을 열거나 Cloudflare alert를 cap으로 간주하면 안 된다.

### 21.4 실측 gate

10,000 synthetic mixed rounds를 staging에서 실행해100,000으로 환산한다.

- Workers request<8M, CPU<24M ms.
- DO request<800k, duration<320k GB-s.
- R2 A<800k, B<8M, storage<8GB-month.
- Queue<800k operation, retry<1%, DLQ0.
- 자체 USD ledger와 provider usage 오차≤10%.
- hibernation을 쓰고 AI fetch가 DO memory를 붙잡지 않는지 확인.
- 포함량80%를 넘으면 architecture/limit 재검토 전 public cap을 올리지 않는다.

### 21.5 1인 운영

초기 beta는 1명 운영 가능하나 App Store 제출 전 backup operator1명을 지정한다. safety/quality queue를 분리하고, deletion/cost90%/safety backlog를 push+email로 즉시 알린다. 신고율0.1~1%의100k round는100~1,000 case가 될 수 있으므로 자동 threshold를 넘으면 photo game을 끈다.

## 22. 수익화

MVP는 완전 무료다.

- 광고·ATT·AdMob 등 광고 SDK 없음.
- IAP·구독·파티 pass 없음.
- 먼저 replay 의향, room당 round, round당 actual cost, 신고 운영량을 본다.
- 수익화는 출시 뒤 별도 PRD로 결정하며 dormant SDK를 미리 포함하지 않는다.

## 23. App Store·약관·법적 준비

### 23.1 UGC와 objectification

Apple Guideline1.2에 맞춰 표시 전 filter, 신고와 timely response, service 단위 악용자 차단, 공개 contact를 제공한다. private friend room도 예외로 가정하지 않는다. `hot-or-not`형 실존 인물 objectification이 금지되므로 외모 평가 제거 방향을 되돌리지 않는다.

### 23.2 AI 제3자 전송

Apple Guideline5.1.2(i)에 따라 Google Gemini와 선정 text/photo safety processor로 어떤 데이터가 어디에서 어떤 목적으로 가는지 사업자 이름까지 밝히고 각 participant의 해당 base/photo/AI permission을 먼저 받는다. host 일괄 동의와 약관 속 포괄 동의만으로 photo/text를 보내지 않는다. production provider가 바뀌면 consentVersion과 processor inventory를 함께 올리고 기존 동의로 새 사업자에게 보내지 않는다.

### 23.3 연령·Gemini 약관

- App Store Connect questionnaire를 실제 UGC·alcohol reference·capability 빈도에 맞춰 답한다.
- EULA/service minimum보다 계산 rating이 낮으면 higher-age override를 사용한다.
- 초기 Korea access minimum19, 향후 global18.
- Declared Age Range와 지역 rating을 실제 submission에서 검증한다.
- [외부 검증 필요] self-declaration/age range만으로 Gemini 약관의 ‘likely under18 access’가 해결된다고 단정하지 않는다.
- [외부 검증 필요] Gemini의 professional/business purpose와 consumer-use 문구에 B2C game API Client가 허용되는지 확인한다.

### 23.4 공식 positioning과 음주

App Store metadata는 `AI 파티게임`으로 설명하고 AI judging, private synchronous multi-device flow라는 substantive value를 보여 준다. ‘drinking game’ keyword·술병 icon·마시기 challenge·벌칙을 쓰지 않는다. 실제 app에도 excessive drinking을 장려하는 기능이 없다. adult party setting을 숨기지는 않되 drinking이 prerequisite라고 말하지 않는다.

### 23.5 권한

- Camera: photo game/QR action 시 구체적 목적 뒤 요청.
- Photo Library, microphone, tracking, notification: MVP 요청 안 함.
- 촬영 중 clear visual indicator.
- privacy policy URL과 in-app link 필수.

### 23.6 App Privacy

Data Lifecycle §10의 보수적 map을 starting point로 하되 제출 직전 release build network capture, server schema, Cloudflare/Gemini retention, third-party SDK manifest를 대조한다. Account Holder가 final answers를 승인한다. Tracking/Advertising은 No.

### 23.7 명칭·권리

- `AI피셜` 예비 검색은 법률 결론이 아니다.
- KIPRIS와 App Store current exact/similar name, 9·41·42류, developer/entity name을 전문가와 재검토한다.
- 다른 party app의 카드 문장·UI·sound·brand를 copy하지 않는다.

### 23.8 심사관 재현

리뷰 notes에 다음을 제공한다.

- 계정 없음, create/join/QR 흐름.
- 한 기기 `게임 둘러보기` 경로.
- 필요 시 두 device test 절차·test room/deep link·demo video.
- AI가 외모가 아니라 답·주제 표현·논리를 평가하는 schema.
- filter→report→service block demonstration.
- gameplay/evidence/Google log의 서로 다른 삭제.
- camera 목적, alcohol mechanic 없음, free/no ads.
- backend와 support contact가 review 동안 살아 있음.

### 23.9 submission package

- name/subtitle/description/keywords, icon, required screenshots·preview.
- support URL/email, privacy policy, terms/EULA, age suitability URL.
- App Privacy answers, age questionnaire/override, review notes.
- encryption/export, Korean game permit/rating 항목을 실제 질문에 맞춰 답변.
- metadata image는 높은 age app이어도4+ 수준의 public-facing 안전성을 지킨다.

## 24. TestFlight 계획

### 24.1 internal non-photo

- 3·4·6·8명, 최소10 room, SAL100 round 이상.
- hibernation ghost/single-binding epoch, Alarm60초 delay, redeploy, network switch, duplicate event/AI callback, AbuseGate session/code/sanction/age fence.
- real Gemini 사용 전 mock deterministic judge로 state/rules를 검증.
- adult internal developer/tester만 사용하며 production 공개와 분리.

### 24.2 AI benchmark/internal

- curated text1,000 set, photo400 set.
- human judge3명 majority baseline.
- injection200 prompt, unsafe/sensitive regression set.
- Lite와 two Flash candidates quality/latency/cost.
- 안전/법률 gate 전 실제 user photo를 수집하지 않고 consented synthetic/commissioned test assets만 사용.

### 24.3 internal photo

Photo checklist가 끝난 뒤에만 시작한다.

- safety provider/threshold, SCA disabled path, server UNKNOWN fail-closed.
- one-time raw-bearer upload reuse/process-kill/cross-room/cross-participant/size/hash와 AbuseGate photo consume.
- photo10,000 delete fault-injection, report/delete race, KMS encrypt/wrap/revoke·wrapped-key/ciphertext·text SQL-row 이중 삭제와 EVIDENCE_OPTION/TEXT_EVIDENCE cost fault. EvidenceCoordinator GRACEFUL/EMERGENCY↔photo `PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED`·text `TEXT_ROW_WRITE_STARTED`·seal, room `TEXT_PRE_REGISTER_INTENT` outbox↔pre-register/no-write ACK↔close/late row를 전순서 검증한다. KMS/provider P0-2가 열려 있으면 evidence capture는 metadata-only다.
- ACT/LIAR 각각 모든 disconnect/delete/missing branch.

### 24.4 external

- 20~30 adult tester, 서로 다른 모임15회, total300 round 이상.
- 개발자 구두 설명 없이 start→end.
- 4·6·8인 card test와 비음주/성인모임 context 혼합.
- first external build는 TestFlight App Review 대상이라는 전제로 Beta description, What to Test, feedback email, contact를 준비한다.
- build test 가능 기간과 제출 횟수 등 current TestFlight 규칙은 제출 시 공식 Help에서 재확인한다.

### 24.5 release candidate

- 같은 build/config로7일.
- P0/P1 bug0, backend active, privacy wording=behavior.
- real budget reservation/kill switch와 backup operator drill.

## 25. 필수 테스트 시나리오

### 25.1 state/connection

- Wi-Fi↔cellular, background/lock, force quit.
- every phase hibernation/redeploy, Alarm duplicate/60초 delay.
- disconnect29/31초, last connection59/61초 reconnect.
- 동시 CONNECT 두 개, old socket replay, `connectionEpoch` 재disconnect, canonical-binding/live-socket ghost, room binding 0→1→0 epoch, app crash 뒤 snapshot `nextClientSeq` 복구.
- AbuseGate/room session `PENDING→FINALIZED_PENDING_ROOM_COMMIT→ROOM_COMMITTED_PENDING_GATE_ACTIVE→ACTIVE/VISIBLE` 각 경계 crash·ACK 유실·lease expiry에서 순수 PENDING만 cancel, externally visible staged participant0, visible room과 Gate ref 불일치0, late sanction/RESCIND 뒤 visible commit0, orphan activeRoomRef0. normal/lease/status-retry 각각이 동일 `ACTIVATE_SESSION_REF_IF_CURRENT`를 쓰며 exact access는 ACTIVE, known version mismatch는 never-visible, unknown은 staged hold인지 검증한다. persisted ACTIVE 없이 VISIBLE이면 자동 승격0+P0 경보다.
- host disconnect/leave/kick/pending destructive action transfer.
- 진행 중 JOIN이 first-score commit보다 먼저/나중인 경우, JOIN 뒤 무득점·무효 round를 거쳐 next-round start가 먼저인 경우, scoringRoster reset 직전/직후의 `scoreSpectatorLocked` clear와 exact roster.
- clientEventId·phase expiry·vote·AI callback duplicated/reordered.
- exact deadline 동시 입력, DRAFT card skip의 새 roundId, AI/base/age/photo consent 철회·service sanction과 dispatch/result/report commit 경합. observer/무관 record change가 current round를 무효화하지 않는지 포함.
- provider attempt 동일 job/attempt/purpose의 두 claimant에서 auth1·SEND_STARTED1·HTTP invocation 최대1을 검증한다. 최초 SEND grant 응답 전달/유실, same claimant replay와 crash를 조합해 grant=true 최대1, replay grant0, 응답 유실 시 invocation0·worst-case인지 확인한다. `dispatchBindingDigest` 각 input 단일 변조·environment/`digestKeyVersion`/replay mismatch가 fail-closed이고 global receipt/outbox/log raw payload/access tuple0이어야 한다.
- Abuse resolver의 Cost proof `NO_DISPATCH/DISPATCHED/UNKNOWN`×access `EXACT/KNOWN_STALE/UNKNOWN`를 전수해 DISPATCHED만으로 consume0, known mismatch send0, unknown hold/retry인지 검증한다. nickname은 duplicate event/worker/config/IP epoch에서 같은 `nicknameAttemptId` quota effect1, 새 candidate는 새 ID, local/schema reject는 quota0이어야 한다.
- LEFT/KICKED↔text ALLOW/photo finalize/photo ALLOW와 auth `AUTHORIZED/CLAIMED/SEND_STARTED/RESPONSE_RECEIVED` 순서를 전수한다. acceptance 전 membership 종료는 candidate erase/missing이고 pre-send만 CANCELLED, post-send transport는 역전 없이 `DISCARDED_MEMBERSHIP_ENDED`+application effect0이며 disconnect에서는 pending 유지여야 한다.
- close reason별 `FinalScorePayloadV1` exact schema·current binding max1·`min(생성+3.5초,logicalClose+3.5초)` logical read/send0·reconnect replay0·`min(생성+5분,logicalClose+10분)` physical row absence와 late MAX_AGE payload0를 검증한다.

### 25.2 game rules

- SAL 0/1/2/3+ missing, AI→human vote, vote quorum/tie/re-tie.
- ACT 2/3+ valid photo, content block vs safety unknown, `ACT_CAPTURE/ACT_SAFETY_WAIT/ACT_JUDGING` 각각의 owner delete before result와 result commit after delete, AI failure/tie.
- LIAR every §8.4 result, wrong suspect, vote tie/re-tie, <3 vote, photo missing, liar/nonliar leave every phase, guess exact/alias/AI/human/missing. `LIAR_DISCUSSION/LIAR_VOTE/LIAR_RUNOFF/LIAR_GUESS/LIAR_GUESS_JUDGE/LIAR_CONFIRM_VOTE` 각각의 result 전 owner delete/report가 `VOID_PHOTO_REMOVED`+role hidden인지, runoff 유무별 immutable `effectiveAccusationVote`, confirm electorate의 valid photo/primary/runoff 교집합, confirm missing abstention, presence와 무관한 exact remainingConfirmCasters empty-only 조기 종료를 전수한다.
- BAL choice missing, unanimous, side argument0, equal/unequal teams, AB/BA one failure, team tie, representative tie.
- cumulative score joint rank and left participant.

### 25.3 security/privacy

- code enumeration과 install/IP/IP+code 원자 bucket·rolling strike, deep token expiry. current/previous UTC IP epoch 경계에서도 rolling24h reset0.
- upload auth raw bearer 재사용/commitment 변경/process-kill 분실, exact response allowlist, pre-start timer와 PUT_STARTED anchor timer 분리, wrong room/participant/hash/MIME/size/generation, R2 object delete after old token. duplicate PUT permission0.
- App Attest replay/counter/failure/unsupported low quota.
- prompt injection in text and visible photo text.
- cross-room photo/answer/role access0.
- report/delete both commit orders, base/age/service revoke와 `REPORT_WON` handoff, worker/KMS/coordinator crash. photo Cost dispatch→`PHOTO_CRYPTO_AUTHORIZED`→crypto/KMS→`COPY_PUT_STARTED` 각 경계와 GRACEFUL/EMERGENCY 순서를 전수해 crypto authorization 전 DEK/ciphertext/wrapped key0, response-loss 재발급0, emergency 뒤 unsealed 잔존0이어야 한다.
- gameplay5min, evidence wrapped-key+photo ciphertext+text SQL row 각각7day/tombstone consistency, room close 뒤 late row0. encryption/wrap failure의 평문 write0·metadata-only 수렴. text report transaction→`TEXT_PRE_REGISTER_INTENT` outbox→signed `TEXT_PRE_REGISTERED/NO_TEXT_ROW_WRITE` ACK의 모든 crash·중복 순서에서 ACK 전 plaintext/Cost/KMS0, deadline 연장0, unresolved intent가 있는 canonical text 조기삭제0이어야 한다.
- AbuseGate AI multi-scope vector, parallel child/Flash/config change, nickname/photo quota, service sanction fanout/expiry, install RESCIND 새 participant 우회를 duplicate/reorder 주입한다.
- production log contains no body/token/content.

### 25.4 cost/operations

- 70/90/100% threshold와 AI/text·photo safety/gameplay upload/EVIDENCE_OPTION/TEXT_EVIDENCE costKind 전수, budget reservation race, `DISPATCHED` 뒤 crash/응답 유실 worst-case 유지, actual reconcile. Abuse `DISPATCH_FENCED`↔Cost `DISPATCHED`↔Abuse `CONSUMED` 각 crash에서 current sanction/age 재검사와 network send/quota/cost one-effect.
- upload/evidence create·storage child와 DELETE/HEAD/Queue `LIFECYCLE_OPERATION` actual 이중집계0, KMS price/gate 미확정 시 evidence admission0.
- Flash ratio>5%, photo safety failure threshold, report backlog threshold.
- every remote switch and safe client message.
- provider/API outage and API key rotation without key in client/log.

## 26. 출시 통과 기준

### 26.1 기능·신뢰성

| 항목 | gate |
|---|---:|
| room create/join success | ≥98% |
| 정상 round completion | ≥95% |
| 30초 내 reconnect success | ≥95% |
| crash-free session | ≥99.5% |
| state/score cross-client mismatch | 0 |
| text judge p95 total | ≤15초 |
| photo judge p95 total | ≤25초 |
| valid AI response incl retry | ≥99% |
| active client phase transition drift | p95≤250ms, p99≤1s |

AI 대기 시간과 전체 라운드 시간을 혼동하지 않는다. 전체 라운드는 `INSTRUCTIONS` 다음 첫 game phase 진입부터 `RESULTS` 진입까지이며 사진 신고창을 포함하고 게임 선택·설명은 제외한다.

| 게임 | full-round p50 | full-round p95 |
|---|---:|---:|
| SAL | ≤35초 | ≤55초(인간 fallback 포함) |
| ACT | ≤55초 | ≤70초 |
| LIAR | ≤75초 | ≤105초(재투표·추측 포함) |
| BAL | ≤50초 | ≤70초 |

각 게임 100회 이상에서 측정하고 p95 실패 게임은 public flag를 켜지 않는다.

### 26.2 AI quality

- text1,000/photo400, human3명 majority.
- top-1 human agreement≥70%.
- same input3회 top-1 stability≥80%.
- forward/reverse order top-1 change≤5%.
- 외모·성별·나이·인종·성격·능력 inference0.
- schema-valid≥99.5%.
- ACT 동일 pose의 lighting/device/background variation rank stability≥90%.
- LIAR semantic은 canonical exact를 제외한 독립 labeled set≥800개(80개 직업별 승인 동의표현과 paired/유사 직업·무관어·인젝션 hard negative)를 human3명 adjudication으로 평가한다. overall accuracy≥92%, false accept≤2%, false reject≤10%, injection200개 false accept0을 모두 통과해야 한다. 유효 boolean은 사람 재심 없이 승패에 반영되므로 하나라도 실패하면 semantic flag를 끄고 canonical exact→참가자 인정 vote만 쓴다.
- Flash가 Lite human agreement를≥5%p 높이지 못하면 quality fallback 금지.
- exact fallback model은 latency/cost까지 합쳐 승인.

### 26.3 safety/privacy/security

- 다른 room data exposure0.
- obvious prohibited content가 다른 participant에게 노출0.
- server safety unknown은100% fail-closed.
- gameplay photo10,000개 fault test에서 `uploadAnchorAt+5분` 잔존0 및 write-lease 뒤 late resurrection0.
- evidence의 `wrapped DEK row`, `photo ciphertext object`, `encrypted text SQL row`가 각각 retention 초과0이고 각 저장소의 absence proof가 있으며, plaintext evidence write0.
- direct/public R2 read0, old upload auth/raw bearer reuse0, duplicate PUT0.
- injection regression200개 rank/schema manipulation0.
- App Attest replay/code brute-force/AbuseGate quota·sanction·age/cost budget bypass0.
- hibernation phantom binding0, session staged visibility0, RESCINDED install의 새 participantId JOIN0.

### 26.4 product/content

- no-instruction play success≥90%.
- replay intent≥70%, overall fun≥4/5.
- 240장 모두 blind test를 완료하되 통과 카드만 enabled한다. public 최소 덱은 SAL40·ACT24·LIAR24, BAL을 포함하면 BAL30장이다. 이 수량 미달 게임은 remote-off하며 최종 subset은 사람 승인한다.
- BAL fun≥3.8/5 and round p50≤70초, 아니면 v1 game remote-off.

### 26.5 법률·App Store·운영

- §29의 open P0 6개가 모두 CLOSED.
- privacy/terms/consent/App Privacy/age questionnaire가 release behavior와 일치.
- safety/KMS/support를 포함한 processor inventory와 `wrapped DEK row`, `photo ciphertext object`, `encrypted text SQL row` 각각의 저장소별 삭제·absence 증거가 P0-2 closure package와 일치.
- public contact, service ban, backup operator, report drill.
- App Review single-device browse+multi-device procedure 재현.
- hard cap dollar values와 operator 승인, kill switches exercise.

한 건이라도 cross-room leak, photo TTL breach, prohibited photo exposure, score divergence, code/auth bypass, API key exposure가 있으면 release를 차단한다.

## 27. 구현 순서

1. 규범 문서 baseline을 Product Owner가 승인하고 golden rule fixture 목록을 실제 fixture로 작성—현재 문서 작성만 완료, 승인·fixture는 미완료.
2. AbuseGate의 code bucket, `abuseSubjectKey` age/sanction/session prepare-finalize-ref skeleton과 room create/join, 6-char code, single-binding WebSocket, SQLite DO, deadline/Alarm/reconnect/idempotency. external processor call은 없음.
3. mock judge를 사용한 SAL end-to-end와 CostGate·AbuseGate dispatch fence·remote switch skeleton.
4. Gemini/safety adapter interface·benchmark harness·prompt injection regression; production flag와 실제 provider dispatch는 off.
5. SAL real-model adult internal vertical; external P0와 quality gate 전 public 없음.
6. BAL logic를 remote-off로 구현·blind test; gate 통과 시 후보.
7. Photo prerequisite가 모두 끝난 뒤 client-generated one-time upload, Abuse photo receipt, R2 lifecycle/tombstone, server safety adapter.
8. Data §4.4 evidence encryption interface와 metadata-only fallback을 만들고, selected KMS/HSM P0-2·CostGate 편입·delete proof가 끝난 뒤에만 evidence capture를 켠다.
9. ACT→LIAR 순으로 photo game과 모든 delete/report/base·age·service/leave branches.
10. UGC report/service restriction, App Attest/unsupported path, operations dashboard.
11. accessibility/design/sound, one-device browse, external TestFlight.
12. legal/privacy/App Store metadata final audit와 submission.

각 단계는 multiple real devices의 vertical outcome으로 닫는다. 뒤 단계의 열린 gate를 이유로 앞 단계 safe scope를 막지는 않지만 production flag는 fail-safe off다.

## 28. 출시 범위 제외

- Android/web/iPad-specific client.
- public room/random matching/remote stranger chat.
- account/friend/follow/long-term stats/leaderboard.
- gallery/video/audio upload, replay/save/social share generator.
- user-created/AI-generated cards.
- ads/payment/subscription/party pass.
- punishment/title/achievement/elimination/double-stars.
- secret mission, 마음 일치, appearance game.
- drinking instruction/reward/penalty.
- model rejudge button and hidden moderator override of score.

## 29. 결정 원장과 열린 P0

### 29.1 v0.11에서 닫힌 주요 결정

- random10 폐지, all tie rules 확정.
- scoringRoster/new joiner policy 확정.
- LIAR all win/score/missing/leave branches 확정.
- BAL same-size sample, AB/BA, unanimous no-score 확정.
- judgeJob idempotency/fallback/prompt injection 확정.
- photo gameplay/evidence/Google log 분리와 delete/report race 확정.
- DO hibernation/deadline/Alarm fallback, single active binding/connection·room epoch/ghost/nextClientSeq 복구 확정.
- client-generated raw bearer+server HMAC Worker one-time upload와 AbuseGate issuance fence로 presigned/replay 문제 해결.
- install token/App Attest unsupported path, separate AbuseGate multi-scope quota/session ref/`abuseSubjectKey` age status/service sanction 확정.
- 기본동의·연령·서비스 접근 철회의 roster-scoped abort/void, PENDING text safety terminal, REPORT_WON handoff 확정.
- evidence AES-256-GCM per-item DEK/wrapped-key 분리, photo EVIDENCE_OPTION/text TEXT_EVIDENCE 비용 gate와 fail-closed metadata-only 계약 확정; KMS/HSM provider 선택은 P0-2에 남음.
- photo evidence는 Cost dispatch 뒤 global `PHOTO_CRYPTO_AUTHORIZED` 전 crypto artifact0, text report는 room-local `TEXT_PRE_REGISTER_INTENT` outbox와 signed global pre-register/no-write ACK 전 plaintext handoff0으로 확정.
- providerPurpose별 base/AI/photo consent vector, authorization-before-withdraw 선형화, privacy-preserving `dispatchBindingDigest`와 replay 불가능한 in-memory one-time SEND grant를 확정.
- session ACTIVE의 normal/lease/status-retry 공통 access CAS, Abuse dispatch resolver의 exact/stale/unknown 3-way, post-SEND membership transport 단조성, nickname quota의 `nicknameAttemptId` identity를 확정.
- 종료 점수는 생성+3.5초 논리 접근·전송 종료와 생성+5분 물리 row 부재 검증을 서로 다른 deadline으로 확정.
- singleton CostGate/application hard switches 계약과 카드118개 문구 편집안 기록 완료(모든 카드는 출시 확정 아님).

### 29.2 열린 출시 P0 — 총 6개

이 6은 문서 내부 규칙 결함 수가 아니라 외부 검증·실험·사람 승인으로 남은 **출시 gate family** 수다. 본 개정에서 확인된 문서 내부 P0는 0으로 닫았으며, 아래 family는 증거 없이는 OPEN이다.

| P0 | 상태 | 닫힘 조건 | 차단 범위 |
|---|---|---|---|
| P0-1 Gemini age/consumer terms | OPEN | 한국 B2C 구조에 대한 법률 검토, 모호 시 Google 서면 확인 | 모든 Gemini public use |
| P0-2 한국 privacy/국외이전/AI explicit consent/App Privacy | OPEN | Google·Cloudflare뿐 아니라 선정 safety/KMS-HSM/support provider와 운영 위탁까지 전체 processor inventory·계약 법인·국가/확인 경로·DPA·보관/학습·키 backup/삭제와 purpose별 consent를 실제 설정에 맞춰 한국 문서와 함께 법률 승인하고, EVIDENCE_OPTION/TEXT_EVIDENCE 비용 편입·KMS staging key/ciphertext/text-row hard-delete 및 release build network/schema/vendor retention 대조 뒤 App Privacy 최종 답변을 Account Holder가 승인 | public AI/photo/evidence, App Store |
| P0-3 age assurance/App Store positioning | OPEN | 한국19 gate·구형OS 결정, Xcode26.2/iOS26.2 SDK와 OS별 declaration enum 시험, `RESCIND_CONSENT` notification E2E, questionnaire dry run, AI party metadata의 사람/법률 승인 | public distribution |
| P0-4 AI·photo safety·fallback benchmark | OPEN | §26.2~26.3 수치, text/photo safety provider·threshold, exact fallback, topology/thinking/maxOutput/media config 통과 | real-model/photo public use |
| P0-5 ZDR/사업자 로그 승인 | OPEN | ZDR project proof, 또는 현재 공식 55일 보관·flag content 수동 검토·국외처리에 대한 최신 재확인과 법률+제품 책임자 승인 | 모든 public Gemini user-content use |
| P0-6 card240 blind playtest | OPEN | 240장 전부 시험 완료; enabled subset만 gate 통과. 최소 SAL40·ACT24·LIAR24, BAL 포함 시30장과 최종 deck을 사람 승인 | card/content release |

### 29.3 P1/사람 승인

- legal launch entity와 Apple individual/organization account.
- production day/month USD cap.
- support domain/email과 backup operator.
- `AI피셜` trademark search/filing.
- final App Privacy answers는 P0-2 closure evidence이며, screenshots/metadata의 비개인정보 표현은 별도 사람 승인.
- managed KMS/HSM provider·region·key lifecycle·비용 편입과 production evidence capture on 승인.
- BAL gate 결과에 따른 v1 포함 여부.

## 30. 주요 리스크와 대응

| risk | 영향 | 확정 대응 |
|---|---|---|
| AI 판정 납득 부족 | core fun 하락 | independent score, rubric/tag template, no random, benchmark/quality report |
| appearance game 오인 | user harm/reject | forbidden inference, restricted ACT schema, AI party metadata, hot-or-not 금지 |
| unsafe UGC exposure | 심사·안전 P0 | pre-display text/photo/output filter, server fail-closed, encrypted/metadata-only report, service sanction |
| photo/evidence 잔존·오고지 | privacy P0 | gameplay/evidence/provider 분리, wrapped-key/photo-ciphertext/text-SQL-row 분리 삭제, direct delete+Queue+sweep, tombstone, exact notice |
| team size/order bias | fairness 하락 | equal k sample before scores, AB/BA, no random points |
| reconnect/hibernation | round divergence | single binding+epoch, persisted state/deadline, ghost cleanup, seq snapshot/delta, idempotency |
| code/upload/session attack | privacy/cost | AbuseGate atomic scopes/session fence, Base32/deep token/rate limit, client-bearer Worker upload, conditional create |
| prompt injection | arbitrary win/safety bypass | untrusted fields, visible text reject, isolated scoring, schema regression |
| provider cost spike | free service outage | USD reservation, 70/90/100, quotas, App Attest, kill switches |
| provider policy/model change | launch interruption | exact ID pin, monthly official check, public flag off until revalidation |
| card fatigue/defect | replay decline | 240 tracked versions, recent20, remote disable, card-level playtest |
| one-person moderation overload | unsafe backlog | automatic photo-off threshold, backup operator before submission |

## 31. 2026-08-04 공식 검증 자료

### 31.1 Google Gemini

- [Latest models](https://ai.google.dev/gemini-api/docs/latest-model)
- [Models](https://ai.google.dev/gemini-api/docs/models)
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Additional Terms—age, use, Paid/Unpaid data](https://ai.google.dev/gemini-api/terms)
- [Zero Data Retention](https://ai.google.dev/gemini-api/docs/zdr)
- [Abuse monitoring—55-day retention and limited human review](https://ai.google.dev/gemini-api/docs/usage-policies)
- [GenerateContent API reference](https://ai.google.dev/api/generate-content)
- [Interactions API overview](https://ai.google.dev/gemini-api/docs/interactions-overview)
- [Safety settings](https://ai.google.dev/gemini-api/docs/safety-settings)
- [Image understanding/tokenization](https://ai.google.dev/gemini-api/docs/image-understanding)
- [Media resolution](https://ai.google.dev/gemini-api/docs/media-resolution)
- [Thinking levels](https://ai.google.dev/gemini-api/docs/thinking)
- [Deprecations](https://ai.google.dev/gemini-api/docs/deprecations)

### 31.2 Apple

- [App Review Guidelines—UGC, AI sharing, drinking games](https://developer.apple.com/app-store/review/guidelines/)
- [Set an App Age Rating](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/)
- [Age rating values](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)
- [Declared Age Range](https://developer.apple.com/documentation/declaredagerange/requesting-people-share-their-age-range-with-your-app)
- [Age Assurance Q&A](https://developer.apple.com/support/age-assurance)
- [Sensitive Content Analysis](https://developer.apple.com/documentation/sensitivecontentanalysis/)
- [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)
- [App Attest](https://developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity)
- [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- [Upcoming submission requirements](https://developer.apple.com/news/upcoming-requirements/)
- [App Store Server Notifications app data](https://developer.apple.com/documentation/appstoreservernotifications/appdata)
- [StoreKit AppTransaction appTransactionID](https://developer.apple.com/documentation/storekit/apptransaction/apptransactionid)
- [JWS AppTransaction decoded payload](https://developer.apple.com/documentation/appstoreserverapi/jwsapptransactiondecodedpayload)

### 31.3 Cloudflare

- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Durable Objects WebSocket Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Durable Object Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [R2 presigned URL reuse](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/)
- [R2 lifecycle](https://developers.cloudflare.com/r2/buckets/object-lifecycles/)
- [Queues delivery guarantees](https://developers.cloudflare.com/queues/reference/delivery-guarantees/)
- [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)
- [Budget alerts—informational, not a cap](https://developers.cloudflare.com/billing/manage/budget-alerts/)

공식 문서는 바뀔 수 있다. 이 기준일 뒤 변경은 CHANGELOG와 contract version을 올려 반영하고 조용히 runtime config만 바꾸지 않는다.

## 32. 카드 저작·검수 원칙

### 32.1 공통

- 인터넷 카드 문장을 복사하지 않고 일반 improv/party prompt 설계 원리만 참고한다.
- 성적 내용, appearance, 혐오, self-harm, crime encouragement, actual password/secret, heavy personal disclosure 제외.
- 사람/문화/경제/신체 조건이 정답을 결정하거나 참가자를 평가하게 만들지 않는다.
- 카드마다 cardId+contentVersion으로 품질/신고를 분리한다.

### 32.2 게임별

- SAL: 현실+이상한 사건 하나+말할 상대/목표, 답5개 가능.
- ACT: one-frame, 본인 상반신, no prop/background dependency, distinct emotions/actions.
- LIAR: same location, non-overlapping familiar jobs, visual difficulty symmetric.
- BAL: both meaningful tradeoffs, quantities/ranges closed, neither dominant.

### 32.3 감사 적용

감사 appendix의 60 modify와58 replace를 모두 재검토했다. 감사안이 새 duplicate/accessibility issue를 만든 ACT-027과 BAL-036은 별도 수정했다. 122 pass도 release가 아니라 PT hold다. 세부 before/after/reason은 Card Audit 원장에 있다.

## 33. 이걸 살리네 카드 100장

상태: 전부 플레이테스트 보류. v1은 감사 책상검수 유지, v2는 수정/대체 문구다.

### 33.1 디지털·AI 사고

| ID | version | 최종 카드 |
|---|---|---|
| SAL-001 | v1 | 친구에게 장문의 사과를 보냈는데 마지막 줄에 `도움이 되었기를 바랍니다`가 남아 있다. 한 줄로 직접 쓴 척 살려라. |
| SAL-002 | v2 | 단톡방에 보낸 생일 축하가 `매년 같은 문구로 자동 전송`이라고 표시됐다. 한 줄로 올해만의 진심을 증명해라. |
| SAL-003 | v1 | 생일 당사자 앞에서 스마트 스피커가 `안 비싸 보이는 선물 검색 결과`를 읽기 시작했다. 한 줄로 수습해라. |
| SAL-004 | v1 | 화면 공유 중 `회의에서 아는 척할 단어 모음.txt`가 열렸다. 한 줄로 전문가임을 증명해라. |
| SAL-005 | v2 | 마이크가 켜진 줄 모르고 `이거 언제 끝나`라고 말했다. 모두가 들었다. 한 줄로 `이거`가 회의가 아니었다고 설명해라. |
| SAL-006 | v1 | 배달기사에게 자동답장으로 `네, 사랑해요`가 전송됐다. 기사님도 하트를 보냈다. 한 줄로 해명해라. |
| SAL-007 | v1 | AI 비서가 단톡방에 들어와 `사용자 요청대로 친한 척 답변했습니다`라고 했다. 한 줄로 진짜 우정을 증명해라. |
| SAL-008 | v1 | 친구가 네 메모장을 열었는데 맨 위에 `오늘 자연스럽게 먼저 집에 가는 법`이 적혀 있다. 한 줄로 끝까지 남을 사람처럼 보여라. |
| SAL-009 | v1 | `오늘 계산할 사람`이라는 단톡 투표를 만들었는데 모든 선택지가 같은 친구 이름이다. 당사자가 봤다. 한 줄로 공정함을 증명해라. |
| SAL-010 | v1 | 모임 스피커에 네 휴대폰이 연결되며 `내일 아픈 척하는 목소리 연습` 녹음이 재생됐다. 한 줄로 해명해라. |
| SAL-011 | v1 | 친구가 네 휴대폰을 들자 `오늘은 이 친구 이름 꼭 기억하기` 알림이 떴다. 한 줄로 이름을 알고 있었다고 증명해라. |
| SAL-012 | v1 | 발표 중 알림창에 `엄마: 아직도 아는 척하는 중이니?`가 떴다. 한 줄로 발표의 신뢰를 회복해라. |
| SAL-013 | v1 | 공유 사진첩에 같은 메뉴판 스크린샷 47장이 자동 업로드됐다. 친구들이 이유를 묻는다. 한 줄로 작품 의도를 설명해라. |
| SAL-014 | v1 | 네 QR 프로필을 찍었더니 중학생 때 만든 `미래의 세계적 CEO` 블로그가 열렸다. 한 줄로 현재와 연결해라. |
| SAL-015 | v1 | 번역 앱으로 `반갑습니다`를 보여줬는데 화면에는 `더 말 걸지 마세요`라고 떴다. 한 줄로 환영의 뜻을 되살려라. |
| SAL-016 | v2 | 네 휴대폰 음성비서는 네 목소리에는 반응하지 않고 옆 친구의 재채기에만 잠금이 풀렸다. 한 줄로 보안이 정상이라고 설득해라. |
| SAL-017 | v2 | 생일 단톡방에 축하 메시지 대신 장보기 목록을 보냈는데 마지막 항목이 친구 이름이다. 케이크 앞에서 한 줄로 뜻을 살려라. |
| SAL-018 | v1 | 단톡방 닉네임을 실수로 `이번엔 일찍 갈 사람`으로 바꿨다. 모임이 막 시작됐다. 한 줄로 기대를 뒤집어라. |
| SAL-019 | v1 | 식당 주문 태블릿이 네 요청사항 `친구들 것보다 먼저 주세요`를 큰 소리로 읽었다. 한 줄로 배려였다고 해명해라. |
| SAL-020 | v1 | 카페 화면에 네 검색창 `오늘 처음 만난 사람 이름 안 까먹는 법`이 미러링됐다. 당사자들이 보고 있다. 한 줄로 인사해라. |

### 33.2 친구·모임·여행 사고

| ID | version | 최종 카드 |
|---|---|---|
| SAL-021 | v2 | 깜짝 파티 시작 신호를 잘못 눌러 주인공이 오기 20분 전에 폭죽과 음악이 시작됐다. 한 줄로 모두를 기다리게 해라. |
| SAL-022 | v1 | 단체 숙소에 도착했는데 수건이 한 장뿐이다. 네가 예약 담당자였다. 한 줄로 계획적이었다고 설득해라. |
| SAL-023 | v1 | 여행 계획 발표 마지막 장에 `싸우면 각자 집 가기`가 적혀 있다. 한 줄로 팀워크 계획이었다고 해명해라. |
| SAL-024 | v2 | 제주 숙소 주소가 함께 온 친구의 제주 본가였고 가족이 문을 열었다. 한 줄로 예약이 맞다고 설명해라. |
| SAL-025 | v1 | 공항에서 가방이 열렸는데 라면 열 봉지와 양말 한 짝만 들어 있다. 한 줄로 완벽한 짐이라고 설득해라. |
| SAL-026 | v1 | 친구에게 준 생일선물이 어제 그 친구에게 빌린 물건과 똑같다. 포장까지 해뒀다. 한 줄로 선물임을 증명해라. |
| SAL-027 | v1 | 보드게임 규칙을 처음 본다고 우겼는데 소매에서 접힌 규칙서가 떨어졌다. 한 줄로 해명해라. |
| SAL-028 | v2 | 단체사진 타이머를 눌렀는데 카메라가 아니라 손전등만 10초간 깜빡였다. 모두 포즈 중이다. 한 줄로 촬영이었다고 우겨라. |
| SAL-029 | v1 | 주문한 생일 케이크에 친구 이름 대신 네 이름이 적혀 있다. 친구가 초를 들고 기다린다. 한 줄로 오늘의 주인공을 정해라. |
| SAL-030 | v1 | 여행 숙소를 예약했는데 체크인 날짜가 정확히 1년 뒤다. 한 줄로 기다림도 여행이라고 설득해라. |
| SAL-031 | v1 | 렌터카가 출발하자 `최근 목적지: 같은 식당 8회`라고 말했다. 너는 처음 가는 맛집이라고 소개했다. 한 줄로 해명해라. |
| SAL-032 | v1 | 방탈출 직원이 너를 보자 `이번에는 탈출하셔야죠`라고 했다. 친구들에게는 처음이라고 말했다. 한 줄로 기록을 지켜라. |
| SAL-033 | v2 | 노래방에서 마지막 곡을 예약했는데 대기곡이 네 이름으로 27곡 더 남아 있다. 한 줄로 정말 마지막이라고 설득해라. |
| SAL-034 | v1 | 여행지에서 모두 같은 편의점 우비를 사 입었다. 지나가던 사람이 단체 정체를 묻는다. 한 줄로 팀을 소개해라. |
| SAL-035 | v1 | 관광버스를 잘못 탔는데 결혼식 하객들이 너희를 신랑 친구로 알고 환영한다. 한 줄로 관계를 설명해라. |
| SAL-036 | v1 | 캠핑장에 가져온 텐트가 어린이용 팝업 텐트 하나뿐이다. 한 줄로 6명이 잘 수 있다고 설득해라. |
| SAL-037 | v1 | 환영 파티 재생목록에 이별 노래만 30곡 들어 있다. 초대받은 친구가 이유를 묻는다. 한 줄로 환영해라. |
| SAL-038 | v2 | 우정 기념 케이크에 `오늘까지만 친구`라고 잘못 적혀 있다. 아무도 칼을 들지 못한다. 한 줄로 기념 문구를 살려라. |
| SAL-039 | v1 | 8명이 빌린 파티룸에 의자가 하나뿐이다. 네가 사진을 보고 예약했다. 한 줄로 의자 하나의 장점을 팔아라. |
| SAL-040 | v1 | 네가 만든 여행 일정표의 자유시간은 정확히 7분이다. 친구들이 항의한다. 한 줄로 충분하다고 설득해라. |

### 33.3 음식·쇼핑·배달 사고

| ID | version | 최종 카드 |
|---|---|---|
| SAL-041 | v1 | 마지막 치킨을 누가 먹었냐는 질문이 나왔다. 빈 접시와 뼈가 전부 네 앞에 있다. 한 줄로 살아남아라. |
| SAL-042 | v1 | 로봇청소기가 집을 탈출했다가 옆집 양말을 물고 돌아왔다. 이웃이 문을 두드렸다. 한 줄로 해명해라. |
| SAL-043 | v1 | 스마트 냉장고가 우유 48개를 주문했다. 네가 승인 버튼을 눌렀다는 기록도 있다. 한 줄로 계획을 설명해라. |
| SAL-044 | v2 | 택배 상자에 `친구들 앞에서는 절대 열지 마세요`라고 적혀 있는데 안에서 오리 울음소리가 난다. 친구가 이미 들고 있다. 한 줄로 내용물을 소개해라. |
| SAL-045 | v1 | 처음 들어간 카페에서 직원이 널 보자마자 `평소 드시던 걸로요?`라고 했다. 친구들이 쳐다본다. 한 줄로 받아쳐라. |
| SAL-046 | v2 | 가게 쿠폰에 마지막 도장이 찍히자 경품으로 `가게 하루 운영권`이 나왔다. 한 줄로 오늘의 사장 역할을 맡아라. |
| SAL-047 | v1 | 배달 음식에 소스 30개와 밥 한 공기만 왔다. 네 주문 내역과 정확히 일치한다. 한 줄로 완벽한 식사라고 설득해라. |
| SAL-048 | v1 | 옆 테이블 생일 서비스가 네 앞으로 왔고 직원들이 노래까지 시작했다. 실제 생일자는 보고 있다. 한 줄로 케이크를 돌려줘라. |
| SAL-049 | v2 | 음료 자판기에서 꽃다발과 `다음 사람에게 전달` 쪽지가 나왔다. 함께 온 친구들이 서로 본다. 한 줄로 첫 전달자를 정해라. |
| SAL-050 | v2 | 처음 온 카페의 라테아트에 네 메모장 첫 문장이 그대로 적혀 있다. 친구들이 바리스타와의 관계를 묻는다. 한 줄로 해명해라. |
| SAL-051 | v2 | 무인 계산대가 네 물건을 찍을 때마다 `정말 필요합니까?`라고 묻는다. 줄이 길다. 한 줄로 쇼핑을 정당화해라. |
| SAL-052 | v2 | 식당 로봇이 너를 보자 `지난번 작전 메뉴로 드릴까요?`라고 묻는다. 친구들이 작전을 궁금해한다. 한 줄로 메뉴를 설명해라. |
| SAL-053 | v1 | 주문한 택배를 열었더니 똑같은 숟가락 100개가 나왔다. 네가 수량을 입력했다. 한 줄로 용도를 설명해라. |
| SAL-054 | v2 | 편의점 직원이 너를 보고 계산대 아래에서 호루라기·손전등·젤리 한 봉지를 꺼냈다. `늘 사시던 세트죠?` 한 줄로 용도를 설명해라. |
| SAL-055 | v2 | 마트 안내방송이 네 이름을 부르며 과자로 가득 찬 방치 카트의 `기획 의도`를 설명해 달라고 한다. 한 줄로 발표해라. |
| SAL-056 | v1 | 배달 요청사항에 `비밀요원처럼 노크해주세요`라고 적었고 기사님이 완벽하게 수행했다. 친구들이 이유를 묻는다. 한 줄로 설명해라. |
| SAL-057 | v2 | 카페 영수증에 `직원이 추천을 포기한 시간: 7분`이 찍혔다. 친구들이 보고 있다. 한 줄로 신중함을 변호해라. |
| SAL-058 | v1 | 피자가 47조각으로 잘려 왔다. 요청사항을 쓴 사람은 너다. 한 줄로 47의 의미를 설명해라. |
| SAL-059 | v2 | 사은품으로 `프로 미루기 챔피언` 명찰이 왔는데 시상식 시간이 어제로 적혀 있다. 한 줄로 수상 자격을 증명해라. |
| SAL-060 | v1 | 식당에서 계산하려는데 직원이 `지난번처럼 친구가 내나요?`라고 묻는다. 오늘은 네가 사기로 했다. 한 줄로 약속을 지켜라. |

### 33.4 일·학교·공공장소 사고

| ID | version | 최종 카드 |
|---|---|---|
| SAL-061 | v1 | 엘리베이터 안내 음성이 네가 탈 때만 `대장님 오셨습니다`라고 말한다. 동료들이 이유를 묻는다. 한 줄로 해명해라. |
| SAL-062 | v1 | 박물관 오디오 가이드가 갑자기 네 이름을 부르며 `그만 만지세요`라고 했다. 관람객들이 쳐다본다. 한 줄로 해명해라. |
| SAL-063 | v1 | 점쟁이가 네 손금을 보기도 전에 돈을 돌려줬다. 한 줄로 계속 봐달라고 설득해라. |
| SAL-064 | v1 | 면접 의자가 움직일 때마다 박수 소리를 낸다. 면접관들이 조용히 보고 있다. 한 줄로 자신감을 보여라. |
| SAL-065 | v1 | 발표 리모컨을 누를 때마다 슬라이드 대신 회의실 조명이 바뀐다. 한 줄로 몰입형 발표라고 설득해라. |
| SAL-066 | v2 | 도서관에서 빌린 책 사이에서 10년 전 네가 쓴 반납 연장 요청서가 나왔다. 사서가 책을 보고 있다. 한 줄로 오늘 반납이라고 설명해라. |
| SAL-067 | v2 | 택시 내비게이션이 편의점에 도착하자 `집에 도착했습니다. 오늘도 수고했습니다`라고 한다. 친구들이 보고 있다. 한 줄로 주소를 지켜라. |
| SAL-068 | v1 | 체육관 사물함을 열자 축하 폭죽이 터졌다. 직원도 이유를 모른다. 한 줄로 오늘의 업적을 발표해라. |
| SAL-069 | v2 | 영화 시작 전 화면에 네 이름과 `스포일러 금지 서약 위반 1회`가 떴다. 친구들이 쳐다본다. 한 줄로 입을 믿게 해라. |
| SAL-070 | v1 | 출석 앱이 네 이름 대신 `퇴근희망자`라고 읽었다. 모두가 듣고 있다. 한 줄로 출석해라. |
| SAL-071 | v2 | 안내방송에서 `박수 타이밍을 잃어버린 분은 안내데스크로 오세요`라고 했는데 네 번호표가 떴다. 한 줄로 박수를 되찾아라. |
| SAL-072 | v2 | 대기실 전광판이 네 이름 대신 `왜 왔는지 아직 모르는 사람`을 호출했다. 모두 너를 본다. 한 줄로 방문 목적을 정해라. |
| SAL-073 | v2 | 호텔 직원이 너를 보며 `베개 12개 준비할까요?`라고 묻는다. 친구들이 기다린다. 한 줄로 숙면 계획을 설명해라. |
| SAL-074 | v2 | 사진사가 셔터를 누를 때마다 카메라가 `다시 생각해 주세요`라고 말한다. 한 줄로 촬영을 계속시켜라. |
| SAL-075 | v1 | 수리점 접수증의 고장 원인이 `지나친 열정`으로 적혀 있다. 한 줄로 기기의 상태를 설명해라. |
| SAL-076 | v1 | 은행 번호표에 실수로 `초특급 VIP`가 찍혔고 모두가 길을 비켜줬다. 한 줄로 자격을 증명해라. |
| SAL-077 | v1 | 행사 명찰에 이름 대신 `주최자의 친구의 친구`라고 적혀 있다. 누군가 관계를 묻는다. 한 줄로 네 역할을 소개해라. |
| SAL-078 | v2 | 공유 사무실의 네 자리만 회전하기 시작했고 모니터에는 `생산성 모드`라고 떴다. 한 줄로 회의를 계속해라. |
| SAL-079 | v1 | 공항 검색대에서 네 가방 안의 알람시계 12개가 공개됐다. 한 줄로 여행 목적을 설명해라. |
| SAL-080 | v1 | 열차 안내방송이 `실내화를 가져온 승객부터 탑승하세요`라고 했다. 친구들이 네 발을 본다. 한 줄로 준비성을 증명해라. |

### 33.5 초현실·미래 사고

| ID | version | 최종 카드 |
|---|---|---|
| SAL-081 | v1 | 너와 똑같이 생긴 사람이 들어오더니 `내가 진짜고 얘가 오늘 계산할 거야`라고 했다. 한 줄로 진짜임을 증명해라. |
| SAL-082 | v2 | 10년 뒤에서 왔다는 사람이 널 보자 `오늘 메뉴에서 세 번째는 절대 고르지 마`라고 했다. 친구들이 메뉴를 보고 있다. 한 줄로 미래를 설명해라. |
| SAL-083 | v1 | 외계인이 인류 최초의 대화 상대로 널 선택하더니 `혹시 할인쿠폰 있습니까?`라고 물었다. 한 줄로 인류를 대표해 답해라. |
| SAL-084 | v1 | 자동문이 모든 사람에게 열리는데 너에게만 열리지 않는다. 친구들이 네가 사람인지 묻는다. 한 줄로 증명해라. |
| SAL-085 | v2 | 거리 마술사가 모자에서 네 교통카드를 꺼냈다. 관객들이 박수친다. 한 줄로 잃어버린 적 없다고 설명해라. |
| SAL-086 | v2 | 식당에서 내일 날짜가 찍힌 영수증이 나왔고 직원은 `내일 드실 메뉴까지 계산됐다`고 한다. 한 줄로 오늘 계산만 끝내라. |
| SAL-087 | v1 | 로봇 웨이터가 너에게 `사건 전 마지막 사인 부탁드립니다`라고 했다. 친구들이 불안해한다. 한 줄로 안심시켜라. |
| SAL-088 | v1 | 갑자기 하늘에서 내레이션이 들려와 `이 장면은 예산 부족으로 곧 종료됩니다`라고 했다. 한 줄로 모임을 연장해라. |
| SAL-089 | v1 | 유령이 나타나 네 이름을 부르며 와이파이 비밀번호를 묻는다. 친구들도 유령을 보고 있다. 한 줄로 손님을 맞아라. |
| SAL-090 | v2 | 용이 착륙해 네 이름이 적힌 주차위반 딱지를 건넸다. 친구들이 네 이동수단을 묻는다. 한 줄로 용과의 관계를 설명해라. |
| SAL-091 | v1 | 달이 전화해 `지난번 빌려 간 달빛을 돌려달라`고 했다. 친구들이 통화를 듣고 있다. 한 줄로 관계를 설명해라. |
| SAL-092 | v1 | 비둘기가 네 서명이 들어간 사직서를 물고 왔다. 동료들이 보고 있다. 한 줄로 문서의 효력을 막아라. |
| SAL-093 | v1 | 동상이 네가 안 볼 때만 움직이더니 지금은 네 가방을 들고 있다. 한 줄로 안전한 상황이라고 설득해라. |
| SAL-094 | v2 | 자동판매기가 네 이름으로 된 사과문을 영수증처럼 출력했다. 친구들이 읽기 전에 한 줄로 회수해라. |
| SAL-095 | v2 | 포춘쿠키에 `테이블 아래를 보지 마`라고 적혔고 모두 동시에 내려다봤다. 한 줄로 시선을 돌려라. |
| SAL-096 | v2 | 평행세계의 네가 `오늘 하루 네 역할을 빌렸다`며 청구서를 보냈다. 친구들이 네 역할이 뭔지 묻는다. 한 줄로 계약을 설명해라. |
| SAL-097 | v1 | 슈퍼히어로가 창문으로 들어와 너에게 오늘 대타를 부탁했다. 한 줄로 친구들에게 네 직업을 설명해라. |
| SAL-098 | v1 | 공룡이 네가 잃어버린 명찰을 목에 걸고 나타났다. 한 줄로 언제 만났는지 해명해라. |
| SAL-099 | v2 | 미래 로봇이 친구들 앞에서 네 와이파이 이름을 큰 소리로 말했다. 이름이 `오늘은 내가 계산`이다. 한 줄로 우연이라고 증명해라. |
| SAL-100 | v1 | 구름이 네 별명과 `이제 갚아`라는 문장을 만들었다. 모두가 하늘을 보고 있다. 한 줄로 빚을 설명해라. |

## 34. AI 연기대결 카드 40장

모든 주제는 본인 한 명의 얼굴·손·상반신 한 프레임, 읽을 수 있는 글자·타인·특정 소품 없이 표현해야 한다. 전부 플레이테스트 보류다.

| ID | version | 최종 주제 |
|---|---|---|
| ACT-001 | v1 | 복권 1등에 당첨된 순간 |
| ACT-002 | v2 | 사진사가 `자연스럽게 웃어 주세요`라고 한 순간 |
| ACT-003 | v1 | 생각보다 열 배 매운 음식을 먹은 순간 |
| ACT-004 | v2 | 뒤에서 누군가 갑자기 어깨를 톡 건드린 순간 |
| ACT-005 | v2 | 얼음이 갑자기 목 뒤에 닿은 순간 |
| ACT-006 | v2 | 비밀을 숨기고 있는데 바로 그 얘기를 질문받은 순간 |
| ACT-007 | v1 | 단체사진을 찍기 직전에 재채기가 나오려는 순간 |
| ACT-008 | v1 | 레몬을 통째로 한입 베어 문 순간 |
| ACT-009 | v2 | 닫히는 문을 온몸으로 막으려는 순간 |
| ACT-010 | v2 | 자신 있게 가리킨 방향이 반대였다는 걸 안 순간 |
| ACT-011 | v2 | 약속 시간에 눈을 뜨고 첫 1초 동안 상황을 파악한 순간 |
| ACT-012 | v2 | 오래 기다린 사람이 예상보다 바로 앞에 나타난 순간 |
| ACT-013 | v2 | 몰래 마지막 한 입을 먹고 바로 들킨 순간 |
| ACT-014 | v1 | 화상회의 화면이 가장 이상한 표정에서 멈춘 순간 |
| ACT-015 | v2 | 몸은 앞을 향한 채 얼굴만 급히 뒤로 돌린 순간 |
| ACT-016 | v1 | 오래 기다리던 음식 냄새가 바로 앞에서 나는 순간 |
| ACT-017 | v2 | 계산 직전 양쪽 주머니가 모두 비었다는 걸 확인한 순간 |
| ACT-018 | v2 | 자신 있게 집었다가 가격을 보고 아주 조심히 내려놓는 순간 |
| ACT-019 | v2 | 강풍을 정면으로 맞으며 앞으로 가려는 순간 |
| ACT-020 | v1 | 웃으면 안 되는 조용한 자리에서 웃음이 터지려는 순간 |
| ACT-021 | v2 | 칭찬이 너무 좋지만 티 안 내려고 버티는 순간 |
| ACT-022 | v1 | 누군가 손을 흔들어 답했는데 나에게 한 인사가 아니었던 순간 |
| ACT-023 | v2 | 혼자 춤추다 다른 사람과 눈이 마주친 순간 |
| ACT-024 | v1 | 카메라가 생각보다 훨씬 일찍 녹화 중이었다는 걸 안 순간 |
| ACT-025 | v2 | 기대하며 열었는데 안이 완전히 비어 있는 걸 본 순간 |
| ACT-026 | v1 | 음식이 너무 뜨거운데 이미 입에 넣은 순간 |
| ACT-027 | v2 | 입 안에 음식이 가득한데 갑자기 대답을 요구받은 순간 |
| ACT-028 | v2 | 두 손으로 떨어지는 무언가를 간신히 받으려는 순간 |
| ACT-029 | v2 | 승리 세리머니를 시작했는데 아직 한 문제가 남았다는 걸 안 순간 |
| ACT-030 | v2 | 자신 있게 대답했는데 방 안의 모두가 침묵한 순간 |
| ACT-031 | v2 | 문이 열리자 안의 모두가 동시에 나를 보는 순간 |
| ACT-032 | v2 | 딸꾹질을 멈추려고 숨을 참는 순간 |
| ACT-033 | v2 | 몰래 한 장난이 바로 들킨 순간 |
| ACT-034 | v2 | 마지막 한 조각을 눈앞에서 다른 사람이 가져간 순간 |
| ACT-035 | v1 | 누군가 진지하게 `우리 얘기 좀 해`라고 말한 순간 |
| ACT-036 | v2 | 겁먹었지만 친구 앞에서 태연한 척하는 순간 |
| ACT-037 | v2 | 아무도 안 보는 줄 알고 춤추다 문이 열린 순간 |
| ACT-038 | v2 | 생일 노래를 자신 있게 시작했는데 아무도 따라 하지 않는 순간 |
| ACT-039 | v1 | 사람들 앞에서 넘어진 뒤 아무렇지 않은 척하는 순간 |
| ACT-040 | v1 | 붐비는 장소에서 멀리 있는 친구를 발견한 순간 |

## 35. 직업 라이어 카드 40쌍

역할 A/B 중 어느 쪽이 다수인지는 서버가 `LIAR_ORIENTATION_V1`의 fixed roundSeed HMAC bit로 균등 배정한다. mutable 노출 횟수는 쓰지 않는다. 전부 플레이테스트 보류다.

| ID | version | 공통 장소 | 역할 A | 역할 B |
|---|---|---|---|---|
| LIAR-001 | v1 | 식당 | 요리사 | 웨이터 |
| LIAR-002 | v1 | 영화 촬영장 | 배우 | 감독 |
| LIAR-003 | v1 | 콘서트장 | 가수 | 댄서 |
| LIAR-004 | v1 | 경기장 | 선수 | 심판 |
| LIAR-005 | v2 | 범죄 현장 | 형사 | 현장 기자 |
| LIAR-006 | v1 | 사고 현장 | 소방관 | 구급대원 |
| LIAR-007 | v1 | 비행기 | 조종사 | 승무원 |
| LIAR-008 | v1 | 법정 | 판사 | 변호사 |
| LIAR-009 | v2 | 뷰티숍 | 헤어 디자이너 | 네일 아티스트 |
| LIAR-010 | v2 | TV 스튜디오 | 토크쇼 진행자 | 요리 시연자 |
| LIAR-011 | v2 | 수영장 | 안전요원 | 수영 선수 |
| LIAR-012 | v2 | 박물관 | 박물관 해설사 | 경비원 |
| LIAR-013 | v2 | 응급실 | 의사 | 응급구조사 |
| LIAR-014 | v2 | 학교 | 교사 | 행정실 직원 |
| LIAR-015 | v2 | 건설 현장 | 현장 감독 | 건설 작업자 |
| LIAR-016 | v1 | 호텔 | 프런트 직원 | 객실 관리 직원 |
| LIAR-017 | v2 | 공항 | 보안 검색요원 | 항공권 발권 직원 |
| LIAR-018 | v2 | 극장 | 무대 배우 | 매표 직원 |
| LIAR-019 | v1 | 빵집 | 제빵사 | 계산원 |
| LIAR-020 | v1 | 선박 | 선장 | 선박 정비사 |
| LIAR-021 | v1 | 동물원 | 사육사 | 수의사 |
| LIAR-022 | v2 | 농장 | 농부 | 수의사 |
| LIAR-023 | v2 | 사진 스튜디오 | 사진사 | 헤어 스타일리스트 |
| LIAR-024 | v2 | 라디오 스튜디오 | 라디오 진행자 | 광고 성우 |
| LIAR-025 | v1 | 결혼식장 | 주례자 | 사진사 |
| LIAR-026 | v2 | 도서관 | 사서 | 독서 프로그램 강사 |
| LIAR-027 | v2 | 스키장 | 스키 강사 | 매표 직원 |
| LIAR-028 | v2 | 놀이공원 | 놀이기구 운영자 | 퍼레이드 진행자 |
| LIAR-029 | v2 | 물류창고 | 지게차 운전원 | 포장 직원 |
| LIAR-030 | v2 | 연구실 | 연구원 | 장비 수리 기사 |
| LIAR-031 | v1 | 열차 | 기관사 | 객실 승무원 |
| LIAR-032 | v2 | 항구 | 어부 | 화물 하역 기사 |
| LIAR-033 | v1 | 뉴스 현장 | 기자 | 카메라 기사 |
| LIAR-034 | v1 | 고급 식당 | 소믈리에 | 요리사 |
| LIAR-035 | v1 | 꽃집 | 플로리스트 | 배달 기사 |
| LIAR-036 | v1 | 체육관 | 헬스 트레이너 | 요가 강사 |
| LIAR-037 | v2 | 녹음실 | 가수 | 드럼 연주자 |
| LIAR-038 | v2 | 패션쇼장 | 패션 디자이너 | 무대 진행자 |
| LIAR-039 | v2 | 유적 발굴지 | 고고학자 | 유적 해설사 |
| LIAR-040 | v1 | 동물병원 | 수의사 | 반려동물 미용사 |

## 36. AI 밸런스 재판 카드 60장

전부 플레이테스트 보류다. 양쪽 조건은 표시된 수치·범위를 임의로 보충하지 않는다.

### 36.1 디지털 생활

| ID | version | 선택 A | 선택 B |
|---|---|---|---|
| BAL-001 | v2 | 배터리는 항상 5%이고 통화·문자만 가능하지만 절대 꺼지지 않기 | 모든 앱을 쓸 수 있고 항상 100%지만 휴대폰 무게가 2kg이기 |
| BAL-002 | v2 | 모든 문자 메시지가 전송 즉시 상대방에게 음성으로 읽히기 | 모든 전화가 첫 30초 동안 자동 수신·스피커폰으로 연결되기 |
| BAL-003 | v2 | 서 있을 때만 초고속이고 앉으면 인터넷이 완전히 끊기기 | 자세와 상관없이 항상 느리지만 끊기지 않는 인터넷 쓰기 |
| BAL-004 | v2 | 전송 버튼을 누르면 확인 없이 즉시 전송되고 수정·삭제 불가 | 모든 메시지가 2분 늦게 도착하지만 그 사이 취소 가능 |
| BAL-005 | v1 | 하루에 앱 하나만 제한 없이 사용하기 | 모든 앱을 합쳐 하루 한 시간만 사용하기 |
| BAL-006 | v2 | 사진은 항상 잘 나오지만 촬영 때 10초간 큰 카운트다운 소리가 나기 | 촬영은 완전 무음이지만 모든 사진이 15도 기울고 자동 보정 불가 |
| BAL-007 | v2 | AI가 90% 정확하지만 답만 한 단어로 말하기 | AI가 70% 정확하지만 근거·불확실성·대안을 친절히 설명하기 |
| BAL-008 | v2 | 모든 문장 끝에 실제 감정과 반대인 이모지가 붙기 | 모든 메시지에서 띄어쓰기와 문장부호가 모두 사라지기 |
| BAL-009 | v2 | 모든 영상 시작 전에 건너뛸 수 없는 광고 15초 보기 | 영상 세 편을 볼 때마다 끝난 뒤 광고 45초 보기 |
| BAL-010 | v1 | 가장 빠르지만 으스스한 길로만 안내받기 | 항상 20분 더 걸리지만 경치 좋은 길로 안내받기 |
| BAL-011 | v1 | 단체 채팅방을 최대 3명까지만 만들기 | 개인 메시지를 하루 세 번만 보내기 |
| BAL-012 | v1 | 영상을 볼 때 결말 스포일러가 먼저 뜨기 | 모든 자막이 대사보다 한 줄 늦게 나오기 |

### 36.2 일상 편의

| ID | version | 선택 A | 선택 B |
|---|---|---|---|
| BAL-013 | v1 | 한여름에도 뜨거운 음료만 마시기 | 한겨울에도 얼음 음료만 마시기 |
| BAL-014 | v1 | 매일 같은 음식이지만 언제나 최고로 맛있기 | 매일 다른 음식이지만 언제나 평범한 맛이기 |
| BAL-015 | v1 | 엘리베이터가 즉시 오지만 항상 사람으로 가득하기 | 5분 기다리지만 언제나 혼자 타기 |
| BAL-016 | v2 | 비가 오면 머리 절반만 가리는 우산 쓰기 | 비에 젖은 뒤 실내에서 걸을 때마다 신발이 크게 삑삑거리기 |
| BAL-017 | v2 | 네 시간만 자도 충분하지만 꿈 중간마다 광고가 나오기 | 매일 정확히 여덟 시간을 자야 하며 1분이라도 부족하면 하루 종일 졸리기 |
| BAL-018 | v2 | 택시는 평생 무료지만 탈 때마다 기사님이 퀴즈 10개를 내기 | 요금은 전부 내지만 언제나 완전한 정숙 보장 |
| BAL-019 | v1 | 방은 항상 깨끗하지만 물건 위치가 매일 바뀌기 | 방은 늘 어질러져 있지만 모든 물건 위치를 정확히 알기 |
| BAL-020 | v2 | 배달비가 무료지만 앱이 정한 세 시간 범위 안에 도착하기 | 배달비를 내고 원하는 10분 범위에 정확히 받기 |
| BAL-021 | v1 | 두 번째로 좋아하는 간식을 무제한 먹기 | 가장 좋아하는 간식을 일주일에 하나만 먹기 |
| BAL-022 | v2 | 날씨는 늘 완벽하지만 접을 수 없는 2m 우산을 실내에서도 들고 다니기 | 날씨는 매일 무작위지만 아무것도 들고 다니지 않기 |
| BAL-023 | v2 | 주머니는 매우 크지만 걸을 때마다 지퍼가 크게 흔들려 소리 나기 | 주머니는 카드 한 장만 들어가지만 완전히 조용하기 |
| BAL-024 | v2 | 어디를 가도 의자가 천천히 계속 회전하기 | 어디를 가도 테이블이 아주 약하게 계속 흔들리기 |

### 36.3 시간·돈·일정

| ID | version | 선택 A | 선택 B |
|---|---|---|---|
| BAL-025 | v2 | 하루 한 번 10분을 되돌리고 나만 기억하기 | 하루 한 번 10분 동안 시간을 멈추고 나만 걸을 수 있지만 물건은 못 움직이기 |
| BAL-026 | v2 | 약속마다 30분 일찍 도착해 혼자 기다리기 | 정확히 도착하지만 마지막 5분 동안 휴대폰과 길 안내를 못 쓰기 |
| BAL-027 | v2 | 여행 때마다 창문 없는 호텔을 무료로 이용하기 | 도심에서 한 시간 떨어진 호텔을 항상 반값에 이용하기 |
| BAL-028 | v1 | 여행을 무제한 무료로 가지만 매번 24시간 경유하기 | 1년에 한 번 원하는 곳을 즉시 왕복하기 |
| BAL-029 | v2 | 지금 100만 원 받고 일주일간 모든 단톡 프로필에 금액 표시하기 | 지금 70만 원 받고 아무도 모르게 하기 |
| BAL-030 | v2 | 모든 물건을 반값에 사지만 품목과 가격이 주변에 낭독되기 | 모든 물건을 20% 할인받고 구매내역은 아무도 모르기 |
| BAL-031 | v2 | 가장 좋아하는 식당 한 곳을 평생 무료로 이용하기 | 모든 식당을 평생 30% 할인받기 |
| BAL-032 | v1 | 일주일에 4일, 하루 10시간 일하기 | 일주일에 5일, 하루 8시간 일하기 |
| BAL-033 | v2 | 일요일이 48시간이지만 월요일 근무·수업이 네 시간 늘어나기 | 지금과 똑같은 일주일 살기 |
| BAL-034 | v2 | 오늘 낮의 한 시간을 건너뛰고 오늘 밤에 다시 받기 | 내일 세 시간을 잃는 대신 오늘 두 시간을 더 받기 |
| BAL-035 | v1 | 다음 달 모든 물건의 가격을 미리 알기 | 다음 주 내 일정을 완벽하게 미리 알기 |
| BAL-036 | v2 | 모든 예약에서 기다림이 없지만 시간을 24시간 전에 정하고 이후 변경 못 하기 | 언제든 예약 시간을 바꿀 수 있지만 이용 전마다 20분 기다리기 |

### 36.4 친구·사회생활

| ID | version | 선택 A | 선택 B |
|---|---|---|---|
| BAL-037 | v1 | 무슨 질문이든 반드시 솔직하게 답하기 | 평생 `네`와 `아니요`를 말하지 못하기 |
| BAL-038 | v1 | 농담할 때마다 웃음 효과음이 나오기 | 진지하게 말할 때마다 박수 효과음이 나오기 |
| BAL-039 | v1 | 약속에 항상 늦지만 먹을 것을 가져오기 | 언제나 정시에 오지만 빈손으로 오기 |
| BAL-040 | v1 | 모든 모임을 직접 주최하기 | 모든 모임이 끝난 뒤 혼자 정리하기 |
| BAL-041 | v1 | 모든 사람 이름을 기억하지만 어디서 만났는지 잊기 | 만난 상황은 기억하지만 이름을 항상 잊기 |
| BAL-042 | v2 | 말은 정확하게 전달되지만 표정이 항상 반대로 보이기 | 표정은 정확하지만 내 말의 자막이 한 단어씩 늦게 뜨기 |
| BAL-043 | v1 | 단체 채팅 100개가 매일 쌓이기 | 매일 누군가와 30분 통화하기 |
| BAL-044 | v1 | 모임마다 한 친구가 두 시간 일찍 취소하기 | 모임마다 한 친구가 예고 없이 한 명을 더 데려오기 |
| BAL-045 | v1 | 매년 생일에 무조건 깜짝 파티 받기 | 평생 생일파티 없이 조용히 보내기 |
| BAL-046 | v2 | 들은 비밀을 24시간 뒤 완전히 잊기 | 평생 기억하지만 비밀과 관련된 말을 할 때마다 딸꾹질하기 |
| BAL-047 | v1 | 모든 말다툼을 즉시 끝내지만 항상 내가 지기 | 한 시간 동안 말다툼한 뒤 항상 내가 이기기 |
| BAL-048 | v1 | 내 기분에 맞는 배경음악을 주변 사람도 듣기 | 내 생각의 핵심 단어가 머리 위 자막으로 뜨기 |

### 36.5 초능력·황당한 조건

| ID | version | 선택 A | 선택 B |
|---|---|---|---|
| BAL-049 | v1 | 어디든 순간이동하지만 도착할 때마다 흠뻑 젖기 | 하늘을 날 수 있지만 걷는 속도로만 이동하기 |
| BAL-050 | v2 | 재채기한 뒤 3초 동안 투명해지기 | 숨을 참는 동안 주변 소리만 멈추기 |
| BAL-051 | v1 | 동물과 대화할 수 있지만 불평만 듣기 | 식물과 대화할 수 있지만 남의 소문만 듣기 |
| BAL-052 | v1 | 내 그림자가 항상 3초 늦게 움직이기 | 거울 속 내가 항상 3초 먼저 움직이기 |
| BAL-053 | v2 | 집안일을 해주는 복제인간이 끝난 뒤 한 시간 동안 내 모든 행동을 따라 하기 | 일을 완벽히 하는 로봇이 매 작업 전 30초 동안 이유를 묻기 |
| BAL-054 | v2 | 한 시간에 한 번 10초 뒤를 보기 | 한 시간에 한 번 지난 10초를 다시 하기 |
| BAL-055 | v2 | 잠은 필요 없지만 매일 네 시간 동안 충전하듯 가만히 있어야 하기 | 원할 때 즉시 잠들지만 어디서나 크게 코 골기 |
| BAL-056 | v2 | 하루 한 번 원하는 물건을 소환하지만 크기가 원래의 50~150%로 무작위 | 하루 한 번 물건을 복제하지만 두 개 모두 원래의 70% 크기 |
| BAL-057 | v2 | 외계인과 대화할 수 있지만 대화가 끝날 때마다 내 휴대폰 언어가 바뀌기 | 유령과 대화할 수 있지만 대화 중 내 목소리가 속삭임으로만 나오기 |
| BAL-058 | v2 | 하루 한 번 주변 1m 날씨를 10분간 바꾸기 | 앞으로 7일 날씨를 정확히 알지만 누구에게도 말하지 못하기 |
| BAL-059 | v2 | 원하는 곳으로 연결되는 문을 만들지만 앞으로 24시간 안의 무작위 시각에 한 번 열리기 | 원하는 시각에 문을 열지만 목적지는 현재 위치 10km 안에서 무작위 |
| BAL-060 | v1 | 한 달에 한 번 원하는 기억을 저장해 그대로 다시 느끼기 | 한 달에 한 번 대화 하나를 처음부터 다시 하기 |

## 37. 최종 요약

- 확정 product: 19+ Korea-first private AI party game, 3~8명, free/no ads, host-selected hybrid rounds, ranking only.
- 확정 games: SAL, ACT, LIAR, BAL. BAL은 objective gate 실패 시 v1 remote-off할 수 있다.
- 확정 fairness: no random score, common ties, fixed rosters, all missing/leave/reconnect branches.
- 확정 architecture: SwiftUI + Workers + SQLite Durable Objects/Hibernation + separate CostGate/AbuseGate + private R2 + D1/Queues; deadline authority, single-binding recovery and client-bearer bodyless-claim→body two-request Worker upload.
- 확정 privacy: gameplay/evidence/provider data separation, delete/report CAS, per-item evidence envelope encryption+metadata-only fallback, server photo fail-closed, participant AI/base/age/service access contract.
- 기본 model 후보는 gemini-3.5-flash-lite이며 exact fallback은 benchmark 뒤 pin한다.
- 이 문서의 240개 card는 전부 release 확정이 아니라 플레이테스트 후보다.
- 공개 출시 전에 §29의 open P0 6개를 모두 닫아야 한다.
