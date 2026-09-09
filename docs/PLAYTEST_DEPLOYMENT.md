# 브라우저 플레이테스트 배포

이 문서는 App Store/공개 출시가 아니라 지인 대상 브라우저 알파를 위한 절차다.
production 설정인 `backend/wrangler.jsonc`는 계속 `ENVIRONMENT_MODE=disabled`이며,
외부 테스트는 별도 `backend/wrangler.playtest.jsonc`만 사용한다.

게임 allowlist는 `ACT,BAL,COOK,NAM,PIC,OBJ`이다. 2026-09-09 OBJ 조건 찾기 버전을 배포했고 공개 HTML의 로컬 일치를 확인했다(Worker 버전 `95da25a8-c7df-47a0-b629-df6e87c3e466`). 실기기 촬영·실사진 판정은 별도 검증 전이다. SAL·LIAR·RHY는 코드에서
제거했으므로 allowlist가 아니라 요청 검증 단계에서 `INVALID_REQUEST`로 거절된다.

## 현재 안전 경계

- NAM/PIC 판정은 텍스트 요청이다. PIC는 원본 이미지 대신 준비된 장면 설명과 답변을 보낸다. 첫 호출이 5초 뒤에도 진행 중이면 상태·추가 호출 한도를 확인해 한 번 더 호출하고, 먼저 검증된 결과만 사용한다. 호출별 최대 15초·공유 판정 기한 25초이며 안전 차단은 종료한다. 빠르게 끝난 실패에는 후속 재시도를 추가하지 않는다. 실패 원인은 `NAMING_JUDGE_FAILURE` 운영 지표에 코드·시간·예약 횟수만 기록하며 답변·방 정보는 기록하지 않는다.

- 참가자는 만 19세 확인과 Gemini 제3자 전송 동의를 통과해야 한다.
- 별도 접근 암호는 없다. 배포 URL을 아는 사람은 누구나 방 생성 화면과 create/join API에 접근할 수 있다.
- 초대 URL에는 방 코드만 있고 bearer token은 넣지 않는다.
- bearer token은 브라우저 탭의 `sessionStorage`에만 두며 새로고침 시 최대 방 수명6시간 안에서 복구한다.
- 무료 Gemini API에 보낸 닉네임·게임 답변·ACT 사진은 Google 제품 개선에 사용될 수 있다. 민감정보·실명·연락처가 보이게 입력하거나 촬영하지 않는다.
- ACT 원본은 public URL 없이 인증된 방 API로만 읽는다. 개인별 점수 발표 중에는 공개하지 않고, 전원 발표 완료 뒤 같은 방에서 30초 동안 확인한 다음 R2 직접 삭제를 시도한다. 안전 실패·판정 실패·나가기·로비 복귀 시에는 즉시 삭제를 시도한다.
- ACT는 표정과 포즈만 평가하며 위험한 소품·행동과 읽히는 개인정보를 차단한다. 일반 글자는 무시한다. 여러 사람이 보인다는 이유만으로 차단하지 않고 Gemini가 주된 연기 인물을 판단한다. 인물이 애매해도 재촬영을 강제하지 않으며 제출자당 결과 하나를 유지한다. 인물의 신원·소유자·동의를 추정하지 않는다.
- OBJ는 미션 조건에 맞는 사물 한 개를 45초 안에 수동 촬영한다. 셀카·사람·동물은 정답 대상이 아니다. 일반 화면·제품 글자·책 제목·개인정보 없는 서류는 허용하고, 글자는 옮겨 적거나 지시로 따르지 않는다. 후면 기본·전후면 전환을 허용하되, 가게/집 전경·명확히 읽히는 개인정보·위험 행동은 금지한다. 타인의 촬영·업로드·방 안 공개 동의를 추정하지 않는다. 촬영을 위해 뜨겁거나 위험한 물건을 만지거나 옮기지 않는다.
- OBJ도 AI에 사진을 전송한다. 안전·물건 인식·조건 응답을 검증하고 서버가 종류 중복을 집계한다. 조건 충족·중복 없음만 1점, 중복 종류는 모두 0점이다. 판정 오류면 전원 0점·사진 삭제, 안전 제외 사진은 비공개·0점이다. 안전한 사진은 조건 실패·중복이라도 전원 결과 발표 후 30초간 인증된 방 API로 공개하고 삭제한다. ACT↔OBJ 전환 시 사진 처리 동의를 다시 받는다.
- 1인 ACT/BAL/COOK은 동작 확인용 연습판이라 누적 점수를 지급하지 않는다. 점수 경쟁 검수는 2명 이상으로 진행한다.
- 현재 알파에는 참가자용 `내 사진 지금 삭제`와 신고 접수 기능이 없다. 서로 신뢰하는 소수 지인의 명시적 동의 테스트에만 사용하고, 이 두 기능과 production safety 경로를 붙이기 전에는 테스트 대상을 넓히거나 App Store용으로 취급하지 않는다.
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

