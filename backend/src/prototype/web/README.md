# 웹 화면 (web/)

플레이테스트 화면은 HTML 한 장이에요. `../web-page.ts`의 `prototypePage()`가 이 폴더의 조각을 이어 붙여 만들어요. 빌드 도구 없이 Worker가 문자열 하나로 내려주고, CSP(`default-src 'self'`) 안에서 인라인 스타일과 스크립트로 돌아가요.

```
web-page.ts          조립만 해요: head + styles + markup + client
web/
  page-data.ts       게임 설명, 규칙 문구, 첫 화면 예시 카드
  head.ts            meta, 아이콘, 매니페스트, 글꼴 미리 불러오기
  markup.ts          첫 화면, 방 틀, 방 패널, 규칙 시트의 고정 마크업
  styles/            CSS, 캐스케이드 순서대로
  client/            <script> 하나로 이어지는 전역 함수들, 실행 순서대로
```

## styles/ — 순서가 곧 우선순위

`styles/index.ts`에 적힌 순서대로 이어 붙여요. 뒤 파일이 앞 파일을 다듬는 구조라 **순서를 바꾸면 화면이 바뀌어요.**

| 파일 | 내용 |
|---|---|
| tokens-and-base | 색·간격 토큰, 페이지 틀, 버튼·입력칸·패널 |
| game-cards | 게임 타일과 게임별 색(`data-game-tone`) |
| scores | 점수 다섯 구간 색, 결과 줄 |
| game-guidance | 진행 규칙 띠, 촬영 화면 |
| rounds | 질문 카드, 타이머, 답 입력칸 |
| entry | 첫 화면, 동의 상자, 규칙 시트 |
| room | 참가자, 초대, 1위 반짝임, 판정 대기, 차분한 라운드 |
| identity | 2026-11 리디자인 정체성(포스터 글꼴, 자리, 칩, 판정 카드). 폰 기준으로 쓰였고 모든 화면 크기의 기본이에요 |
| waiting-screens | 판정·공개: VS 판, 주제 카드, AI 동그라미, 상자 없는 공개 |
| finish | 평평한 입력칸·버튼, A 빨강/B 파랑, 제출 완료, 폰 전용 보정 |
| pc-layout | 641px 이상: 왼쪽 무대, 오른쪽 방 패널 |

폰이 기본이고 PC는 `@media(min-width:40.0625rem)` 하나로 덧붙여요. 폰만 바꿀 때는 `@media(max-width:40rem)`을 써요.

## client/ — 실행 순서대로

모두 하나의 일반 `<script>` 안에서 전역 함수로 돌아요. 함수 선언은 호이스팅되지만, 맨 위 `var`와 이벤트 연결은 위에서 아래로 실행돼요.

| 파일 | 내용 |
|---|---|
| rules-sheet | `el`/`esc` 도우미, 게임 규칙 시트 |
| state-and-api | 앱 상태, 설치 ID, 글자 수, 서버 시계, API, 세션 |
| room-session | 방 만들기·입장·나가기, 연결과 하트비트 |
| people | 참가자, 대기실 자리, 라운드 상태, 점수판 |
| camera | 카메라, 촬영, 업로드, 사진 공개 |
| results-and-reveal | 판정 문구, VS 판, 방 패널, 한 명씩 공개 |
| answer-viewport | 폰 키보드 위로 질문과 입력칸 맞추기 |
| render | 방 상태별 화면 그리기, 버튼 동작, 타이머 |
| entry-and-events | 입장 폼, 초대, 단축키, 페이지 생명주기, 부팅 |

## 바꿀 때

- 테스트(`backend/test/browser-prototype.test.ts` 등)는 완성된 HTML 문자열을 확인해요. CSS를 고치면 관련 기대값도 같이 확인하세요.
- `scripts/check_ios_parity.mjs`는 `web-page.ts`와 이 폴더 전체를 한 소스로 읽어 iOS 앱과 비교해요.
- 2026-11-21 정리 때는 쪼개기 전후 HTML이 바이트 단위로 같은지, CSS 정리 전후로 폰·PC 180개 화면의 모든 요소(::before/::after 포함) 계산 스타일이 같은지 확인했어요.
