# Design — AI피셜

AI피셜의 브라우저와 iOS 화면이 공유하는 디자인 시스템이다. 기능 화면은 장식보다 현재 행동, 남은 시간, 판정 결과를 먼저 보여준다.

## Genre

Editorial. `Sport`의 빠르고 단정한 경기 중계 문법을 사용하되, 스포츠 앱을 흉내 내는 그래픽은 쓰지 않는다.

## Macrostructure family

- Marketing/entry: Workbench — 설명보다 실제 방 만들기와 입장을 먼저 보여준다.
- App/game: Workbench — 한 화면에 하나의 과제, 큰 프롬프트, 고정된 진행 정보.
- Content/help: Long Document — 짧은 문단과 직선 구분선.

## Theme

- Paper: warm charcoal, `oklch(22% 0.014 32)`
- 브라우저 표면은 paper 22% → 카드 27% → 강조 표면 31%로 구분한다. 기존 먹색·빨강 계열을 유지하면서 거의 검게 뭉치던 배경을 밝힌다. 네이티브 iOS 색상 적용은 별도 확인 대상이다.
- Ink: warm off-white, `oklch(96% 0.008 80)`
- Accent: signal red, `oklch(55% 0.220 29)`, viewport의 약 3% 이하
- Accent text: 작은 글자에는 대비를 확보한 `oklch(70% 0.180 29)`만 사용한다. 버튼·선·큰 제목의 signal red와 역할을 분리한다.
- Operational states: 연결·완료는 `oklch(76% 0.105 162)`, 주의·점수는 `oklch(82% 0.115 86)`로 제한한다.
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
- 상태·판정·결과 레이블은 ACT/BAL과 AI 같은 제품 코드를 제외하고 한국어를 기본으로 한다.
- 브라우저 대기실의 여섯 게임 선택 카드에는 게임 식별색을 허용한다: ACT 코랄, BAL 호박색, COOK 올리브, NAM 하늘색, PIC 분홍, OBJ 청록. `--color-game-*` 토큰을 paper-2와 혼합한 표면·hairline·제목에 사용한다. 표면은 같은 색 안에서 옅어지는 정적 그라데이션을 허용하며, 따뜻한 paper에 섞이면 탁해지는 요리·이름·사물은 혼합 비율을 높여 여섯 색의 세기를 맞춘다. 그림 제목 짓기는 연기대결 코랄과 구분되도록 보라 쪽 분홍(hue 325)을 쓴다. 게임명도 항상 함께 표시하며 판정 색상이나 다른 화면에는 확장하지 않는다.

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
  --color-paper: oklch(22% 0.014 32);
  --color-paper-2: oklch(27% 0.016 32);
  --color-paper-3: oklch(31% 0.018 32);
  --color-rule: oklch(39% 0.018 32);
  --color-rule-2: oklch(58% 0.018 32);
  --color-muted: oklch(76% 0.012 45);
  --color-ink: oklch(96% 0.008 80);
  --color-accent: oklch(55% 0.220 29);
  --color-accent-text: oklch(70% 0.180 29);
  --color-accent-strong: oklch(49% 0.220 29);
  --color-positive: oklch(76% 0.105 162);
  --color-warning: oklch(82% 0.115 86);
  --color-game-act: oklch(80% 0.125 30);
  --color-game-bal: oklch(83% 0.125 78);
  --color-game-cook: oklch(82% 0.125 125);
  --color-game-nam: oklch(81% 0.100 245);
  --color-game-pic: oklch(81% 0.115 325);
  --color-game-obj: oklch(82% 0.105 180);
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
    "paper": { "$value": "oklch(22% 0.014 32)", "$type": "color" },
    "ink": { "$value": "oklch(96% 0.008 80)", "$type": "color" },
    "accent": { "$value": "oklch(55% 0.220 29)", "$type": "color" },
    "accentText": { "$value": "oklch(70% 0.180 29)", "$type": "color" },
    "accentStrong": { "$value": "oklch(49% 0.220 29)", "$type": "color" },
    "positive": { "$value": "oklch(76% 0.105 162)", "$type": "color" },
    "warning": { "$value": "oklch(82% 0.115 86)", "$type": "color" },
    "game-act": { "$value": "oklch(80% 0.125 30)", "$type": "color" },
    "game-bal": { "$value": "oklch(83% 0.125 78)", "$type": "color" },
    "game-cook": { "$value": "oklch(82% 0.125 125)", "$type": "color" },
    "game-nam": { "$value": "oklch(81% 0.100 245)", "$type": "color" },
    "game-pic": { "$value": "oklch(81% 0.115 325)", "$type": "color" },
    "game-obj": { "$value": "oklch(82% 0.105 180)", "$type": "color" },
    "focus": { "$value": "oklch(90% 0.120 95)", "$type": "color" }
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
  --background: 22% 0.014 32;
  --foreground: 96% 0.008 80;
  --card: 27% 0.016 32;
  --card-foreground: 96% 0.008 80;
  --primary: 55% 0.220 29;
  --primary-foreground: 97% 0.008 80;
  --secondary: 31% 0.018 32;
  --secondary-foreground: 88% 0.009 70;
  --muted: 39% 0.018 32;
  --muted-foreground: 76% 0.012 45;
  --border: 39% 0.018 32;
  --input: 58% 0.018 32;
  --ring: 90% 0.120 95;
  --radius: 0.5rem;
  --game-act: 80% 0.125 30;
  --game-bal: 83% 0.125 78;
  --game-cook: 82% 0.125 125;
  --game-nam: 81% 0.100 245;
  --game-pic: 81% 0.115 325;
  --game-obj: 82% 0.105 180;
}
```
