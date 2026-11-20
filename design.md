# Design — AI피셜

AI피셜의 브라우저와 iOS 화면이 공유하는 디자인 시스템이다. 기능 화면은 장식보다 현재 행동, 남은 시간, 판정 결과를 먼저 보여준다.

## Genre

Editorial. `Sport`의 빠르고 단정한 경기 중계 문법을 사용하되, 스포츠 앱을 흉내 내는 그래픽은 쓰지 않는다.

## Macrostructure family

- Marketing/entry: Workbench — 설명보다 실제 방 만들기와 입장을 먼저 보여준다.
- App/game: Workbench — 한 화면에 하나의 과제, 큰 프롬프트, 고정된 진행 정보.
- Content/help: Long Document — 짧은 문단과 직선 구분선.

## Theme

- Paper: party purple(보랏빛 어두운 바탕), `oklch(20% 0.035 292)`
- 브라우저 표면은 paper 20% → 카드 25.5% → 강조 표면 30.5%로 구분한다. 2026-11-19에 갈색 숯색(hue 32)이 휴대폰에서 탁해 보여 보랏빛 바탕(hue 292)으로 바꿨다. 화면 위쪽에는 `oklch(38% .13 300 / .55)` 보라 빛을 480px 높이 타원으로 은은하게 깔고 아래로 갈수록 바탕색만 남긴다. 빨강 강조·게임 식별색·점수 색은 그대로다. 브라우저 상단 색·홈 화면 앱 바탕은 `#161325`. 네이티브 iOS 색상 적용은 별도 확인 대상이다.
- Ink: cool off-white, `oklch(98% 0.006 292)`
- Accent: signal red, `oklch(55% 0.220 29)`, viewport의 약 3% 이하
- Accent text: 작은 글자에는 대비를 확보한 `oklch(70% 0.180 29)`만 사용한다. 버튼·선·큰 제목의 signal red와 역할을 분리한다.
- Operational states: 연결·통과·완료는 `oklch(76% 0.105 162)`, 1위·누적 점수·주의는 `oklch(82% 0.115 86)`를 사용한다. 100점 AI 평가는 아래 다섯 점수 구간 색을 별도로 사용한다.
- Color roles: 게임 식별색은 지금 진행 중인 게임(라운드 이름·윗선·남은 시간·진행 막대·공개 카운트다운)에 사용한다. signal red는 누를 버튼·탈락·오류·마감 임박을 표시한다. 100점 AI 결과의 빨강·주황·파랑·초록·금색은 점수 크기만 뜻하며 게임 식별색이나 통과·탈락 판정을 바꾸지 않는다. 선택한 답과 초점 표시는 ink(흰색), 진행 중 상태·판정 없음·미제출은 중립색으로 둔다. 로비와 최종 순위에는 점수 구간 색을 쓰지 않는다.
- Depth: 밝기 차이와 hairline만 사용. 광원, 글래스, 컬러 그림자는 사용하지 않는다.

## Typography

- Display: Noto Sans CJK KR/Apple SD Gothic Neo, weight 800–900, roman.
- Body: native Korean UI stack, weight 400–700.
- Outlier: SF Mono compatible stack, 방 코드·타이머·점수에만 사용.
- 외부 폰트 요청을 만들지 않는다. 브라우저/iOS 글자 폭 일치와 개인정보 최소화를 위한 의도적인 선택이다.

## Spacing

4px 기반의 명명된 배율만 사용한다. 관련된 정보는 촘촘하게, 화면 단계 사이는 크게 띄운다.

## Motion

- 빠른 상태 변화: `--ease-out`, 100–160ms.
- 화면 교체: opacity와 4px 이하 이동, 300ms.
- 무한 반복은 판정 로더처럼 실제 진행 중인 상태에만 허용한다.
- 1위 공개 순간(순위 게임)과 최종 순위 1위 카드에만 한 번짜리 반짝이를 쓴다: 금빛 훑기 0.9초 + 작은 반짝이 1.4초, 반복 없음. 다시 그려져도 처음 시각부터 이어서 재생하고 1.6초 뒤에는 빠진다. reduced-motion에서는 생략한다.
- reduced-motion에서는 공간 이동을 제거한다.

## Microinteractions stance

- 성공은 화면 변화로 조용히 알린다.
- 오류 토스트만 사용한다.
- 버튼은 hover에서 색만 바뀌고 active에서 1px 눌린다.
- 모든 클릭 대상은 최소 44px, focus ring은 즉시 표시한다.

## CTA voice

- Primary: signal red 단색, 짧은 동사형 문구.
- Secondary: paper-2 단색과 hairline.
- 버튼 문구는 한 줄을 유지한다.

## Per-page allowances

