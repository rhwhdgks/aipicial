# AI피셜 Data Lifecycle & Privacy Contract v0.1

문서 상태: **구현 규범 + 외부 검증 게이트**  
기준일: 2026-08-05

이 문서는 앱·Cloudflare·Google에 생기는 모든 주요 데이터의 목적, 위치, 보관, 삭제, 장애 처리를 분리한다. `즉시 삭제`는 **앱이 관리하는 gameplay 사본의 접근 차단/삭제**에만 쓸 수 있으며 Google 사업자 로그나 이미 확정된 신고 증거 사본까지 뜻하지 않는다.

## 1. 데이터 최소화 원칙

1. 계정, 연락처, 광고 ID, 위치 권한, 사진 보관함 권한, 마이크 권한은 수집·요청하지 않는다.
2. 사진은 앱 내 전면 카메라에서만 만들고 Photos에 저장하지 않는다.
3. 원본 IP, 닉네임, 방 코드, 답변, 사진 bytes를 제품 분석 데이터에 넣지 않는다.
4. gameplay/abuse/analytics 저장소와 접근 권한을 분리한다.
5. 사용자 콘텐츠는 production Gemini의 활성 billing Paid Service에만 보낸다. 무료 서비스에는 보내지 않는다.
6. 데이터 종류마다 짧은 TTL과 삭제 주체를 둔다. `방 종료 시 정리` 하나에 의존하지 않는다.
7. 신고·법적 의무를 제외하고 장기 개인 프로필·전적·사진첩을 만들지 않는다.

## 2. 수집 전 고지와 동의

### 2.1 참가자별 동의

방장이 다른 참가자를 대신해 동의할 수 없다. 각 기기에서 다음을 완료해야 게임 입력 자격이 생긴다.

| 동의 | 시점 | 필수 고지 | 거부/철회 결과 |
|---|---|---|---|
| 서비스·UGC 규칙 | 첫 방 참가 전 | 금지 콘텐츠, 신고·차단, 대면 친구방임, nickname/text 표시 전 안전처리의 선정 사업자 이름·전송 항목·목적 | 방 read·관전·참가 불가 |
| 제3자 AI 전송 | room에서 `ACTIVE/READY`가 되기 전 | 텍스트/사진이 Google Gemini로 전송되는 위치·목적, 앱 삭제와 Google 보관 차이, 정책 링크 | room 관전만 가능; ready 대상에서 제외 |
| 사진 촬영·업로드 | 첫 사진 게임 촬영 전 | 본인 1명, 같은 방 일시 표시, screenshot 통제 불가, gameplay 최대5분, 신고 사본 최대7일, 선정 photo-safety 사업자 이름·전송 목적 | ACT/LIAR 관전자만 가능 |
| 카메라 OS 권한 | 실제 촬영 직전 | `NSCameraUsageDescription`에 구체 목적 | 사진 게임 관전자, 설정 이동 안내 |

- Apple Guideline 5.1.2(i)에 맞춰 제3자 AI 이름과 전송 목적을 동의 화면에 명시한다.
- AI 동의는 버전, 동의 시각, room/participant pseudonym만 방 수명 동안 서버에 저장하고 콘텐츠를 붙이지 않는다. 콘텐츠 없는 consent event는 운영 증빙으로 7일 보관한다.
- 기기에는 현재 consentVersion만 Keychain에 보관한다. 철회 transaction은 서버에서 먼저 `aiConsent=false`를 commit하고 새 dispatch authorization을 차단한 뒤 기기 값을 삭제한다. State §4.2의 5초 single-use authorization commit이 outbound와 철회의 선형화 지점이다. 철회가 먼저면 새 bytes를 보내지 않는다. 병렬 judge child 때문에 철회 전에 **이미 commit된 attempt별 authorization이 복수일 수 있고**, 이들은 각각 승인된 in-flight 요청이라 물리 취소를 보장하지 않는다. 결과 commit 전 철회면 그 callback을 모두 폐기하고 `VOID_CONSENT_WITHDRAWN`으로 닫는다. DRAFT는 결과 없이 abort하고, 결과가 먼저 commit됐다면 점수는 유지한다.
- authorization은 목적별로 consent를 섞어 쓰지 않는다. 각 canonical subject의 ID와 required 상태+version을 정렬한 exact set은 `NICKNAME_SAFETY/GAME_TEXT_SAFETY={age,base,service}`, `PHOTO_SAFETY={age,base,service,photo}`, `GEMINI_TEXT_JUDGE={age,base,service,AI}`, `GEMINI_PHOTO_JUDGE` 및 photo-derived judge=`{age,base,service,AI,photo}`다. photo는 photo owner, AI는 Gemini 입력의 모든 subject에 적용하고 공통 age/base/service는 모든 purpose에 포함한다. safety 목적에는 AI consent를 요구하지 않으므로 base/photo 동의문이 선정 safety processor를 명시해야 한다. membership은 이미 수락된 입력의 leave 규칙과 별개다. `(jobId,attemptId,providerPurpose)`는 UNIQUE이고 first-writer의 불변 `dispatchAuthId`, exact claimant/input/payload/vector hash replay만 허용한다. room restricted state만 raw inputHash·payloadHash·consent/access vector를 보유하며 raw inputHash는 digest input에서도 제외한다. room은 `HMAC-SHA-256(K_dispatch[environment,digestKeyVersion], deterministic-CBOR(["AIPICIAL_DISPATCH_BINDING_V1",environment,reservationId,consumeId,authId,claimantId,jobId,attemptId,providerPurpose,logicalOperationKind,logicalOperationId,payloadHash,requiredConsentVectorHash,abuseAccessVectorHash]))`로 domain 뒤 13-field `dispatchBindingDigest`를 계산한다. encoding은 RFC 8949 deterministic mode, ID/hash는 byte string, enum은 versioned integer registry다. CostGate·AbuseGate receipt/outbox/log에는 digest와 `digestKeyVersion`, 필요한 opaque ID/state/timestamp만 전달하고 raw payloadHash·vector·claimant tuple을 복제하지 않는다. receipt는 이 digest와 auth/reservation/consume ID에 exact bind하며 다른 claimant/auth/`digestKeyVersion` replay는0이다. CostGate 조회 결과는 signed `DISPATCHED`, generation-qualified `NO_DISPATCH`, `UNKNOWN`의 세 갈래다. `DISPATCHED`면 AbuseGate가 같은 transaction에서 current sanction·age를 다시 읽어 exact-current일 때만 `CONSUMED`, higher PENDING/ACTIVE sanction 또는 RESCINDED/higher age면 `REJECTED_ACCESS_FENCE_NO_SEND`; `NO_DISPATCH`만 `RELEASED`, `UNKNOWN`은 `DISPATCH_FENCED`를 유지해 hold/retry한다. CostGate DISPATCHED만으로 consume·release를 추정하지 않는다. 최초 `SEND_STARTED` CAS winner 응답만 exact hash의 usable one-time permit을 포함하고 같은 auth의 응답 replay·동시 loser는 `ALREADY_SEND_STARTED_NO_PERMIT`만 받는다. permit 응답 유실·process crash·payload 유실 뒤 서버는 permit/payload를 재발급·재읽기·재전송하지 않으며 worker는 자동 HTTP/SDK retry 없이 그 live invocation에서 최대1회만 provider를 시작한다.
- content acceptance 경계는 text `ALLOW_COMMITTED`, photo `FINAL_PHOTO_ALLOW_COMMITTED`, 선택/표의 accepted transaction이다. nonterminal membership은 오직 AI consent grant/withdraw transaction에서 `ACTIVE↔OBSERVER`가 가능하고, withdrawal은 ready=false, grant도 ACTIVE+ready=false로만 돌아와 current roundRoster를 바꾸지 않는다. terminal 전이는 `ACTIVE/OBSERVER→LEFT|KICKED`로만 단조이며 reconnect·rejoin·callback이 되돌리지 않는다. 다시 들어오려면 새 participantId의 새 JOIN을 거친다. LEFT/KICKED가 text/photo acceptance보다 먼저면 pending 원문/auth/upload/safety를 terminal+delete하고 `membershipEndReason=LEFT|KICKED`와 final missing만 남긴다. 아직 `AUTHORIZED/CLAIMED`인 provider auth만 `CANCELLED_MEMBERSHIP_ENDED`로 닫고, 이미 `SEND_STARTED/RESPONSE_RECEIVED/UNKNOWN_AFTER_DISPATCH` 또는 다른 terminal인 provider·비용 상태는 덮어쓰거나 뒤로 돌리지 않은 채 gameplay callback effect만0으로 만든다. 늦은 callback/finalize는 저장·표시·전송 effect0이고 재접속으로 부활하지 않는다. acceptance가 먼저인 canonical input은 원래 room TTL까지 유지한다. disconnect/OFFLINE_EXPIRED는 membership 종료가 아니므로 pending lifecycle을 취소하지 않는다.
- 철회는 이후 전송을 막지만 이미 전송된 Google abuse-monitoring 기록이나 먼저 commit된 신고 evidence를 앱이 소급 삭제한다고 약속하지 않는다.
- 기본 서비스·UGC 동의 철회는 `baseConsentValid=false`를 먼저 commit하고 reconnect token·active binding·content read/input/host 권한을 같은 transaction에서 회수한다. 대상이 current `roundRoster` 또는 canonical judge subject이면 DRAFT는 `ABORTED_ELIGIBILITY_CHANGE`, ACTIVE 결과 미commit round는 `VOID_BASE_CONSENT_WITHDRAWN`; observer·다른 round record 철회만으로 진행 중 round를 무효화하지 않는다. 본인의 canonical gameplay content를 즉시 hide/delete하고, 이미 `REPORT_WON`인 별도 evidence나 먼저 승인된 provider 기록은 각 retention 계약을 따른다.
- 운영자 서비스 제재는 동의 철회가 아니라 AbuseGate 접근 결정이다. `PENDING_PROPAGATION`이 모든 active room ref에서 승인되기 전에는 ACTIVE로 표시하지 않는다. room 적용은 `serviceAccessValid=false`, token/socket/read/input/host 회수와 content hide를 한 transaction에서 수행한다. current `roundRoster`/judge subject만 DRAFT `ABORTED_SERVICE_SANCTION`, ACTIVE 결과 미commit `VOID_SERVICE_SANCTION`이고 observer·다른 round record는 round를 유지한다. 제재 후 재접속은 금지하며, 만료·해제 뒤에도 old token/content/round를 복원하지 않고 새 JOIN만 허용한다.
- [외부 검증 필요] 최종 한국어 동의·국외이전 문구는 개인정보 법률 검토를 통과해야 한다.

### 2.2 연령 데이터

- 한국 우선 출시의 서비스 최소 연령은 19세다. 글로벌 확대 시 최소 18세다.
- 지원 OS에서 Declared Age Range의 lower bound를 한국 19로 요청한다. 미달·공유 거부·오류는 입장 fail-closed다.
- 정확한 생년월일을 서버에 저장하지 않는다. room에는 허용/미달/없음 age band와 gate version만 room 수명 동안 둔다. AbuseGate에는 `abuseSubjectKey`별 `VALID/RESCINDED`, 단조 `ageGateVersion`, 검증된 Apple transaction binding만 content-free 상태로 두며 last active room+30일 뒤 삭제한다.
- 지원 OS에서는 기기가 읽은 signed AppTransaction의 `appTransactionId`를 install HMAC와 매핑해 `RESCIND_CONSENT`를 처리한다. 원본 JWS는 검증 직후 버리고 mapping은 last active room+30일, notificationUUID 멱등 record는30일 뒤 삭제한다. 검증된 RESCIND는 AbuseGate에 먼저 commit해 새 participantId를 포함한 JOIN/CONNECT/AI/photo를 fail-closed하고 모든 `PENDING/FINALIZED_PENDING_ROOM_COMMIT/ROOM_COMMITTED_PENDING_GATE_ACTIVE/ACTIVE activeRoomRef`에 fanout한다. room transaction은 비노출 stage를 `NEVER_VISIBLE_ACCESS_FENCED`로, visible participant는 새 전송·다음 round와 함께 기존 content read/snapshot/delta/host action 차단 및 reconnect token version/hash·active binding revoke로 처리한다. 더 최신 Apple-signed declaration이 승인된 lower-bound gate를 통과한 경우에만 높은 version의 `VALID`로 바꾸며 old room token/content/round는 부활하지 않는다. `appAccountToken`을 이 용도로 쓰지 않는다.
- [외부 검증 필요] Declared Age Range가 없는 iOS 17~25 대체 방식은 법률/Google 약관 승인이 없으면 production에서 비활성화한다.

## 3. 사진 데이터 계층

### 3.1 기기 촬영 원본

| 항목 | 계약 |
|---|---|
| 위치 | iPhone 앱 프로세스 메모리만 |
| 목적 | 프레이밍·기기 안전 보조·JPEG 파생본 생성 |
| 금지 | Photos/Files/Core Data/일반 디스크 cache/analytics/crash attachment 기록 |
| 보관 | 해당 촬영을 버리거나 최종 JPEG 생성·업로드 완료 확인 시 즉시 메모리 해제 |
| 장애 | 앱 종료 시 OS 메모리와 함께 소실. 복구 기능 없음 |

