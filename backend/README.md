# Backend

Cloudflare Worker 기반 backend다. 하나의 배포 단위 안에서 다음 권위 모듈을 분리한다.

- `room`: room별 SQLite-backed Durable Object와 WebSocket
- `abuse-gate`: 설치/IP/code/session/age/sanction 권위
- `cost-gate`: 비용 예약·dispatch·reconcile 권위
- `upload`: gameplay photo destination·claim/body·삭제 lifecycle
- `evidence`: 신고 evidence gate·암호화/write/seal/delete lifecycle

현재 구현 범위는 room 생성과 JOIN session admission 내부 RPC다. AbuseGate
`PENDING → FINALIZED_PENDING_ROOM_COMMIT → ROOM_COMMITTED_PENDING_GATE_ACTIVE → ACTIVE`와
room `PENDING_ABUSE_FINALIZE → ROOM_COMMITTED_PENDING_GATE_ACTIVE → VISIBLE` 전이가
SQLite transaction, 5초 Alarm, HMAC receipt, 멱등 replay로 연결되어 있다.

외부 공개 범위는 그대로 fail-closed다. `/healthz` 외 public route와 모든 DO
`fetch()`는 `SERVICE_NOT_READY`를 반환하며 Worker 내부 RPC만 테스트할 수 있다.
개발 모드에서는 브라우저 하네스, 공개 prototype admission orchestration,
WebSocket 로비와 게임 선택, `AI 연기대결`, `지옥의 밸런스게임`, `오늘은 내가 요리사`의
mock 또는 Gemini 라운드를 실행할 수 있다. ACT는 인증된 방 API를 통한 비공개 R2 사진 저장과
Gemini 판정을 포함하며, 순차 점수 발표 중에는 사진을 숨기고 발표 완료 뒤 30초 동안만 공개한 다음 삭제한다. 1인 ACT는 누적 점수 없는 연습판이고, 2인 이상부터
정상 순위를 만든다. BAL은 비공개 선택20초, 의견 작성60초와 전원 제출 즉시 판정,
유효 선택자 전원의 개인 AI 점수 진영 평균, 한쪽 선택의 개인 의견 순위를 포함한다.
COOK은 익숙한 음식 30장과 어려운 실재 음식 10장, 20초 단일 재료 제출, 전원 제출 즉시
판정과 참가자별 통과·탈락 이유를 포함한다. 서버는 제출자마다 `NORMAL 60% /
ABSURD_FAIL 20% / ABSURD_PASS 20%` 기준을 비공개로 배정한다. `ABSURD_FAIL`은 실제 재료 여부와 관계없이
항상 탈락시키고, `ABSURD_PASS`는 무관한 재료도 항상 통과시킨다. 두 억지 기준에서는
Gemini가 음식명과 재료를 직접 엮은 구체적이고 엉뚱한 요리 논리를 자신 있게 우겨
술자리에서 소리 내 읽을 만한 이유를 만든다. 한 라운드 안에서도 참가자마다 기준이 다를 수
있으며, 기준 이름과 내부 값은 public snapshot과 결과 DTO에 포함하지 않는다.
통과1점·탈락/미제출0점이고 1인 COOK은 누적 없는 연습판이다.
진행 중 신규 입장자는 ACT `PREPARING/CAPTURING`, BAL `CHOOSING/ANSWERING`,
COOK `ANSWERING`처럼 입력이 열린 단계라면 같은 transaction에서 active membership과
현재 round roster에 함께 편입한다. BAL `ANSWERING` 중 입장자는 선택 후 변론하며,
pending 계산은 선택 전인 신규 참가자까지 기다린다. 판정·결과 단계의 신규 입장자는
현재 판 입력에는 참여하지 않고 다음 라운드부터 참가한다.
BAL 선택·변론 또는 COOK 재료를 내기 전에 명시적으로 나간 참가자는 해당 입력을
`LEFT` terminal missing으로 고정한다. 이미 수락한 입력은 유지하고, 남은 참가자가 모두
끝내면 원래 마감까지 기다리지 않는다. 같은 설치가 다시 들어와도 현재 라운드 입력은
부활하지 않고 다음 라운드부터 다시 참가한다.
방장은 아무도 입력하기 전 ACT/BAL 카드를 라운드당 한 번 교체할 수 있다.
ACT 활성 덱은 셀카 프레임에 맞게 선별·추가한 38장이며 최근 20개 ID를 제외한 뒤 직전 두
연기 유형과 다른 카드를 우선한다. 새 방에서는 이 방 단위 이력이 다시 시작된다.
BAL 활성 덱은 기존 검수 덱에 심사 친화 후보 19장을 더한 39장이며 최근 20개 ID를 제외한 뒤 직전 두
소재 유형과 다른 카드를 우선한다. 가능한 대체 유형이 없을 때만 같은 유형을 허용한다.
판정 결과는 `judged_at_ms + 3초`의 서버 경계를 공유한다. ACT/BAL은 낮은 점수부터
닉네임·사진 또는 변론·AI 점수를, COOK은 닉네임·재료·통과 여부·이유·점수를 한 명씩 순차 공개한다.
플레이테스트 코드는 Analytics Engine binding이 있을 때만 식별자 없는 라운드 운영,
ACT 판정 단계별 지연, WebSocket 연결 상태를 비동기로 기록한다. 플레이테스트 config는
이 binding을 연결하며, 필드 계약과 쿼리는 [`docs/PLAYTEST_METRICS.md`](../docs/PLAYTEST_METRICS.md)에 고정한다.
이 경로는 `ENVIRONMENT_MODE=development`일 때만 존재하며 production config는
`disabled`다. App Attest/실제 연령 증명 검증, production reconnect credential,
개발 모드의 ACT/BAL/COOK 라운드는 기본적으로 deterministic mock을 사용하며, 별도 secret을
설정하면 `gemini-3.5-flash-lite`의 실제 `generateContent` 판정을 시험할 수 있다.
이는 로컬 플레이테스트 adapter이며 production CostGate·AbuseGate dispatch 계약,
동의·안전검사·외부 출시 gate를 대체하지 않는다. ACT의 단일 요청 upload는 비공개
브라우저 알파 전용이며 production two-request upload 계약과 KMS는 아직 연결하지 않았다.