- App 화면은 enrichment를 사용하지 않는다. 프롬프트, 사진, 점수 자체가 시각 자료다.
- 라운드 진행 중에는 워드마크와 초대 버튼을 접고, 방 코드·연결 상태·나가기만 48px 경기 바에 남긴다.
- A/B, 성공/실패는 글자와 형태를 함께 사용하고 색만으로 구분하지 않는다.
- 결과 화면은 서버가 확정한 `#1`과 공동 1위만 크게 쓴다. 연습판에는 승자 표시 대신 `연습`을 쓴다.
- 점수 결과 행·대표 결과·순차 공개에는 점수대 색에서 paper-2로 옅어지는 정적인 그라데이션을 허용한다. 숫자와 판정 문구는 단색으로 유지하며 다른 화면의 배경에는 확장하지 않는다.
- 100점 결과는 0~19 빨강, 20~39 주황, 40~59 파랑, 60~79 초록, 80~100 금색의 다섯 구간이다. 각 구간의 시작·끝 색 토큰을 OKLab으로 보간해 점수가 오를수록 더 선명하고 밝아진다. 마지막 구간은 100점까지 포함한다. 배경은 해당 점수 색 18%→7%→paper-2의 정적 그라데이션이고, 50점도 파랑으로 표시한다. 미제출·판정 없음은 색 점수로 취급하지 않는다. 실제 채점 점수·누적 순위·통과/탈락은 표시 규칙과 별개다.
- 2026-11-20: 결과 화면의 순위 목록 칸은 눈 피로를 줄이려고 점수 색 10%→paper-2로 더 옅게 깔고, 칸 아래 선은 rule 색으로 둔다. 순위·고른 쪽·AI 표시는 상자 없이 글씨로만 쓰고, AI 한마디는 보통 굵기로 둔다. 고른 선택지는 흰 테두리 대신 게임 색 얇은 테두리와 옅은 배경으로 표시한다.
- 상태·판정·결과 레이블은 ACT/BAL과 AI 같은 제품 코드를 제외하고 한국어를 기본으로 한다.
- 플레이 입력 라벨·규칙·대기 이유·다음 단계 안내는 최소 14px, 답변 입력과 A/B 선택지 본문은 16px을 사용한다. 제출 대기는 무엇을 기다리는지와 남은 인원을 함께 보여준다. 중요한 촬영 방식은 접힌 상세 안내에만 숨기지 않는다. 로비에서는 시작 동작과 규칙 보기를 구분한다.
- 브라우저 대기실의 여섯 게임 선택 카드에는 게임 식별색을 허용한다: ACT 주황(hue 55), BAL 보라(300), COOK 초록(135), NAM 하늘색(235), PIC 분홍(350), OBJ 청록(185). 색상은 signal red(29)를 피하고 로비에서 위아래로 붙은 카드끼리 100° 이상 떨어지게 배치했다. 표면을 paper에 섞으면 따뜻한 색은 갈색, 차가운 색은 회색으로 탁해지므로 섞지 않는다. 여섯 카드는 같은 밝기·채도에 색상만 바꾼다: 표면 `oklch(35% .065 h)`, 왼쪽에서 오른쪽으로 `oklch(40% .085 h)`→`oklch(30% .045 h)` 정적 그라데이션, 테두리 `oklch(70% .12 h)`, 제목 강조·화살표 `oklch(82% .13 h)`. 첫 화면의 게임 소개도 같은 표면을 2열 작은 카드로 쓴다. 게임명도 항상 함께 표시한다. 라운드 화면에서는 같은 게임 색을 라운드 식별에만 이어 쓰고, 판정·순위 색으로 쓰지 않는다.

## What pages MUST share

- 텍스트 기반 `AI피셜` 워드마크.
- signal red의 역할과 사용량.
- 8px 이하의 표면 반경과 그림자 없는 계층.
- 방 코드·타이머·점수의 tabular numerals.
- 입장→선택→제출→판정→결과의 위계.

## Exports

### tokens.css

저장소 루트의 `tokens.css`가 기준이다. Worker 단일 HTML은 동일한 이름과 값을 인라인으로 투영한다.

### Tailwind v4

```css
@theme {
  --color-paper: oklch(20% 0.035 292);
  --color-paper-2: oklch(25.5% 0.04 292);
  --color-paper-3: oklch(30.5% 0.045 292);
  --color-rule: oklch(37% 0.045 292);
  --color-rule-2: oklch(58% 0.04 292);
  --color-muted: oklch(78% 0.025 292);
  --color-ink: oklch(98% 0.006 292);
  --color-accent: oklch(55% 0.220 29);
  --color-accent-text: oklch(70% 0.180 29);
  --color-accent-strong: oklch(49% 0.220 29);
  --color-positive: oklch(76% 0.105 162);
  --color-warning: oklch(82% 0.115 86);
  --color-score-very-low-start: oklch(76% 0.09 29);
  --color-score-very-low-end: oklch(78% 0.125 29);
  --color-score-low-start: oklch(76% 0.09 55);
  --color-score-low-end: oklch(81% 0.12 55);
  --color-score-mid-start: oklch(76% 0.08 235);
  --color-score-mid-end: oklch(83% 0.09 235);
  --color-score-high-start: oklch(76% 0.09 162);
  --color-score-high-end: oklch(83% 0.13 162);
  --color-score-top-start: oklch(76% 0.10 86);
  --color-score-top-end: oklch(85% 0.14 86);
  --color-game-act: oklch(82% 0.13 55);
  --color-game-bal: oklch(82% 0.13 300);
  --color-game-cook: oklch(82% 0.13 135);
  --color-game-nam: oklch(82% 0.13 235);
  --color-game-pic: oklch(82% 0.13 350);
  --color-game-obj: oklch(82% 0.13 185);
  --font-display: "Noto Sans CJK KR", "Apple SD Gothic Neo", sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif;
  --spacing-xs: 0.5rem;
  --spacing-sm: 0.75rem;
  --spacing-md: 1rem;
  --spacing-lg: 1.5rem;
  --spacing-xl: 2.5rem;
  --radius-card: 0.5rem;
  --radius-input: 0.375rem;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}
```