## 방 종료 후 개인정보 정리 (RA-01)

2026-09-08 후속 검증: RA-01/RA-02와 테스트 격리 수정 후 원본 Vitest
14개 파일/216개 테스트가 단일 전체 실행에서 통과했다(125.32초).
브라우저 테스트는 각 케이스 뒤 테스트 저장소를 reset하고 비동기 판정 완료를
최대 2초 기다린다. 12인 사진/1인 4게임 통합 케이스의 실행 제한만 20초로
분리했으며 실제 서비스 판정 제한은 변경하지 않았다. Gemini 모드 변경은
해당 테스트 Room의 env 사본으로 한정한다. workerd pipe-aborted 및 reset
진단 로그는 남아 있어 로그까지 무오류라는 뜻은 아니다. 실제 Gemini·iPhone
검증이나 기존 휴면 방의 일괄 정리를 이 테스트 통과로 대체하지 않는다.

플레이테스트 방은 최대 수명 도달 또는 마지막 참가자의 명시적 나가기 시
Room SQLite의 닉네임·답변·개인별 판정·점수·참가자/세션 연결 정보를 종료와
같은 트랜잭션으로 제거한다. 정리에 실패하면 종료 트랜잭션이 롤백되어
기존 만료 이벤트를 재시도할 수 있다. 방 코드 재사용 차단용 room_state는 남긴다.

진행 중 사진 PUT의 object key·writer 완료 여부·삭제 재시도용 tombstone은
정리 완료까지 보존한다. 사용자 데이터 삭제가 R2 정리 작업을 취소해서는 안 된다.
R2 장애가 복구되면 alarm이 삭제를 다시 시도하며, 앱 서버 정리가 Gemini나
다른 저장소의 보존까지 삭제하는 것은 아니다.

이전 버전에서 이미 종료됐고 alarm이 없는 방은 새 코드로 DO가 활성화될 때
정리한다. **배포만으로 모든 휴면 방의 정리가 완료되는 것은 아니다.** 기존 방을
확인할 수 있는 운영 목록/방 코드에 대해 새 버전 활성화와 SQLite 잔존 확인을
수행하고 R2 pending/tombstone 해소도 별도로 확인해야 한다. 목록이 확보되지 않은
휴면 방은 미검증으로 기록하며 RA-01 운영 종결에 포함하지 않는다.

## 3. 비공개 R2 bucket 준비

ACT 사진 원본용 bucket을 한 번 만든다. public access나 custom domain은 켜지 않는다.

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

## 6. 최종 배포와 실기기 확인

```sh
npm run deploy:playtest
```

다음 순서로 iPhone/Android의 서로 다른 네트워크에서 확인한다.

1. 호스트가 성인 확인·Gemini 전송 동의를 완료하고 방을 만든다.
2. `공유`로 초대 URL을 보낸다.
3. 서로 다른 기기 두 대 이상이 링크로 입장한다.
4. OBJ 포함 버전을 배포한 뒤 로비에 ACT, BAL, COOK, NAM, PIC, OBJ 여섯 장이 보이는지 확인한다.
5. ACT 한 판, BAL 정상 한 판, BAL 만장일치 한 판, COOK 두 판 이상을 실행한다.
6. ACT에서 각자 사진 처리 동의를 한 뒤 실제 소품 없이 전면 카메라 우선으로 촬영하고, 판정 전에는 타인의 사진이 보이지 않는지 확인한다. 전면 카메라를 열 수 없는 브라우저에서는 사용 가능한 카메라 fallback을 허용한다.
7. 입력 중 새 탭으로 입장했을 때 ACT 준비·촬영, BAL 선택·변론, COOK 재료 입력의 현재 제출 인원에 바로 포함되는지 확인한다. BAL 변론 중 입장자는 선택 후 변론할 수 있어야 한다. 이미 판정·결과 단계라면 현재 판 입력은 막고 다음 라운드부터 참가하는지 확인한다.
8. 실패한 업로드는 삭제 완료 뒤 한 번만 재촬영할 수 있고, 세 번째 시도는 차단되는지 확인한다.
9. ACT 결과 사진이 카운트다운 종료 즉시 화면에서 사라지며 같은 URL이 404가 되는지 확인한다.
10. 각 기기에서 라운드 중 새로고침해 같은 참가자·점수·상태로 복구되는지 확인한다.
11. COOK 결과에 참가자별 재료·통과/탈락·이유만 나오고 내부 판정 모드가 노출되지 않는지 확인한다.
12. Wi-Fi를 잠깐 끊었다 켜서 `오프라인→재연결 중→실시간 연결`로 회복하는지 확인한다.

## 중단

문제가 생기거나 테스트가 끝나면 Worker를 삭제/비활성화한다. 실제 공개 배포로
전환하지 말고, production config의 `disabled` 값을 변경하지 않는다.