## 브라우저 프로토타입 실행

Node 22 환경에서 다음을 실행한다.

```sh
npm run dev:browser
```

브라우저에서 `http://localhost:8787`을 열고 첫 탭에서 방을 만든다. 브라우저
프로토타입은 1인 테스트 모드를 지원하므로 바로 한 판을 시작할 수 있다. 여러 명
흐름은 탭을 더 열어 같은 코드를 입력해 확인한다. 각 탭은
`sessionStorage` 기반의 서로 다른 개발 설치 ID를 사용한다. 이 명령의 고정 local
key는 오직 로컬 프로토타입용이며 공유 서버나 production 배포에 사용하지 않는다.

1인 ACT는 촬영·판정·삭제 흐름만 확인하고 누적 점수를 받지 않는다. 1인 BAL도 자기
선택을 옹호하거나 상대 선택지의 약점을 찌르는 한 줄의 AI 평가 결과를 확인하지만
누적 점수를 받지 않는다. 두 방식은 같은 기준으로 평가하고 참가자 인신공격은 변론으로
인정하지 않는다. 1인 COOK도 재료 verdict와 이유만 확인하고 누적 점수를 받지 않는다. 이는
브라우저 플레이테스트 완화이며 production 최소 인원 규칙을 바꾸지 않는다.

BAL의 일반 대결은 2명부터 가능하다. 두 참가자가 서로 다른 쪽을 선택하면 각 진영의
모든 선택자를 분모로 한 평균을 비교해 mock 또는 Gemini 판정과 순위를 만든다. 변론
미제출자는 0점으로 평균에 포함한다. 유효 선택이 한쪽뿐이면 별도 반대 주장을 만들지 않고,
60초 동안 받은 참가자 의견끼리 순위를 내 최고 의견5점·그 외 유효 의견1점을 지급한다.
이 한쪽 선택 분기는 동결 v0.11과 다른 플레이테스트 실험이다.

COOK 카드는 음식명만 저장하며 서버에는 정답 재료표·별칭 목록이 없다. 참가자별 기준은
round ID와 participant ID로 안정적으로 배정해 재시도·재접속에도 바뀌지 않는다. Gemini는
참가자 ID별 통과·탈락과 짧은 이유를 함께 반환한다. 기준 노출, URL, 줄바꿈, 명백한 욕설,
참가자 공격, 서로 모순되는 판정 문구가 검출되면 레시피 지식을 주장하지 않는 결정적
대체 판정을 쓴다.
provider 장애·timeout·schema 오류도 같은 fallback으로 종료하며 JUDGING 15초 hard deadline을 둔다.

