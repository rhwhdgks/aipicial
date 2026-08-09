# AI피셜

여러 사람이 같은 방에 참여해 답변·사진·투표를 제출하고, 서버 권위 규칙과 AI 판정으로 순위를 만드는 iOS 파티게임이다.

현재 단계는 **SAL(`이걸 살리네`)·ACT(`AI 연기대결`)·LIAR(`직업 라이어`)·BAL(`AI 밸런스 재판`) 브라우저 수직 프로토타입**까지 구현됐다. 개발 모드에서는 방 생성, 1~8명 참가, WebSocket 로비, 수동 게임 선택·전환, 답변 제출, ACT 카메라 촬영·로컬 비공개 R2 업로드·Gemini 사진 판정·15초 결과 공개·삭제, LIAR 비공개 직업 배정·촬영·토론·지목/재투표·직업 추측과 Gemini 의미 판정, BAL 비공개 선택과 변론, 결정론적 mock 또는 Gemini 3.5 Flash-Lite 판정, 누적 순위, 나가기·방장 자동 이전·재입장, 방장 종료 후 고정되는 공동 최종 순위를 시험할 수 있다. 1인 테스트에서는 LIAR 투표를 생략하고 본인을 지목된 라이어로 처리하며, BAL 단독 선택은 만장일치로 종료한다. 이 완화는 브라우저 플레이테스트 전용이고 동결 출시 규칙의 최소 인원을 바꾸지 않는다. 동결 PRD의 플레이테스트 후보 SAL 100장·ACT 40장·LIAR 40쌍·BAL 60장을 사용하며, 같은 방에서는 게임별 최근 20장이 다시 나오지 않는다. 사진 경로는 브라우저 알파용 수직 프로토타입이며 production two-request upload·독립 safety provider·App Attest를 대체하지 않는다. Production 설정은 계속 fail-closed다.

## 현재 권위 기준

- 규범 문서: [`docs/baseline/v0.11`](docs/baseline/v0.11)
- snapshot aggregate SHA-256: `4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c`
- P1 종결 보고서: [`docs/audits/P1_CLOSURE_REPORT.md`](docs/audits/P1_CLOSURE_REPORT.md)
- 최종 전달팩: [`docs/releases/AI피셜_v0.11_FINAL_SPEC_PACK.zip`](docs/releases/AI피셜_v0.11_FINAL_SPEC_PACK.zip)

`docs/history`의 문서는 역사 기록이며 구현 기준으로 사용하지 않는다.

## 예정 구조

```text
apps/ios/            SwiftUI iOS 앱(Xcode/macOS에서 생성)
backend/             Cloudflare Worker와 Durable Object 모듈
contracts/           이벤트·상태·결과의 언어 중립 계약
tests/fixtures/      규범 문서에서 파생한 golden/fault fixture
scripts/             명세 동결 검증 도구
docs/                baseline, 감사, 역사 원본, 릴리스
```

초기 backend는 하나의 Worker 배포 단위 안에 Room, AbuseGate, CostGate, UploadLifecycle, EvidenceCoordinator를 분리한 모듈형 모놀리스로 시작한다. 각 Durable Object의 쓰기 권위와 저장소 경계는 State/Data 계약을 따른다.

## 브라우저 프로토타입 실행

Node 22 이상에서 다음을 실행하고 `http://localhost:8787`을 연다.

```sh
npm run dev:browser
```

첫 탭에서 방을 만들면 혼자서도 네 게임의 전체 흐름을 시험할 수 있다. 여러 명 흐름은 새 탭이나 다른 기기에서 방 코드로 참가해 확인한다. BAL은 2명부터 서로 다른 쪽을 선택해 각자 한 문장씩 변론하면 정상 AI 재판과 순위가 진행되고, 같은 쪽을 선택하면 만장일치로 종료한다. 방장이 게임을 직접 고르고 라운드를 진행하면 결과와 누적 별점이 표시된다. 결과 화면에서는 같은 게임을 반복하거나 게임 목록으로 돌아갈 수 있다. 이 개발 경로와 고정 키는 로컬 테스트 전용이다.

지인과 서로 다른 휴대폰에서 시험할 때는 [플레이테스트 배포 절차](docs/PLAYTEST_DEPLOYMENT.md)를 사용한다. 새로고침 복귀, 방 코드 초대 링크, 모바일 공유, 재연결 backoff, 성인 확인과 무료 Gemini 데이터 사용 고지가 포함되어 있다. 별도 접근 암호는 없으므로 배포 URL 자체는 공개 접근 가능하다.

## 구현·출시 시작 순서

1. [`docs/BASELINE_APPROVAL.md`](docs/BASELINE_APPROVAL.md)의 Product Owner 승인을 기록한다.
2. Readiness A2의 저장소·변경통제·safe-default 항목을 완료한다.
3. `python3 scripts/verify_spec.py`로 동결 snapshot을 확인한다.
4. 현재 브라우저 프로토타입으로 SAL/ACT/LIAR/BAL 규칙과 파티 흐름을 플레이테스트한다.
5. B gate를 통과한 뒤 production admission과 실제 Gemini를 연결한다.

## 로컬 환경 주의

현재 작업 환경은 Linux이며 Node/npm은 있지만 Swift와 Xcode가 없다. backend와 계약·fixture 작업은 여기서 가능하고, 실제 iOS Xcode 프로젝트 생성·서명·시뮬레이터 검증은 macOS/Xcode 환경에서 진행해야 한다.

최신 backend 도구는 Node 22 이상을 사용한다. 시스템 Node가 낮으면 Node 22 환경에서 `npm install` 후 `npm run check`를 실행한다.