SCA 결과는 기기 내 표시 보호에만 사용한다. `isSensitive`, detected type, 이미지 fingerprint를 서버·운영자·분석으로 보내거나 저장하지 않는다. SCA가 비활성화되어도 안전 통과로 간주하지 않고 서버 검사를 반드시 거친다.

### 3.2 gameplay 사진

업로드되는 것은 EXIF를 제거하고 방향·크기·압축을 정규화한 JPEG 한 장이다.

| 항목 | 계약 |
|---|---|
| 위치 | private·non-cached Cloudflare R2 gameplay bucket |
| 목적 | 서버 안전검사, Gemini 판정, 같은 방 결과 표시 |
| 연결 메타 | opaque objectId, roomId/roundId/participantId의 내부 참조, SHA-256, size, `uploadAnchorAt/storedAt`, create/delete state |
| 읽기 | Worker의 participant/round-scoped 단기 authorization만. public URL/custom domain 없음 |
| 정상 삭제 trigger | 결과 사진 신고창 15초 종료, 소유자 delete-now, 라운드 무효, 방 종료 중 가장 빠른 것 |
| 논리 접근 종료 | 정상 삭제 trigger가 commit되는 즉시. 늦어도 `uploadAnchorAt+2분30초` `PHOTO_HARD_DELETE`가 모든 read authorization을 revoke |
| 물리 부재 hard deadline | R2 PUT 전의 `uploadAnchorAt+5분`에 object가 HEAD not-found여야 함. 일반 사용자 고지의 ‘업로드 후 최대5분’보다 보수적으로 이른 anchor |
| 선행 삭제 일정 | global coordinator가 R2 PUT 허가 전 `uploadAnchorAt`과 +2분30초 delete start, +4분 verify, +5분 absence deadline을 한 transaction에서 각각 독립 생성 |
| 삭제 주체 | 직접 R2 DELETE → idempotent Queue retry → DO/global due-event·30초 sweeper → R2 lifecycle 장기 안전망 |
| 삭제 증명 | content 없는 tombstone에 objectId hash, 생성/trigger/시도/성공 시각, 사유, HEAD not-found 검증 |

- client는 credential 요청마다 CSPRNG 32-byte raw bearer를 만들고 최초 인증 HTTPS body와 이후 bodyless claim Authorization에서만 사용하며 process memory에만 둔다. 서버는 environment 전용 HMAC/commitment만 저장한다. destination/tombstone pre-registration 뒤 supported tier는 current issuance vector, unsupported tier만 추가 `INSTALL_PHOTO` quota까지 통과해 ISSUED가 된다. 발급 응답은 `authId,generation,objectId(opaque),fixedClaimEndpoint,claimBy,maxBytes,mime,declaredHash`만 포함하고 secret·bucket/key/path는0이다.
- 첫 요청 `/upload/claim`은 사진 bytes가 없고 `Content-Length:0`, State §14의 exact header allowlist, `Transfer-Encoding/Content-Encoding/Trailer` 부재를 요구한다. 모든 tier가 `PHOTO_UPLOAD_CLAIM_FENCE`를 통과해야 하며 PENDING resolve는 same live Worker/same claimant의 bounded poll뿐이다. room 최초 WRITE_CLAIMED grant를 직접 관찰한 Worker만 자기 memory의 raw body permit을 `Cache-Control:no-store` 응답으로 한 번 보낸다. permit은 Worker Cache API/CDN/DB/log/trace/Queue/replay에0이고 iOS cache-disabled ephemeral request memory에만 있다. HTTP/Worker 종료·응답 유실·client retry·background CONSUMED는 raw permit을 복구하지 않는다.
- 두 번째 `/upload/body`는 permit을 받은 client가 자동 retry 없이 한 번 호출한다. application allowlist는 `Authorization: BodyPermit`, `X-Upload-Auth-Id`, `X-Upload-Generation`, `X-Declared-SHA256`, `Content-Type`, `Content-Length`뿐이며 추가 application header와 `Content-Encoding/Transfer-Encoding/Trailer`는 거절한다. application read 전에 `Content-Length==declaredSize≤500KB`, `Content-Type=image/jpeg`, declared hash를 검사하고 room이 current membership/base/photo/age/service·bound version을 재검사한 최초 `BODY_ACCEPT_STARTED`만 body read를 허용한다. reader는 500KB+1번째 byte에서 abort한다. 이 transaction이 bytes 승인 선형화점이다. 철회·room close·remote-off가 먼저면 WRITE_CLAIMED를 revoke/fence해 body0이다. BODY_ACCEPT_STARTED가 먼저면 exact invocation은 기존 `claimHardEndsAt≤WRITE_CLAIMED+5초`까지만 진행 가능하나 즉시 `readVisible=false/finalize0/deleteAfterLease=true`다. regrant는 old auth를 부활시키지 않는다.
- Worker의 gameplay JPEG byte view/reference는 R2 PUT callback·local reject·Cost reject/unknown·claimHardEndsAt·round terminal·Worker 종료 중 가장 이른 때 전부 해제하고, 소유한 mutable buffer는 best-effort overwrite한다. runtime/immutable transport buffer의 cryptographic zeroization은 주장하지 않으며 trace/exception/Queue copy는0이다.
- bytes 전송은 coordinator가 `PUT_STARTED/uploadAnchorAt/writeLeaseEndsAt`과 `PHOTO_HARD_DELETE(+2분30초)/PHOTO_DELETE_VERIFY(+4분)/PHOTO_ABSENCE_DEADLINE(+5분)`을 같은 transaction에 처음 commit한 뒤에만 시작한다. pre-registration은 세 photo timer를 만들지 않는다. R2 성공 commit 시각이 storedAt이고 안전검사8초는 storedAt 기준이다. room의 participantPhotoStates는 exact authId/generation/claimant receipt를 CAS해 `BODY_PERMIT_ISSUED→BODY_ACCEPT_STARTED→PUT_STARTED→STORED_PENDING_FINALIZE`로 단조 투영하며 old generation·terminal state·duplicate는 no-op이다. response loss status는 이 state만 복원하고 권한을 재발급하지 않는다. finalize와 safety ALLOW는 current membership/access/version과 post-body revoke=false를 재검사한다. 같은 auth/permit/body/PUT permission은 재발급·자동 retry하지 않는다.
- auth/permit expiry와 local MIME/size/hash/JPEG reject는 destination DELETE+HEAD terminal 뒤 time/attempt가 남을 때만 retry, 아니면 FINAL_MISSING이다. Cost status unknown, DISPATCHED 뒤 pre-PUT crash, PUT_STARTED 뒤 timely stored receipt 부재는 `FINAL_UNKNOWN(UPLOAD_OUTCOME_UNKNOWN)`+즉시 전체 round void다. known Cost admission 거절은 `VOID_REMOTE_STOP`이다. crash 복구는 client retry가 아니라 write-lease reconcile·DELETE·HEAD만 수행한다.
- app process kill로 raw bearer를 잃으면 서버가 다시 알려주지 않는다. client는 old auth revoke를 요청하고 coordinator의 destination DELETE+HEAD terminal receipt가 확인된 뒤에만 촬영 시간과 라운드당 최대2회가 남아 있을 때 새 secret/auth attempt를 만든다. revoke receipt 없이 새 auth를 발급하지 않는다.
- delete trigger가 commit되는 즉시 모든 read authorization을 무효화하고 UI에서 가린다. 물리 DELETE 재시도 중에도 사용자에게 다시 보이지 않는다.
- R2 DELETE 성공 뒤 HEAD가 not-found임을 기록한다. R2의 강한 일관성을 이용하되 custom cache를 두지 않는다.
- +2분30초 start는 내부 Alarm 60초 지연 뒤에도 +3분30초에 삭제를 시작하게 해 +5분까지 90초 물리 여유를 남긴다. release 환경의 장애주입 delete+HEAD p99.99가 30초 이하여야 하며, 넘으면 일정만 임의 조정하지 않고 새 lifecycle contract와 fault evidence 승인 전 photo flag를 켜지 않는다. +4분 verify에서 object 존재/확인불가는 즉시 photo remote-off·재삭제하고, +5분 absence event는 tombstone에 HEAD not-found가 없으면 지연 여부와 무관하게 P0 breach로 기록한다.
- write lease의 플랫폼 hard bound≤5초와 process kill/redeploy를 포함한 10,000건 late-write resurrection0을 target account에서 증명하지 못하면 photo flag는 off다. delete trigger 후 30초 active sweep은 terminal HEAD not-found 또는 +5분 P0 판정까지 지속하고, terminal 뒤에는 sweep을 멈춘다. content-free tombstone만 30일 남긴다.
- R2 lifecycle은 공식상 만료 뒤 대부분 24시간 이내 처리되지만 큰 bucket 등에서는 더 늦을 수 있어 5분 수단이나 완료 증거로 사용하지 않는다.
- 업로드 후 5분이 지났는데 object가 남아 있으면 P0 privacy incident다. 새 사진 라운드를 remote-off하고 즉시 경보·재삭제한다.
- round의 가장 이른 anchor cutoff가 뒤에 업로드된 object의 개별 cutoff보다 빠르면 공정성과 단일 report window를 위해 그 round의 모든 gameplay object를 더 일찍 삭제한다. 어떤 경우에도 object별 anchor+5분 시한을 늘리지 않는다.

### 3.3 사진 파생 데이터

| 데이터 | 위치 | 목적 | 보관 | 삭제/장애 |
|---|---|---|---|---|
| 정규화 JPEG | R2 gameplay | §3.2 | §3.2 | §3.2 |
| 안전검사 구조 결과 | DO round state | 공개 전 gate | 결과 commit transaction에서 즉시 삭제, 장애 시 result+5분 hard purge | 안전 원문·자유 설명 저장 금지. content-free terminal job tombstone만 room close까지 |
| ACT 관찰 구조(`gaze` 등) | DO round state | 2단계 판정 | 점수/result commit transaction에서 즉시 삭제, 장애 시 result+5분 hard purge | 민감 속성·자유 텍스트 금지. job 실패 시 전체 round void |
| criterion score/evidenceTag | DO | 결과·짧은 이유·재접속 | 파티 종료 또는 마지막 연결 후60초 | room delete로 제거; 품질 집계에는 비식별 aggregate만 |
| 클라이언트 표시 bitmap | 앱 메모리 | 같은 방 공개 | 화면 이탈·삭제 event·background 즉시 purge | 디스크 cache 금지, `no-store`; screenshot은 앱이 삭제할 수 없음을 사전 고지 |
| 썸네일/얼굴 embedding/OCR 원문 | 없음 | 사용하지 않음 | 생성 금지 | 존재하면 출시 차단 결함 |

읽을 수 있는 텍스트 존재 여부 boolean은 안전결정에만 쓰고 OCR 문자열 자체는 만들거나 저장하지 않는다.

## 4. 신고 사본과 `내 사진 지금 삭제` 경쟁

### 4.1 분리 원칙

- `GAMEPLAY` object와 `EVIDENCE` object는 서로 다른 bucket/key domain, 암호화·접근 역할, lifecycle record를 가진다.
- gameplay key를 evidence로 단순 상태 변경하지 않는다. 신고가 먼저 이기면 별도 암호화 사본을 만든 뒤 gameplay를 삭제한다.
- evidence는 참가자·방장·일반 운영 화면에서 읽을 수 없고 지정 안전 운영자만 case 단위로 접근한다.
- environment별 singleton SQLite-backed `EvidenceCoordinator`가 photo/text evidence lifecycle과 `evidenceCaptureGate={ON|GRACEFUL_OFF|EMERGENCY_OFF,switchVersion,committedAt}`의 유일한 쓰기 권위다. room cache·환경변수·비용 row는 write 허용 권위가 아니다. photo `PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED`, text `TEXT_ROW_WRITE_STARTED`, 각 seal과 gate 변경을 같은 직렬화 영역에서 CAS한다.
- GRACEFUL_OFF가 `PHOTO_CRYPTO_AUTHORIZED`보다 먼저면 photo DEK 생성·암호화·KMS wrap·wrapped-DEK row insert가0이고, `COPY_PUT_STARTED`보다 먼저면 새 photo ciphertext object PUT·seal도0이다. photo crypto authorization만 GRACEFUL보다 먼저이고 PUT start가 뒤인 generation은 permit을 revoke하고 잠재 wrapped-DEK row와 photo ciphertext object를 삭제한다. `COPY_PUT_STARTED` 또는 text `TEXT_ROW_WRITE_STARTED`가 GRACEFUL보다 먼저인 exact generation만 기존 lease/deadline 안에 seal할 수 있다. EMERGENCY_OFF가 먼저면 새 crypto/write-start·seal0이며 이미 시작됐더라도 미봉인 generation은 fence·permit/auth revoke와 해당 wrapped-DEK row, photo ciphertext object 또는 encrypted text SQL row 삭제다. EMERGENCY보다 먼저 seal된 evidence만 retention을 유지한다. gate 상태가 불명이면 새 crypto/write-start/seal을 fail-closed하고 미봉인 bytes를 read-deny한 채 상태 조회·삭제를 재시도한다.