브라우저 탭에는 room bearer를 `sessionStorage`로 저장하므로 새로고침 뒤 같은 방으로
복구한다. 방장은 방 코드가 포함된 링크를 복사하거나 모바일 공유 sheet로 보낼 수 있다.
외부 테스트 배포 절차는 `docs/PLAYTEST_DEPLOYMENT.md`를 따른다. 전용 playtest config에는
별도 접근 암호가 없으므로 배포 URL을 아는 누구나 방을 만들 수 있다. production config는
계속 비활성화하고, 외부 테스트가 끝나면 playtest Worker를 즉시 비활성화한다.

## 실제 Gemini 로컬 판정

Google AI Studio에서 Gemini API용 새 Auth key를 만든다. 앱 이용자는 Google 계정이나
Google 로그인이 필요하지 않고, 개발자 key 하나가 서버에서 요청을 보낸다. key를
브라우저 코드·iOS 앱·`wrangler.jsonc`·Git에 넣지 않는다.

`backend/.dev.vars.example`을 `backend/.dev.vars`로 복사한 다음 receipt key와
`GEMINI_API_KEY` placeholder를 실제 값으로 바꾸고 실행한다.

```sh
npm run dev:browser:gemini
```

BAL 개인 판정 응답은 candidate ID·네 가지 정수 점수·`verdictBand`·제한된 한줄평만
허용한다. 별도의 AI 반대편 주장 생성 요청은 보내지 않는다. ACT 응답은 candidate
ID·세 가지 정수 점수·`safetyFlag`·닫힌 `evidenceTag`·`verdictBand`와 연기 단서만
언급하는 `observation`·`feedback`을 함께 받는다. 서버는 구체적인 관찰 문장 뒤에
주제 적합성과 점수 이유를 설명하는 문장을 이어 붙인다. 평가는 사람 대신 제출물의
허점을 건조하고 독하게 놀리며, 높은 점수에서만 마지못해 강점을 인정하도록 프롬프트에 지시한다.
서버는 점수와 band의 의미 일치를 이유로 문구를 바꾸지 않는다. 응답 구조·점수 범위,
빈 문구·240자 초과·URL·명백한 욕설과 ACT의 사람 속성 언급만 검사하고 실패하면 후보군에서
라운드와 참가자에 따라 결정적으로 고른 한국어 문구로 대체한다. 재처리에서는 같은
문구가 나오지만 서로 다른 판에서는 여러 문구가 섞여 보인다. 추가 AI 검수 호출은
없다. 총점, 대표, 승리 진영, 동률, 순위와 누적 점수는 서버가 계산한다. 이 자유
한줄평은 동결 v0.11의 고정 template 계약과 다른 플레이테스트 실험이며 출시 확정 시
규칙 계약을 별도 개정해야 한다. timeout, provider 오류, schema
불일치나 key 누락 시 BAL 로컬 라운드는 mock fallback으로 끝나며 화면에 `FALLBACK`이
표시된다. ACT는 R2에서 정상적으로 읽은 1~8장의 사진을 라운드당 한 번의 Gemini
batch 요청으로 전송한다. 같은 사진을 자동 재전송하지 않으며 응답 body·파싱까지 포함한
절대 35초 제한을 둔다. R2 읽기 실패와 응답 안의 참가자별 안전 차단은 해당 사진에만
적용하지만, 제공자 요청·응답 구조 실패는 같은 batch의 정상 읽기 사진 전체에 전파된다. 공식 key
안내: https://ai.google.dev/gemini-api/docs/api-key

## 로컬 secret

`backend/.dev.vars.example`을 참고해 최소 32-byte
`SESSION_RECEIPT_HMAC_KEY`를 로컬 `.dev.vars`에 설정한다. production 값은
저장소나 `wrangler.jsonc`에 넣지 않고 다음 방식으로만 등록한다.

```sh
npx wrangler secret put SESSION_RECEIPT_HMAC_KEY --config backend/wrangler.jsonc
```

Vitest는 production과 분리된 고정 test key를 Miniflare binding으로 주입한다.