### DTCG

```json
{
  "$schema": "https://design-tokens.github.io/community-group/format/",
  "color": {
    "paper": { "$value": "oklch(20% 0.035 292)", "$type": "color" },
    "ink": { "$value": "oklch(98% 0.006 292)", "$type": "color" },
    "accent": { "$value": "oklch(55% 0.220 29)", "$type": "color" },
    "accentText": { "$value": "oklch(70% 0.180 29)", "$type": "color" },
    "accentStrong": { "$value": "oklch(49% 0.220 29)", "$type": "color" },
    "positive": { "$value": "oklch(76% 0.105 162)", "$type": "color" },
    "warning": { "$value": "oklch(82% 0.115 86)", "$type": "color" },
    "score-very-low-start": { "$value": "oklch(76% 0.09 29)", "$type": "color" },
    "score-very-low-end": { "$value": "oklch(78% 0.125 29)", "$type": "color" },
    "score-low-start": { "$value": "oklch(76% 0.09 55)", "$type": "color" },
    "score-low-end": { "$value": "oklch(81% 0.12 55)", "$type": "color" },
    "score-mid-start": { "$value": "oklch(76% 0.08 235)", "$type": "color" },
    "score-mid-end": { "$value": "oklch(83% 0.09 235)", "$type": "color" },
    "score-high-start": { "$value": "oklch(76% 0.09 162)", "$type": "color" },
    "score-high-end": { "$value": "oklch(83% 0.13 162)", "$type": "color" },
    "score-top-start": { "$value": "oklch(76% 0.10 86)", "$type": "color" },
    "score-top-end": { "$value": "oklch(85% 0.14 86)", "$type": "color" },
    "game-act": { "$value": "oklch(82% 0.13 55)", "$type": "color" },
    "game-bal": { "$value": "oklch(82% 0.13 300)", "$type": "color" },
    "game-cook": { "$value": "oklch(82% 0.13 135)", "$type": "color" },
    "game-nam": { "$value": "oklch(82% 0.13 235)", "$type": "color" },
    "game-pic": { "$value": "oklch(82% 0.13 350)", "$type": "color" },
    "game-obj": { "$value": "oklch(82% 0.13 185)", "$type": "color" },
    "focus": { "$value": "oklch(98% 0.006 292)", "$type": "color" }
  },
  "space": {
    "sm": { "$value": "0.75rem", "$type": "dimension" },
    "md": { "$value": "1rem", "$type": "dimension" },
    "lg": { "$value": "1.5rem", "$type": "dimension" }
  },
  "duration": {
    "micro": { "$value": "100ms", "$type": "duration" },
    "short": { "$value": "160ms", "$type": "duration" },
    "long": { "$value": "300ms", "$type": "duration" }
  }
}
```

### shadcn/ui

```css
:root {
  --background: 20% 0.035 292;
  --foreground: 98% 0.006 292;
  --card: 25.5% 0.04 292;
  --card-foreground: 98% 0.006 292;
  --primary: 55% 0.220 29;
  --primary-foreground: 98% 0.006 292;
  --secondary: 30.5% 0.045 292;
  --secondary-foreground: 92% 0.01 292;
  --muted: 37% 0.045 292;
  --muted-foreground: 78% 0.025 292;
  --border: 37% 0.045 292;
  --input: 58% 0.04 292;
  --ring: 98% 0.006 292;
  --radius: 0.5rem;
  --score-very-low-start: 76% 0.09 29;
  --score-very-low-end: 78% 0.125 29;
  --score-low-start: 76% 0.09 55;
  --score-low-end: 81% 0.12 55;
  --score-mid-start: 76% 0.08 235;
  --score-mid-end: 83% 0.09 235;
  --score-high-start: 76% 0.09 162;
  --score-high-end: 83% 0.13 162;
  --score-top-start: 76% 0.10 86;
  --score-top-end: 85% 0.14 86;
  --game-act: 82% 0.13 55;
  --game-bal: 82% 0.13 300;
  --game-cook: 82% 0.13 135;
  --game-nam: 82% 0.13 235;
  --game-pic: 82% 0.13 350;
  --game-obj: 82% 0.13 185;
}
```
