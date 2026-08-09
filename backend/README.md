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
WebSocket 로비와 게임 선택, `이걸 살리네`, `AI 연기대결`, `AI 밸런스 재판`의
결정론적 mock judge 라운드를 실행할 수 있다. ACT는 인증된 방 API를 통한 local/private
R2 사진 저장, 판정 뒤15초 공개와 삭제를 포함한다. BAL은 비공개 선택10초, 변론30초,
분할 선택의 같은 크기 진영 표본·대표 점수, 만장일치의 AI 상대 주장·한 줄 반박 순위를 포함한다.
이 경로는 `ENVIRONMENT_MODE=development`일 때만 존재하며 production config는
`disabled`다. App Attest/실제 연령 증명 검증, production reconnect credential,
개발 모드의 SAL/ACT/LIAR/BAL 라운드는 기본적으로 deterministic mock을 사용하며, 별도 secret을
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

1인 LIAR는 사진·토론 뒤 투표를 생략하고 본인이 지목된 것으로 처리해 직업 추측을
시험한다. 1인 BAL도 만장일치 AI 상대 주장을 받은 뒤 한 줄로 반박하고 결과를 확인한다.
이는 브라우저 플레이테스트 완화이며 production 최소 인원 규칙을 바꾸지 않는다.

BAL의 일반 대결은 2명부터 가능하다. 두 참가자가 서로 다른 쪽을 선택하면 각 진영의
변론 1개씩을 같은 크기로 비교해 mock 또는 Gemini 판정과 순위를 만든다. 전원이 같은
쪽이면 mock 또는 Gemini가 반대편 주장을 만들고, 참가자 반박을 평가해 최우수5개·그 외
유효 반박1개의 별을 지급한다. 이 만장일치 분기는 동결 v0.11과 다른 플레이테스트 실험이다.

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

실제 응답은 candidate ID와 게임별 네 가지 정수 점수·짧은 피드백만 허용한다.
BAL 팀 판정에는 양쪽 같은 수의 변론만 전달하고 A/B, B/A 순서 점수를 모두 받는다.
LIAR 직업 추측은 canonical exact match를 먼저 적용하고, 불일치할 때만 Gemini에서
추가 설명 없는 `sameJob` boolean 하나를 받는다.
총점, 대표, 승리 진영, 동률, 순위와 별은 서버가 계산한다. timeout, provider 오류,
schema 불일치나 key 누락 시 SAL/BAL 로컬 라운드는 mock fallback으로 끝나며 화면에
`FALLBACK`이 표시된다. ACT 사진 라운드는 실제 Gemini 모드에서 fallback으로 사진을
공개하지 않고 전원0 무효·삭제로 닫는다. LIAR 의미 판정 실패는 보수적으로 오답으로
닫고 `FALLBACK`을 표시한다. 공식 key
안내: https://ai.google.dev/gemini-api/docs/api-key

## 로컬 secret

`backend/.dev.vars.example`을 참고해 최소 32-byte
`SESSION_RECEIPT_HMAC_KEY`를 로컬 `.dev.vars`에 설정한다. production 값은
저장소나 `wrangler.jsonc`에 넣지 않고 다음 방식으로만 등록한다.

```sh
npx wrangler secret put SESSION_RECEIPT_HMAC_KEY --config backend/wrangler.jsonc
```

Vitest는 production과 분리된 고정 test key를 Miniflare binding으로 주입한다.
