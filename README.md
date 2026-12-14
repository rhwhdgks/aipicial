# AI피셜

친구들끼리 폰으로 하는 파티게임이에요. 방을 만들고 링크를 보내면 최대 8명이 한 방에 모이고, 답과 사진은 AI(Gemini)가 판정해요.

서비스: [aips.kr](https://aips.kr) · 기획부터 백엔드, 웹 화면, 배포까지 혼자 만들었어요.

<p>
  <img src="docs/images/landing-desktop.png" width="68%" alt="PC 첫 화면">
  <img src="docs/images/landing-mobile.png" width="27%" alt="모바일 첫 화면">
</p>

## 게임

| 게임 | 하는 일 | 결과 |
|---|---|---|
| AI 연기대결 | 주어진 상황을 표정과 포즈로 연기해 셀카를 찍어요 | 점수 순위 |
| 그거 찍어와 | "초성 ㄱ으로 시작하는 물건"처럼 조건에 맞는 물건을 찍어요 | 통과·탈락 (같은 물건은 모두 탈락) |
| 지옥의 밸런스게임 | A와 B 중 하나를 고르고 한 문장으로 우겨요 | 점수 순위 |
| 오늘은 내가 요리사 | 요리에 넣을 재료 하나를 적어요 | 통과·탈락 (AI가 가끔 억지를 부려요) |
| 이름 짓기 | 주어진 성에 붙여 읽으면 웃긴 이름을 지어요 | 점수 순위 |
| 그림 제목 짓기 | 같은 그림에 엉뚱한 제목을 붙여요 | 점수 순위 |

혼자서도 연습판으로 해 볼 수 있어요.

## 만들면서 해결한 문제

2026년 8~11월 지인들과 플레이테스트를 408판 하면서, 판정 구간별 시간과 연결 상태를 익명 지표로 남겨 문제를 찾았어요.

| | 고치기 전 | 고친 뒤 |
|---|---:|---:|
| 사진 판정 실패 | 18% | 0% |
| 판정 시간 상위 10% | 35초 | 9.4초 |

- **사진 판정이 느리고 가끔 실패했어요.** 응답이 오지 않는 AI 요청을 오래 기다리는 구조가 원인이었어요. 사진을 한 요청으로 묶고, 느린 요청에는 두 번째 요청을 병렬로 보내는 헤지와 재시도를 넣었어요.
- **같은 사람이 방에 여러 명 생겼어요.** 폰을 잠그거나 앱을 바꾸면 연결이 자주 끊기는데, 다시 들어올 때마다 새 참가자로 처리되고 있었어요. 설치 ID로 기존 참가자를 복구하고, 다시 보낸 입장 요청은 같은 요청으로 처리하도록 바꿨어요.

플레이테스트에서 나온 값이고, 같은 기간에 판정 방식과 화면도 계속 바뀌었어요.

## 구조

```text
backend/                 Cloudflare Worker와 Durable Object
  src/prototype/         게임 규칙, 카드, Gemini 판정, 화면(web/)
  src/room/              방 Durable Object: 상태, WebSocket, 타이머
  src/abuse-gate/        입장 제한
  src/cost-gate/         하루 AI 호출 한도
  public/                폰트, 그림 제목 짓기 그림, 앱 아이콘
  test/                  Vitest (Workers pool)
apps/ios/                SwiftUI 클라이언트 (작업 중)
docs/                    배포 방법, 익명 지표
```

화면은 프레임워크 없이 HTML, CSS, JavaScript 문자열로 만들어 Worker가 직접 내려줘요. 폴더별 역할은 [backend/src/prototype/web/README.md](backend/src/prototype/web/README.md)에 있어요.

## 로컬에서 실행

Node 22 이상이 필요해요.

```sh
npm install
npm run dev:browser
```

`http://localhost:8787`을 열고 방을 만들어요. 여러 명은 탭을 더 열어 같은 방 코드로 들어오면 돼요. 이 모드는 AI를 부르지 않고 정해진 가짜 판정을 써요.

실제 Gemini로 판정하려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 API 키를 만들고 다음처럼 실행해요.

```sh
cp backend/.dev.vars.example backend/.dev.vars
# backend/.dev.vars에 SESSION_RECEIPT_HMAC_KEY(32바이트 이상)와 GEMINI_API_KEY를 채워요
npm run dev:browser:gemini
```

키는 서버에만 두고 브라우저 코드나 Git에 넣지 마세요.

## 검사

```sh
npm run check
```

Worker 타입을 만들고 타입 검사와 테스트를 돌려요.

## 배포

기본 설정 `backend/wrangler.jsonc`는 `ENVIRONMENT_MODE=disabled`라 배포해도 게임이 열리지 않아요. 플레이테스트는 `backend/wrangler.playtest.jsonc`로 배포해요. 도메인과 R2 버킷 이름을 자기 것으로 바꾼 뒤 [배포 절차](docs/PLAYTEST_DEPLOYMENT.md)를 따라 하세요.

```sh
npm run deploy:playtest
```

## 개인정보

- 참가자는 만 19세 확인과 Gemini 전송 동의를 한 뒤에 들어와요.
- 사진은 공개 URL 없는 비공개 R2에 올라가고, 결과를 함께 본 뒤 30초가 지나면 지워요.
- 웹 플레이테스트는 [유료 Gemini API](https://aistudio.google.com/docs/terms#data-use-paid)를 써요. Google은 입력과 응답을 제품 개선에 쓰지 않지만 악용 방지를 위해 일정 기간 기록할 수 있어요.
- 운영 지표에는 사람이나 방을 알아볼 수 있는 값을 남기지 않아요. 남기는 값은 [플레이테스트 메트릭](docs/PLAYTEST_METRICS.md)에 있어요.

## 라이선스

코드는 [MIT](LICENSE)예요. Black Han Sans 폰트는 [SIL Open Font License 1.1](backend/public/dev/assets/fonts/BlackHanSans-OFL.txt)을 따라요. 그림 제목 짓기 그림은 이 프로젝트를 위해 이미지 생성 모델로 만든 그림이에요.