### 4.2 원자적 선착순 규칙

각 사진 record에 서버가 직렬화하는 `evidenceDecision`을 둔다. **클라이언트 시각이 아니라 서버 commit 순서**가 승자를 정한다.

#### REPORT가 먼저 commit

1. 신고자에게 ‘안전 검토용 별도 사본 최대7일’ 확인을 받는다.
2. record를 `REPORT_WON/RESERVED(generation=n)`로 commit하고 gameplay read를 즉시 차단한다. generation-qualified destination key와 deletion lifecycle/tombstone은 write auth보다 먼저 등록한다.
3. source read는 report commit 뒤 즉시 시작하며 gameplay report window를 넘겨 새로 시작할 수 없다. bytes를 이미 메모리에 받은 Worker/Queue만 `sourceReadCompletedAt`, evidence-secret HMAC `sourceCommitment`, stable claimantId/workId와 함께 evidence coordinator의 5초 `COPY_AUTHORIZED`를 commit하고 `EVIDENCE_COPY_AUTH_EXPIRE(authExpiresAt)`를 만든다. raw source hash는 process memory에서 commitment 계산·검증 후 폐기하며 coordinator row/seal predicate/log에는0이다. 이후 별도 CostGate DO에서 `(reservationId,costKind=EVIDENCE_OPTION,copyAuthId,generation)`로 `RESERVED→DISPATCHED` CAS receipt를 받는다. **이때까지 photo DEK 생성·AES-GCM 암호화·KMS wrap·wrapped-DEK row insert는0이다.** 같은 claimant는 cost receipt를 제시하고 coordinator가 current generation/copyAuth/case/source/deadline, planned algorithm/AAD/key-slot과 authoritative gate를 같은 직렬화 영역에서 검사해 `PHOTO_CRYPTO_AUTHORIZED`, `cryptoAuthId`, `cryptoAuthorizedAt`, `cryptoLeaseEndsAt=min(now+5초,authExpiresAt,copyDeadline,retentionEndAt)`, `EVIDENCE_CRYPTO_AUTH_EXPIRE(cryptoLeaseEndsAt)`, `EVIDENCE_CRYPTO_ARTIFACT_VERIFY(cryptoAuthorizedAt+4분)`, `EVIDENCE_CRYPTO_ARTIFACT_ABSENCE(cryptoAuthorizedAt+5분)`를 한 transaction에 commit한 최초 성공 응답에서만 one-time crypto permit을 받는다. duplicate·응답 재요청은 `ALREADY_AUTHORIZED_NO_PERMIT`이고 응답 유실·process crash에는 permit/평문/DEK/KMS call을 재발급·재실행하지 않는다. 동일 live claimant만 permit으로 per-object DEK·ciphertext·wrapped-DEK/KMS receipt를 한 번 준비하며 generation-qualified wrapped-DEK row insert도 exact cryptoAuthId와 lease를 조건부 검사한다. 그 receipt를 받은 coordinator가 current `PHOTO_CRYPTO_AUTHORIZED`, claimant/generation/모든 commitment·receipt·deadline과 gate를 다시 검사한 뒤에만 R2 PUT 전에 `COPY_PUT_STARTED`, 최대5초 write lease, 별도 `EVIDENCE_WRITE_LEASE_EXPIRE(writeLeaseEndsAt)`, staging+5분 absence를 commit한다. 최초 PUT-start 응답의 same-claimant permit만 암호문 conditional PUT을 한 번 시작하며 duplicate·응답 유실·worker crash에는 permit/PUT을 재발급하지 않는다. copy-auth expiry, crypto-auth expiry, crypto artifact verify/absence, write-lease expiry는 서로 다른 due-event/idempotency key이며 어느 앞 event도 뒤 event를 대신하거나 생성하지 않는다. CostGate·EvidenceCoordinator·KMS를 원자 transaction으로 간주하지 않는다. lease 전 exact callback만 `STORED_PENDING_SEAL`이 되고 그 receipt만 seal/recovery할 수 있다. encryption/wrap 실패는 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`이며 평문 PUT은 금지한다.
4. 복사 성공 여부와 관계없이 gameplay object는 report-window 종료 또는 더 이른 privacy trigger에서 삭제한다. REPORT_WON도 source TTL을 연장하지 않는다. 종료 전에 이미 메모리 read 완료와 `COPY_AUTHORIZED`를 commit한 같은 claimant만 copy deadline까지 CostGate dispatch와 destination PUT을 계속할 수 있고, 아직 source를 읽지 못했으면 metadata-only다.
5. 성공하면 evidence는 검토 완료 또는 7일 중 빠른 시점까지, 실패하면 사진 없는 metadata-only report로 처리한다.
6. 이후 소유자 delete-now는 gameplay를 삭제/가리지만 먼저 확정된 evidence retention을 취소하지 않는다. 삭제 확인창에 이를 표시한다.

evidence worker의 source bytes는 메모리에만 두고 cache/disk/log/Queue body에 넣지 않는다. COPY_PUT callback, auth/copy deadline, case close, worker termination 중 먼저 온 시점에 참조를 폐기하며 재시작 worker는 report window 안의 source에서만 새로 읽을 수 있다.

#### DELETE_NOW가 먼저 commit

1. record를 `DELETE_WON`으로 commit하고 모든 read를 즉시 차단한다.
2. gameplay object를 직접 삭제하고 재시도 작업을 만든다.
3. 이후 신고는 metadata-only case만 만들 수 있다. 사진 사본을 새로 생성하거나 복구하지 않는다.
4. 이미 Gemini로 전송된 데이터의 사업자 로그에는 영향을 주지 않는다.

#### 동시·중복·장애

- 같은 transaction serializer/CAS에서 먼저 성공한 하나만 사진 사본 권한을 얻는다.
- REPORT/DELETE 재전송은 같은 decision을 반환한다.
- evidence copy가 timeout/실패해도 gameplay 삭제를 늦추지 않는다. `EVIDENCE_COPY_DEADLINE`은 destination seal 기한이지 gameplay source 보관 기한이 아니다.
- Worker crash 뒤 아직 source window 안이고 `COPY_AUTHORIZED` 전이면 Queue가 같은 generation/key/source content로 source read를 처음부터 한 번 시도할 수 있다. `COPY_AUTHORIZED` 뒤에는 같은 in-memory claimant의 exact saga 재전달만 허용하고 새 claimant/source read/crypto/PUT permit은 만들지 않는다. CostGate dispatch 뒤 `PHOTO_CRYPTO_AUTHORIZED` 전 crash는 DISPATCHED worst-case를 유지하되 DEK·KMS·wrapped-DEK row·photo ciphertext object side effect0으로 terminal reconcile한다. crypto authorization 뒤 `COPY_PUT_STARTED` 전 crash·응답 유실은 crypto permit을 재발급하지 않고 generation fence, unwrap revoke, wrapped-DEK row delete/lookup-not-found와 photo ciphertext object HEAD not-found까지 수행한 뒤 child create/storage actual을 one-effect reconcile한다. `NO_FUTURE_EVIDENCE_PUT`은 모든 copy/crypto/PUT permit이 terminal이고 crypto lease가 끝났으며 future wrapped-DEK row insert가 generation fence로 불가능하고 해당 wrapped-DEK row와 photo ciphertext object 부재가 각각 증명되기 전에는 발급하지 않는다. HEAD/Queue/key operation actual은 별도 `LIFECYCLE_OPERATION` line에만 one-effect 기록한다. object별 `min(report commit+60초, uploadAnchorAt+2분25초)` 안에 봉인되지 않으면 coordinator가 generation을 올리고 `METADATA_ONLY_DEADLINE`으로 닫아 unused auth를 revoke한다. gameplay source는 report-window end 또는 더 이른 trigger에서 이미 삭제되며 `REPORT_WON`은 anchor+2분30초 삭제 시작이나 +5분 물리 부재 시한을 연장하지 않는다.
- case close/copy deadline보다 `COPY_PUT_STARTED`가 먼저여서 PUT이 in-flight일 수는 있다. seal은 `current generation + STORED_PENDING_SEAL + storedAt<writeLeaseEndsAt + copyAuthId + cryptoAuthId + destination key + sourceCommitment + ciphertextHash/ciphertextSize + wrappedKeyReceipt/KMS keyVersion + algorithm/AAD version + caseId + copyDeadline + retentionEndAt exact 일치 + case open + serverNow<copyDeadline + serverNow<retentionEndAt`을 함께 CAS해야 한다. raw source hash는 lifecycle/seal predicate에 없다. authoritative gate는 ON, 또는 GRACEFUL_OFF이면서 exact write-start commit이 switch보다 앞선 경우여야 한다. EMERGENCY_OFF에서는 새 seal0이고 generation fence+delete다. exact deadline은 만료다. 단순 PUT_STARTED+HEAD, late callback, 어느 조건 불일치도 evidence를 부활시키지 않고 staging key를 `DELETE_REQUESTED`로 전환한다. seal 성공은 같은 key를 copy/move하지 않고 `SEALED_EVIDENCE`로 재분류하며 unsealed-staging +5분 absence event를 `PROMOTED_NOOP` terminal로 닫는다. 그때부터 §4.3의 evidence retention events만 지배한다. auth 전에 모든 destination key가 lifecycle에 선등록되므로 callback 유실 뒤에도30초 sweep과 unsealed staging anchor+5분 absence가 삭제한다. evidence conditional PUT hard-flight≤5초·10,000건 late resurrection0은 photo release gate다.
- evidence가 이미 봉인된 뒤 운영자 삭제가 실패하면 Queue+DLQ+즉시 경보를 쓰며 7일 hard deadline 초과는 P0 incident다.
- LIAR 사진이 `LIAR_DISCUSSION` 진입 뒤 result commit 전 안전 신고되면 vote·guess·semantic judge·confirm phase와 무관하게 report CAS와 동시에 모든 화면에서 가리고 라운드를 privacy void로 닫는다. owner delete도 같은 범위에서 void다. 결과 commit 뒤의 ACT/LIAR 신고는 이미 확정된 점수는 바꾸지 않는다.

### 4.3 신고 evidence 수명

| 항목 | 계약 |
|---|---|
| 목적 | 나체·폭력·괴롭힘 등 안전 신고 확인과 서비스 제재 |
| 위치 | private R2 evidence bucket, gameplay와 분리된 access role/암호화 context |
| 보관 | `retentionEndAt=min(운영 검토 완료 시각, 신고 commit+7일)`. 이 시각부터 논리 접근 금지 |
| 접근 로그 | caseId, 운영자, 시각, action만 30일; 사진 bytes를 로그에 넣지 않음 |
| 논리 접근 종료 | case close 또는 신고+7일 중 빠른 시각. 운영 검토 중에도 일반 참가자 접근은 처음부터 없음 |
| 물리 삭제 | 조기 case close면 그 시각 delete start, `min(close+10분, 신고+6일23시간55분)` verify, `min(close+15분, 신고+7일)` physical absence. 미종결이면 신고+6일23시간45분 start, +6일23시간55분 verify, +7일 absence. Queue/DLQ와 5분 sweep, evidence lifecycle 안전망 병행 |
| 공유 | 법적 의무가 있는 경우 외에는 외부 공개·모델 학습·품질 분석 금지 |

위 식에서 case가 아직 닫히지 않았으면 `caseClosedAt=+∞`로 계산한다. 따라서 미종결 case의 `retentionEndAt`은 report+7일이고, 이후 조기 close가 commit되면 그 시각으로 단조 감소할 뿐 늘어나지 않는다.

[외부 검증 필요] P0-2 법률 검토에서 적법한 보존명령·수사협조 때문에 7일을 넘기는 narrowly scoped legal hold가 필요한지 결정한다. 승인 전 구현 baseline에는 hold 기능이 없고 7일 hard delete를 지킨다. 예외가 필요하다는 승인이 나면 적용 사유·최대 기간·접근권한·통지/이의 절차를 이 문서와 동의/App Privacy에 명시하는 새 contract version 없이는 출시하지 않는다.

미종결 fallback용 evidence 세 due-event는 report commit 때 독립적으로 만든다. case close가 먼저 생기면 더 이른 start/verify/absence event를 한 transaction에서 추가·당기며 기존 늦은 event는 terminal state에서 no-op한다. delete start/verify Alarm이 늦거나 worker가 실패해도 5분 sweep과 Queue가 새 absence deadline 전에 재시도한다. 조기 close+15분 또는 report+7일 중 빠른 시점에 HEAD not-found 증명이 없으면 접근을 봉쇄한 채 P0 incident로 기록하고 삭제를 계속한다. `최대7일`은 논리 가림만이 아니라 물리 object 부재 deadline을 뜻한다.

### 4.4 evidence 암호화·키 수명 계약

- gameplay bucket은 private access와 cloud provider의 저장 암호화를 사용하되 별도 application DEK를 만들지 않는다. 사진·텍스트 **신고 evidence만** application-level envelope encryption을 추가한다.
- photo ciphertext object 또는 encrypted text SQL row마다 CSPRNG 256-bit DEK를 새로 만들고 `AES-256-GCM`으로 암호화한다. nonce는 같은 DEK에서 절대 재사용하지 않으며 AAD는 `contractVersion, caseId, generation, contentType, sourceCommitment, hashVersion`을 canonical encoding한 값이다. `sourceCommitment`는 evidence 전용 secret으로 source digest를 HMAC한 값이며 짧은 text의 raw SHA-256을 영속하지 않는다. ciphertext와 nonce/tag/AAD version·sourceCommitment만 evidence store에 두고 source raw hash는 copy terminal에 삭제한다.
- DEK는 승인된 managed KMS/HSM의 KEK로 wrap하고 wrapped-DEK row·keyVersion·KMS receipt는 photo ciphertext object 및 encrypted text SQL row와 다른 restricted evidence-key store에 둔다. KEK 원문은 앱, Worker/DO/R2/SQL, log에 존재할 수 없고 안전 운영자는 case-scoped authorization과 감사 log 없이는 unwrap할 수 없다. gameplay key, CostGate, AbuseGate, analytics와 key store 권한을 공유하지 않는다.
- photo는 CostGate DISPATCH receipt 뒤 authoritative `PHOTO_CRYPTO_AUTHORIZED`를 먼저 commit한 exact claimant만 DEK 생성·암호화·KMS wrap·wrapped-DEK row insert를 시작할 수 있고, 이 authorization 전 crypto side effect는0이다. crypto 결과가 lease 안에 완성돼 exact receipt를 제시해야 별도 `COPY_PUT_STARTED`와 photo ciphertext object PUT permit을 받을 수 있다. text는 authoritative `TEXT_ROW_WRITE_STARTED` 뒤 encryption/wrap/conditional insert가 lease 안에 완성되지 않으면 평문 evidence를 쓰지 않고 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE` 또는 deadline terminal로 닫는다. text는 write-start 전 DEK 생성·암호화·KMS wrap·wrapped-DEK row/encrypted text SQL row insert가0이다. photo/text 모두 최초 성공 authorization 응답만 usable permit을 포함하며 duplicate response·응답 유실·process crash 뒤 permit/평문/DEK를 재발급하지 않는다. 이미 확정된 신고·전원 hide·gameplay 삭제는 유지한다. worker memory의 plaintext/DEK는 성공 callback, 실패, lease 만료, case close 중 먼저 온 시점에 zeroize/release하고 Queue body·disk·trace에는 넣지 않는다.
- encryption 전에 CostGate receipt도 필수다. photo evidence는 `EVIDENCE_OPTION`, nickname/text evidence는 `(caseId,generation,TEXT_EVIDENCE)`가 selected KMS wrap, wrapped-DEK row와 photo ciphertext object 또는 encrypted text SQL row create·최대7일 storage, 승인된 bounded review worst-case를 예약하고 crypto/write authorization 직전 DISPATCHED여야 한다. cap/CostGate 거절은 `METADATA_ONLY_COST_REJECTED`, authoritative evidenceCapture off는 `METADATA_ONLY_CAPTURE_DISABLED`, encryption/KMS 거절은 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`이며 bytes/key 생성0이다. 신고·hide는 먼저 유지하며 DISPATCHED cost는 actual 또는 worst-case로 one-effect reconcile한다. 기존 wrapped-DEK row, photo ciphertext object, encrypted text SQL row의 revoke·delete·HEAD/lookup verify는 cap/switch와 무관하다.
- `retentionEndAt`에는 먼저 case unwrap 권한을 revoke하고 wrapped-DEK row 삭제를 commit해 crypto-erasure를 만든 뒤 content type에 따라 photo ciphertext object 또는 encrypted text SQL row를 DELETE한다. 조기 close+15분 또는 report+7일 physical deadline에는 **wrapped-DEK row, 모든 photo ciphertext object, 모든 encrypted text SQL row의 해당 case별 부재를 각각** 검증한다. 하나라도 남거나 확인 불가면 P0 incident이며 접근은 계속 봉쇄하고 삭제를 재시도한다. content-free deletion tombstone에는 key/object/row 식별자의 keyed hash와 각 HEAD/lookup status만30일 둔다.
- baseline에는 legal hold가 없다. key backup/replica가 retention을 연장할 수 없도록 selected KMS/HSM의 destroy/backup/rotation/region/access-log 계약을 P0-2 processor inventory에 넣는다.
- **[IA-001 격리 staging 예외]** A gate 뒤 일반 개발은 mock KMS/evidence adapter만 쓴다. 다만 C5/P0-2 closure 증거를 만들 목적에 한해 Security owner와 Privacy owner가 사전 승인한 격리 staging account·bucket·database·key namespace에서 synthetic/non-user evidence bytes와 staging 전용 KMS key를 사용할 수 있다. 승인 artifact에는 owner, provider/법인·지역, DPA 확인 상태, 환경·IAM·network 분리, synthetic dataset provenance, 최대 보관·삭제 시각, wrapped-DEK row·photo ciphertext object·encrypted text SQL row별 absence 결과를 기록한다. 실제 사용자 evidence, production key·credential, production evidence capture는 C5와 P0-2가 모두 닫힐 때까지0이며, 이 예외는 외부 TestFlight/public/production photo 또는 evidence 기능을 허용하지 않는다.
- **[외부 검증 필요·evidence/사진 출시 차단]** KMS/HSM 사업자·법인·처리 지역·DPA·비용·가용성·키 삭제/backup SLA가 아직 선정되지 않았다. 인터페이스와 metadata-only 분기는 구현할 수 있지만 선정 provider의 staging encrypt→unwrap→revoke→hard-delete 검증, `EVIDENCE_OPTION/TEXT_EVIDENCE` CostGate 편입과 Security/Privacy 승인이 끝나기 전 production evidence capture는 off다. UGC 신고는 metadata-only로만 접수하며, 사진 공개 기능 자체도 App Review 신고 운영 요건을 충족하는지 사람 승인을 받아야 한다.

## 5. 게임 텍스트·투표·점수 데이터

| 데이터 | 저장 위치 | 목적 | 보관 기간 | 삭제 주체·장애 처리 |
|---|---|---|---|---|
| 닉네임·participantId·색 | DO | 방 표시·권한 | room logical close까지; 물리 부재는 close+10분 | §5 room close contract; 분석/AI에는 nickname 제외 |
| client capability metadata | room DO에 `clientBuildNumber:uint64`, canonical sorted unique supportedCardSchemaVersions, participant pseudonym | card compatibility·reconnect downgrade fence | room logical close까지; 물리 부재 close+10분 | authenticated first-visible에 초기화하고 same/superset reconnect에서 두 capability를 원자 upgrade한 뒤 projection. Gemini/analytics 전송0; close 실패는 CLOSING_DELETE 재시도/P0 parity |
| SAL 답변 | DO; 판단 중 Gemini 전송 | 점수·결과·재접속 | room logical close까지; 물리 부재는 close+10분 | §5 room close contract; 신고가 먼저 commit된 답변만 evidence case 최대7일 |
| BAL 선택·변론 | DO; 변론은 Gemini 전송 | 팀 판정·점수 | room logical close까지; 물리 부재는 close+10분 | §5 room close contract; 비공개 선택은 reveal 전 수신자 제한 |
| LIAR 역할·직업 추측 | DO; 추측 일부 Gemini 전송 | 승패 | room logical close까지; 물리 부재는 close+10분 | §5 room close contract; reveal 전 secret view 적용 |
| 투표 | DO | LIAR/SAL fallback 계산 | room logical close까지; 물리 부재는 close+10분 | §5 room close contract. 개별 투표 장기 분석 금지 |
| `roundRoster/scoringRoster/scoreSpectatorLocked/scoreEpoch`, immutable roundResult, 라운드 별·누적 점수 | DO | 참가 자격·순위·재접속·점수 reset | room logical close까지; 물리 부재는 close+10분 | round row는 exact roundRoster, 누적/final row는 잠긴 exact scoringRoster. 미잠금이면 누적 rows=[], outsider 제외, locked LEFT/KICKED/access-revoked는 neutral alias+left=true. Rules §3/State §5의 JOIN 초기화·reset clear; 장기 전적 없음 |
| `FinalScorePayloadV1`+recipient tuple | room DO `FINAL` 전용 | HOST_END/MAX_AGE 종료 직전 content-free 점수 전달 | 처리 시각<logicalClose+3.5초일 때만 생성. 논리 접근은 `expiresAt=min(createdAt+3.5초,logicalCloseAt+3.5초)`에 종료; 물리 부재는 `physicalPurgeDeadline=min(createdAt+5분,logicalCloseAt+10분)` | per-binding send marker 뒤 최대1회 best-effort; exact expiry부터 새 send/read/snapshot/delta/reconnect0. overdue cleanup+독립 purge verify+room close sweep으로 물리 삭제하며 deadline 잔존/불명은 P0. late MAX_AGE/EMPTY/AGE-all close에는 생성0 |
| cardId/model/prompt/criterion aggregate | analytics store | 품질·비용 | 최대12개월 | 월별 TTL delete; 답변·nickname·participant/install HMAC와 결합 금지 |
| 안전 신고 텍스트/UGC 사본 | encrypted evidence store + 분리 key store | 신고 검토 | 완료 또는7일 | §4.4의 wrapped-DEK row와 해당 photo ciphertext object 또는 encrypted text SQL row를 각각 삭제·검증. TEXT_EVIDENCE 비용 거절 또는 encryption/KMS 실패는 원인별 metadata-only |
| 신고 결과 metadata | abuse store | 반복 악용·운영 증빙 | 최대30일 | TTL. 원문/사진 미포함 |

- `FinalScorePayloadV1` 허용 필드는 `schemaVersion,deliveryId,scoreEpoch,closeReason,rows[]`이고 row는 `neutralSeatAlias,totalScore,competitionRank,left`뿐이다. nickname·participant/install/connection ID·카드/답/표/역할/사진/신고는 금지한다. recipient tuple은 payload 밖 server delivery state다. sender와 모든 room event는 먼저 overdue를 처리하고 오직 `phase=FINAL && deliveryId=current && serverNow<expiresAt && recipient binding=current && sendAttemptMarkedAt=null`일 때만 새 send를 authorize한다. exact expiry부터 논리 접근은0이며 Alarm 지연이나 물리 row 잔존이 이를 연장하지 않는다. MAX_AGE 처리 시 이미 `serverNow>=logicalCloseAt+3.5초`면 row를 만들지 않으며, `>=logicalCloseAt+10분`이면 즉시 P0 삭제 incident다. 전원 marker 완료 또는 expiry handler는 payload/recipient/marker를 즉시 물리 삭제하고, 별도 `physicalPurgeDeadline=min(createdAt+5분,logicalCloseAt+10분)` verify와 room close+5분 verify/+10분 hard absence가 실패를 재삭제·P0로 처리한다. client는 수신 payload를 disk/cache에 쓰지 않고 화면 종료 또는 수신+3.5초 중 빠른 때 memory에서 지우며 server `expiresAt`을 payload 필드로 추정하지 않는다.
- 텍스트는 표시·Gemini 전송 전에 금지 콘텐츠 필터를 통과한다.
- SAL/BAL/LIAR/nickname 원문은 SQLite-backed DO의 접근 제한 `roundTextContent` canonical row에 owner/field/hash와 `candidateLifecycle`을 함께 둔다. `SAFETY_PENDING` 원문은 safety dispatcher crash 복구에, `ALLOW_COMMITTED` 원문은 Gemini 판정·같은 방 표시·재접속에만 쓴다. provider의 `NONE/ALLOW/BLOCK/UNKNOWN` outcome, job의 `PENDING/TERMINAL/CANCELLED_ROOM_CLOSE` lifecycle, terminalReason은 candidate 상태와 별도 필드다. eventRing에는 원문 대신 수신자별 snapshot 참조/표시 payload만 만들고 operation/AI job log에는 복제하지 않는다. `ALLOW_COMMITTED`면 위 gameplay row의 TTL까지 유지한다. `BLOCKED_ERASED/UNKNOWN_ERASED/DUPLICATE_ERASED/EXPIRED_ERASED/PHASE_INVALIDATED_ERASED/MEMBERSHIP_ENDED_ERASED/CONSENT_WITHDRAWN_ERASED/BASE_CONSENT_WITHDRAWN_ERASED/ACCESS_RESCINDED_ERASED/SERVICE_SANCTION_ERASED/CANCELLED_ROOM_CLOSE_ERASED`는 terminal transaction에서 원문 row를 삭제하고 content 없는 enum만 phase 종료까지 둔다. branch는 각각 `TERMINAL/PHASE_INVALIDATED`, `TERMINAL/MEMBERSHIP_ENDED`+`membershipEndReason=LEFT|KICKED`, `TERMINAL/CONSENT_WITHDRAWN`, `TERMINAL/BASE_CONSENT_WITHDRAWN`, `TERMINAL/AGE_ACCESS_RESCINDED`, `TERMINAL/SERVICE_SANCTION`과 정확히 짝지으며 기존 providerOutcome은 바꾸지 않는다. safety provider의 자체 보관·학습·처리국가·삭제는 §9의 미정 processor gate를 통과해야 한다.
- 품질 신고에는 사용자 원문을 복사하지 않는다. cardId, prompt/model version, 익명 criterion score, 신고 reason enum만 둔다.
- `room logical close`는 host 종료 commit, access-eligible active binding 수가0이 된 room epoch의 `emptySince+60초`, 생성+6시간, 검증된 Apple age notification 때문에 마지막 `ageAccessValid && baseConsentValid && membership∉{LEFT,KICKED}` record가 철회된 시점 중 먼저 확정된 시각이다. `ACCESS_RESCINDED_ALL`은 이 **연령 notification 분기만** 만들고 service sanction·기본동의 철회는 유효 binding이0이면 일반 `EMPTY_TIMEOUT`을 쓴다. AI/photo consent, observer 여부와 offline presence는 연령 record 계산에서 제외하지 않는다. reconnect로 binding 수가0→1이면 `roomConnectionEpoch`를 올리고 old empty event를 no-op하며 다시1→0일 때 새 epoch/`emptySince`로 60초를 시작한다. closeReason은 `HOST_END/EMPTY_TIMEOUT/MAX_AGE/ACCESS_RESCINDED_ALL`이다. 그 시각부터 code/reconnect와 모든 일반 gameplay/content read를 거절한다. 단, HOST_END/MAX_AGE에서 State §15 predicate를 만족하는 content-free `FinalScorePayloadV1` one-shot sender만 명시적 예외이고 EMPTY_TIMEOUT/ACCESS_RESCINDED_ALL에는 예외가 없다. gameplay canonical row 삭제 전 photo는 sealed/global-delete ownership 또는 `NO_FUTURE_EVIDENCE_PUT`, text는 `TEXT_ROW_SEALED` ownership 또는 generation-qualified `NO_TEXT_ROW_WRITE`, 그리고 upload/CostGate/AbuseGate handoff receipt가 모두 commit돼야 한다. SQL row의 현재 부재만으로 future write0을 추정하지 않는다. 그 뒤 SQLite 삭제와 CLOSED tombstone commit을 같은 transaction으로 수행하며, CLOSED allowlist는 State §15의 6개 content-free field뿐이다. global room lifecycle가 close+5분에 allowlist 밖 row/column count0을 verify하고 close+10분에도0이 아니거나 확인 불가면 P0 privacy breach·재삭제한다. allowlist는 최대30일 뒤 privileged purge로 전부 삭제하며 실패하면 일일 sweep한다. 따라서 `emptySince+60초`는 접근 종료/삭제 시작이지 장애 중 물리 부재를 과장한 표현이 아니다. 신고 evidence와 content-free 운영 로그는 별도 기간을 따른다.

### 5.1 사진 외 UGC 신고 사본

- 신고 대상은 표시 중인 exact `contentRef+contentVersion`이다. reporter가 실제로 볼 권한이 없거나 자기 content이거나 stale version이면 거절한다.
- valid 닉네임/텍스트 신고는 room DO의 **한 transaction**에서 전원 hide, `REPORT_PENDING`, deterministic `caseId/lifecycleId/generation`, content-free `TEXT_PRE_REGISTER_INTENT`와 at-least-once outbox, `copyDeadline=reportAt+5초`를 함께 commit한다. intent에는 `intentId,contentRefHash/version,sourceCommitmentVersion,report/copy/retention deadline`만 있고 plaintext·raw hash·DEK가 없다. 이 transaction 전 crash면 hide/case/intent가 모두0이고, commit 뒤 crash면 hide와 intent/outbox가 함께 남는다. outbox idempotency key는 `(roomId,contentRefHash,contentVersion,reporterId)`이며 EvidenceCoordinator는 ON+deadline 전이면 global `TEXT_PRE_REGISTERED`, gate off/deadline/close fence가 먼저면 generation-qualified `NO_TEXT_ROW_WRITE` terminal을 한 번 commit해 signed receipt를 반환한다. coordinator timeout/unknown을 metadata-only 성공으로 추정하지 않고 intent를 pending으로 유지한다. room이 exact signed pre-register receipt를 `TEXT_PRE_REGISTER_ACKED`로 commit하기 전에는 plaintext handoff와 CostGate reservation이0이다. authoritative gate off receipt는 `METADATA_ONLY_CAPTURE_DISABLED`이며 plaintext·DEK/key/row create는0이다.
- 선등록 뒤 CostGate `TEXT_EVIDENCE(caseId,generation)` reservation을 요청하며 거절은 `METADATA_ONLY_COST_REJECTED`다. 성공 시 한 live claimant만 restricted room read로 exact normalized text를 process memory에 받고 evidence-secret HMAC `sourceCommitment`를 제시한다. coordinator가 current generation/case/deadline/source ref/claimant/reservation/gate를 검사해 `TEXT_COPY_AUTHORIZED`를 한 번 commit한다. worker가 CostGate `RESERVED→DISPATCHED` signed receipt를 받은 뒤 coordinator는 같은 global 직렬화 영역에서 current generation/claimant/deadline/case/gate를 다시 검사해 `TEXT_ROW_WRITE_STARTED`, one-time permit, `writeLeaseEndsAt=min(now+5초,copyDeadline)`, `TEXT_EVIDENCE_WRITE_LEASE_EXPIRE`, staging+5분 absence를 commit한다. **이 write-start 전에는 DEK 생성·암호화·KMS wrap·SQL insert가0이다.**
- 최초 write-start 응답의 동일 live claimant만 per-row 256-bit DEK/AES-256-GCM, KMS wrap, generation-qualified conditional staging insert를 수행한다. lease 전 callback이 exact `sourceCommitment,ciphertextHash/size,AAD/algorithm version,wrappedKey/KMS receipt,case/deadline`을 `TEXT_ROW_STORED_PENDING_SEAL`로 commit해야 하고, seal은 current generation과 authoritative gate를 포함한 같은 필드를 전부 재검사해 `TEXT_ROW_SEALED`로 승격한다. lifecycle은 `TEXT_PRE_REGISTERED→TEXT_COPY_AUTHORIZED→TEXT_ROW_WRITE_STARTED→TEXT_ROW_STORED_PENDING_SEAL→TEXT_ROW_SEALED`, terminal은 `METADATA_ONLY_COST_REJECTED/METADATA_ONLY_CAPTURE_DISABLED/METADATA_ONLY_ENCRYPTION_UNAVAILABLE/METADATA_ONLY_DEADLINE→DELETE_REQUESTED→DELETED`다. plaintext/raw source hash는 lifecycle row에 없다.
- 응답 유실·worker crash 뒤 write permit/평문/DEK를 재발급하거나 같은 generation insert를 다시 시작하지 않는다. lease/copy deadline, generation mismatch, late callback, EMERGENCY fence는 wrapped-DEK row revoke/delete+staging encrypted text SQL row delete+lookup not-found로 수렴한다. GRACEFUL_OFF보다 `TEXT_ROW_WRITE_STARTED`가 먼저 commit된 exact generation만 lease 안에 seal할 수 있고 EMERGENCY_OFF는 먼저 seal된 row 외 모든 미봉인 row를 삭제한다. room close transaction은 CostGate reservation이 아직 없는 `TEXT_PRE_REGISTER_INTENT`도 `CLOSE_DRAIN_INTENT`에 포함하고 restricted plaintext read를 막는다. global resolver는 record 없음/PRE_REGISTERED/COPY_AUTHORIZED면 generation fence와 wrapped-DEK row/encrypted text SQL row 부재 뒤 `NO_TEXT_ROW_WRITE`, write-start/stored면 seal 또는 delete global ownership, sealed면 `TEXT_ROW_SEALED` ownership receipt로 수렴한다. room은 exact intent/lifecycle/generation의 `TEXT_ROW_SEALED` 또는 future write0과 wrapped-DEK row·encrypted text SQL row 부재를 보장하는 `NO_TEXT_ROW_WRITE` signed handoff 전에는 canonical gameplay row를 삭제하지 않는다. close fence 뒤 stale pre-register/outbox는 generation을 다시 열 수 없고, coordinator 불명은 read-denied `CLOSING_DELETE`+retry/P0로 남는다. 단순 SQL lookup not-found나 room-local timeout은 no-future-write 증명이 아니다.
- 보관·삭제는 사진 evidence와 같은 `retentionEndAt=min(caseClosedAt,report+7일)`을 쓰며 미종결이면 `caseClosedAt=+∞`로 계산한다. encrypted text SQL row는 조기 close 즉시 삭제 시작, close+10분 verify, close+15분 physical absence이며 report+7일을 넘지 않는다. 원문 없는 case 결과/sanction metadata만 최대30일이다.
- AI 고정 template safety report는 template/config/result ID만 저장하고 사용자 원문이나 모델 자유 출력 사본을 만들지 않는다. quality report는 별도 aggregate 경로다.

## 6. Gemini 전송 데이터와 사업자 보관

### 6.1 전송 범위와 설정

| 항목 | 확정 계약 |
|---|---|
| 서비스 | Gemini Developer API, 활성 Cloud Billing project의 Paid Service |
| API | stateless `generateContent` |
| 사진 | private R2에서 Worker가 읽은 정규화 JPEG inline bytes. public URL/File API 금지 |
| 텍스트 | 카드, 비신뢰 답변/변론, 익명 candidate label, rubric/schema |
| 제외 | nickname, 방 code, install/reconnect token, IP, 신고 case, 정확한 연령 |
| 저장 옵션 | stateless generateContent에는 `store` 필드가 없음; project developer logs·datasets off |
| 금지 기능 | Files API, Interactions API 전체, Grounding Search/Maps, Live session resumption, explicit context cache |
| safety | `generateContent` custom safety settings를 명시. safety block/무응답/오류는 fail-closed |

### 6.2 학습과 로그의 정확한 구분

- Paid Service에서 Google은 prompt(사진·파일·system instruction 포함)와 response를 일반 제품 개선에 사용하지 않는다고 공식 문서에 밝힌다.
- ZDR 미승인 project에서 Google은 abuse monitoring과 필요한 법적·규제상 공개 목적으로 prompt·context·output을 현재 공식상 **55일** 보관한다. safety/abuse system이 flag한 content는 승인된 Google 직원이 제한된 내부 절차로 수동 검토할 수 있다.
- `store:false`는 Interactions API의 project state opt-out이다. 이 제품의 stateless generateContent request에는 해당 필드가 없고 Interactions 자체를 사용하지 않는다. 어느 쪽도 별도 abuse-monitoring 기록을 자동 제거한다는 뜻이 아니다.
- ZDR project 승인이 확인되면 사용자 콘텐츠와 식별 metadata가 logging 전에 제거되고 sanitized record만 남는 정책을 적용한다.
- implicit in-memory caching은 project 격리 RAM에서 최대24시간일 수 있다. Google은 ZDR과 양립한다고 설명하지만 처리 특성으로 데이터 인벤토리에 기록한다.
- 앱의 delete-now, R2 5분 TTL, 방 종료는 Google 보관을 삭제하는 API가 아니며 그렇게 고지하지 않는다.

### 6.3 공개 문구 기준

ZDR 승인 전:

> 앱이 관리하는 게임용 사진은 결과 확인 뒤 삭제되며 업로드 후 최대 5분을 넘기지 않도록 운영합니다. 신고가 먼저 접수된 경우 별도 사본을 최대 7일 보관할 수 있습니다. AI 판정을 위해 Google Gemini로 전송된 입력과 응답은 유료 서비스에서 일반 모델 개선에 사용되지 않지만, ZDR이 승인되지 않은 경우 Google은 현재 악용 방지 목적으로 prompt·context·output을 55일 보관하며 flag된 content를 승인된 직원이 검토할 수 있습니다. 이 기록은 앱의 삭제 버튼으로 제거할 수 없습니다. 국외 처리와 최신 보관 조건은 출시 시점에 다시 확인해 고지합니다.

ZDR 승인 후에는 실제 project 승인 증거와 배포 project 일치를 확인한 경우에만 위 55일 문구를, user content와 identifiable metadata가 logging 전에 제거된다는 승인 ZDR 설명으로 교체한다. ZDR 미승인으로 출시하려면 최신 공식 55일 보관·수동 검토·국외처리에 대한 법률·Product 승인 없이는 공개 flag를 켜지 않는다.

### 6.4 Gemini 장애·설정 위반

- billing 미활성, logging/dataset on, File/Interactions/Grounding/cache 사용 감지, ZDR 표시와 project 불일치 중 하나면 AI remote-off한다.
- Gemini request body·response를 Cloudflare application log나 error trace에 기록하지 않는다.
- provider 정책·가격·model lifecycle·보관 정책을 출시 직전과 월 1회 확인한다.

공식 근거: [Gemini Paid/Unpaid Terms](https://ai.google.dev/gemini-api/terms), [Abuse monitoring](https://ai.google.dev/gemini-api/docs/usage-policies), [Zero Data Retention](https://ai.google.dev/gemini-api/docs/zdr), [Safety settings](https://ai.google.dev/gemini-api/docs/safety-settings), [Pricing](https://ai.google.dev/gemini-api/docs/pricing).

## 7. 인증·재접속·설치 식별 데이터

| 데이터 | 생성/위치 | 서버 형태 | 목적 | 보관 | 삭제·장애 |
|---|---|---|---|---|---|
| 방별 reconnect token | 앱 Keychain, 256bit random | version+hash/HMAC만 DO | 같은 참가자·제출 복구 | 방 CLOSED 또는 접근 철회 중 빠른 때 | 서버는 close/LEFT/KICKED/연령·기본동의·서비스 접근 철회 transaction에서 version 증가+hash revoke; 앱은 generic 철회/종료/명시 나가기 때 제거하고 실패 시 next-launch cleanup. revoked local token은 snapshot/delta를 받을 수 없음 |
| deep-link token | 서버 | hash만 | 방 초대 | 발급15분 또는 방 종료 | 만료 sweep·방 종료 |
| one-time upload bearer | client CSPRNG 32-byte raw는 process memory, 최초 auth HTTPS body와 bodyless claim Authorization에만; 서버 raw 저장/반환 없음 | environment-secret HMAC, commitment, authId/generation/state | claim 요청 1회 인증 | usable auth는 `claimBy≤발급+60초`; content-free terminal replay record는 room close/handoff까지 | supported issuance는 room current vector, unsupported만 `INSTALL_PHOTO` quota 추가. raw 분실·claim 응답 유실은 복구0; old destination DELETE+HEAD terminal 뒤 새 auth만 가능 |
| photo claim access receipt | AbuseGate | `uploadAuthId,generation,abuseSubjectKey HMAC,claimantId,issuedAccessDigest,sanctionVersion,ageGateVersion,expiresAt,state=PENDING/CONSUMED/REJECTED_ACCESS_FENCE_NO_BODY/EXPIRED_UNUSED` | 모든 trust tier에서 body permit 전 current age/service fence | PENDING 최대5초; terminal content-free metadata 최대48시간 | same live Worker/same claimant만 expiry 전 bounded poll. HTTP/Worker 종료·client retry·background CONSUMED는 raw permit grant0. AbuseGate Alarm/TTL purge가 주체이며 raw bearer/bodyPermit·사진 metadata/bytes는 없음 |
| one-time body permit | raw는 claim Worker와 iOS cache-disabled process memory만; room은 HMAC commitment | `bodyPermitCommitment,bodyPermitExpiresAt,claimHardEndsAt,claimantId,WRITE_CLAIMED/BODY_ACCEPT_STARTED` | 별도 `/upload/body` application read 1회 허가 | raw는 HTTPS 응답 성공부터 BODY_ACCEPT_STARTED/expiry/phase exit 중 빠른 때; commitment는 auth terminal/room handoff까지 | `Cache-Control:no-store`, CDN/Worker Cache/DB/log/trace/Queue/replay0. 최초 room grant를 관찰한 same live Worker만 raw 응답. duplicate/status/retry는0. BODY_ACCEPT_STARTED 전 철회면 revoke+body0, 이후 철회면 hard lease side effect만 허용+finalize0+delete |
| install token | 앱 Keychain, 256bit random | server-secret HMAC | 비용·악용 제한 | 명시적 앱 내 token reset/Keychain 삭제, 기기 초기화, 정책상 회전 중 먼저 오는 때까지; 앱 삭제만으로 제거된다고 보장하지 않음 | server quota counter48시간, sanction 최대30일; reset은 제재 우회 risk로 저쿼터 재등록 |
| App Attest key/counter | Secure Enclave/Apple, abuse store | keyId, monotonic counter high-watermark, last valid time | 앱 무결성·replay 방지와 stable `abuseSubjectKey` 연결 | 마지막 활동 후90일. install-token reset만으로 삭제하지 않으며 App Attest key invalidation/reinstall은 별도 상태 | 원문 사용자 콘텐츠와 분리. token reset 뒤 same keyId assertion+counter 증가를 검증한 뒤 새 installKey를 기존 subject에 연결한다. keyId/counter 불명·역행은 fail-closed 고위험 차단 |
| App Attest challenge | 서버 | one-time nonce | assertion freshness | 5분 이내 1회 | 사용/만료 즉시 삭제 |
| WebSocket active binding | room DO canonical; Hibernation attachment에는 participantId/connectionId/connectionEpoch/lastAckServerSeq만 | activeConnectionId, monotonic connectionEpoch, presence, lastDisconnectedAt | 단일 active socket·old replay fence·ghost 복구 | binding은 replace/disconnect/revoke 즉시 제거; participant record는 room close | storage와 attachment 불일치 socket은 content-free close. canonical binding인데 live socket이 없으면 `HIBERNATION_GHOST`로 제거하고 participant/host/empty due-event 생성 |
| client/server sequence | room DO canonical; client room-session cache | lastCommittedClientSeq, nextClientSeq, eventId/response replay record | mutation 멱등·crash 복구 | room close; replay record는 bounded room event window | snapshot의 `nextClientSeq=lastCommitted+1`이 권위. old epoch/seq는 상태 변경 불가 |
| room connection epoch | room DO | roomConnectionEpoch, emptySince, binding count | 0→1→0 empty-close timer fence | room close | 0→1이면 old empty event 무효화; 새1→0은 새 epoch와 +60초 event |
| session access ref | AbuseGate + room staged state | abuseSubjectKey/installKey HMAC, room/participant pseudonym, sanctionVersion, ageGateVersion, connectionAttemptId/refVersion, 5초 lease, Gate `PENDING/FINALIZED_PENDING_ROOM_COMMIT/ROOM_COMMITTED_PENDING_GATE_ACTIVE/ACTIVE/CANCEL_PENDING/NEVER_VISIBLE_EXPIRED/NEVER_VISIBLE_ACCESS_FENCED/ENDED_ROOM`, room `PENDING_ABUSE_FINALIZE/ROOM_COMMITTED_PENDING_GATE_ACTIVE/VISIBLE/NEVER_VISIBLE_EXPIRED/NEVER_VISIBLE_ACCESS_FENCED/CLOSING_DELETE/CLOSED`, unique activation receipt/outbox/ack | JOIN/CONNECT와 제재·RESCIND 사이 미등록 창 제거 | 순수 PENDING cancel/lease expiry 또는 room close ACK; finalize 이후는 status convergence, 6시간 sweep은 signed terminal proof가 있는 orphan만 삭제 | 정상 응답·outbox·Alarm 모두 `ACTIVATE_SESSION_REF_IF_CURRENT`만 호출한다. exact-current일 때만 ACTIVE receipt1개; signed `COMMITTED_MATCH`는 이 primitive로, 두 `NEVER_VISIBLE_*`는 동명 Gate terminal, `CLOSING_DELETE/CLOSED/NOT_FOUND`는 `ENDED_ROOM`, pending/unknown은 비노출 retry다. room은 ACTIVE receipt+current local access를 재검사한 transaction에서만 VISIBLE; receipt 없는 VISIBLE은 P0 |
| AbuseGate quota receipt | singleton AbuseGate | `abuseOperationId`(`logicalRoundId`, immutable `nicknameAttemptId` 또는 `uploadAuthId`), scopeKind/scopeKey HMAC, evaluated configVersion, consumeId, `dispatchBindingDigest/digestKeyVersion`, `RESERVED/DISPATCH_FENCED/CONSUMED/RELEASED/REJECTED_ACCESS_FENCE_NO_SEND`, terminal reason/times | service 단위 AI/photo/code/nickname 제한 | rolling counter/reservation 최대48시간; content-free financial/security aggregate는 승인 TTL | nicknameAttemptId는 normalized 후보+owner/contentVersion/provider job에 room이 bind하며 same client event만 재사용하고 새 후보는 새 ID. signed `NO_DISPATCH`만 RELEASED, current sanction/age rejection은 REJECTED_ACCESS_FENCE_NO_SEND, UNKNOWN은 fenced hold. raw IP/code/nickname/content/input·payload hash/CostGate export와 결합 금지. Gate 불가면 새 JOIN/CONNECT/code/provider/photo 발급 fail-closed |
| IP prefix rate key | edge에서 일시 파생 | 겹치는 UTC24h current+previous epoch의 HMAC prefix와 eventAt | code/AI/upload 공격 제한 | event/secret 최대48시간 | 원본 IP application log 금지. rolling24h는 두 epoch의 `eventAt>now-24h`를 합산해 자정 reset 방지 |
| Declared Age Range room result | 앱+DO | allow/under/unknown, gateVersion | 입장·roster 자격 | active room까지 | room close/철회 시 삭제; 정확한 생년월일 금지 |
| `abuseSubjectKey` age gate | AbuseGate | abuseSubjectKey와 연결 install HMAC, VALID/RESCINDED, monotonic ageGateVersion, transaction binding | 새 participantId·지원 기기 token reset 우회 방지·active room fanout | last active room+30일 또는 더 최신 signed declaration 승인 | RESCINDED면 새 JOIN/CONNECT/AI/photo fail-closed. 상태 부재·remapping 실패는 새 signed declaration 전까지 fail-closed. old token/content/round 복원 금지. reinstall/device change 완전 차단 주장 금지 |
| AppTransaction mapping | 앱 signed transaction→abuse store | `appTransactionId`↔install HMAC/active participant | `RESCIND_CONSENT` routing | last active room+30일 | TTL delete; 원본 JWS는 검증 직후 폐기 |
| age notification id | notificationUUID hash | processed marker | ASNV2 중복 방지 | 30일 | TTL; signed payload 원문 장기 보관 금지 |
| service sanction | AbuseGate | abuseSubjectKey(App Attest 정상 지원 시 stable keyId HMAC, 미지원 시 install HMAC), 연결 install HMAC, sanctionVersion, reason enum, PENDING_PROPAGATION/ACTIVE/EXPIRED/REVOKED, expiry, active-room ACK | 서비스 단위 악용 차단 | ACTIVE는 최대30일; terminal/ACK는 최대30일 뒤 TTL | content 원문 없음. 지원 기기 token reset은 제재를 지우지 않음. 모든 active ref ACK 뒤 ACTIVE; 만료·해제는 새 JOIN만 허용하고 old room 상태는 복원하지 않음 |

- install HMAC와 analytics ID를 같은 table/export에 넣지 않는다.
- App Attest `isSupported=false`는 저쿼터 대체 경로, 지원 기기의 검증 실패는 AI/사진 차단이다.
- 설치 토큰은 사람의 법적 신원을 증명하지 않으며 재설치·기기변경을 완전히 막는다고 주장하지 않는다.
- App Attest 상태를 사용자 프로필·광고·행동 분석에 사용하지 않는다.
- participant당 active binding은1개다. valid 새 CONNECT가 3단계 session saga의 **single `ACTIVATE_SESSION_REF_IF_CURRENT`** exact ACTIVE receipt와 current room-local access를 room VISIBLE transaction에서 다시 통과한 때에만 `connectionEpoch`를 올린다. `COMMITTED_MATCH`, status query, activate ACK 유실은 별도 ACTIVE writer가 아니며 same activation CAS/receipt로만 수렴한다. 그 전에는 이전 binding을 유지하고 VISIBLE 직후 content-free close하며 모든 read/input/broadcast 직전에 current connectionId+epoch와 current access를 함께 검사한다. disconnect마다 해당 epoch의 participant offline·host transfer +30초 event를 만들고 reconnect/replacement가 epoch를 바꾸면 old event는 no-op한다. seat cap은 presence와 무관하게 `participantAccessEligible`인 visible ACTIVE/OBSERVER record와 같은 접근 predicate를 만족하는 staged JOIN의 합계에 적용한다. LEFT/KICKED 또는 age/base/service 접근 철회는 즉시 seat를 해제하고 같은 participant membership을 되돌리지 않는다.
- AbuseGate record-kind별 active/closed enum, terminal 재진입 금지, receipt effect와 TTL은 State §13의 closed-state inventory가 단일 권위다. 특히 quota dispatch의 `CONSUMED`, `RELEASED`, `REJECTED_ACCESS_FENCE_NO_SEND`는 서로 다른 terminal이며, `DISPATCH_FENCED` unknown을 terminal로 추정하거나 어느 terminal도 다른 terminal/active state로 되돌릴 수 없다.

## 8. 운영 로그·비용·삭제 증명

| 데이터 | 내용 | 위치 | 보관 | 금지 |
|---|---|---|---|---|
| application operation log | requestId, route enum, status, latency, bytes bucket, error code | Cloudflare log store | 7일 | body, query token, nickname, answer, photo URL/hash 원문 |
| host destructive event | party pseudonym, actor/target pseudonym, action, outcome, time | operation store | 7일 | 콘텐츠·실명 |
| AI job metadata | model/prompt/card version, token usage, latency, schema/failure, cost | cost/quality store | raw job 30일, aggregate12개월 | prompt/response/user content, install HMAC |
| USD/CostGate ledger | reservation/group/child ID, room/round/job/case pseudonym, attempt/costKind(`UPLOAD_BASE/EVIDENCE_OPTION/TEXT_EVIDENCE` 포함), worst-case/actual/variance, KST day/month, `RESERVED/DISPATCHED/RECONCILED/RELEASED/EXPIRED`, configVersion. mandatory R2/Queue 작업은 `LIFECYCLE_OPERATION(lifecycleId,operationKind,attemptNo)` actual line | singleton CostGate store | raw reservation30일, 재무 aggregate13개월; 응답 유실 `DISPATCHED`는 worst-case aggregate로 이관 | 사용자 콘텐츠·nickname·install HMAC. lifecycle operation unique key로 중복 청구 기록 금지 |
| AbuseGate ledger | consumeId, abuseOperationId(`logicalRoundId/nicknameAttemptId/uploadAuthId`), room/party pseudonym, HMAC scope kind/key, evaluated configVersion, sanction/age versions, `dispatchBindingDigest/digestKeyVersion`, `RESERVED/DISPATCH_FENCED/CONSUMED/RELEASED/REJECTED_ACCESS_FENCE_NO_SEND`, code/nickname/photo decision enum | singleton AbuseGate store | reservation/counter 최대48시간; sanction·age·session ref는 §7 개별 TTL | raw IP/code/nickname/content, provider input/payload hash, CostGate/analytics export와 결합 금지. 동일 quota identity에 configVersion을 key로 넣어 중복 count 금지. `NO_DISPATCH→RELEASED`, access fence reject→`REJECTED_ACCESS_FENCE_NO_SEND`, UNKNOWN→fenced hold를 섞지 않음 |
| provider dispatch authorization | auth/reservation/job/attempt ID, providerPurpose, immutable `dispatchAuthId`, nullable `sendStartedAuthId`, subject room pseudonyms, required consent/access version vector hash, input/payload hash, claimant, domain-separated `dispatchBindingDigest/digestKeyVersion`, state/timestamps | room DO restricted state | room logical close에 접근 종료·삭제, close+10분 physical absence | `(jobId,attemptId,purpose)` UNIQUE; exact claimant/hash replay만. 사용자 원문·사진 bytes·provider response 없음. payload는 claimant process memory만. 최초 SEND_STARTED winner 응답만 permit을 포함하고 저장 응답 replay는 `ALREADY_SEND_STARTED_NO_PERMIT`; permit/payload 재발급0 |
| pre-registered upload lifecycle | lifecycle/auth/object generation, restricted destination key, claimBy, claimant/body-start receipt ref, `claimHardEndsAt`, uploadAnchor/stored/write lease, `postBodyRevoked/readVisible/deleteAfterLease`, state, CostGate receipt | global upload coordinator | active state는 object terminal까지; content-free tombstone30일 | credential 발급 전 auth-expiry/pre-start-absence만 생성. BODY_ACCEPT_STARTED 이전 revoke는 PUT0; 이후 revoke는 exact hard lease만 끝내고 mandatory delete. photo +2:30/+4/+5는 PUT_STARTED anchor에서만 생성. terminal HEAD not-found 뒤 sweep 중단; bytes 없음 |
| photo evidence copy lifecycle | case/generation, sourceReadCompletedAt, `sourceCommitment`, copyAuthId, `cryptoAuthId/cryptoAuthorizedAt/cryptoLeaseEndsAt`, claimant/work ID, restricted destination/key-slot ref, closed lifecycle enum(`RESERVED/COPY_AUTHORIZED/PHOTO_CRYPTO_AUTHORIZED/COPY_PUT_STARTED/STORED_PENDING_SEAL/SEALED_EVIDENCE/METADATA_ONLY_COST_REJECTED/METADATA_ONLY_CAPTURE_DISABLED/METADATA_ONLY_ENCRYPTION_UNAVAILABLE/METADATA_ONLY_DEADLINE/DELETE_REQUESTED/DELETED`), CostGate/KMS/gate receipts, NO_FUTURE_EVIDENCE_PUT receipt | global EvidenceCoordinator | active state는 metadata-only 또는 evidence terminal/handoff까지; sourceCommitment·claimant·auth는 terminal 즉시 삭제, content-free deletion tombstone30일 | 사진 bytes·raw source hash·raw DEK 없음. crypto authorization 전 DEK/encryption/KMS/key insert0; permit replay0. seal exact fields는 §4.2; CostGate/KMS와 같은 transaction 금지; room close 뒤 wrapped-DEK row와 photo ciphertext object의 global ownership/부재를 각각 증명 |
| text pre-register intent/outbox | deterministic intent/lifecycle/case/generation, contentRef hash/version, report/copy/retention deadline, outbox/ACK/fence state | room DO restricted state | signed `TEXT_PRE_REGISTERED` ACK 또는 close 시 `TEXT_ROW_SEALED/NO_TEXT_ROW_WRITE` handoff 뒤 room close까지 | report hide와 같은 transaction. plaintext/raw hash/DEK 없음. coordinator unknown이면 삭제하지 않고 retry; reservation 없는 intent도 close drain 대상 |
| text evidence lifecycle | lifecycle/case/generation, contentRef hash/version, sourceCommitment/version, claimant, reservation, gate switchVersion, copy/write deadline, ciphertext hash/size, AAD/algorithm, wrapped-key receipt, state/reason | global EvidenceCoordinator + encrypted SQL/key store | metadata-only/deleted terminal 또는 sealed handoff까지; sealed row는 완료/7일 | plaintext/raw source hash 없음. `TEXT_PRE_REGISTER_INTENT` signed ACK 뒤에만 global pre-register; write-start 전 key/row0; late generation encrypted text SQL row 삭제. room close는 wrapped-DEK row+encrypted text SQL row를 인수한 `TEXT_ROW_SEALED` ownership 또는 둘의 future-write0/부재를 증명한 `NO_TEXT_ROW_WRITE` receipt 필요 |
| evidence wrapped-key lifecycle | case/generation/content ref keyed hash, wrapped DEK, KEK keyVersion, AAD/algorithm version, KMS receipt, revoke/delete state | photo ciphertext object·encrypted text SQL row와 분리된 restricted key store + managed KMS/HSM | evidence `retentionEndAt`보다 길 수 없음; content-free deletion tombstone30일 | raw DEK/KEK·plaintext 금지. retention 때 unwrap revoke+wrapped-DEK row delete를 먼저 commit하고 해당 photo ciphertext object 또는 encrypted text SQL row와 각각 부재 검증 |
| deletion tombstone | objectId keyed hash, lifecycle times, attempts, result, HEAD status | deletion ledger | 30일 | bytes·thumbnail·room code |
| CLOSED room tombstone | schemaVersion, CLOSED, logicalCloseAt/reason, closedAt, random lifecycle receipt | room DO | close+30일 | global privileged purge가 allowlist까지 deleteAll; participant/content/object/case/reservation ID 없음 |
| consent event | consent version, participant/session pseudonym, allowed/withdrawn, time | operation store | 7일 | 사진·답변·정확한 생년월일 |
| evidence access log | caseId, operatorId, action, time | restricted audit store | 30일 | evidence bytes |
| crash/performance | stack symbol, OS/app version, timing | 자체 또는 승인 도구 | 30일 | screenshot, request/response body, tokens |
| customer support request | sender email, subject/body, case status; attachment는 받지 않도록 안내 | 출시 전 확정할 support provider | case close+30일 또는 수신+90일 중 빠른 때 | game photo/답변 복사, 광고 결합. 도착한 attachment는 triage 즉시 삭제하고 case에는 보관하지 않음 |

- production log sampling과 redaction은 출시 전 실제 네트워크/오류 주입으로 검증한다.
- Cloudflare dashboard/budget alert는 hard cap이나 삭제 증명이 아니다.
- deletion tombstone 30일은 content가 없는 운영 증거이며 그 기간 뒤 TTL 삭제한다.
- CostGate와 AbuseGate는 서로 다른 singleton 쓰기 권위다. CostGate에는 install/IP HMAC를, AbuseGate에는 USD·provider input/payload hash를 복제하지 않고 exact `dispatchBindingDigest/digestKeyVersion`만 공유한다. provider `SEND_STARTED`는 AbuseGate `CONSUMED`와 CostGate `DISPATCHED` receipt가 모두 current일 때만 가능하다. Cost lookup의 `DISPATCHED/NO_DISPATCH/UNKNOWN` 세 결과는 각각 current access 재검사 뒤 CONSUMED 또는 REJECTED, RELEASED, fenced hold/retry로 수렴하며 각 outbox 재전달은 동일 consumeId/reservationId one-effect다. 최초 SEND_STARTED winner 외에는 usable permit을 반환하지 않는다.
- CostGate projected 100%는 **모든 새 Gemini, text/photo safety, gameplay upload, photo `EVIDENCE_OPTION`, text `TEXT_EVIDENCE` evidence-create reservation**을 막지만 안전 신고·즉시 hide와 기존 wrapped-DEK row, photo ciphertext object, encrypted text SQL row의 privacy DELETE/HEAD/lookup/Queue/DLQ는 중단하지 않는다. photo auth는 `UPLOAD_BASE`와 `EVIDENCE_OPTION` child를 함께 예약한다. BASE는 PUT_STARTED에서 dispatch하고 gameplay terminal HEAD 뒤 reconcile한다. OPTION은 CostGate DISPATCH receipt→EvidenceCoordinator `PHOTO_CRYPTO_AUTHORIZED`→KMS/encryption receipt→별도 `COPY_PUT_STARTED` 순서다. RESERVED OPTION release에는 generation-qualified `NO_FUTURE_EVIDENCE_PUT` receipt가 필요하며, 이는 no report, DELETE_WON, 또는 metadata-only에서 모든 copy/crypto/PUT auth·permit terminal, crypto lease 종료, generation fence, future wrapped-key insert0, wrapped-DEK row와 photo ciphertext destination 각각 부재가 증명된 경우에만 발급한다. report window 전에 `sourceReadCompletedAt+COPY_AUTHORIZED`가 commit된 in-memory continuation은 window 종료만으로 release하지 않고 copy deadline/terminal까지 RESERVED를 유지한다. 이미 DISPATCHED면 RELEASED/EXPIRED로 되돌리지 않는다. BASE/OPTION child terminal actual의 단일 소유권은 create/storage뿐이다. coordinator write-start 전 capability 폐기면 child create/storage actual=0이고, sealed evidence면 실제 storage actual만 child에 둔다. DELETE/HEAD/Queue/key/row operation actual은 `(lifecycleId,operationKind,attemptNo)` unique `LIFECYCLE_OPERATION` line만 소유한다. 같은 CostGate transaction이 child의 남은 operation worst-case를 줄이고 operation actual을 더하므로 이중 집계가 없다. R2 DELETE가 무료여도 HEAD는 billable Class B operation이므로 전체 actual=0이라고 기록하지 않는다. create/storage child를 RELEASED하는 경로도 HEAD/Queue actual을 operation line에 먼저 기록한다. nickname/text는 signed `TEXT_PRE_REGISTERED` ACK 뒤 신고별 `TEXT_EVIDENCE`가 KMS wrap+encrypted SQL row create/storage+bounded review를 예약하고 write 전에 dispatch하며, 거절은 원인별 metadata-only다. room close/remote-off에서도 provider만 SEND_STARTED 분기를 쓰고, BASE/OPTION/TEXT_EVIDENCE는 global coordinator receipt와 evidence lifecycle을 기준으로 한다. GRACEFUL은 gate보다 먼저 photo COPY_PUT_STARTED/text write-start된 exact generation, EMERGENCY는 gate보다 먼저 sealed된 evidence만 retention lifecycle로 인계한다. 나머지는 fence·삭제하며 비용 state를 역전하지 않는다. room 삭제는 evidence 최종7일 삭제가 아니라 photo sealed/no-future-put, text sealed/no-future-row ownership receipt까지만 기다린다. 장애 재시도가 envelope를 넘으면 새 `evidenceCapture`/photo admission을 off하고 overrun을 기록하되 삭제를 계속하므로 전체 Cloudflare invoice 절대 상한이라고 고지하지 않는다.

## 9. 저장 위치·국외이전 인벤토리

| 처리자 | 데이터 | 역할 | 현재 확정 가능한 사실 | 출시 전 필요한 계약 사실 |
|---|---|---|---|---|
| Apple/iPhone | camera buffer, Keychain token, SCA | 기기 처리/플랫폼 | 기기 내 데이터는 앱 서버 수집과 분리 | OS/API별 실제 동작·Declared Age Range 지원 |
| Cloudflare Workers/DO/R2/D1/Queues | 방 상태, gameplay/evidence 사진, 운영·abuse metadata | 호스팅·실시간 처리·보관 수탁 | global network/선택한 account 설정에서 처리 | 법인·재수탁자, 처리/보관 국가 또는 확인 경로, DPA, 삭제·지원 조건 |
| Google Gemini Developer API | 익명 텍스트·inline 사진·판정 | AI 처리 수탁 | Paid는 일반 제품 개선 미사용; ZDR 미승인 abuse log는 현재 공식55일, flag content는 승인된 직원 수동 검토 가능 | 계약 법인, 처리 국가/확인 경로, DPA, ZDR project status·최신 보관/검토 조건 |
| server safety provider(미정) | nickname/SAL/BAL/LIAR guess 텍스트와 gameplay 사진 또는 자체 파생값 | 표시·AI 전송 전 안전검사 | provider를 아직 선정하지 않았으므로 보관·학습·국가를 확정하지 않음 | P0-2/P0-4에서 법인·API/model·category/threshold·처리국가·DPA·보관/학습·삭제·장애를 승인; 그 전 production user content off |
| managed KMS/HSM(미정) | evidence DEK wrap/unwrap, KEK keyVersion, case/generation pseudonym | 신고 evidence 암호화 key 수탁 | algorithm·실패 기본값은 §4.4로 확정했으나 provider는 미선정 | P0-2에서 법인·지역·DPA·key backup/rotation/destroy·access log·SLA·비용 승인; 그 전 evidence capture off/metadata-only |
| 운영자 | 신고 evidence와 case | 안전 대응 | 지정 역할만 접근 | 법적 출시 주체, 접근자, 지원 연락처, 위탁/내부 권한 |
| support provider | 지원 이메일 주소·본문·case metadata | 고객 지원 | provider 미정 | 계약 법인·처리국가·DPA·삭제/backup 기간·access role |

[외부 검증 필요] 한국 우선 출시 전 개인정보처리방침·동의에는 실제 계약에 맞는 수탁자/재수탁자, 이전 국가 또는 확인 경로, 항목, 목적, 시기·방법, 보유 기간, 거부 효과, 문의·삭제 방법을 넣고 변호사 또는 적격 개인정보 전문가가 승인해야 한다. 확인되지 않은 국가를 추측해 확정하지 않는다.

## 10. App Privacy 라벨 잠정 데이터 맵

최종 라벨은 실제 release build, 네트워크 캡처, server schema, vendor 설정을 Account Holder가 대조한 뒤 승인한다. 현재 설계의 보수적 기본값은 다음과 같다.

| Apple 데이터 유형 | 수집 여부 잠정 | 목적 | Linked 잠정 | Tracking |
|---|---|---|---|---|
| Photos or Videos | Yes | App Functionality | 방/participant와 연결되는 동안 Linked | No |
| Other User Content | Yes—nickname, 답변, 변론, 신고 | App Functionality | Linked | No |
| Gameplay Content | Yes—방·라운드·투표·점수 | App Functionality, Analytics(aggregate) | Linked | No |
| Device ID | Yes—install HMAC/App Attest가 기기 수준 식별자로 유지됨 | App Functionality | Linked로 보수 신고 | No |
| User ID | Yes 후보—지속적인 `appTransactionId` mapping; ephemeral participant/reconnect ID도 별도 검토 | App Functionality | install/participant와 연결되는 mapping은 Linked로 보수 신고 | No |
| Product Interaction | analytics가 원격 보관되면 Yes | Analytics, App Functionality | install HMAC와 분리 시 Not Linked 후보 | No |
| Crash Data | 원격 crash log 수집 시 Yes | App Functionality; 실제로 제품 분석에도 쓰면 Analytics 추가 | redaction 구현 기준 | No |
| Performance Data | 원격 launch/hang/energy 등 수집 시 Yes | App Functionality; 실제로 제품 분석에도 쓰면 Analytics 추가 | redaction 구현 기준 | No |
| Coarse Location | IP prefix를 원격 abuse store가 지역 수준으로 유지하는 실제 동작이면 Yes | App Functionality | 실제 구현 기준 | No |
| Body—Head | Yes—ACT `headPose` 등 제한 관찰 구조 | App Functionality | round/participant와 연결되는 동안 Linked | No |
| Body—Hands | Yes—ACT `handPose` 등 제한 관찰 구조 | App Functionality | round/participant와 연결되는 동안 Linked | No |
| Other Data Types | Yes 후보—age allow/under/unknown, client build number와 supported card schema set | App Functionality | install/room participant와 연결되어 Linked | No |
| Apple 분류의 그 밖의 `Other` 후보 | vendor가 위 행에 없는 원격 데이터를 실제 저장할 때만 별도 검토 | 실제 Apple purpose enum만 선택 | 실제 구현 기준 | No |
| Email Address | support 이메일을 보내면 Yes | App Functionality | case와 연결되어 Linked | No |
| Customer Support | Yes—지원 제목/본문/case | App Functionality | sender/case와 연결되어 Linked | No |

- 광고 SDK·제3자 광고·교차 앱/웹 tracking은 없다.
- Apple의 optional disclosure 예외에 의존하지 않는다. gameplay R2, evidence, provider abuse log가 있으므로 사진/콘텐츠를 보수적으로 신고한다.
- App Privacy 최종 대조에는 AbuseGate의 install/IP/age/sanction 상태, KMS/HSM의 pseudonymous key metadata, safety/support processor가 실제 받는 필드와 SDK·server-side 전송도 포함한다. 이 표는 제출 답변이 아니라 P0-2 검토 입력이다.
- 근거: [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/).

## 11. 데이터 삭제 요청과 사용자 한계 고지

- 사진 소유자는 결과 전후 언제든 delete-now를 사용할 수 있다. 효과는 §4의 선착순 규칙이다.
- 방 종료는 gameplay room data를 삭제하지만 evidence·content-free 제재/운영 기록은 별도 TTL을 따른다.
- 설정에서 AI 동의를 철회하면 future transfer를 즉시 막는다.
- 기본 서비스 동의 철회·운영 제재·연령 접근 철회는 gameplay read와 본인 content를 즉시 가리지만, 이미 `REPORT_WON`으로 ownership이 넘어간 evidence saga와 승인된 외부 사업자 기록을 소급 취소하지 않는다. `DELETE_WON` 또는 신고 없음인 gameplay 사진은 곧바로 삭제 lifecycle로 보낸다.
- 계정이 없으므로 지원 삭제 요청은 사용자가 보유한 reconnect/install proof와 case를 최소한으로 대조한다. 타인의 데이터를 열람하게 할 수 있는 약한 증명은 사용하지 않는다.
- 앱은 다른 참가자의 screenshot, 화면 촬영, OS/네트워크의 순간 전송 buffer, Google의 정책상 abuse log를 원격 삭제할 수 없음을 촬영 전에 알린다.
- 개인정보처리방침과 지원 이메일은 앱 설정과 App Store metadata 모두에서 접근 가능해야 한다.

## 12. 장애 처리와 출시 게이트

| 장애 | 즉시 처리 | 자동 확대 조건 | 출시/재개 조건 |
|---|---|---|---|
| 서버 사진 안전검사 UNKNOWN | 사진 비공개, round void, delete | 5분 내 3건 또는 1시간 실패율1% 초과 시 photo games off | root cause+회귀셋 통과 |
| gameplay 삭제 5분 초과 | read 차단 유지, Queue/DLQ, P0 alert | 1건이라도 신규 photo rounds off | 잔존0, 10,000개 장애시험100% |
| evidence 7일 초과 | 접근 봉쇄, delete retry, P0 alert | 1건이라도 report copy off/photo games 검토 | `wrapped DEK row`, `photo ciphertext object`, `encrypted text SQL row` 각각의 저장소별 absence proof+운영 승인 |
| IA-001 closure용 staging KMS/evidence | Security·Privacy 사전 승인 없는 실제 KMS/bytes는 생성0; 승인된 격리 staging은 synthetic/non-user bytes와 staging 전용 key만 허용 | 실제 사용자 bytes·production key/credential·격리 경계 위반 1건이면 즉시 staging evidence off+incident | owner·승인 artifact·환경/IAM 분리·synthetic provenance·세 저장계층 absence proof 승인; C5/P0-2 완료 전 production/external path는 계속 off |
| consent/version 불일치 | AI/upload 거절 | 배포 config mismatch면 AI off | 동의 화면·server version 일치 |
| Gemini free/unpaid project 감지 | 모든 AI off | 즉시 | active billing/paid 확인 |
| Google logging/File/Grounding 등 금지설정 감지 | AI off, incident review | 즉시 | 배포 설정 감사 |
| ZDR 표시와 project 불일치 | 표시 수정 전 AI off | 즉시 | project proof/정책 승인 |
| CostGate reservation/reconcile 불가 또는 clock/window 불일치 | 새 AI/upload fail-closed | 1건 즉시 유료 기능 off | singleton ledger 복구+provider usage 대조+운영 승인 |
| AbuseGate 불가·quota/session/sanction/age version 불명 | 새 JOIN/CONNECT/code lookup/provider SEND/photo credential fail-closed; 기존 binding은 마지막 known read만 유지 | 1건 즉시 public admission off | singleton 복구+outbox/ref/receipt 일치·version fence replay 통과 |
| session finalize/room commit/activate ACK 유실 | participant/seat/binding을 외부 비노출 staged로 유지. 순수 PENDING만 5초 expiry cancel; 이후 정상/복구 경로는 `ACTIVATE_SESSION_REF_IF_CURRENT`에서 current access를 재검사하고 signed status를 `ACTIVE+VISIBLE`, `NEVER_VISIBLE_EXPIRED`, `NEVER_VISIBLE_ACCESS_FENCED`, `ENDED_ROOM`, 또는 staged retry로만 수렴 | 반복3건, status-unknown ref, activation receipt 중복, visible room과 Gate ref 불일치1건이면 new JOIN/CONNECT off | staged/Gate parity, single activation writer, current-access late revoke, orphan sweep·duplicate visible0 증명 |
| upload raw bearer 분실·replay·commitment 불일치 | raw 재발급 금지, old auth revoke+destination DELETE/HEAD | consumed auth로 PUT permission 1건이라도 재발급 시 photo off/P0 | replay·process-kill 10,000건 중 duplicate PUT0 |
| evidence 비용/gate 거절 또는 encrypt/wrap/KMS 불가 | 신고·hide는 먼저 유지. 비용은 `METADATA_ONLY_COST_REJECTED`, gate는 `METADATA_ONLY_CAPTURE_DISABLED`, encryption은 `METADATA_ONLY_ENCRYPTION_UNAVAILABLE`; photo는 `PHOTO_CRYPTO_AUTHORIZED` 전 DEK/KMS0, text는 `TEXT_ROW_WRITE_STARTED` 전 crypto0, 평문 write 금지. EMERGENCY는 미봉인 generation fence+wrapped-DEK row/photo ciphertext object/encrypted text SQL row 삭제 | authorization 없는 crypto/storage, permit replay, switch 뒤 write/seal, late-generation wrapped-DEK row/photo ciphertext object/encrypted text SQL row가 1건이면 `evidenceCapture`+photo/report-copy off/P0 | TEXT_EVIDENCE/EVIDENCE_OPTION envelope, global gate/crypto/write ordering, provider 선정, wrapped-DEK row·photo ciphertext object·encrypted text SQL row failure injection·Security/Privacy 승인 |
| evidence wrapped-DEK row, photo ciphertext object 또는 encrypted text SQL row retention 초과 | unwrap/read 봉쇄, 해당 세 저장계층 delete retry, P0 alert | 어느 저장계층이든 1건 hard deadline 초과 시 report copy off/photo games 검토 | case별 wrapped-DEK row·photo ciphertext object·encrypted text SQL row 각각 부재 증명+운영 승인 |
| Hibernation canonical binding/attachment 불일치 | old/duplicate socket close 또는 ghost `REMOVE_ACTIVE_BINDING`; epoch-bound due-events 생성 | ghost가 empty timer를 1건이라도 막으면 new rooms off | restart/redeploy test에서 phantom binding0 |
| 서비스 제재 active-room ACK 누락 | 제재는 PENDING 유지, 새 session/provider consume 차단, outbox 재전달 | ref가 6시간까지 terminal ACK 없이 남으면 incident+sweep | 모든 ref ACK/terminal, old token 재접속0 |
| RESCIND_CONSENT 검증/routing 실패 | 해당 install의 새 AI/photo fail-closed, P0-3 alert | production notification 1건이라도 unmapped | signed test notification end-to-end+법률/Product 승인 |
| 안전 신고 24시간 미처리5건 또는 하루20건 | 신규 photo games off | 자동 | backlog 해소+백업 운영자 확인 |

사진 기능 구현·TestFlight·공개 출시는 각각 `IMPLEMENTATION_READINESS_CHECKLIST.md`의 단계 게이트를 별도로 통과해야 한다.
