# 비공개 브라우저 플레이테스트 배포

이 문서는 App Store/공개 출시가 아니라 지인 대상 비공개 브라우저 알파를 위한 절차다.
production 설정인 `backend/wrangler.jsonc`는 계속 `ENVIRONMENT_MODE=disabled`이며,
외부 테스트는 별도 `backend/wrangler.playtest.jsonc`만 사용한다.

## 현재 안전 경계

- 참가자는 공유 암호, 만 19세 확인, Gemini 제3자 전송 동의를 모두 통과해야 한다.
- 공유 암호가 Worker secret으로 등록되지 않으면 create/join은 503으로 fail-closed한다.
- 초대 URL에는 방 코드만 있고 공유 암호와 bearer token은 넣지 않는다.
- bearer token은 브라우저 탭의 `sessionStorage`에만 두며 새로고침 시 최대 방 수명6시간 안에서 복구한다.
- 무료 Gemini API에 보낸 닉네임·게임 답변·ACT 사진은 Google 제품 개선에 사용될 수 있다. 민감정보·실명·연락처가 보이게 입력하거나 촬영하지 않는다.
- ACT 원본은 public URL 없이 인증된 방 API로만 읽고 정상 결과에서 최대15초 공개한다. 안전·판정 실패, 나가기, 로비 복귀, 공개창 종료 시 R2 직접 삭제를 시도한다.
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

## 3. 비공개 R2 bucket 준비

ACT 사진 원본용 bucket을 한 번 만든다. public access나 custom domain은 켜지 않는다.

```sh
npx wrangler r2 bucket create aipicial-playtest-photos
npx wrangler r2 bucket lifecycle add aipicial-playtest-photos playtest-emergency-expiry prototype/ --expire-days 1
```

이미 존재한다는 응답이면 현재 계정의 bucket 이름과 `backend/wrangler.playtest.jsonc`의
`PROTOTYPE_PHOTOS` binding이 일치하는지만 확인한다.
1일 lifecycle은 15초 삭제를 대신하지 않는 장애 시 장기 잔존 방지용 안전망이다.

## 4. fail-closed 최초 배포

```sh
npm run deploy:playtest
```

이 시점에는 `PROTOTYPE_ACCESS_KEY`가 없으므로 URL이 생겨도 방 생성/입장은 503으로
닫혀 있어야 한다.

## 5. secret 등록

각 명령은 값을 대화형으로 입력받는다. 값을 shell history, 문서, Git, URL에 쓰지 않는다.
`SESSION_RECEIPT_HMAC_KEY`는 최소32 random byte, `PROTOTYPE_ACCESS_KEY`는 지인과 별도
채널로 공유할 긴 random password를 사용한다. 접근 암호는 마지막에 등록한다.

```sh
npx wrangler secret put SESSION_RECEIPT_HMAC_KEY --config backend/wrangler.playtest.jsonc
npx wrangler secret put GEMINI_API_KEY --config backend/wrangler.playtest.jsonc
npx wrangler secret put PROTOTYPE_ACCESS_KEY --config backend/wrangler.playtest.jsonc
```

예시 파일에 실제 key를 넣지 않는다. key가 예시·채팅·로그·Git에 들어갔다면 폐기하고
새로 발급한다.

## 6. 최종 배포와 실기기 확인

```sh
npm run deploy:playtest
```

다음 순서로 iPhone/Android의 서로 다른 네트워크에서 확인한다.

1. 호스트가 공유 암호·성인 확인·Gemini 전송 동의를 완료하고 방을 만든다.
2. `공유`로 초대 URL을 보내고 암호는 별도 메시지로 전달한다.
3. 서로 다른 기기 두 대 이상이 링크로 입장한다.
4. SAL 한 판, ACT 한 판, BAL 정상 한 판, BAL 만장일치 한 판을 실행한다.
5. ACT에서 각자 사진 처리 동의를 한 뒤 전면 카메라로 촬영하고, 판정 전에는 타인의 사진이 보이지 않는지 확인한다.
6. ACT 결과 사진이 약15초 뒤 사라지며 같은 URL이 404가 되는지 확인한다.
7. 각 기기에서 라운드 중 새로고침해 같은 참가자·점수·상태로 복구되는지 확인한다.
8. Wi-Fi를 잠깐 끊었다 켜서 `오프라인→재연결 중→실시간 연결`로 회복하는지 확인한다.

## 중단

문제가 생기면 가장 먼저 접근 암호를 교체하거나 Worker를 삭제/비활성화한다. 실제 공개
배포로 전환하지 말고, production config의 `disabled` 값을 변경하지 않는다.
