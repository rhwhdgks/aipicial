# 브라우저 플레이테스트 배포

이 문서는 App Store/공개 출시가 아니라 지인 대상 브라우저 알파를 위한 절차다.
production 설정인 `backend/wrangler.jsonc`는 계속 `ENVIRONMENT_MODE=disabled`이며,
외부 테스트는 별도 `backend/wrangler.playtest.jsonc`만 사용한다.

게임 allowlist는 `ACT,BAL,COOK,NAM,PIC,OBJ,WHO,FIND`이다.

## 사진 게임 운영 설정

- 웹 테스트 설정은 `PROTOTYPE_GEMINI_BILLING_VERIFIED="true"`다. 운영자가 사용 중인 API 키의 프로젝트에 활성 결제 계정이 연결된 것을 확인했다. 결제 상태를 자동으로 조회하지 않으므로 키나 프로젝트를 바꾸면 [Gemini 데이터 처리 조건](https://aistudio.google.com/docs/terms#data-use-paid)과 전송·보관 안내를 다시 확인한다.
- ACT는 표정이나 몸짓으로 상황을 연기한다. OBJ는 물건만 판정한다. 두 게임 모두 본인 얼굴이 나올 수 있다. 다른 사람의 얼굴이나 연락처 등 개인정보는 촬영하지 않는다. 웹에서 사진은 각 게임에 동의하고 미리보기에서 직접 보내야 전송된다. 시간이 끝나거나 화면을 벗어나면 보내지 않은 사진은 폐기한다.
- 결제 연결이 해제되거나 확인되지 않으면 `PROTOTYPE_GEMINI_BILLING_VERIFIED="false"`로 바꾸고 재배포한다. `PROTOTYPE_PHOTO_REVIEW`가 없으면 Gemini 모드의 ACT·OBJ는 시작부터 전송까지 중지된다. PIC·FIND는 장면 설명만 보내므로 영향을 받지 않는다.
- 결제 미확인 상태에서 개인정보 없는 사진으로만 웹 테스트를 할 때는 `PROTOTYPE_PHOTO_REVIEW="non-personal"`을 추가한다. ACT는 얼굴 없이 손짓과 자세로 연기하고 OBJ는 물건만 찍는다. 얼굴 탐지나 익명화는 제공하지 않는다. 참가자의 직접 확인 정보가 없거나 라운드가 다르면 업로드를 거절한다. 현재 네이티브 앱은 이 확인 절차를 지원하지 않는다.
- 업데이트 시 기존 일괄 사진 동의는 초기화된다. 이전 웹 탭은 새로고침하고 iOS 앱은 새 버전으로 업데이트해야 게임별 사진 동의를 보낼 수 있다.

## 현재 안전 경계

- NAM/PIC 판정은 텍스트 요청이다. PIC는 원본 이미지 대신 준비된 장면 설명과 답변을 보낸다. 첫 호출이 5초 뒤에도 진행 중이면 상태·추가 호출 한도를 확인해 한 번 더 호출하고, 먼저 검증된 결과만 사용한다. 호출별 최대 15초·공유 판정 기한 25초이며 안전 차단은 종료한다. 빠르게 끝난 실패에는 후속 재시도를 추가하지 않는다. 실패 원인은 `NAMING_JUDGE_FAILURE` 운영 지표에 코드·시간·예약 횟수만 기록하며 답변·방 정보는 기록하지 않는다.

- 참가자는 만 19세 확인과 Gemini 제3자 전송 동의를 통과해야 한다.
- 별도 접근 암호는 없다. 배포 URL을 아는 사람은 누구나 방 생성 화면과 create/join API에 접근할 수 있다.
- 초대 URL에는 방 코드만 있고 bearer token은 넣지 않는다.
- bearer token은 브라우저 탭의 `sessionStorage`에만 두며 새로고침 시 최대 방 수명6시간 안에서 복구한다.
- 유료 Gemini API에 전송한 내용은 제품 개선에 쓰이지 않지만 악용 방지를 위해 일정 기간 기록될 수 있다. 무료 등급에서 전송한 내용은 제품 개선에 사용될 수 있다. 민감정보·실명·연락처가 보이게 입력하거나 촬영하지 않는다.
- ACT 원본은 public URL 없이 인증된 방 API로만 읽는다. 개인별 점수 발표 중에는 공개하지 않고, 전원 발표 완료 뒤 같은 방에서 30초 동안 확인한 다음 R2 직접 삭제를 시도한다. 안전 실패·판정 실패·나가기·로비 복귀 시에는 즉시 삭제를 시도한다.
- ACT는 주어진 상황과 반응의 어울림(55점), 표현력(35점), 재미(10점)를 평가한다. 표정이나 손동작 하나로도 만점을 받을 수 있다. 위험한 소품·행동과 읽히는 개인정보를 차단한다. 일반 글자는 무시한다. 여러 사람이 보인다는 이유만으로 차단하지 않고 Gemini가 주된 연기 인물을 판단한다. 인물이 애매해도 재촬영을 강제하지 않으며 제출자당 결과 하나를 유지한다. 인물의 신원·소유자·동의를 추정하지 않는다.
- OBJ는 미션 조건에 맞는 사물 한 개를 45초 안에 수동 촬영한다. 셀카·사람·동물은 정답 대상이 아니다. 일반 화면·제품 글자·책 제목·개인정보 없는 서류는 허용하고, 글자는 옮겨 적거나 지시로 따르지 않는다. 후면 기본·전후면 전환을 허용하되, 가게/집 전경·명확히 읽히는 개인정보·위험 행동은 금지한다. 타인의 촬영·업로드·방 안 공개 동의를 추정하지 않는다. 촬영을 위해 뜨겁거나 위험한 물건을 만지거나 옮기지 않는다.
- OBJ도 AI에 사진을 전송한다. 안전·물건 인식·조건 응답을 검증하고 서버가 종류 중복을 집계한다. 조건 충족·중복 없음만 1점, 중복 종류는 모두 0점이다. 판정 오류면 전원 0점·사진 삭제, 안전 제외 사진은 비공개·0점이다. 안전한 사진은 조건 실패·중복이라도 전원 결과 발표 후 30초간 인증된 방 API로 공개하고 삭제한다. 이 방에서 ACT와 OBJ 각각 처음 카메라를 열 때 동의를 받는다. 이번 판 쉬기를 선택한 이용자는 제출 인원과 사진 열람 대상에서 제외한다. 신고로 별도 보관된 사진은 7일 후 삭제한다.
- 참가자는 결과 화면에서 내 사진을 지우거나 다른 참가자를 신고할 수 있다. 방장이 내보낸 참가자는 해당 방에 다시 입장할 수 없다. 운영자가 이용 정지를 결정하면 해당 기기는 30일간 모든 방에 입장할 수 없다.
- 개인 차단 기능 종료 버전을 배포하기 전에는 이용약관 제3조와 개인정보 처리방침 제13조에 따라 변경 사항을 공지하고 `backend/src/prototype/legal-pages.ts`의 시행일을 실제 적용일에 맞춘다. 기존 차단 기록은 입장·결과·사진 조회에 쓰지 않고 기존 만료 일정에 따라 삭제한다.
- 이 알파는 production CostGate, App Attest, 정식 safety provider, 법률/개인정보 gate를 대체하지 않는다.

2026-08-09 기준 Cloudflare 공식 문서는 SQLite-backed Durable Objects를 Workers Free와
Paid plan 모두에서 제공한다. Free plan은 하루100,000 DO request, 하루5,000,000 row read,
하루100,000 row write, 계정 전체5GB 등의 한도가 있고 한도 초과 작업은 실패한다.

- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/limits/

## 1. 로컬 검증

```sh
npm run check
npm run deploy:playtest:dry-run
```

두 명령이 모두 성공해야 다음 단계로 간다.

## 2. Cloudflare 로그인

```sh
npx wrangler login
```

브라우저 OAuth가 끝난 뒤 계정이 맞는지 확인한다.

```sh
npx wrangler whoami
```

최초 Workers 사용 계정이면 배포 전에 다음 두 항목을 Cloudflare Dashboard에서 끝낸다.

1. Cloudflare 계정 이메일 인증
2. Workers & Pages의 `workers.dev` 서브도메인 등록

둘 중 하나라도 빠지면 Worker는 생성되지 않는다.

## 방 종료 후 개인정보 정리

플레이테스트 방은 최대 수명 도달 또는 마지막 참가자의 명시적 나가기 시
Room SQLite의 닉네임·답변·투표·개인별 판정·점수·참가자/세션 연결 정보를 종료와
같은 트랜잭션으로 제거한다. 정리에 실패하면 종료 트랜잭션이 롤백되어
기존 만료 이벤트를 재시도할 수 있다. 방 코드 재사용 차단용 room_state는 남긴다.

진행 중 사진 PUT의 object key·writer 완료 여부·삭제 재시도용 tombstone은
정리 완료까지 보존한다. 사용자 데이터 삭제가 R2 정리 작업을 취소해서는 안 된다.
R2 장애가 복구되면 alarm이 삭제를 다시 시도하며, 앱 서버 정리가 Gemini나
다른 저장소의 보존까지 삭제하는 것은 아니다.

## 3. 비공개 R2 bucket 준비

ACT·OBJ 사진 원본용 bucket을 한 번 만든다. public access나 custom domain은 켜지 않는다.

```sh
npx wrangler r2 bucket create aipicial-playtest-photos
npx wrangler r2 bucket lifecycle add aipicial-playtest-photos playtest-emergency-expiry prototype/ --expire-days 1
```

이미 존재한다는 응답이면 현재 계정의 bucket 이름과 `backend/wrangler.playtest.jsonc`의
`PROTOTYPE_PHOTOS` binding이 일치하는지만 확인한다.
1일 lifecycle은 30초 확인창 종료 삭제를 대신하지 않는 장애 시 장기 잔존 방지용 안전망이다.

## 4. 최초 배포

```sh
npm run deploy:playtest
```

이 명령으로 생긴 URL은 즉시 외부에서 접근할 수 있다. 실제 테스트를 시작할 때만
배포하고 URL을 공개 채널에 게시하지 않는다. URL 비공개는 인증 수단이 아니므로
비용·악용 제한이 필요한 공개 테스트에는 이 프로토타입을 사용하지 않는다.

## 5. secret 등록

각 명령은 값을 대화형으로 입력받는다. 값을 shell history, 문서, Git, URL에 쓰지 않는다.
`SESSION_RECEIPT_HMAC_KEY`는 최소32 random byte를 사용한다.

```sh
npx wrangler secret put SESSION_RECEIPT_HMAC_KEY --config backend/wrangler.playtest.jsonc
npx wrangler secret put GEMINI_API_KEY --config backend/wrangler.playtest.jsonc
```

예시 파일에 실제 key를 넣지 않는다. key가 예시·채팅·로그·Git에 들어갔다면 폐기하고
새로 발급한다.

신고 알림과 문의처는 선택이다. 넣지 않으면 신고는 저장만 되고 알림이 가지 않으며,
약관과 개인정보 처리방침에 문의 주소가 나오지 않는다. `PRIVACY_OFFICER_NAME`이 없으면
개인정보 보호책임자는 "AI피셜 운영자"로 표시된다.

```sh
npx wrangler secret put TELEGRAM_BOT_TOKEN --config backend/wrangler.playtest.jsonc
npx wrangler secret put TELEGRAM_CHAT_ID --config backend/wrangler.playtest.jsonc
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET --config backend/wrangler.playtest.jsonc
npx wrangler secret put SUPPORT_EMAIL --config backend/wrangler.playtest.jsonc
npx wrangler secret put PRIVACY_OFFICER_NAME --config backend/wrangler.playtest.jsonc
```

`TELEGRAM_WEBHOOK_SECRET`은 영문·숫자로 된 32자 이상 임의 값이다. 등록 뒤 봇의
webhook을 `https://<도메인>/telegram/webhook`으로 설정하고 같은 값을
`secret_token`으로 넘긴다. 알림의 버튼은 `TELEGRAM_CHAT_ID`의 사람만 누를 수 있다.

## 6. 최종 배포와 실기기 확인

```sh
npm run deploy:playtest
```

다음 순서로 iPhone/Android의 서로 다른 네트워크에서 확인한다.

1. 호스트가 성인 확인·Gemini 전송 동의를 완료하고 방을 만든다.
2. `공유`로 초대 URL을 보낸다.
3. 서로 다른 기기 두 대 이상이 링크로 입장한다.
4. 로비의 여덟 게임 중 방장만 시작 가능한 카드를 누를 수 있는지 확인한다. ACT·OBJ가 점검 중이면 사진 단계는 로컬 모의 환경에서 확인한다.
5. ACT 한 판, BAL 정상 한 판, BAL 만장일치 한 판, COOK 두 판 이상을 실행한다.
6. ACT와 OBJ에서 별도 동의 후 촬영한다. 재촬영·미제출 시에는 업로드가 없어야 하며, 확인 후 제출한 사진만 한 번 전송되어야 한다. 판정 전에는 타인의 사진이 보이지 않는지 확인한다. 전면 카메라를 열 수 없는 브라우저에서는 사용 가능한 카메라 fallback을 허용한다.
7. 입력 중 새 탭으로 입장했을 때 BAL 선택·변론, COOK 재료 입력의 현재 제출 인원에 바로 포함되는지 확인한다. BAL 변론 중 입장자는 선택 후 변론할 수 있어야 한다. ACT·OBJ·WHO·FIND 도중 새로 입장한 사람은 다음 판부터 참여한다. 사진은 이번 판에 함께 시작한 사람만 볼 수 있다. 이미 판정·결과 단계라면 현재 판 입력은 막고 다음 라운드부터 참가하는지 확인한다.
8. 실패한 업로드는 삭제 완료 뒤 한 번만 재촬영할 수 있고, 세 번째 시도는 차단되는지 확인한다.
9. ACT 결과 사진이 카운트다운 종료 즉시 화면에서 사라지며 같은 URL이 404가 되는지 확인한다.
10. 각 기기에서 라운드 중 새로고침해 같은 참가자·점수·상태로 복구되는지 확인한다.
11. COOK 결과에 참가자별 재료·통과/탈락·이유만 나오고 내부 판정 모드가 노출되지 않는지 확인한다.
12. Wi-Fi를 잠깐 끊었다 켜서 `오프라인→재연결 중→실시간 연결`로 회복하는지 확인한다.

13. WHO는 3명 이상이 40초 안에 답한다. 45초 안에 자기 답을 뺀 답변과 이름을 일대일로 연결해 확정한다. 전원 확정 또는 시간 종료 후 적게 맞힌 사람부터 동점자끼리 5초씩 답변과 맞힌 개수를 공개한다. 최종 결과는 이번 판 점수가 높은 순으로 표시하고 동점자는 공동 순위로 묶는다. 각자 쓴 답변 아래에 맞히지 못한 답의 작성자만 ‘종한 · 서연 오답’처럼 표시한다. 모두 맞히면 같은 자리에 ‘전원 정답’을 표시한다. 미제출은 이 줄을 생략하고 순위 없이 맨 아래에 표시한다. 맞힌 개수만큼 누적 점수가 한 번만 오르는지 확인한다. Gemini는 답변의 부적절 여부만 확인한다.
14. FIND는 2명 이상이 40초 안에 제목을 제출한다. 20초 안에 자신이 쓴 제목 외에서 AI를 선택한다. 내 제목이 받은 표마다 1점, AI를 맞히면 추가 1점이다. 두 명을 속이고 AI도 맞히면 이번 판 점수와 누적 점수에 각각 3점이 반영되는지 확인한다. 모델에는 장면 설명과 제목만 전송한다.
15. BAL·COOK 판정 실패 시 번외 안내가 나오며 누적 점수와 전적이 그대로인지 확인한다. WHO·FIND는 AI 준비 실패 또는 투표가 없을 때 점수 없이 마친다.

## 중단

문제가 생기거나 테스트가 끝나면 Worker를 삭제/비활성화한다. 실제 공개 배포로
전환하지 말고, production config의 `disabled` 값을 변경하지 않는다.
