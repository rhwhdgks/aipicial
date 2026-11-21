import { PROTOTYPE_ROOM_CODE_LENGTH } from "./room-code";
import { PROTOTYPE_MAX_PLAYERS, PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES } from "./contracts";
import {
  PROTOTYPE_ACT_PREPARE_DURATION_MS, PROTOTYPE_ACT_CAPTURE_DURATION_MS,
  PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS, PROTOTYPE_OBJ_CAPTURE_DURATION_MS,
  PROTOTYPE_BAL_CHOICE_DURATION_MS, PROTOTYPE_BAL_ANSWER_DURATION_MS,
  PROTOTYPE_COOK_ANSWER_DURATION_MS, PROTOTYPE_NAM_ANSWER_DURATION_MS,
  PROTOTYPE_PIC_ANSWER_DURATION_MS, PROTOTYPE_COOK_ANSWER_MAX_GRAPHEMES,
  PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES, PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES,
} from "./game-config";

export function prototypePage(): string {
  const gameDescriptions = {
    ACT: '주어진 상황을 표정과 포즈로 연기하기',
    BAL: '극단적인 선택을 한 문장으로 우기기',
    COOK: '재료 하나 넣고 살아남기',
    NAM: '성에 붙여 읽으면 웃긴 이름 만들기',
    PIC: '같은 그림에 엉뚱한 제목 붙이기',
    OBJ: '조건에 맞는 물건을 찾아 찍기',
  };
  const seconds = (milliseconds: number) => milliseconds / 1000;
  const gameRules = {
    ACT: { title: 'AI 연기대결', steps: [
      `주어진 상황을 보고 ${seconds(PROTOTYPE_ACT_PREPARE_DURATION_MS)}초 동안 준비해요.`,
      `소품 없이 표정과 포즈로 연기하고 ${seconds(PROTOTYPE_ACT_CAPTURE_DURATION_MS)}초 안에 찍어요. 카메라를 켜두면 시간이 끝날 때 자동으로 찍혀요.`,
      `AI가 연기를 채점하고 낮은 점수부터 공개해요. 사진은 결과 화면에서 ${seconds(PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS)}초 동안만 볼 수 있어요.`,
    ] },
    BAL: { title: '지옥의 밸런스게임', steps: [
      `A와 B 중 하나를 ${seconds(PROTOTYPE_BAL_CHOICE_DURATION_MS)}초 안에 골라요.`,
      `내 선택이 더 나은 이유를 ${seconds(PROTOTYPE_BAL_ANSWER_DURATION_MS)}초 안에 적어요. 한 문장, 최대 ${PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 답변을 채점해 개인 순위를 정해요. 1·2·3위는 5·3·2점, 나머지 제출자는 1점이에요. 동점은 공동 순위예요.',
    ] },
    COOK: { title: '오늘은 내가 요리사', steps: [
      '오늘의 음식을 확인해요. 금지 재료는 쓸 수 없어요.',
      `${seconds(PROTOTYPE_COOK_ANSWER_DURATION_MS)}초 안에 어울리는 재료 하나를 적어요.`,
      'AI가 통과·탈락을 판정해요. 통과하면 1점이에요.',
    ] },
    NAM: { title: '이름 짓기', steps: [
      '이번 판에 쓸 성을 확인해요.',
      `성까지 붙인 웃긴 이름을 ${seconds(PROTOTYPE_NAM_ANSWER_DURATION_MS)}초 안에 적어요. 최대 ${PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 이름을 채점하고 낮은 점수부터 공개해요.',
    ] },
    PIC: { title: '그림 제목 짓기', steps: [
      '모두 같은 그림을 봐요.',
      `그림에 엉뚱한 제목을 ${seconds(PROTOTYPE_PIC_ANSWER_DURATION_MS)}초 안에 붙여요. 최대 ${PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 제목을 채점하고 낮은 점수부터 공개해요.',
    ] },
    OBJ: { title: '그거 찍어와', steps: [
      '찾을 물건의 조건을 확인해요.',
      `${seconds(PROTOTYPE_OBJ_CAPTURE_DURATION_MS)}초 안에 조건에 맞는 물건을 찾아 찍어요.`,
      '조건에 맞으면 1점이에요. 다른 사람과 같은 종류를 찍으면 겹친 사람 모두 0점이에요.',
    ] },
  };
  // Landing examples: real cards and real judge lines where the game has a fixed
  // pool; names, answers and scores are invented and the card says "예시".
  type LandingSampleRow = { name: string; answer: string; score?: number; pass?: boolean; line: string };
  const landingSamples: { game: 'BAL' | 'NAM' | 'COOK'; prompt: string[]; rows: LandingSampleRow[] }[] = [
    { game: 'BAL', prompt: ['A 새벽 3시에 전애인에게 ‘자니?’ 받기', 'B 내가 보낸 ‘자니?’를 전애인이 읽고 답 안 하기'], rows: [
      { name: '만두대장', answer: 'A · 받는 건 차단하면 끝, 보낸 건 평생 박제', score: 88, line: '한 문장으로 끝냈습니다. 상대편도 함께 끝났습니다.' },
      { name: '김치전', answer: 'B · 읽씹은 나만 아는 흑역사라서', score: 58, line: '말은 됩니다. 판을 뒤집기엔 허리가 약합니다.' },
      { name: '새벽라면', answer: 'A · 그냥 A가 나음', score: 12, line: '자신감은 제출됐고 근거는 미제출입니다.' },
    ] },
    { game: 'NAM', prompt: ['성은 ‘박’. 붙여 읽으면 빵 터질 이름'], rows: [
      { name: '만두대장', answer: '박치기', score: 91, line: '부르는 순간 이마가 먼저 반응합니다.' },
      { name: '김치전', answer: '박력분', score: 63, line: '빵집에서는 바로 알아듣겠습니다. 교실은 아직입니다.' },
      { name: '새벽라면', answer: '박민수', score: 9, line: '실존할 것 같습니다. 웃음은 실종됐습니다.' },
    ] },
    { game: 'COOK', prompt: ['부대찌개에 재료 한 가지 · 금지 재료 햄·소시지'], rows: [
      { name: '새벽라면', answer: '민트초코', pass: true, line: '치약 같은 상쾌함이 국물을 깔끔하게 정리합니다.' },
      { name: '만두대장', answer: '라면사리', pass: true, line: '국물을 끝까지 책임질 각오가 된 재료입니다.' },
      { name: '김치전', answer: '소시지', pass: false, line: '금지 재료입니다. 오늘은 상징도 출입 금지입니다.' },
    ] },
  ];
  const sampleTitles = { BAL: '지옥의 밸런스게임', NAM: '이름 짓기', COOK: '오늘은 내가 요리사' };
  const landingSampleSlides = landingSamples.map((sample, index) => {
    const ranked = sample.rows.every((row) => row.score !== undefined);
    const rows = sample.rows.map((row, rowIndex) => {
      const result = row.score !== undefined
        ? `<span class="sample-result">${row.score}</span>`
        : `<span class="sample-result ${row.pass ? 'is-pass' : 'is-fail'}">${row.pass ? '통과' : '탈락'}</span>`;
      return `<li class="sample-row">${ranked ? `<span class="sample-rank">${rowIndex + 1}</span>` : ''}<p class="sample-answer"><strong>${row.name}</strong>${row.answer}</p>${result}<p class="sample-line">AI · ${row.line}</p></li>`;
    }).join('');
    const active = index === 0;
    return `<article class="sample-round${active ? ' is-active' : ''}" data-game-tone="${sample.game}" aria-hidden="${active ? 'false' : 'true'}">
              <p class="sample-label"><span>${sampleTitles[sample.game]}</span> 예시</p>
              <p class="sample-prompt">${sample.prompt.map((line) => `<span>${line}</span>`).join('')}</p>
              <ol class="sample-rows${ranked ? '' : ' is-unranked'}">${rows}</ol>
            </article>`;
  }).join('\n            ');
  const landingSampleDots = landingSamples.map((sample, index) => `<button type="button" data-sample-dot="${index}" aria-label="${sampleTitles[sample.game]} 예시 보기" aria-pressed="${index === 0 ? 'true' : 'false'}"></button>`).join('');
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#161325">
  <link rel="preload" href="/dev/assets/fonts/BlackHanSans-Regular.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="manifest" href="/dev/assets/app/manifest.webmanifest">
  <link rel="apple-touch-icon" sizes="180x180" href="/dev/assets/app/apple-touch-icon.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="AI피셜">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <title>AI피셜</title>
  <style>
    /* Hallmark · genre: editorial · tone: live-scoreboard · palette: warm-charcoal/signal-red · macrostructure: Workbench · theme: Sport · design-system: design.md · designed-as-app · nav: N9 · footer: Ft2 · contrast: pass (40–41) · slop: pass (42–45) · honest: pass (46) · chrome: pass (47) · tokens: pass (48) · responsive: pass (49) · icons: pass (30) · mobile: pass (34,49,50–57) */
    /* Hallmark · pre-emit critique: P4 H4 E4 S4 R4 V3 · scope: entry and lobby; locked-system consistency */
    :root{
      color-scheme:dark;
      --color-paper:oklch(20% .035 292);
      --color-paper-2:oklch(25.5% .04 292);
      --color-paper-3:oklch(30.5% .045 292);
      --color-rule:oklch(37% .045 292);
      --color-rule-2:oklch(58% .04 292);
      --color-muted:oklch(78% .025 292);
      --color-neutral:oklch(85% .015 292);
      --color-ink-2:oklch(92% .01 292);
      --color-ink:oklch(98% .006 292);
      --color-accent:oklch(55% .220 29);
      --color-accent-text:oklch(70% .180 29);
      --color-accent-strong:oklch(49% .220 29);
      --color-accent-ink:oklch(98% .006 292);
      --color-focus:oklch(98% .006 292);
      --color-positive:oklch(76% .105 162);
      --color-warning:oklch(82% .115 86);
      --color-score-very-low-start:oklch(76% .09 29);
      --color-score-very-low-end:oklch(78% .125 29);
      --color-score-low-start:oklch(76% .09 55);
      --color-score-low-end:oklch(81% .12 55);
      --color-score-mid-start:oklch(76% .08 235);
      --color-score-mid-end:oklch(83% .09 235);
      --color-score-high-start:oklch(76% .09 162);
      --color-score-high-end:oklch(83% .13 162);
      --color-score-top-start:oklch(76% .10 86);
      --color-score-top-end:oklch(85% .14 86);
      --color-game-act:oklch(82% .13 55);
      --color-game-bal:oklch(82% .13 300);
      --color-game-cook:oklch(82% .13 135);
      --color-game-nam:oklch(82% .13 235);
      --color-game-pic:oklch(82% .13 350);
      --color-game-obj:oklch(82% .13 185);
      --font-display:"Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;
      --font-body:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;
      --font-outlier:"SFMono-Regular","Liberation Mono",monospace;
      --text-xs:.75rem;--text-sm:.875rem;--text-base:1rem;--text-md:1.25rem;
      --text-lg:1.5rem;--text-xl:2rem;--text-2xl:2.5rem;--text-display:clamp(2.75rem,8vw + .5rem,5rem);
      --space-3xs:.125rem;--space-2xs:.25rem;--space-xs:.5rem;--space-sm:.75rem;
      --space-md:1rem;--space-lg:1.5rem;--space-xl:2.5rem;--space-2xl:4rem;--space-3xl:6rem;
      --rule-hair:1px;--rule-fine:2px;--radius-card:.5rem;--radius-input:.375rem;--radius-pill:999px;
      --ease-out:cubic-bezier(.16,1,.3,1);--dur-micro:100ms;--dur-short:160ms;--dur-long:300ms;
      --z-base:1;--z-raised:10;--z-sticky:200;--z-toast:500;
    }
    *{box-sizing:border-box}
    html{min-height:100%;background:var(--color-paper);overflow-x:clip;scrollbar-color:var(--color-rule-2) var(--color-paper)}
    body{margin:0;width:100%;max-width:100%;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse 120% 480px at 50% -80px,oklch(38% .13 300 / .55),transparent 70%) no-repeat,var(--color-paper);color:var(--color-ink);font-family:var(--font-body);overflow-x:clip}
    .noise{display:none}
    button,input,textarea{font:inherit}
    button{border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
    details summary{list-style:none}details summary::-webkit-details-marker{display:none}
    button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:1px}
    button:disabled{cursor:not-allowed;opacity:.42}
    .app{width:100%;max-width:900px;min-height:100dvh;margin:0 auto;padding:var(--space-md) var(--space-lg) max(var(--space-2xl),env(safe-area-inset-bottom))}
    .brand{display:flex;align-items:center;justify-content:space-between;gap:var(--space-md);margin-bottom:var(--space-md);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .brand-lockup{display:flex;align-items:baseline;gap:var(--space-sm);font-family:var(--font-display);font-size:var(--text-md);font-weight:900;letter-spacing:-.045em}
    .brand-lockup small{color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.08em}
    .brand-mark{display:none}
    .mode-badge,.connection{display:inline-flex;align-items:center;gap:var(--space-xs);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.04em;white-space:nowrap}
    .mode-badge i,.connection i{display:block;width:6px;height:6px;border-radius:50%;background:var(--color-warning)}
    .connection.live{color:var(--color-ink-2)}.connection.live i{background:var(--color-positive)}.connection.live{border-color:transparent;background:transparent;padding-inline:var(--space-2xs)}.connection.live span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .landing-shell{display:grid;gap:var(--space-lg);grid-template-areas:"intro" "entry" "preview" "sample"}.landing-side{display:contents}.sample-rounds{grid-area:sample}.landing-intro{grid-area:intro}.entry-panel{grid-area:entry}.game-preview{grid-area:preview}
    .landing-intro{min-width:0;padding-top:var(--space-sm)}
    .hero-kicker{margin:0 0 var(--space-sm);color:var(--color-accent-text);font-size:var(--text-sm);font-weight:850;letter-spacing:-.01em}
    .hero{min-width:0;max-width:12ch;margin:0;color:var(--color-ink);font-family:var(--font-display);font-size:var(--text-display);font-weight:900;line-height:.94;letter-spacing:-.075em;overflow-wrap:anywhere;word-break:keep-all}
    .hero span{color:var(--color-accent)}
    .lead{max-width:58ch;margin:var(--space-lg) 0 0;color:var(--color-muted);font-size:var(--text-base);line-height:1.65;word-break:keep-all}
    .game-preview{margin-top:0;border-top:var(--rule-fine) solid var(--color-ink)}
    .game-preview-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:var(--space-md);padding:var(--space-md) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .game-preview-row strong{font-size:var(--text-base);letter-spacing:-.02em}
    .game-preview-row span{color:var(--color-muted);font-size:var(--text-xs);text-align:right}
    .panel{position:relative;margin-bottom:var(--space-md);padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);overflow:hidden}
    .panel.soft{background:var(--color-paper)}
    .panel-glow{padding:0;border:0;background:transparent;overflow:visible}.panel-glow:after{content:none}
    .entry-panel{align-self:start}
    .entry-title{margin:0 0 var(--space-lg);font-family:var(--font-display);font-size:var(--text-lg);letter-spacing:-.04em}
    .field-label,.micro-label{display:block;margin:0 0 var(--space-xs);color:var(--color-muted);font-size:.6875rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
    input,textarea{width:100%;min-height:50px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper);color:var(--color-ink);padding:var(--space-sm) var(--space-md);outline:var(--rule-fine) solid transparent;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out)}
    input::placeholder,textarea::placeholder{color:var(--color-muted)}
    input:hover:not(:disabled),textarea:hover:not(:disabled){border-color:var(--color-ink-2)}
    input:focus,textarea:focus{border-color:var(--color-focus);background:var(--color-paper-2)}
    input[aria-invalid="true"],textarea[aria-invalid="true"]{border-color:var(--color-accent);outline-color:var(--color-accent-text)}
    input:disabled,textarea:disabled{cursor:not-allowed;opacity:.55;border-color:var(--color-rule);background:var(--color-rule)}
    input.code-input{text-transform:uppercase;letter-spacing:.16em;font-family:var(--font-outlier);font-weight:800}
    textarea{min-height:138px;resize:vertical;font-size:var(--text-md);line-height:1.45;padding-bottom:var(--space-xl)}
    .input-wrap{position:relative}.counter{position:absolute;right:var(--space-sm);bottom:var(--space-sm);color:var(--color-muted);font-size:.6875rem}
    .entry-divider{display:flex;align-items:center;gap:var(--space-sm);margin:var(--space-lg) 0 var(--space-md);color:var(--color-muted);font-size:.625rem;letter-spacing:.08em}
    .entry-divider:before,.entry-divider:after{content:"";flex:1;height:var(--rule-hair);background:var(--color-rule)}
    .join-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-xs);align-items:stretch}
    .join-row .button{width:auto;margin:0}
    .consent-box{display:grid;gap:var(--space-xs);margin-top:var(--space-md);padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .entry-consent{display:grid;grid-template-columns:1.25rem minmax(0,1fr);align-items:start;gap:var(--space-xs);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:750;line-height:1.5;cursor:pointer}.entry-consent input{width:1.125rem;min-height:1.125rem;margin:.1rem 0 0;padding:0;accent-color:var(--color-accent)}
    .consent-box a{color:var(--color-ink-2);text-decoration:underline;text-underline-offset:3px}.consent-details{border-top:var(--rule-hair) solid var(--color-rule)}.consent-details summary{min-height:44px;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;line-height:44px;cursor:pointer}.consent-details p{margin:0 0 var(--space-sm);color:var(--color-muted);font-size:var(--text-xs);line-height:1.55}
    .button[hidden]{display:none}
    .button{display:inline-flex;justify-content:center;align-items:center;gap:var(--space-xs);width:100%;min-height:50px;margin-top:var(--space-sm);padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);background:var(--color-accent);color:var(--color-accent-ink);font-weight:850;line-height:1;white-space:nowrap;transition:background var(--dur-micro) var(--ease-out),border-color var(--dur-micro) var(--ease-out),transform var(--dur-micro) var(--ease-out)}
    .button:active:not(:disabled){transform:translateY(1px)}
    .button.violet,.button.dark{border-color:var(--color-rule-2);background:var(--color-paper-3);color:var(--color-ink)}
    .button.ghost{width:auto;min-height:44px;margin:0;padding:var(--space-xs) var(--space-sm);border-color:var(--color-rule);background:var(--color-paper-2);color:var(--color-ink-2);font-size:var(--text-xs)}
    .button:disabled{cursor:not-allowed;opacity:.55;border-color:var(--color-rule-2);background:var(--color-rule)}
    .button.end{margin-top:var(--space-sm);border-color:var(--color-accent);background:transparent;color:var(--color-ink)}
    .button[aria-busy="true"]{cursor:progress}
    .room-head{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);flex-wrap:wrap;margin:0 0 var(--space-lg)}
    .room-actions{display:flex;align-items:center;gap:var(--space-xs);margin-left:auto}
    .room-code-wrap{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}.room-code{font-family:var(--font-outlier);font-size:var(--text-md);font-weight:800;letter-spacing:.15em;font-variant-numeric:tabular-nums}
    .mock-note{display:flex;align-items:center;gap:var(--space-xs);margin-bottom:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25}
    .mock-note.live{border-color:var(--color-rule);color:var(--color-ink-2)}.mock-note.fallback{border-color:var(--color-warning);color:var(--color-ink-2)}
    .mock-note b{flex:none;color:var(--color-ink)}
    .section-head{position:relative;display:block;margin-bottom:var(--space-lg);padding-right:0;padding-bottom:var(--space-md);border-bottom:var(--rule-fine) solid var(--color-ink)}
    .section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-xl))}.section-head:has(>.count-pill){padding-right:calc(var(--space-2xl) + var(--space-md))}
    .section-head>.timer,.section-head>.count-pill{position:absolute;top:0;right:0}
    .section-head>div{min-width:0}.section-head h2{min-width:0;margin:var(--space-2xs) 0 0;font-family:var(--font-display);font-size:var(--text-xl);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .section-head p{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-xs)}
    .section-head.status-head{margin-top:var(--space-lg);margin-bottom:var(--space-sm)}
    .section-head.status-head h2{font-size:var(--text-md);letter-spacing:-.035em}
    .count-pill{flex:none;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800}
    .progress{height:4px;margin:0 0 var(--space-lg);background:var(--color-rule);overflow:hidden}.progress span{display:block;width:0;height:100%;background:var(--game-accent)}
    .people{display:grid}.person{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);padding:var(--space-sm) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .person-main{display:flex;align-items:center;min-width:0;gap:var(--space-sm)}.avatar{display:grid;place-items:center;flex:none;width:38px;height:38px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink);font-weight:800;font-size:var(--text-xs)}
    .avatar.a2,.avatar.a3,.avatar.a4{background:var(--color-paper-3)}
    .person-name{min-width:0}.person-name b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--text-sm)}.person-name small{display:block;margin-top:var(--space-2xs);color:var(--color-muted);font-size:.625rem}.host-tag{color:var(--color-warning)}
    .person-state{display:flex;align-items:center;gap:var(--space-xs);flex:none;color:var(--color-muted);font-size:.6875rem;font-weight:700}.person-state i{width:6px;height:6px;border-radius:50%;background:var(--color-rule-2)}.person-state.done{color:var(--color-positive)}.person-state.done i{background:var(--color-positive)}
    .person-state.left{color:var(--color-muted)}.person-state.left i{background:var(--color-rule)}
    .star-total{color:var(--color-warning);font-weight:800;font-variant-numeric:tabular-nums}
    .waiting-copy{margin:var(--space-md) 0 0;color:var(--color-muted);font-size:var(--text-xs);text-align:center}
    .action-cue{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-md);padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2)}.action-cue strong{min-width:0;font-size:var(--text-md);letter-spacing:-.03em;overflow-wrap:anywhere}.action-cue span{flex:none;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;white-space:nowrap}
    .cook-forbidden{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:var(--space-2xs) var(--space-md);margin-top:var(--space-lg);padding:var(--space-md);border:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-input);background:color-mix(in oklch,var(--color-accent) 14%,var(--color-paper-2))}.cook-forbidden span{grid-row:1/3;color:var(--color-accent-text);font-size:var(--text-xs);font-weight:950;letter-spacing:.04em}.cook-forbidden strong{min-width:0;color:var(--color-accent-text);font-family:var(--font-display);font-size:clamp(1.55rem,7vw,2.25rem);font-weight:950;line-height:1;letter-spacing:-.045em;overflow-wrap:anywhere}.cook-forbidden small{color:var(--color-ink);font-size:var(--text-xs);font-weight:850;line-height:1.35}
    .round-status{margin-top:var(--space-lg);padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}.round-status-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-sm)}.round-status-top strong{display:flex;align-items:baseline;gap:var(--space-xs);font-family:var(--font-display);font-weight:900;font-variant-numeric:tabular-nums}.status-count{color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-lg);letter-spacing:-.06em}.status-label{color:var(--color-muted);font-size:var(--text-xs);letter-spacing:0}.round-status-top>span{color:var(--color-muted);font-size:var(--text-xs);font-weight:850;white-space:nowrap}.round-status .progress{height:6px;margin-bottom:var(--space-xs)}
    .roster-details,.scoreboard-details{border-top:var(--rule-hair) solid var(--color-rule)}.roster-details summary,.scoreboard-details summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;cursor:pointer}.roster-details summary:after,.scoreboard-details summary:after{content:"+";color:var(--color-ink);font-size:var(--text-base)}.roster-details[open] summary:after,.scoreboard-details[open] summary:after{content:"−"}.roster-details .people,.scoreboard-details .scoreboard{padding-bottom:var(--space-xs)}
    .game-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-lg)}
    .game-card{position:relative;padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:left;color:var(--color-ink);overflow:hidden;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out)}
    .game-card strong{display:block;margin:var(--space-md) 0 var(--space-xs);font-size:var(--text-md);letter-spacing:-.03em}.game-card p{margin:0;color:var(--color-muted);font-size:var(--text-sm);font-weight:700;line-height:1.4}
    .game-icon{display:grid;place-items:center;width:40px;height:28px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-3);font-size:.625rem;font-weight:800}
    .game-card.balance .game-icon{background:var(--color-paper-3)}.game-arrow{position:absolute;right:var(--space-md);top:var(--space-md);color:var(--color-muted);font-weight:800}
    .balance-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin:var(--space-md) 0}
    /* Hallmark · component: game selection · genre: editorial · theme: Sport
     * pre-emit critique: P4 H4 E4 S4 R4 V3 · contrast: tested at four widths
     * states: default · hover · focus · active · disabled · loading · error · success
     * Scope: game identity colors requested by user; surrounding layout stays locked. */
    [data-game-tone="ACT"]{--game-tone:var(--color-game-act);--game-hue:55}
    [data-game-tone="BAL"]{--game-tone:var(--color-game-bal);--game-hue:300}
    [data-game-tone="COOK"]{--game-tone:var(--color-game-cook);--game-hue:135}
    [data-game-tone="NAM"]{--game-tone:var(--color-game-nam);--game-hue:235}
    [data-game-tone="PIC"]{--game-tone:var(--color-game-pic);--game-hue:350}
    [data-game-tone="OBJ"]{--game-tone:var(--color-game-obj);--game-hue:185}
    body{--game-accent:var(--color-rule-2)}
    body[data-active-game="ACT"]{--game-accent:var(--color-game-act)}
    body[data-active-game="BAL"]{--game-accent:var(--color-game-bal)}
    body[data-active-game="COOK"]{--game-accent:var(--color-game-cook)}
    body[data-active-game="NAM"]{--game-accent:var(--color-game-nam)}
    body[data-active-game="PIC"]{--game-accent:var(--color-game-pic)}
    body[data-active-game="OBJ"]{--game-accent:var(--color-game-obj)}
    div.game-card .game-arrow{display:none}
    .game-card[data-game-tone]{--game-fill:color-mix(in oklab,var(--game-tone) 24%,var(--color-paper-2));background:var(--game-fill);border-color:color-mix(in oklab,var(--game-tone) 85%,var(--color-paper-2));color:var(--color-ink)}
    .game-card[data-game-tone] strong,.game-card[data-game-tone] .game-arrow{color:var(--game-tone)}
    .game-card[data-game-tone] p{color:var(--color-ink-2)}
    .game-card[data-game-tone] .game-icon{background:var(--game-fill);border-color:var(--game-tone);color:var(--game-tone)}
    .game-card[data-game-tone]:focus-visible,.game-card[data-game-tone].is-focus{outline:var(--rule-fine) solid var(--color-focus);outline-offset:2px}
    button.game-card[data-game-tone]:active:not(:disabled),.game-card[data-game-tone].is-active{background:var(--color-paper-2);color:var(--color-ink);border-color:var(--game-tone)}
    .game-card[data-game-tone]:disabled{opacity:.55;cursor:not-allowed}
    .lobby-panel .game-card[data-game-tone] p+p{grid-row:3}.lobby-panel .game-card[data-game-tone] .game-arrow{grid-row:1 / 4}
    .game-card[data-game-tone][data-state="loading"]{opacity:1;cursor:wait;border-style:dashed}
    .game-card[data-game-tone][data-state="error"]{border-color:var(--color-accent-text);border-style:dashed}
    .game-card[data-game-tone][data-state="success"]{border-color:var(--color-positive)}
    @media(hover:hover) and (pointer:fine){button.game-card[data-game-tone]:hover:not(:disabled),.game-card[data-game-tone].is-hover{background:color-mix(in oklab,var(--game-tone) 28%,var(--color-paper-2));color:var(--color-ink);border-color:var(--game-tone)}}
    .balance-option{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:164px;padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);text-align:left;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out),transform var(--dur-micro) var(--ease-out)}
    .balance-option.side-b{background:var(--color-paper-2)}.balance-option b,.side-label{display:inline-grid;place-items:center;width:40px;height:40px;margin-bottom:var(--space-md);border:var(--rule-fine) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-sm)}
    .balance-option.side-b b,.side-label.side-b{border-color:var(--color-rule-2);color:var(--color-ink-2)}
    .balance-option span{display:block;font-size:1.0625rem;font-weight:800;line-height:1.42;word-break:keep-all}.balance-option.selected{border:var(--rule-fine) solid var(--color-ink);background:var(--color-paper-3)}.balance-option.selected b{border-color:var(--color-ink)}.balance-option.selected:disabled{opacity:1}.choice-state{align-self:end;margin-top:var(--space-md);color:var(--color-ink-2);font-size:.6875rem;font-weight:900;letter-spacing:.04em}.balance-option:not(.selected):disabled{opacity:.28}
    .balance-answer-options{margin-bottom:0}.balance-answer-option{min-height:132px}.balance-answer-option-head{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-md)}
    .balance-answer-option-head b{margin-bottom:0}.balance-answer-option-head em{padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-ink-2);border-radius:var(--radius-input);color:var(--color-ink);font-size:.625rem;font-style:normal;font-weight:800;white-space:nowrap}
    .verdict{margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-accent);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .verdict-icon{display:inline-block;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);font-size:var(--text-xs)}
    .verdict h2{min-width:0;margin:var(--space-md) 0 var(--space-xs);font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}.verdict p{max-width:62ch;margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.6}
    .balance-verdict-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-md)}
    .balance-verdict-option{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule);border-radius:0;background:transparent}
    .balance-verdict-option b{display:block;margin-bottom:var(--space-xs);color:var(--color-ink-2);font-size:var(--text-xs)}.balance-verdict-option.side-b b{color:var(--color-ink-2)}
    .balance-verdict-option span{display:block;min-width:0;font-size:var(--text-sm);font-weight:750;line-height:1.45;overflow-wrap:anywhere;word-break:keep-all}.balance-verdict-option em{display:inline-block;margin-top:var(--space-sm);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-muted);font-size:.625rem;font-style:normal;font-weight:800}
    .balance-verdict-option.winner{border-color:var(--color-warning);border-width:var(--rule-fine)}.balance-verdict-option.winner em{border-color:var(--color-warning);color:var(--color-ink)}
    .balance-average{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:var(--space-lg);border-top:var(--rule-fine) solid var(--color-ink);border-bottom:var(--rule-hair) solid var(--color-rule)}.balance-average-item{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:var(--space-2xs) var(--space-xs);min-width:0;padding:var(--space-sm)}.balance-average-item.side-b{border-left:var(--rule-hair) dashed var(--color-rule-2)}.balance-average-item span{grid-column:1/-1;color:var(--color-muted);font-size:.6875rem;font-weight:800}.balance-average-item strong{font-family:var(--font-display);font-size:var(--text-lg);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}.balance-average-item small{color:var(--color-muted);font-size:.625rem;font-weight:800}.balance-average-item.score-graded strong{color:var(--result-tone)}
    .side-chip,.rep-chip{display:inline-flex;align-items:center;gap:var(--space-2xs);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:.625rem;font-weight:800}
    .side-chip.side-b{border-style:dashed}.rep-chip{border-color:var(--color-warning);color:var(--color-warning)}
    .result-meta{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}.result-actions{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);margin-top:var(--space-md)}.result-actions .button{margin-top:0}
    .prompt-card{position:relative;margin-bottom:var(--space-lg);padding:var(--space-md) 0 var(--space-xl);border:0;border-top:var(--rule-fine) solid var(--game-accent);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent;overflow:visible}
    .prompt-card:before{content:none}
    .prompt-card .section-head{min-height:72px;margin-bottom:var(--space-lg);padding-top:var(--space-xs);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .round-label{color:var(--game-accent);font-size:.6875rem;font-weight:850;letter-spacing:.08em}.prompt{position:relative;min-width:0;max-width:24ch;margin:var(--space-md) 0 0;font-family:var(--font-display);font-size:clamp(1.85rem,7vw,3rem);font-weight:900;line-height:1.15;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .timer{--progress:1;position:relative;display:grid;grid-template-rows:auto auto;place-content:center;flex:none;width:88px;height:64px;padding-top:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-lg);font-weight:900;line-height:1;font-variant-numeric:tabular-nums;overflow:hidden}.timer:before{content:"남은 시간";color:var(--color-muted);font-family:var(--font-body);font-size:.625rem;font-weight:800;letter-spacing:.04em;text-align:center}.timer:after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:var(--game-accent);transform:scaleX(var(--progress));transform-origin:left center}.timer.danger{border-color:var(--color-accent);color:var(--color-accent-text)}.timer.danger:after{background:var(--color-accent)}
    .play-panel{padding:0;border:0;background:transparent;overflow:visible}
    .answer-actions{display:grid;grid-template-columns:1fr;gap:var(--space-xs)}
    .locked{padding:var(--space-lg) 0;text-align:center;border:0;border-top:var(--rule-hair) solid var(--color-positive);border-bottom:var(--rule-hair) solid var(--color-positive);border-radius:0;background:transparent}
    .locked-icon{display:grid;place-items:center;width:48px;height:36px;margin:0 auto var(--space-md);border:var(--rule-hair) solid var(--color-positive);border-radius:var(--radius-input);color:var(--color-positive);font-size:var(--text-xs);font-weight:800}.locked h3{margin:0 0 var(--space-xs);font-size:var(--text-md)}.locked p{margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.5}
    .judging{padding:var(--space-2xl) var(--space-lg);text-align:center}.judge-orb{position:relative;width:70px;height:70px;margin:0 auto var(--space-lg);border:var(--rule-fine) solid var(--color-ink);border-radius:50%;background:var(--color-paper)}
    .judge-orb:before{content:"AI";position:absolute;inset:0;display:grid;place-items:center;font-size:var(--text-sm);font-weight:900}.judge-orb:after{content:"";position:absolute;inset:-7px;border:var(--rule-fine) solid transparent;border-top-color:var(--game-accent);border-radius:50%;animation:spin 1.15s linear infinite}
    .judging h2{min-width:0;margin:0;font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}.judging p{display:none}.judging .judging-line{display:block;margin:var(--space-sm) 0 0;color:var(--color-ink-2);font-size:var(--text-base)}.judging .judging-elapsed{display:block;margin:var(--space-md) 0 0;color:var(--color-muted);font-size:var(--text-xs);font-variant-numeric:tabular-nums}.judging-photo{display:block;width:min(100%,220px);margin:var(--space-lg) auto 0;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card)}.judging-caption{display:block;margin-top:var(--space-2xs);color:var(--color-muted);font-size:var(--text-xs)}.judging-dots{display:none}
    .judge-zone{margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule)}.judge-zone p{margin:0 0 var(--space-xs);color:var(--color-muted);font-size:.6875rem;text-align:center}
    .photo-consent{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent}.photo-consent h3{margin:0 0 var(--space-xs)}.photo-consent .consent-lead{margin:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.55;word-break:keep-all}.photo-details{margin-top:var(--space-sm);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}.photo-details summary{min-height:44px;cursor:pointer;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;line-height:44px}.photo-details p{margin:0 0 var(--space-sm);color:var(--color-muted);font-size:.6875rem;line-height:1.6}
    .capture-rule-strip{display:flex;align-items:flex-start;gap:var(--space-sm);margin:var(--space-sm) 0;padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule);font-size:var(--text-xs);line-height:1.45}.capture-rule-strip b{flex:none;color:var(--color-ink)}.capture-rule-strip span{color:var(--color-muted);word-break:keep-all}
    .photo-picker{display:grid;gap:var(--space-sm)}.capture-countdown{display:flex;align-items:baseline;justify-content:center;gap:var(--space-xs);padding:var(--space-sm) var(--space-md);border:var(--rule-fine) solid var(--color-ink);border-radius:var(--radius-input);background:var(--color-paper-2);font-size:var(--text-sm);font-weight:800}.capture-countdown strong{color:var(--game-accent);font-family:var(--font-display);font-size:2.5rem;line-height:1;font-variant-numeric:tabular-nums}.capture-countdown.danger{border-color:var(--color-accent);background:color-mix(in oklch,var(--color-accent) 8%,var(--color-paper-2))}.camera-stage{display:grid;gap:var(--space-sm)}.photo-preview,.camera-preview{display:block;width:100%;max-height:430px;aspect-ratio:3/4;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper);object-fit:cover}.camera-preview{transform:scaleX(-1)}
    .camera-actions{display:grid;grid-template-columns:1fr;gap:var(--space-sm)}.camera-actions .button{margin-top:0}.photo-placeholder{display:grid;place-items:center;min-height:260px;padding:var(--space-lg);border:var(--rule-hair) dashed var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper);color:var(--color-muted);text-align:center;line-height:1.55}
    .photo-guide{margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:.6875rem;line-height:1.5}.act-photo{display:block;width:100%;max-height:460px;margin:var(--space-sm) 0;border-radius:var(--radius-card);background:var(--color-paper);object-fit:contain}.photo-expiry{margin:0 0 var(--space-md);padding:var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800;text-align:center}
    .results-hero{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:var(--space-lg);margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--color-warning);border-radius:var(--radius-card);background:var(--color-paper-2)}.results-hero.score-graded,.results-hero.cook-pass{border-top-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}.results-hero.score-graded .winner-index,.results-hero.cook-pass .winner-index,.results-hero.score-graded .winner-label,.results-hero.cook-pass .winner-label{color:var(--result-tone)}.results-hero.score-graded .winner-score,.results-hero.cook-pass .winner-score{border-color:var(--result-tone);color:var(--result-tone)}
    .winner-index{color:var(--color-warning);font-family:var(--font-display);font-size:clamp(3.25rem,10vw,5rem);font-weight:900;line-height:.85;letter-spacing:-.1em;font-variant-numeric:tabular-nums}.winner-copy{min-width:0}.winner-label{margin:0 0 var(--space-xs);color:var(--color-warning);font-size:.6875rem;font-weight:900;letter-spacing:.08em}.winner-name{font-family:var(--font-display);font-size:clamp(2rem,6vw,3.5rem);font-weight:900;line-height:1.02;letter-spacing:-.065em;overflow-wrap:anywhere;word-break:keep-all}.winner-answer{max-width:65ch;margin:var(--space-md) 0 0;font-size:var(--text-md);font-weight:750;line-height:1.45;word-break:keep-all}.winner-summary{max-width:65ch;margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.55}.winner-score{display:inline-block;margin-top:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink);font-weight:800;font-size:.6875rem;font-variant-numeric:tabular-nums}
    .result-list{display:grid;margin-top:var(--space-md);border-top:var(--rule-fine) solid var(--color-ink)}.result{position:relative;padding:var(--space-lg) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}.result.mine{border-bottom-color:var(--color-rule)}
    /* Hallmark · component: score-display · genre: editorial · theme: Sport · pre-emit critique: P4 H4 E4 S4 R4 V4 · states: rated/unrated/binary · static color only */
    .score-very-low{--score-start:var(--color-score-very-low-start);--score-end:var(--color-score-very-low-end)}
    .score-low{--score-start:var(--color-score-low-start);--score-end:var(--color-score-low-end)}
    .score-mid{--score-start:var(--color-score-mid-start);--score-end:var(--color-score-mid-end)}
    .score-high{--score-start:var(--color-score-high-start);--score-end:var(--color-score-high-end)}
    .score-top{--score-start:var(--color-score-top-start);--score-end:var(--color-score-top-end)}
    .score-graded{--result-tone:color-mix(in oklab,var(--score-start),var(--score-end) var(--score-mix,0%));--result-tint:color-mix(in oklab,var(--result-tone) 7%,var(--color-paper-2))}
    .score-unrated{--result-tone:var(--color-muted);--result-tint:var(--color-paper-2)}
    .score-unrated .result-stars,.score-unrated .reveal-score{border-color:var(--color-rule-2);color:var(--color-muted)}
    .results-hero.score-unrated,.reveal-stage.score-unrated{border-top-color:var(--color-rule-2)}
    .cook-fail{--result-tone:var(--color-accent-text);--result-tint:color-mix(in oklab,var(--color-accent) 10%,var(--color-paper-2))}.cook-pass{--result-tone:var(--color-positive);--result-tint:color-mix(in oklab,var(--color-positive) 11%,var(--color-paper-2))}
    .result.score-graded,.result.cook-pass,.result.cook-fail{padding-right:var(--space-sm);padding-left:var(--space-sm);border-bottom-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}.result.score-graded .rank,.result.cook-pass .rank,.result.cook-fail .rank,.result.score-graded .result-stars,.result.cook-pass .result-stars,.result.cook-fail .result-stars{border-color:var(--result-tone);color:var(--result-tone)}.result.score-graded .chip.total,.result.score-graded .balance-result-score strong{color:var(--result-tone)}
    .card-skip{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-top:var(--space-md);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}.card-skip span{color:var(--color-muted);font-size:var(--text-xs)}.card-skip .button{width:auto;margin:0}
    .reveal-stage{display:grid;place-items:center;min-height:420px;padding:var(--space-xl);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-accent);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:center}.reveal-stage.score-graded,.reveal-stage.cook-pass,.reveal-stage.cook-fail{border-top-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}.reveal-count{font-family:var(--font-display);font-size:clamp(6rem,28vw,11rem);font-weight:900;line-height:.9;color:var(--game-accent);font-variant-numeric:tabular-nums}.reveal-stage h2{max-width:14ch;margin:var(--space-md) auto 0;font-family:var(--font-display);font-size:clamp(2rem,8vw,3.5rem);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere}.reveal-stage p{margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-sm)}.reveal-entry-content{width:min(100%,460px);margin:var(--space-md) auto 0}.reveal-entry-content .act-photo,.reveal-entry-content .photo-placeholder{max-height:310px;min-height:220px;margin:0}.reveal-answer{padding:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);font-size:clamp(1.1rem,4.5vw,1.5rem);font-weight:800;line-height:1.45;word-break:keep-all}.reveal-score{display:inline-block;margin-top:var(--space-lg);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-md);font-weight:900}.reveal-stage.score-graded .reveal-score,.reveal-stage.cook-pass .reveal-score,.reveal-stage.cook-fail .reveal-score{border-color:var(--result-tone);color:var(--result-tone)}
    .result-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm)}.result-who{display:flex;align-items:center;min-width:0;gap:var(--space-sm)}.result-who b{min-width:0;font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}.rank{display:grid;place-items:center;flex:none;width:44px;height:44px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-sm);font-weight:900;font-variant-numeric:tabular-nums}.result.winner .rank{border:var(--rule-fine) solid var(--color-warning);color:var(--color-ink)}.result.score-graded.winner .rank,.result.cook-pass.winner .rank{border-color:var(--result-tone);color:var(--result-tone)}.result-stars{flex:none;padding:var(--space-xs);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-xs);font-weight:900;font-variant-numeric:tabular-nums}.answer{min-width:0;margin:var(--space-md) 0;font-size:1.0625rem;font-weight:750;line-height:1.5;letter-spacing:-.02em;overflow-wrap:anywhere;word-break:keep-all}
    .scoreline{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule)}.chip{display:flex;align-items:center;min-height:44px;padding:var(--space-xs);border:0;border-right:var(--rule-hair) solid var(--color-rule);border-radius:0;color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25;white-space:nowrap}.chip:last-child{border-right:0}.chip.total{background:var(--color-paper-3);color:var(--color-ink);font-weight:900}
    .reveal-answer+.feedback{margin-top:0;border-top:0}
    .feedback{display:grid;grid-template-columns:1fr;align-items:start;gap:var(--space-xs);min-width:0;margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);color:var(--color-ink-2);font-size:var(--text-base);font-weight:650;line-height:1.5;overflow-wrap:anywhere;word-break:keep-all}
    .balance-result-top{align-items:flex-start}.balance-result-person{min-width:0}.balance-result-name{display:block;min-width:0;margin-top:var(--space-xs);font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}.balance-result-score{display:grid;grid-template-columns:auto auto;align-items:baseline;justify-items:end;column-gap:var(--space-2xs);flex:none;min-width:96px;padding-left:var(--space-sm);border-left:var(--rule-hair) solid var(--color-rule)}.balance-result-score>span{grid-column:1/-1;color:var(--color-muted);font-size:.625rem;font-weight:900}.balance-result-score strong{font-family:var(--font-display);font-size:var(--text-xl);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}.balance-result-score small{color:var(--color-muted);font-size:.625rem;font-weight:800}.balance-result-score em{grid-column:1/-1;margin-top:var(--space-xs);color:var(--color-warning);font-size:.6875rem;font-style:normal;font-weight:900;white-space:nowrap}.balance-scoreline{grid-template-columns:repeat(4,minmax(0,1fr))}.balance-scoreline .chip{justify-content:space-between;gap:var(--space-xs);min-width:0;white-space:normal}.balance-scoreline .chip b{color:var(--color-ink);font-weight:900;font-variant-numeric:tabular-nums}
    .scoreboard{display:grid}.score-row{display:grid;grid-template-columns:2.5rem 1fr auto;align-items:center;gap:var(--space-xs);padding:var(--space-sm) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}.score-row:last-child{border-bottom:0}.score-rank{color:var(--color-muted);font-size:var(--text-xs);font-weight:800;font-variant-numeric:tabular-nums}.score-row:first-child .score-rank{color:var(--color-warning)}
    .toast{position:fixed;z-index:var(--z-toast);left:50%;bottom:max(var(--space-lg),env(safe-area-inset-bottom));width:min(530px,calc(100% - 2rem));padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink);font-size:var(--text-xs);line-height:1.45;transform:translate(-50%,4px);opacity:0;pointer-events:none;transition:opacity var(--dur-short) var(--ease-out),transform var(--dur-short) var(--ease-out)}.toast.show{transform:translate(-50%,0);opacity:1}
    body.round-active .brand{display:none}
    body.round-active .app{padding-top:var(--space-sm)}
    body.round-active .room-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:var(--space-sm);min-height:48px;margin-bottom:var(--space-sm);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    body.round-active .room-code-wrap{min-width:0;flex-wrap:nowrap}
    body.round-active .room-code-wrap>div{min-width:0}
    body.round-active .room-code-wrap .micro-label{display:none}
    body.round-active .room-code{font-size:var(--text-base);color:var(--color-muted)}
    body.round-active .room-code-wrap>.button{display:none}
    body.round-active .room-actions{min-width:0;margin-left:0}
    body.round-active .mock-note{min-height:36px;margin-bottom:var(--space-sm);padding:var(--space-xs) var(--space-sm);font-size:.6875rem}
    body.round-active .round-label{white-space:nowrap}
    .hidden{display:none!important}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes enter{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    #game>.panel,#game>.prompt-card,#game>.results-hero,#game>.verdict{animation:enter var(--dur-long) var(--ease-out) both}
    @media(hover:hover) and (pointer:fine){.button:hover:not(:disabled){background:var(--color-accent-strong);border-color:var(--color-accent-strong)}.button.violet:hover:not(:disabled),.button.dark:hover:not(:disabled),.button.ghost:hover:not(:disabled){background:var(--color-rule)}.game-card:hover:not(:disabled),.balance-option:hover:not(:disabled){border-color:var(--color-ink-2);background:var(--color-paper-3)}}
    @media(min-width:45rem){.landing-shell{grid-template-columns:minmax(0,1.1fr) minmax(20rem,.9fr);grid-template-areas:"intro entry" "preview entry";align-items:start;column-gap:var(--space-lg);row-gap:var(--space-xl)}.entry-panel{margin-top:var(--space-sm)}}
    .app{padding:var(--space-md) var(--space-sm) max(var(--space-xl),env(safe-area-inset-bottom))}.brand{margin-bottom:var(--space-sm)}.game-grid{grid-template-columns:1fr}.panel{padding:var(--space-md)}.play-panel{padding:0}.section-head h2{font-size:1.7rem}.room-code{font-size:1.125rem}.answer{font-size:var(--text-base)}.balance-option{min-height:148px;padding:var(--space-sm)}.result-actions{grid-template-columns:1fr}.action-cue strong{font-size:var(--text-base)}
    @media(max-width:30rem){.game-preview-row{grid-template-columns:minmax(0,1fr)}.game-preview-row span{grid-column:1;text-align:left}.join-row{grid-template-columns:1fr}.join-row .button{width:100%}.balance-options,.balance-verdict-options{grid-template-columns:1fr}.balance-option{min-height:auto}.balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;min-height:88px;column-gap:var(--space-sm);row-gap:var(--space-2xs);align-items:center}.balance-option:not(.balance-answer-option)>b{grid-row:1 / -1;margin-bottom:0}.balance-option:not(.balance-answer-option)>.choice-state{grid-column:2;margin-top:0}.balance-option span{font-size:var(--text-sm)}.balance-answer-option{min-height:auto}.balance-verdict-option{padding:var(--space-sm) 0}.balance-average-item{padding:var(--space-sm) var(--space-xs)}.balance-average-item strong{font-size:var(--text-md)}.prompt-card{margin-bottom:var(--space-md);padding:var(--space-sm) 0 var(--space-lg)}.prompt-card .section-head{min-height:60px;margin-bottom:var(--space-sm)}.section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-md))}.timer{width:72px;height:56px;font-size:var(--text-base)}.prompt{max-width:none;font-size:clamp(1.5rem,6.4vw,1.75rem)}.camera-stage{position:relative}.camera-actions{position:absolute;z-index:var(--z-raised);left:var(--space-sm);right:var(--space-sm);bottom:var(--space-sm);padding:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}.result{padding:var(--space-md) 0}.feedback{padding-top:var(--space-sm);line-height:1.55}.results-hero{grid-template-columns:auto minmax(0,1fr);gap:var(--space-md);padding:var(--space-lg) var(--space-md)}.winner-index{font-size:2.75rem}.result-top{align-items:flex-start}.result-stars{font-size:.6875rem;white-space:nowrap}.balance-result-score{min-width:80px;padding-left:var(--space-xs)}.balance-result-score strong{font-size:1.75rem}.balance-scoreline{grid-template-columns:repeat(2,minmax(0,1fr))}.balance-scoreline .chip:nth-child(2n){border-right:0}.balance-scoreline .chip:nth-child(-n+2){border-bottom:var(--rule-hair) solid var(--color-rule)}}
    @media(max-width:24.375rem){.hero{font-size:2.65rem}.brand-lockup{font-size:1.125rem}.section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-sm))}.timer{width:68px;height:54px}.prompt{font-size:1.5rem}body.round-active .connection{max-width:98px;overflow:hidden;text-overflow:ellipsis}.round-status{padding:var(--space-sm)}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;animation:none!important;transition-duration:1ms!important}}
    .naming-surname{margin-top:16px;font-size:24px;font-weight:800;line-height:1.3}
    .naming-instruction{margin:var(--space-sm) 0 0;font-size:var(--text-base);font-weight:500;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}
    /* Hallmark · component: game guidance · genre: editorial · theme: Sport
     * audience: first-time friends on phones · use: understand, act, wait
     * pre-emit critique: P4 H4 E4 S4 R4 V3 · locked palette and layout */
    .play-panel .field-label{font-size:var(--text-sm);font-weight:650;letter-spacing:0;text-transform:none;line-height:1.5}
    .play-panel .counter{font-size:var(--text-xs);font-variant-numeric:tabular-nums}
    .answer-guidance{margin:0 0 var(--space-sm);color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .photo-details summary{display:flex;align-items:center}
    .capture-rule-strip{font-size:var(--text-sm);line-height:1.5}
    .capture-rule-strip span{min-width:0;overflow-wrap:anywhere}
    .locked p,.waiting-copy,.round-status .status-label,.round-status-top>span,.photo-details summary,.photo-details p,.roster-details summary{font-size:var(--text-sm);line-height:1.5}
    .locked p{max-width:45ch;margin-inline:auto;word-break:keep-all;overflow-wrap:anywhere}
    .round-next{margin:var(--space-sm) 0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .round-status-top{flex-wrap:wrap}.round-status-top strong{min-width:0}.round-status-top>span{white-space:normal}
    .judging .judging-elapsed,.judging .judging-next{display:block;font-size:var(--text-sm);line-height:1.5}
    .judging .judging-next{margin-top:var(--space-sm);color:var(--color-ink-2)}
    .lobby-rules{margin:var(--space-xs) 0;border-top:var(--rule-hair) solid var(--color-rule)}
    .lobby-rules summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;color:var(--color-ink-2);font-size:var(--text-sm);cursor:pointer}
    .lobby-rules summary:after{content:'+'}.lobby-rules[open] summary:after{content:'−'}
    .lobby-rule-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs);padding-bottom:var(--space-sm)}
    .lobby-rule-links .button{width:100%;margin:0;padding-inline:var(--space-xs);font-size:var(--text-sm);white-space:nowrap}
    .play-panel .balance-option span,.prompt-card .balance-answer-option span{font-size:var(--text-base);line-height:1.5}
    .naming-prompt-card{margin-bottom:var(--space-sm);padding-bottom:var(--space-sm)}
    .naming-play-panel textarea{min-height:96px;height:96px;font-size:var(--text-base)}
    .naming-picture{display:block;width:100%;max-height:360px;object-fit:contain;margin:var(--space-sm) auto 0;border-radius:var(--radius-card)}
    .naming-prompt-card .naming-picture{max-height:min(360px,32svh)}
    .composer-head{display:flex;align-items:center;gap:var(--space-xs)}.composer-head .field-label{flex:1}.composer-time{display:none}
    .lobby-roster summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-size:var(--text-sm)}
    
      .landing-shell{gap:var(--space-sm)}.landing-intro .hero{font-size:var(--text-xl);line-height:1.15}.landing-intro .hero br{display:none}.landing-intro .hero span:before{content:' '}.landing-intro .lead{margin-top:var(--space-sm)}.landing-intro .hero-kicker{display:none}
      body.room-lobby .brand{display:none}.lobby-panel .game-grid{gap:var(--space-xs);margin-top:var(--space-xs)}
      .lobby-panel{padding:0}.lobby-panel .section-head{margin-bottom:var(--space-xs);padding-bottom:var(--space-sm)}.lobby-panel .section-head h2{font-size:var(--text-lg)}.lobby-panel .section-head .micro-label{display:none}.lobby-panel .section-head p{margin-top:var(--space-xs)}
      .lobby-panel .game-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2xs);padding:var(--space-sm);min-height:68px;text-align:left}.lobby-panel .game-icon{display:none}.lobby-panel .game-card strong{grid-column:1;grid-row:1;margin:0;font-size:var(--text-base)}.lobby-panel .game-card p{grid-column:1;grid-row:2;margin:0;font-size:var(--text-xs)}.lobby-panel .game-arrow{grid-column:2;grid-row:1 / 3;position:static;align-self:center}
      .play-panel textarea{font-size:var(--text-base);min-height:96px;height:96px}
      body.keyboard-open #game>.play-panel{animation:none;transform:none}
      body.keyboard-open #game>.prompt-card{position:fixed;top:var(--question-top);left:max(var(--space-sm),env(safe-area-inset-left));right:max(var(--space-sm),env(safe-area-inset-right));height:var(--question-height);max-height:var(--question-height);z-index:var(--z-sticky);display:flex;flex-direction:column;gap:var(--space-xs);margin:0;padding:var(--space-xs) var(--space-sm);overflow:auto;overscroll-behavior:contain;background:var(--color-paper-2);animation:none;transform:none;border:0}
      body.keyboard-open .prompt-card>.section-head,body.keyboard-open .prompt-card>.capture-rule-strip{display:none}
      body.keyboard-open .prompt-card .prompt{font-size:var(--text-md);margin:0;line-height:1.3;flex:none}
      body.keyboard-open .naming-surname{font-size:var(--text-lg);margin:0}body.keyboard-open .naming-instruction{font-size:var(--text-sm);margin:0;line-height:1.4;flex:none}
      body.keyboard-open .prompt-card:has(.naming-picture-wrap)>.naming-instruction{display:none}
      body.keyboard-open .naming-picture-wrap{flex:1;min-height:0;height:100%}body.keyboard-open .naming-prompt-card .naming-picture{height:100%;max-height:100%;margin:0;object-fit:contain}
      body.keyboard-open .prompt-card:has(.balance-answer-options)>.prompt{display:none}body.keyboard-open .balance-answer-options{gap:var(--space-xs);margin:0}body.keyboard-open .balance-answer-option{padding:var(--space-xs);min-height:0}body.keyboard-open .balance-answer-option span{font-size:var(--text-sm);line-height:1.3}
      body.keyboard-open .cook-forbidden{margin:0;padding:var(--space-xs)}body.keyboard-open .cook-forbidden strong{font-size:var(--text-base)}
      body.keyboard-open .balance-answer-option{display:grid;grid-template-columns:44px minmax(0,1fr);gap:var(--space-xs);align-items:center}body.keyboard-open .balance-answer-option-head{flex-direction:column;align-items:center;gap:var(--space-2xs);margin:0}body.keyboard-open .balance-answer-option-head b{width:24px;height:24px;margin:0}body.keyboard-open .balance-answer-option-head em{padding:0 var(--space-2xs);line-height:1.3}
      body.keyboard-open .answer-composer{position:fixed;top:var(--composer-top);left:max(var(--space-sm),env(safe-area-inset-left));right:max(var(--space-sm),env(safe-area-inset-right));z-index:var(--z-sticky);padding:var(--space-xs) var(--space-sm);background:var(--color-paper);border-top:var(--rule-hair) solid var(--color-rule-2)}
      body.keyboard-open .composer-head{min-height:28px}body.keyboard-open .composer-head .field-label{margin:0}body.keyboard-open .composer-time{display:block;font-size:var(--text-xs);white-space:nowrap;font-variant-numeric:tabular-nums}
      body.keyboard-open .answer-composer textarea{height:88px;min-height:88px;padding:var(--space-xs) var(--space-sm) var(--space-lg)}body.keyboard-open .answer-actions .button{min-height:44px;margin-top:var(--space-xs)}
    
    
      .capture-screen .capture-prompt{margin-bottom:var(--space-xs);padding:var(--space-xs) 0}.capture-screen .capture-prompt .section-head{margin-bottom:var(--space-xs)}.capture-screen .capture-prompt .prompt{font-size:var(--text-md);line-height:1.35}
      .capture-screen .capture-countdown{padding:var(--space-xs);margin-bottom:var(--space-xs)}.capture-screen .capture-countdown strong{font-size:var(--text-lg)}.capture-screen .photo-placeholder{min-height:80px;padding:var(--space-sm)}
      .capture-screen .camera-preview{max-height:clamp(140px,30svh,260px);object-fit:contain}.capture-screen .camera-actions{position:static;padding:0;border:0;background:transparent}.capture-screen .capture-rule-strip{margin:var(--space-xs) 0;padding:var(--space-xs) 0}
      .results-screen .results-hero{padding:var(--space-md);gap:var(--space-sm)}.results-screen .winner-index{font-size:var(--text-xl);letter-spacing:-.05em}.results-screen .winner-name{font-size:var(--text-lg);line-height:1.25}.results-screen .winner-answer{font-size:var(--text-base);margin-top:var(--space-xs);overflow-wrap:anywhere}.results-screen .winner-score{margin-top:var(--space-sm)}
      .results-screen .verdict{padding:var(--space-md)}.results-screen .verdict h2{font-size:var(--text-lg);overflow-wrap:anywhere}.results-screen .section-head{margin-bottom:var(--space-sm)}.results-screen .section-head h2{font-size:var(--text-lg)}
      .results-screen .result-top:not(.balance-result-top){display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-xs)}.results-screen .result-who b{font-size:var(--text-base)}.results-screen .result-stars{justify-self:start;max-width:100%;white-space:normal;overflow-wrap:anywhere}
      .results-screen .act-photo{max-height:min(300px,38svh);object-fit:contain}.results-screen .photo-placeholder{min-height:96px;padding:var(--space-sm)}.results-screen .feedback{font-size:var(--text-base);line-height:1.5;gap:var(--space-2xs);margin-top:var(--space-sm);padding-top:var(--space-sm)}
      .results-screen .scoreline:not(.balance-scoreline){grid-template-columns:repeat(2,minmax(0,1fr))}.results-screen .scoreline .chip{min-width:0;white-space:normal;overflow-wrap:anywhere}.results-screen .score-row{grid-template-columns:2rem minmax(0,1fr) auto}.results-screen .score-row>*{min-width:0;overflow-wrap:anywhere}
      .results-screen .reveal-stage{min-height:0;padding:var(--space-md)}.results-screen .reveal-stage h2{font-size:var(--text-lg);line-height:1.25;margin-top:var(--space-sm)}.results-screen .reveal-stage .naming-picture{max-height:28svh}.results-screen .reveal-answer{font-size:var(--text-base);padding:var(--space-sm)}.results-screen .reveal-score{margin-top:var(--space-sm)}
    
    body.results-screen #game{padding-bottom:calc(88px + env(safe-area-inset-bottom,0px))}.results-screen .next-actions{position:fixed;left:0;right:0;bottom:0;z-index:var(--z-sticky);display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:var(--space-xs);margin:0;padding:var(--space-sm) max(var(--space-md),env(safe-area-inset-right,0px)) calc(var(--space-sm) + env(safe-area-inset-bottom,0px)) max(var(--space-md),env(safe-area-inset-left,0px));border-top:var(--rule-hair) solid var(--color-rule);background:var(--color-paper)}.results-screen .next-actions .button{min-height:48px;padding-inline:var(--space-xs);font-size:var(--text-sm);white-space:nowrap}
    .results-screen .scoreline>.chip:only-child{grid-column:1 / -1}.capture-screen .photo-placeholder{font-size:var(--text-sm);line-height:1.5;padding:var(--space-xs)}
    /* Hallmark · genre: editorial · macrostructure: Workbench · theme: Sport
     * design-system: design.md · designed-as-app · nav: N9 · footer: Ft2
     * audience: friends on phones · use: create, join, choose · tone: game lounge
     * enrichment: none · scope: entry and lobby only */
    .brand-lockup small{font-size:var(--text-xs);font-weight:400;letter-spacing:0}
    #landing .landing-shell{gap:var(--space-xl)}
    #landing .landing-intro{padding:0 0 var(--space-sm)}
    #landing .hero-kicker{margin-bottom:var(--space-xs);color:var(--color-accent-text);font-weight:700}
    #landing .hero{font-size:clamp(2rem,5vw,3.5rem);line-height:1.16;letter-spacing:-.055em}
    #landing .hero span{color:var(--color-accent)}
    #landing .lead{margin-top:var(--space-sm);color:var(--color-ink-2);font-size:var(--text-md);font-weight:500;line-height:1.5}
    #landing .entry-panel{margin:0;padding:var(--space-md) var(--space-lg);border:0;background:var(--color-paper-2);color:var(--color-ink);overflow:visible}
    #landing .entry-title{margin-bottom:var(--space-lg);font-size:var(--text-md);font-weight:800;line-height:1.4}
    #landing .field-label{color:var(--color-ink-2);font-size:var(--text-sm);font-weight:500;letter-spacing:0;text-transform:none}
    #landing input:not([type="checkbox"]){font-size:var(--text-base)}
    #landing label[for="name"]{color:var(--color-ink);font-weight:700}
    #landing #name{min-height:64px;font-size:var(--text-md);font-weight:700}
    #landing #create{min-height:56px;font-size:1.0625rem}
    #landing .sample-rounds{position:relative;display:grid;align-content:stretch;margin:0;padding:var(--space-md) var(--space-lg);border-top:var(--rule-fine) solid var(--game-tone);border-radius:var(--radius-card);background:var(--color-paper-2);transition:border-color var(--dur-long) var(--ease-out)}
    #landing .sample-round{grid-area:1 / 1;display:flex;flex-direction:column;gap:var(--space-xs);min-width:0;opacity:0;visibility:hidden;transition:opacity var(--dur-long) var(--ease-out),visibility 0s linear var(--dur-long)}
    #landing .sample-round.is-active{opacity:1;visibility:visible;transition-delay:0s}
    #landing .sample-round p{margin:0}
    #landing .sample-label{padding-right:5rem;color:var(--color-muted);font-size:var(--text-xs)}
    #landing .sample-label span{color:var(--game-tone);font-weight:700}
    #landing .sample-prompt{display:grid;gap:var(--space-3xs);color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.45;word-break:keep-all}
    #landing .sample-rows{flex:1;display:grid;gap:var(--space-xs);margin:var(--space-2xs) 0 0;padding:0;list-style:none}
    #landing .sample-row{display:grid;grid-template-columns:1.5rem minmax(0,1fr) auto;align-content:center;column-gap:var(--space-sm);row-gap:var(--space-3xs);align-items:center;padding:var(--space-xs) var(--space-sm);border-radius:var(--radius-input);background:var(--color-paper)}
    #landing .sample-rows.is-unranked .sample-row{grid-template-columns:minmax(0,1fr) auto}
    #landing .sample-rank{grid-row:1 / 3;align-self:center;display:grid;place-items:center;width:1.5rem;height:1.5rem;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-xs);font-weight:900}
    #landing .sample-row:first-child .sample-rank{border:var(--rule-fine) solid var(--color-warning);color:var(--color-ink)}
    #landing .sample-answer{min-width:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}
    #landing .sample-answer strong{margin-right:var(--space-xs);color:var(--color-ink);font-weight:700}
    #landing .sample-result{color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-sm);font-weight:900;font-variant-numeric:tabular-nums}
    #landing .sample-row:first-child .sample-result{color:var(--game-tone)}
    #landing .sample-result.is-pass{color:var(--color-positive);font-family:var(--font-body)}
    #landing .sample-result.is-fail{color:var(--color-accent-text);font-family:var(--font-body)}
    #landing .sample-line{grid-column:2 / 4;color:var(--color-muted);font-size:var(--text-xs);line-height:1.45;word-break:keep-all}
    #landing .sample-rows.is-unranked .sample-line{grid-column:1 / 3}
    #landing .sample-dots{position:absolute;top:var(--space-sm);right:var(--space-md);z-index:1;display:flex}
    #landing .sample-dots button{display:grid;place-items:center;width:24px;height:24px;min-height:0;padding:0;background:transparent;border-radius:50%}
    #landing .sample-dots button:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--color-rule-2);transition:background var(--dur-micro) var(--ease-out)}
    #landing .sample-dots button[aria-pressed="true"]:before{background:var(--game-tone)}
    #landing .sample-dots button:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:0}
    @media(prefers-reduced-motion:reduce){#landing .sample-rounds,#landing .sample-round{transition:none}}
    #landing #name::placeholder{font-weight:400}
    /* Hallmark · component: entry consent · genre: editorial · theme: Sport
     * states: default · hover · focus · active · disabled · loading · error · success
     * pre-emit critique: P4 H4 E4 S4 R5 V3
     * scope: existing tokens and copy; natural wrapping and shared form edges */
    #landing .consent-box{padding:0;border:0;border-radius:0;background:transparent;color:var(--color-ink);gap:0;margin-top:var(--space-xs)}
    #landing .entry-consent{width:100%;min-width:0;min-height:44px;grid-template-columns:1.25rem minmax(0,1fr);align-items:start;color:var(--color-ink-2);font-size:var(--text-sm);font-weight:400;line-height:1.5;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}
    #landing .entry-consent input{appearance:none;-webkit-appearance:none;display:grid;place-content:center;width:1.25rem;height:1.25rem;min-height:1.25rem;margin:var(--space-3xs) 0 0;padding:0;border:var(--rule-hair) solid var(--color-ink-2);border-radius:var(--space-2xs);background:transparent;color:var(--color-paper-2);cursor:pointer;transition:none}
    #landing .entry-consent input:before{content:'';width:.625rem;height:.375rem;border-left:var(--rule-fine) solid currentColor;border-bottom:var(--rule-fine) solid currentColor;transform:translateY(-1px) rotate(-45deg);opacity:0}
    #landing .entry-consent input:checked{border-color:var(--color-ink);background:var(--color-ink)}
    #landing .entry-consent input:checked:before{opacity:1}
    #landing .entry-consent input:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:var(--space-2xs)}
    #landing .entry-consent input:active:not(:checked):not(:disabled){background:var(--color-paper-3)}
    #landing .entry-consent input[aria-invalid="true"]{border-color:var(--color-accent-text)}
    #landing .entry-consent:has(input:disabled){cursor:not-allowed;opacity:.55}
    #landing .entry-consent input:disabled{cursor:not-allowed;opacity:1}
    #landing .consent-box[aria-busy="true"] .entry-consent{cursor:progress;opacity:.55}
    #landing .consent-error{display:flex;align-items:center;min-height:44px;margin:0;color:var(--color-accent-text);font-size:var(--text-xs);line-height:1.5}
    #landing .consent-error[hidden]{display:none}
    #landing .consent-details{margin:0;border:0}
    #landing #create{margin-top:0}
    #landing .consent-details summary{display:inline-flex;align-items:center;justify-content:flex-start;gap:var(--space-xs);font-weight:400;line-height:1.5;white-space:nowrap;list-style:none}
    #landing .consent-details summary::-webkit-details-marker{display:none}
    #landing .consent-details summary:after{content:'';width:var(--space-2xs);height:var(--space-2xs);border-right:var(--rule-hair) solid currentColor;border-bottom:var(--rule-hair) solid currentColor;transform:translateY(-1px) rotate(45deg)}
    #landing .consent-details[open] summary:after{transform:translateY(1px) rotate(225deg)}
    #landing .entry-divider{margin:var(--space-md) 0 var(--space-sm);font-size:var(--text-xs);letter-spacing:0}
    #landing .join-row{grid-template-columns:minmax(0,1fr) auto}
    #landing .game-preview{border-top:var(--rule-hair) solid var(--color-rule-2)}
    #landing .game-preview-row{grid-template-columns:minmax(0,1fr);gap:var(--space-2xs) var(--space-sm);padding:var(--space-sm) 0}
    #landing .game-preview-row strong{font-size:var(--text-base);font-weight:700;white-space:nowrap}
    #landing .game-preview-row span{grid-column:1;font-size:var(--text-sm);text-align:left}
    .lobby-panel .section-head{border-bottom:var(--rule-hair) solid var(--color-rule-2);padding-bottom:var(--space-lg)}
    .lobby-panel .section-head:has(>.count-pill){padding-right:0}
    .lobby-panel .section-head .micro-label{display:none}
    .lobby-panel .section-head h2{padding-right:calc(var(--space-2xl) + var(--space-md));line-height:1.25;letter-spacing:-.04em}
    .lobby-panel .section-head p{font-size:var(--text-sm);font-weight:400;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}
    .lobby-panel .count-pill{border:0;background:transparent;color:var(--color-muted);font-weight:400;font-variant-numeric:tabular-nums}
    .lobby-roster summary{justify-content:space-between;color:var(--color-muted)}
    .lobby-roster summary:after{content:'+';color:var(--color-ink);font-size:var(--text-base)}
    .lobby-roster[open] summary:after{content:'−'}
    .lobby-panel .game-card[data-game-tone]{--game-fill:oklch(35% .065 var(--game-hue));background-color:var(--game-fill);background-image:linear-gradient(100deg,oklch(40% .085 var(--game-hue)),oklch(30% .045 var(--game-hue)));border-color:oklch(70% .12 var(--game-hue));padding:var(--space-lg);min-height:144px}
    .lobby-panel .game-card[data-game-tone] strong{color:var(--color-ink);font-family:var(--font-display);font-weight:800;line-height:1.4;letter-spacing:-.025em}
    .lobby-panel .game-card[data-game-tone] p{font-weight:400;line-height:1.55}
    .lobby-panel .game-card[data-game-tone] p+p{margin-top:var(--space-xs);font-size:var(--text-xs)}
    .lobby-panel .game-card[data-game-tone] .game-icon{display:block;width:auto;height:auto;border:0;border-radius:0;background:transparent;color:var(--game-tone);font-size:var(--text-xs);font-weight:500;letter-spacing:.04em}
    .lobby-panel .game-arrow{top:var(--space-lg);right:var(--space-lg);font-size:var(--text-md);font-weight:400}
    .lobby-panel .game-card[data-state="error"]{border-color:var(--color-accent-text)}
    .lobby-panel .game-card[data-state="success"]{border-color:var(--color-positive)}
    @media(hover:hover) and (pointer:fine){.lobby-panel button.game-card[data-game-tone]:hover:not(:disabled){background:oklch(42% .09 var(--game-hue));border-color:var(--game-tone)}}
    .lobby-panel button.game-card[data-game-tone]:active:not(:disabled){background:var(--color-paper-2);transform:translateY(1px)}
    @media(min-width:45rem){#landing .landing-shell{column-gap:var(--space-xl);row-gap:var(--space-md)}#landing .landing-shell{grid-template-rows:auto 1fr}#landing .landing-side{grid-area:entry;align-self:stretch;display:flex;flex-direction:column;gap:var(--space-md);min-width:0}#landing .sample-rounds{flex:1}#landing .sample-rows{grid-auto-rows:1fr}#landing .landing-shell>.game-preview{align-self:start;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none}#landing .landing-side .entry-panel{align-self:stretch}}
    
      #landing .landing-shell{gap:var(--space-md)}
      #landing .landing-intro{padding:0}
      #landing .hero{max-width:none;font-size:var(--text-xl)}
      #landing .hero span:before{content:' '}
      #landing .lead{margin-top:var(--space-xs)}
      #landing .entry-panel{padding:var(--space-md)}
      #landing .entry-title{margin-bottom:var(--space-md)}
      .lobby-panel .section-head{padding-bottom:var(--space-md)}
      .lobby-panel .game-grid{grid-template-columns:minmax(0,1fr);gap:var(--space-xs)}
      .lobby-panel .game-card[data-game-tone]{min-height:80px;padding:var(--space-sm) var(--space-md);gap:var(--space-2xs) var(--space-sm)}
      .lobby-panel .game-card[data-game-tone] .game-icon{display:none}
      .lobby-panel .game-card[data-game-tone] strong{font-size:var(--text-base)}
      .lobby-panel .game-card[data-game-tone] p{font-size:var(--text-sm)}
      .lobby-panel .game-card[data-game-tone] p+p{grid-row:3;margin-top:var(--space-2xs);font-size:var(--text-xs)}
      .lobby-panel .game-arrow{grid-row:1 / 4}
    
    @media(prefers-reduced-motion:reduce){.lobby-panel button.game-card[data-game-tone]:active:not(:disabled){transform:none}}
    .verdict-icon+.micro-label{display:block;margin-top:var(--space-sm)}
    #landing .game-preview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs);border-top:0}
    #landing .game-preview-row[data-game-tone]{align-content:start;gap:var(--space-3xs);padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid oklch(70% .12 var(--game-hue));border-radius:var(--radius-card);background-color:oklch(35% .065 var(--game-hue));background-image:linear-gradient(100deg,oklch(40% .085 var(--game-hue)),oklch(30% .045 var(--game-hue)))}
    #landing .game-preview-row[data-game-tone] span{color:var(--color-ink-2);word-break:keep-all;overflow-wrap:anywhere}
    @media(hover:hover) and (pointer:fine){#landing .entry-consent:hover{color:var(--color-ink)}#landing .entry-consent input:hover:not(:disabled){border-color:var(--color-ink)}#landing .consent-details summary:hover{color:var(--color-ink)}}
    .final-head{margin:var(--space-md) 0}.final-head h2{margin:var(--space-2xs) 0 0;font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em}
    .final-standings{display:grid;gap:var(--space-sm)}
    .final-head~.next-actions{grid-template-columns:minmax(0,1fr);margin:0 0 var(--space-md)}
    .final-champion,.final-empty{padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:center}
    .final-champion{border-top:var(--rule-fine) solid var(--color-warning);background:linear-gradient(160deg,color-mix(in oklab,var(--color-warning) 14%,var(--color-paper-2)),var(--color-paper-2) 70%)}
    .final-champion .winner-index{font-size:4rem;line-height:1;letter-spacing:-.06em}.final-champion .winner-label{margin-top:var(--space-xs);font-size:var(--text-xs)}
    .final-champion .score-row{grid-template-columns:minmax(0,1fr);justify-items:center;gap:var(--space-2xs);padding:var(--space-sm) 0 0;border:0}
    .final-champion b{font-family:var(--font-display);font-size:clamp(2rem,9vw,2.75rem);font-weight:900;line-height:1.1;letter-spacing:-.05em;word-break:keep-all}
    .final-champion .star-total{font-family:var(--font-outlier);font-size:var(--text-lg)}
    .final-gap{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-sm)}
    .final-empty .winner-name{font-family:var(--font-display);font-size:var(--text-lg);font-weight:800}.final-empty .winner-summary{margin:var(--space-xs) 0 0;color:var(--color-muted)}
    .final-podium{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:var(--space-sm)}
    .final-podium .score-row{grid-template-columns:minmax(0,1fr);align-content:start;gap:var(--space-2xs);padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .final-podium b{font-family:var(--font-display);font-size:var(--text-md);letter-spacing:-.03em}
    .final-rest{border-top:var(--rule-hair) solid var(--color-rule)}
    .final-standings .score-row .score-rank{color:var(--color-muted)}
    .final-podium .star-total,.final-rest .star-total{font-family:var(--font-outlier);color:var(--color-ink-2)}
    /* Hallmark · scope: landing refinement and native rule sheet · theme: Sport
     * pre-emit critique: P4 H4 E4 S4 R5 V3 · existing palette and form stay locked */
    #landing #joinCode:placeholder-shown{font-family:var(--font-body);letter-spacing:normal;font-weight:400;text-transform:none}
    #landing .game-preview{scroll-margin-top:var(--space-md)}
    .game-preview-head{grid-column:1 / -1;padding-bottom:var(--space-xs)}
    .game-preview-head h2{margin:0;font-size:var(--text-md);font-weight:800;line-height:1.4}
    .game-preview-head p{margin:var(--space-2xs) 0 0;color:var(--color-muted);font-size:var(--text-sm);line-height:1.5;word-break:keep-all}
    #landing button.game-preview-row{width:100%;min-height:64px;color:var(--color-ink);text-align:left;cursor:pointer}
    #landing button.game-preview-row:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:var(--space-2xs)}
    #landing button.game-preview-row:active:not(:disabled){background:var(--color-paper-2);transform:translateY(1px)}
    #landing button.game-preview-row:disabled{cursor:not-allowed;opacity:.55}
    #landing button.game-preview-row[data-state="loading"]{cursor:wait;border-style:dashed}
    #landing button.game-preview-row[data-state="error"]{border-color:var(--color-accent-text)}
    #landing button.game-preview-row[data-state="success"]{border-color:var(--color-positive)}
    .rules-sheet{position:fixed;inset:0;margin:auto;width:min(34rem,calc(100% - 2 * var(--space-md)));max-width:none;max-height:90dvh;padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-tone);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);overflow-y:auto;overscroll-behavior:contain}
    .rules-sheet::backdrop{background:color-mix(in oklab,var(--color-paper) 85%,transparent)}
    .rules-sheet[open]{animation:rules-enter var(--dur-short) var(--ease-out)}
    .rules-head{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-sm)}
    .rules-head h2{min-width:0;margin:0;font-family:var(--font-display);font-size:var(--text-lg);font-weight:800;line-height:1.3;overflow-wrap:anywhere}
    .rules-steps{display:grid;gap:var(--space-md);margin:var(--space-lg) 0 var(--space-xs);padding-inline-start:var(--space-lg);font-size:var(--text-base);line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}
    .rules-steps li{padding-inline-start:var(--space-2xs)}
    .rules-steps li::marker{color:var(--game-tone);font-weight:800}
    body.rules-open{overflow-y:hidden}
    html:has(#rulesDialog[open]){overflow-y:hidden}
    @keyframes rules-enter{from{opacity:0;transform:translateY(var(--space-xs))}to{opacity:1;transform:none}}
    @media(hover:hover) and (pointer:fine){#landing button.game-preview-row:hover:not(:disabled){border-color:var(--game-tone)}}
    @media(max-width:25rem){#landing .game-preview{grid-template-columns:minmax(0,1fr)}}
    .rules-sheet{inset:auto 0 0;width:100%;max-height:90dvh;margin:0;padding:var(--space-lg) var(--space-md) calc(var(--space-lg) + env(safe-area-inset-bottom,0px));border-bottom:0;border-radius:var(--radius-card) var(--radius-card) 0 0}
    @media(min-width:75rem){body:has(#landing:not(.hidden)) .app{max-width:1040px}}
    @media(prefers-reduced-motion:reduce){.rules-sheet[open]{animation:none}#landing button.game-preview-row:active:not(:disabled){transform:none}}
    /* Room polish: visible roster, single invite, compact results and answer options. */
    .timer{row-gap:var(--space-3xs)}
    .timer:before{line-height:1.25}
    .lobby-panel .game-card[data-game-tone] .game-icon{display:none}
    body.room-lobby .room-code{color:var(--color-ink);font-size:1.75rem;letter-spacing:.14em}
    .lobby-names{display:flex;flex-wrap:wrap;gap:var(--space-xs);margin:var(--space-sm) 0 var(--space-xs);padding:0;list-style:none}
    .lobby-name{display:inline-flex;align-items:center;gap:var(--space-xs);min-height:36px;padding:var(--space-2xs) var(--space-sm) var(--space-2xs) var(--space-2xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-pill);background:var(--color-paper-2);font-size:var(--text-sm)}
    .lobby-name .avatar{width:28px;height:28px;border-radius:50%;font-size:.6875rem}
    .lobby-name b{font-weight:700}
    .lobby-name small{color:var(--color-muted);font-size:var(--text-xs)}
    .lobby-name small.host-tag{color:var(--color-warning)}
    .lobby-name.is-away{opacity:.55}
    .locked .locked-answer{max-width:36ch;margin:var(--space-xs) auto;color:var(--color-ink);font-size:var(--text-base);font-weight:700;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .results-screen .balance-card-summary{padding:var(--space-sm) var(--space-md)}
    .results-screen .balance-card-summary .balance-verdict-options{grid-template-columns:minmax(0,1fr);gap:var(--space-2xs);margin-top:var(--space-xs)}
    .results-screen .balance-card-summary .balance-verdict-option{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:var(--space-sm);padding:0;border-top:0}
    .results-screen .balance-card-summary .balance-verdict-option b{margin:0}
    .results-screen .balance-card-summary .balance-verdict-option span{font-weight:600}
    .results-screen .result-list{margin-top:var(--space-sm);border-top:0}
    .results-screen .section-head{padding-bottom:0;border-bottom:0}
    .results-screen .result{padding-top:var(--space-sm);padding-bottom:var(--space-sm)}
    .results-screen .balance-result-top{align-items:center}
    .results-screen .balance-result-person{display:flex;align-items:center;flex-wrap:wrap;gap:var(--space-xs)}
    .results-screen .balance-result-name{margin-top:0;font-size:var(--text-base)}
    .results-screen .result .rank{width:auto;min-width:2.25rem;height:1.75rem;padding:0 var(--space-xs);font-size:var(--text-xs)}
    .results-screen .balance-result-score{min-width:0;padding-left:var(--space-sm)}
    .results-screen .balance-result-score>span{display:none}
    .results-screen .balance-result-score strong{font-size:var(--text-lg)}
    .results-screen .balance-result-score em{margin-top:var(--space-3xs)}
    .results-screen .result .answer{margin:var(--space-xs) 0 0}
    .results-screen .result .feedback{display:block;margin-top:var(--space-xs);padding-top:var(--space-xs);font-size:var(--text-sm);line-height:1.5}
    .results-screen .result-top:not(.balance-result-top){display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-xs)}
    .results-screen .result-top:not(.balance-result-top) .result-stars{justify-self:auto}
    @media(min-width:40.0625rem){.lobby-panel .game-card[data-game-tone]{display:flex;flex-direction:column;justify-content:center;min-height:0;padding:var(--space-md) calc(var(--space-lg) + var(--space-xl)) var(--space-md) var(--space-lg)}.lobby-panel .game-card[data-game-tone] strong{margin:0 0 var(--space-xs)}.lobby-panel .game-card[data-game-tone] .game-arrow{top:50%;transform:translateY(-50%)}}
    .results-screen .result .feedback:not(:empty):before{content:"AI";display:inline-block;margin-right:var(--space-xs);padding:0 var(--space-2xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--space-2xs);color:var(--color-muted);font-size:.625rem;font-weight:800;line-height:1.5;vertical-align:1px}
    
      .prompt-card .balance-answer-option{grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto;column-gap:var(--space-sm);align-items:center;padding:var(--space-xs) var(--space-sm)}
      .prompt-card .balance-answer-option .balance-answer-option-head{display:contents}
      .prompt-card .balance-answer-option .balance-answer-option-head b{grid-column:1;grid-row:1}
      .prompt-card .balance-answer-option>span{grid-column:2;grid-row:1}
      .prompt-card .balance-answer-option .balance-answer-option-head em{grid-column:3;grid-row:1}
      .results-screen .next-actions{border-top:0}
      .results-screen .next-actions:before{content:"";position:absolute;left:0;right:0;bottom:100%;height:var(--space-xl);background:linear-gradient(to bottom,transparent,var(--color-paper));pointer-events:none}
      body.results-screen #game{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}
    
    /* One-shot winner sparkle: gold sweep + twinkles, ~1.4s, never loops. */
    .sparkle{position:relative;overflow:hidden;isolation:isolate}
    .sparkle:after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(105deg,transparent 30%,oklch(95% .08 86 / .5) 47%,oklch(100% 0 0 / .65) 50%,oklch(95% .08 86 / .5) 53%,transparent 70%);transform:translateX(-120%);animation:sparkle-sweep 1000ms cubic-bezier(.45,0,.25,1) both;animation-delay:calc(120ms + var(--sparkle-offset,0ms))}
    .sparkle:before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(circle at 14% 22%,oklch(92% .12 86) 0 2px,transparent 3px),radial-gradient(circle at 82% 18%,oklch(97% .05 86) 0 2.5px,transparent 3.5px),radial-gradient(circle at 70% 80%,oklch(92% .12 86) 0 2px,transparent 3px),radial-gradient(circle at 26% 76%,oklch(97% .05 86) 0 1.5px,transparent 2.5px),radial-gradient(circle at 52% 9%,oklch(92% .12 86) 0 1.5px,transparent 2.5px),radial-gradient(circle at 93% 58%,oklch(97% .05 86) 0 2px,transparent 3px),radial-gradient(circle at 6% 55%,oklch(92% .12 86) 0 1.5px,transparent 2.5px);opacity:0;animation:sparkle-twinkle 1400ms ease-out both;animation-delay:calc(200ms + var(--sparkle-offset,0ms))}
    @keyframes sparkle-sweep{from{transform:translateX(-120%)}to{transform:translateX(120%)}}
    @keyframes sparkle-twinkle{0%{opacity:0;transform:scale(.92)}25%{opacity:1;transform:scale(1)}65%{opacity:.8}100%{opacity:0;transform:scale(1.05)}}
    @media(prefers-reduced-motion:reduce){.sparkle:before,.sparkle:after{animation:none;opacity:0}}
    /* Mobile polish: game-cover hero, tile lobby, fewer divider lines in rounds. */
    
      #landing .landing-intro .hero-kicker{display:block;margin:0 0 var(--space-xs)}
      #landing .landing-intro .hero{font-size:clamp(2.5rem,12.5vw,3.25rem);line-height:1.04;letter-spacing:-.06em}
      #landing .landing-intro .hero br{display:inline}
      #landing .landing-intro .hero span:before{content:none}
      #landing .landing-intro .lead{margin-top:var(--space-sm);font-size:var(--text-base);line-height:1.5}
      .lobby-panel .game-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs)}
      .lobby-panel .section-head{padding-bottom:var(--space-sm);border-bottom:0}
      .lobby-panel .lobby-names{margin-top:0}
      .lobby-panel .game-card[data-game-tone]{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-content:start;gap:var(--space-2xs) var(--space-xs);min-height:0;padding:var(--space-sm)}
      .lobby-panel .game-card[data-game-tone] strong{grid-column:1;grid-row:1;margin:0;font-size:var(--text-base);line-height:1.3;word-break:keep-all}
      .lobby-panel .game-card[data-game-tone] p{grid-column:1 / -1;grid-row:2;margin:0;color:var(--color-ink-2);font-size:var(--text-xs);line-height:1.4;word-break:keep-all}
      .lobby-panel .game-card[data-game-tone] .game-arrow{position:static;grid-column:2;grid-row:1;align-self:center;font-size:var(--text-sm)}
      body.round-active .room-head{padding-bottom:var(--space-xs);border-bottom:0}
      .prompt-card{padding-bottom:var(--space-md);border-bottom:0}
      .prompt-card .section-head{min-height:64px;margin-bottom:var(--space-sm);padding-bottom:0;border-bottom:0}
      .capture-rule-strip{padding:var(--space-sm);border:0;border-radius:var(--radius-input);background:var(--color-paper-2)}
      #landing .game-preview{grid-template-columns:repeat(2,minmax(0,1fr))}
      #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;justify-items:start;min-height:0;padding:var(--space-sm);gap:var(--space-2xs)}
      #landing .game-preview-row strong{font-size:var(--text-base);line-height:1.3;word-break:keep-all}
      #landing .game-preview-row span{color:var(--color-ink-2);font-size:var(--text-xs);line-height:1.4;text-align:left;word-break:keep-all}
    
    /* Entry: two choices first, then only the chosen path's fields. */
    .entry-panel[data-entry="choose"] .entry-form{display:none}
    .entry-panel:not([data-entry="choose"]) .entry-choices{display:none}
    #landing .entry-panel[data-entry="create"] .entry-join-only,#landing .entry-panel[data-entry="join"] .entry-create-only{display:none}
    .entry-choices{display:grid;gap:var(--space-sm)}
    #landing .entry-choice{width:100%;min-height:58px;margin:0;font-size:1.0625rem}
    #landing .entry-choice-join{border-color:var(--color-rule-2);background:transparent;color:var(--color-ink)}
    .entry-form{display:grid}
    .entry-back{justify-self:start;min-height:36px;margin:0 0 var(--space-xs);padding:0;border:0;background:none;color:var(--color-muted);font-size:var(--text-sm)}
    #landing .entry-join-only{display:grid;margin-top:var(--space-md)}
    .entry-panel[data-entry="join"] .entry-join-only{margin-top:var(--space-sm)}
    /* PC breathing room: more air around the header, entry content centred in the space left. */
    @media(min-width:45rem){
      body:not(.round-active) .app{padding-top:var(--space-xl)}
      body:not(.round-active) .brand{margin-bottom:var(--space-lg);padding-bottom:var(--space-md)}
      #landing:not(.hidden){display:grid;align-content:center;min-height:calc(100dvh - 11rem);padding-bottom:var(--space-xl)}
      #landing .landing-shell{column-gap:var(--space-2xl);row-gap:var(--space-lg)}
      #landing .landing-intro .hero{font-size:clamp(2.5rem,5.4vw,4.25rem)}
      #landing .lead{margin-top:var(--space-md)}
    }
    /* Waiting moments (judging, countdown, one-by-one reveal): round context on top, card centred, people below. */
    .wait-stage{display:flex;flex-direction:column;justify-content:space-between;gap:var(--space-md);min-height:calc(100dvh - 7rem)}
    .wait-stage>.panel,.wait-stage>.reveal-stage{margin:0}
    .wait-foot{display:grid;gap:var(--space-xs);justify-items:center;text-align:center}
    .wait-foot>span{color:var(--color-muted);font-size:var(--text-sm)}
    .wait-dots{display:flex;gap:6px}
    .wait-dots i{width:8px;height:8px;border-radius:50%;background:var(--color-rule-2)}
    .wait-dots i.on{background:var(--color-ink)}
    .wait-people{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs);width:100%;max-width:22rem;margin:0;padding:0;list-style:none}
    .wait-people>li:last-child:nth-child(odd){grid-column:1 / -1;justify-self:center;width:calc((100% - var(--space-xs)) / 2)}
    .wait-chip{display:flex;align-items:center;gap:var(--space-xs);min-width:0;min-height:40px;padding:var(--space-2xs) var(--space-sm) var(--space-2xs) var(--space-2xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-pill);background:var(--color-paper-2);font-size:var(--text-sm)}
    .wait-chip .avatar{flex:none;width:28px;height:28px;border-radius:50%;font-size:.6875rem}
    .wait-chip b{flex:1;min-width:0;overflow:hidden;text-align:left;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
    .wait-chip em{flex:none;font-family:var(--font-outlier);font-style:normal;font-weight:800}
    .wait-chip.is-done em{color:var(--color-positive)}
    .wait-chip.is-waiting{opacity:.6}
    .wait-chip.is-hidden b{color:var(--color-muted);letter-spacing:.2em}
    /* Calm rounds and results: game-colour selection instead of white outlines, fewer boxed labels and rules, lighter weights. */
    .balance-option.selected{border:var(--rule-hair) solid color-mix(in oklab,var(--game-accent) 75%,transparent);background:color-mix(in oklab,var(--game-accent) 12%,var(--color-paper-2))}
    .balance-option b{border:0;border-radius:50%;background:var(--color-paper-3)}
    .balance-option.selected b{border:0;background:var(--game-accent);color:var(--color-paper)}
    .balance-option span{font-weight:650}
    .balance-answer-option-head em{border:0;background:color-mix(in oklab,var(--game-accent) 24%,transparent);color:var(--color-ink);font-size:var(--text-xs);padding:var(--space-2xs) var(--space-xs)}
    .round-label{font-size:var(--text-xs)}
    .prompt-card .balance-answer-option .balance-answer-option-head b{width:32px;height:32px;font-size:var(--text-xs)}
    textarea:focus,textarea:focus-visible{outline:0;border-color:color-mix(in oklab,var(--game-accent) 85%,var(--color-ink-2))}
    input:not([type="checkbox"]):focus-visible{outline:0;border-color:var(--color-ink-2)}
    .results-screen .result .answer{font-weight:600}
    .results-screen .result .feedback{margin-top:var(--space-xs);padding-top:0;border-top:0;color:var(--color-ink-2);font-weight:400}
    .results-screen .result .feedback:not(:empty):before{margin-right:var(--space-xs);padding:0;border:0;color:var(--color-muted);font-weight:700}
    .results-screen .side-chip{padding:0;border:0;color:var(--color-muted);font-weight:600}
    .results-screen .result-list .result .rank{min-width:0;height:auto;padding:0;border:0;font-size:var(--text-sm);font-weight:800}
    .results-screen .balance-result-score{border-left:0}
    .results-screen .result.score-graded,.results-screen .result.cook-pass,.results-screen .result.cook-fail{border-bottom-color:var(--color-rule);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 10%,var(--color-paper-2)),var(--color-paper-2) 65%)}
    /* Mobile redesign 2026-11-20 (frontend-design + ui-ux-pro-max + web-design-guidelines):
       thin status bar, one focus block, the one primary action in the thumb zone, a stamped verdict card as the single bold moment. */
    @font-face{font-family:"AI Display";src:url("/dev/assets/fonts/BlackHanSans-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
    .seat.is-empty,.round-faces,.verdict-stamp{display:none}
    
      :root{--font-display:"AI Display","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif}
      html{font-synthesis-weight:none}
      button,a,summary{touch-action:manipulation}
      .brand{margin-bottom:var(--space-2xs);padding-bottom:0;border-bottom:0}
      .brand-lockup{font-family:var(--font-display);font-size:1.375rem;font-weight:400;letter-spacing:0}
      /* entry */
      #landing .landing-intro .hero-kicker{display:none}
      #landing .landing-intro .hero{margin-top:var(--space-lg);font-family:var(--font-display);font-size:clamp(3.25rem,17vw,4.25rem);font-weight:400;line-height:1;letter-spacing:-.01em;text-wrap:balance}
      #landing .landing-intro .hero span{color:inherit}
      #landing .landing-intro .lead{margin-top:var(--space-md);color:var(--color-muted);font-size:1.0625rem;line-height:1.5}
      #landing .game-preview-head{display:none}
      #landing .game-preview{display:flex;flex-wrap:wrap;gap:var(--space-xs)}
      #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{display:inline-flex;align-items:center;width:auto;min-height:40px;padding:var(--space-xs) var(--space-md);border:0;border-radius:var(--radius-pill);background:oklch(30% .06 var(--game-hue));background-image:none}
      #landing .game-preview-row strong{color:oklch(90% .08 var(--game-hue));font-size:var(--text-sm);font-weight:600}
      #landing .game-preview-row span{display:none}
      #landing .sample-rounds{padding:var(--space-md);border-top:0;border-radius:20px}
      #landing .sample-prompt,#landing .sample-rank,#landing .sample-row:not(:first-child){display:none}
      #landing .sample-row,#landing .sample-rows.is-unranked .sample-row{grid-template-columns:minmax(0,1fr) auto;padding:0;background:none}
      #landing .sample-line{grid-column:1 / 3}
      #landing .sample-result{color:var(--color-warning);font-family:var(--font-display);font-size:var(--text-xl);font-weight:400}
      #landing .entry-panel[data-entry="choose"]{position:fixed;left:0;right:0;bottom:0;z-index:var(--z-sticky);margin:0;padding:var(--space-xl) max(var(--space-md),env(safe-area-inset-right,0px)) calc(var(--space-sm) + env(safe-area-inset-bottom,0px)) max(var(--space-md),env(safe-area-inset-left,0px));border-radius:0;background:linear-gradient(to bottom,transparent,var(--color-paper) 34%)}
      #landing .entry-panel[data-entry="choose"] .entry-choices{gap:var(--space-2xs)}
      #landing .entry-choice{min-height:58px;border-radius:18px;font-size:1.0625rem}
      #landing .entry-choice-join{min-height:44px;border:0;background:transparent;font-size:var(--text-base);text-decoration:underline;text-decoration-color:var(--color-muted);text-underline-offset:4px}
      #landing .entry-panel:not([data-entry="choose"]){border-radius:20px}
      body:not(.round-active) #landing:not(.hidden){padding-bottom:9rem}
      #landing #create,#submit,.results-screen .next-actions .button{border-radius:18px}
      /* lobby */
      body.room-lobby .room-code-wrap .micro-label{display:none}
      body.room-lobby .room-code{font-family:var(--font-display);font-size:1.75rem;font-weight:400;letter-spacing:.08em}
      body.room-lobby .room-code:before{content:"방";margin-right:var(--space-xs);color:var(--color-muted);font-family:var(--font-body);font-size:var(--text-sm);font-weight:500;letter-spacing:0}
      body.room-lobby #share{position:fixed;left:max(var(--space-md),env(safe-area-inset-left,0px));right:max(var(--space-md),env(safe-area-inset-right,0px));bottom:calc(var(--space-sm) + env(safe-area-inset-bottom,0px));z-index:var(--z-sticky);width:auto;min-height:54px;border:0;border-radius:16px;background:var(--color-paper-3);color:var(--color-ink);font-size:var(--text-base);font-weight:600}
      body.room-lobby #game{padding-bottom:5.5rem}
      .lobby-panel{display:flex;flex-direction:column}
      .lobby-panel>*{order:4}
      .lobby-panel>.section-head{order:0;padding-bottom:0}
      .lobby-panel>.seats{order:1}
      .lobby-panel>.game-grid{order:2}
      .lobby-panel>.lobby-rules{order:3;margin-top:var(--space-sm)}
      .lobby-panel .section-head .micro-label,.lobby-panel .section-head p,.lobby-panel .count-pill{display:none}
      .lobby-panel .section-head h2{font-family:var(--font-display);font-size:2.125rem;font-weight:400;letter-spacing:-.01em}
      .lobby-panel .seats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-md) var(--space-xs);margin:var(--space-md) 0 var(--space-lg)}
      .lobby-panel .seat{display:grid;justify-items:center;align-content:start;gap:var(--space-3xs);min-width:0;min-height:0;padding:0;border:0;background:none;font-size:var(--text-xs);text-align:center}
      .lobby-panel .seat .avatar{width:56px;height:56px;border-radius:50%;font-size:1.125rem}
      .lobby-panel .seat b{max-width:100%;overflow:hidden;font-size:var(--text-xs);font-weight:600;text-overflow:ellipsis;white-space:nowrap}
      .lobby-panel .seat small{font-size:.6875rem}
      .lobby-panel .seat small.me-tag{display:none}
      .lobby-panel .seat.is-empty{display:grid}
      .seat-invite{display:grid;place-items:center;width:56px;height:56px;min-height:0;padding:0;border:2px dashed var(--color-rule-2);border-radius:50%;background:none;color:var(--color-muted);font-size:1.5rem;font-weight:400}
      .lobby-panel .game-card[data-game-tone]{border:0;border-radius:18px;background-image:none;background:oklch(30% .06 var(--game-hue))}
      .lobby-panel .game-card[data-game-tone] .game-arrow{display:none}
      .lobby-panel .game-card[data-game-tone] strong{color:oklch(92% .08 var(--game-hue))}
      /* rounds */
      body.round-active .room-head .room-code{display:none}
      .prompt-card .timer{width:auto;min-width:64px;height:40px;padding:0 var(--space-sm);border:0;border-radius:var(--radius-pill);background:var(--color-paper-2);font-family:var(--font-display);font-size:1.25rem;font-weight:400}
      .prompt-card .timer:before{display:none}
      .prompt-card .section-head{min-height:48px}
      .prompt-card .prompt,.prompt-card>h2,.prompt-card .section-head+h2{font-family:var(--font-display);font-weight:400;letter-spacing:-.01em}
      .prompt-card .balance-answer-option .balance-answer-option-head em{display:none}
      .answer-composer .field-label,#answerGuidance{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
      .round-status{margin-top:var(--space-sm);padding:0;border:0;background:none}
      .round-status>:not(.round-faces){display:none}
      .round-faces{display:flex;justify-content:center;margin:var(--space-sm) 0 0;padding:0;list-style:none}
      .round-faces li{display:grid;place-items:center;width:34px;height:34px;margin-left:-4px;border:2px solid var(--color-paper);border-radius:50%;background:var(--color-paper-3);color:var(--color-muted);font-size:.75rem;font-weight:700}
      .round-faces li:first-child{margin-left:0}
      .round-faces li.done{background:var(--game-accent);color:var(--color-paper)}
      #submit{min-height:58px}
      /* results */
      .results-screen .panel>.section-head{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
      .results-screen .result{border-radius:0;background:none!important;border-bottom:var(--rule-hair) solid var(--color-rule)!important;padding-left:var(--space-2xs);padding-right:var(--space-2xs)}
      .results-screen .result-list .result .rank{color:var(--color-muted);font-family:var(--font-display);font-size:1.375rem;font-weight:400}
      .results-screen .balance-result-score strong{font-family:var(--font-display);font-weight:400}
      .results-screen .result.is-top{position:relative;margin-bottom:var(--space-sm);padding:var(--space-lg) var(--space-md) var(--space-md);border:0!important;border-radius:24px;background:linear-gradient(160deg,color-mix(in oklab,var(--color-warning) 22%,var(--color-paper-2)),var(--color-paper-2) 62%)!important}
      .results-screen .result-list .result.is-top .rank{color:var(--color-warning)}
      .results-screen .result.is-top .balance-result-name,.results-screen .result.is-top .result-who b{font-family:var(--font-display);font-size:2rem;font-weight:400;line-height:1.05}
      .results-screen .result.is-top .balance-result-score strong{color:var(--color-warning);font-size:3.25rem}
      .results-screen .result.is-top .answer{font-size:1.125rem}
      .results-screen .result.is-top .feedback{padding-right:6.5rem}
      .verdict-stamp{position:absolute;right:var(--space-md);bottom:var(--space-md);z-index:3;transform:rotate(-10deg);padding:var(--space-3xs) var(--space-xs);border:var(--rule-fine) solid var(--color-accent-text);border-radius:var(--radius-input);color:var(--color-accent-text);font-family:var(--font-display);font-size:.9375rem;pointer-events:none}
      .results-screen .result.is-top .verdict-stamp{display:block}
    
    /* Waiting screens: round context sits on the card as one centred block; balance options fit one line where possible. */
    .wait-stage{justify-content:flex-start}
    .wait-main{display:grid;gap:var(--space-sm);margin-block:auto}
    .wait-stage>.wait-foot{margin-top:var(--space-lg)}
    .wait-main .judging .micro-label,.wait-main .judging .judging-next{display:none}
    
      .prompt-card .balance-answer-option,.play-panel .balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr);column-gap:var(--space-xs);min-height:0;padding:var(--space-sm)}
      .prompt-card .balance-answer-option .balance-answer-option-head b,.play-panel .balance-option:not(.balance-answer-option)>b{width:auto;height:auto;min-height:0;margin:0;border:0;border-radius:0;background:none;color:var(--game-accent);font-family:var(--font-display);font-size:var(--text-base);font-weight:400}
      .prompt-card .balance-answer-option.selected .balance-answer-option-head b,.play-panel .balance-option.selected>b{background:none;color:var(--color-ink)}
      .prompt-card .balance-answer-option>span,.play-panel .balance-option span{text-wrap:balance}
    
    /* Waiting screens: the question as a VS board (balance) or a game-colour topic card, the AI orb on it while judging, and an unboxed reveal below. */
    .round-tag{min-width:0;overflow:hidden;color:var(--game-accent,var(--color-ink-2));font-size:var(--text-sm);font-weight:700;text-overflow:ellipsis;white-space:nowrap}
    .round-tag[hidden]{display:none}
    .vs-board{--vs-a:oklch(70% .16 22);--vs-b:oklch(72% .12 238);display:grid;border-radius:22px;overflow:hidden}
    .vs-row{--vs-side:var(--vs-a);display:flex;align-items:center;gap:var(--space-sm);padding:var(--space-md);background:color-mix(in oklab,var(--vs-side) 18%,var(--color-paper-2));transition:opacity var(--dur-micro) var(--ease-out)}
    .vs-row.vs-a{padding-bottom:calc(var(--space-md) + 20px);clip-path:polygon(0 0,100% 0,100% calc(100% - 24px),0 100%)}
    .vs-row.vs-b{--vs-side:var(--vs-b);flex-direction:row-reverse;margin-top:-18px;padding-top:calc(var(--space-md) + 20px);text-align:right;clip-path:polygon(0 24px,100% 0,100% 100%,0 100%)}
    .vs-board.is-judging .vs-row.vs-a{padding-bottom:calc(var(--space-md) + 34px)}
    .vs-board.is-judging .vs-row.vs-b{padding-top:calc(var(--space-md) + 34px)}
    .vs-row b{flex:none;color:var(--vs-side);font-family:var(--font-display);font-size:2rem;font-weight:800;line-height:1}
    .vs-row span{min-width:0;color:var(--color-ink);font-size:.9375rem;font-weight:600;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
    .vs-row.is-dim{opacity:.35}
    .vs-mark{position:relative;z-index:2;height:0;justify-self:center}
    .vs-mark>span{position:absolute;left:50%;top:0;display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--color-paper);color:var(--color-ink);font-family:var(--font-display);font-size:1.2rem;font-weight:800;transform:translate(-50%,calc(-50% - 9px)) rotate(-4deg)}
    .orb-seat{position:absolute;left:50%;display:grid;place-items:center;width:70px;height:70px;border-radius:50%;background:var(--color-paper)}
    .orb-seat>.judge-orb{width:58px;height:58px;margin:0}
    .vs-mark>.orb-seat{top:0;transform:translate(-50%,calc(-50% - 9px))}
    .topic-card>.orb-seat{bottom:0;transform:translate(-50%,50%)}
    .topic-card{position:relative;display:grid;justify-items:center;gap:var(--space-2xs);padding:var(--space-md) var(--space-md) calc(var(--space-md) + 4px);border-radius:22px;background:color-mix(in oklab,var(--game-tone) 16%,var(--color-paper-2));text-align:center}
    .topic-card.is-judging{padding-bottom:calc(var(--space-md) + 30px)}
    .topic-label{color:var(--game-tone);font-size:var(--text-sm);font-weight:700}
    .topic-main{color:var(--color-ink);font-family:var(--font-display);font-size:1.5rem;font-weight:800;line-height:1.25;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
    .topic-main.is-long{font-family:var(--font-body);font-size:1.0625rem;font-weight:700;line-height:1.45}
    .topic-ban{margin-top:var(--space-2xs);padding:3px 12px;border-radius:var(--radius-pill);background:color-mix(in oklab,oklch(62% .2 25) 24%,transparent);color:var(--color-ink);font-size:var(--text-sm);font-weight:600}
    .topic-card .naming-picture-wrap{width:100%}
    .topic-card .naming-picture{max-height:30svh;margin:0;border-radius:14px}
    .wait-main>.topic-card~.reveal-stage .naming-picture-wrap{display:none}
    .wait-main>.panel.judging{padding:calc(var(--space-md) + 34px) 0 0;border:0;background:none}
    .wait-main>.reveal-stage{padding:var(--space-lg) 0 0;border:0;border-radius:0;background:none}
    .wait-main>.reveal-stage h2{margin-top:var(--space-xs);font-size:1.75rem}
    .wait-main>.reveal-stage .reveal-answer{width:auto;margin-top:var(--space-sm);padding:0 var(--space-sm);border:0;color:var(--color-ink);font-size:1.0625rem;font-weight:700}
    .wait-main>.reveal-stage .feedback{margin-top:var(--space-sm);padding-top:0;border-top:0;text-align:center}
    .wait-main>.reveal-stage .reveal-score{margin-top:var(--space-md);padding:0;border:0;font-family:var(--font-display);font-size:1.25rem;font-weight:800;line-height:1}
    .reveal-score b{font-size:3rem;font-weight:800;letter-spacing:-.02em}
    .reveal-score small{margin-left:2px;color:var(--color-muted);font-family:var(--font-body);font-size:.875rem;font-weight:600}
    /* Finish pass: the parts still in the old style (fields, secondary buttons, option cards, done states, boxed panels) move to the new language. */
    :root{--font-outlier:var(--font-display);--vs-a:oklch(70% .16 22);--vs-b:oklch(72% .12 238)}
    .button.ghost,.button.dark,.button.violet{border:0;border-radius:14px;background:var(--color-paper-3);color:var(--color-ink);font-weight:700}
    .button.ghost:hover:not(:disabled),.button.dark:hover:not(:disabled),.button.violet:hover:not(:disabled){background:color-mix(in oklab,var(--color-ink) 14%,var(--color-paper-3))}
    input:not([type="checkbox"]),textarea{border:var(--rule-fine) solid transparent;border-radius:16px;background:var(--color-paper-3)}
    input:not([type="checkbox"]):hover:not(:disabled),textarea:hover:not(:disabled){border-color:transparent;background:color-mix(in oklab,var(--color-ink) 5%,var(--color-paper-3))}
    input:not([type="checkbox"]):focus,textarea:focus,textarea:focus-visible{border-color:var(--game-accent,var(--color-focus));background:var(--color-paper-3)}
    input[aria-invalid="true"]:not([type="checkbox"]),textarea[aria-invalid="true"]{border-color:var(--color-accent)}
    #landing .entry-consent input{border-color:color-mix(in oklab,var(--color-ink) 45%,transparent);border-radius:6px}
    #landing .entry-consent input:checked{border-color:var(--color-accent);background:var(--color-accent);color:#fff}
    .panel,.verdict{border:0}
    .verdict{background:var(--color-paper-2)}
    .prompt-card{border-top:0}
    .balance-option{border:0;border-radius:18px;background:var(--color-paper-2)}
    .balance-option.selected{border:0;background:color-mix(in oklab,var(--vs-a) 22%,var(--color-paper-2))}
    .balance-option.side-b.selected{background:color-mix(in oklab,var(--vs-b) 22%,var(--color-paper-2))}
    .balance-option:hover:not(:disabled){border:0;background:var(--color-paper-3)}
    .prompt-card .balance-answer-option .balance-answer-option-head b,.play-panel .balance-option:not(.balance-answer-option)>b,.prompt-card .balance-answer-option.selected .balance-answer-option-head b,.play-panel .balance-option.selected>b,.balance-verdict-option b{color:var(--vs-a)}
    .prompt-card .balance-answer-option.side-b .balance-answer-option-head b,.play-panel .balance-option.side-b:not(.balance-answer-option)>b,.prompt-card .balance-answer-option.side-b.selected .balance-answer-option-head b,.play-panel .balance-option.side-b.selected>b,.balance-verdict-option.side-b b{color:var(--vs-b)}
    .locked{padding:var(--space-xl) 0;border:0}
    .locked-icon{width:56px;height:56px;border:0;border-radius:50%;background:color-mix(in oklab,var(--color-positive) 22%,transparent);font-size:1.5rem}
    .locked h3{font-family:var(--font-display);font-size:1.5rem;font-weight:800}
    body.room-lobby #game{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px))}
    .action-cue{padding:var(--space-sm) var(--space-md);border:0;border-radius:14px;background:var(--color-paper-2)}
    .capture-countdown{border:0;border-radius:14px;background:var(--color-paper-2)}
    .capture-countdown.danger{background:color-mix(in oklab,var(--color-accent) 18%,var(--color-paper-2))}
    .photo-placeholder{border:0;background:var(--color-paper-2)}
    .cook-forbidden{border:0;border-radius:18px;background:color-mix(in oklab,var(--color-accent) 16%,var(--color-paper-2))}
    .toast{border:0;border-radius:14px}
    #landing .game-preview,#landing .landing-shell>.game-preview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:none;gap:var(--space-xs)}
    #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{justify-content:center;width:100%;min-height:52px;padding:var(--space-xs) var(--space-sm);border-radius:16px;text-align:center}
    #landing .game-preview-row strong{line-height:1.3;word-break:keep-all;text-wrap:balance}
    /* PC: the phone design language with a wide-screen structure. A stage on the left shows the current step;
       the room panel on the right keeps the room code, invite and everyone's status in one place from lobby to results. */
    .room-panel{display:none}
    @media(min-width:40.0625rem){
      .app,body:has(#landing:not(.hidden)) .app{max-width:1180px;padding:var(--space-lg) var(--space-xl) var(--space-2xl)}
      /* first screen: poster headline and games left, sample verdict and entry right */
      #landing:not(.hidden){display:grid;align-content:center;min-height:calc(100dvh - 8rem)}
      #landing .landing-shell{grid-template-columns:minmax(0,1.1fr) minmax(22rem,.9fr);grid-template-areas:"intro entry" "preview entry";grid-template-rows:auto auto;column-gap:72px;row-gap:28px;align-items:center}
      #landing .landing-intro .hero{margin-top:0;font-size:clamp(4.5rem,7.5vw,6.75rem)}
      #landing .landing-side{grid-area:entry;display:flex;flex-direction:column-reverse;gap:var(--space-md);align-self:center}
      #landing .entry-panel[data-entry="choose"]{position:static;transform:none;width:auto;padding:0;background:none}
      #landing .landing-shell>.game-preview{grid-area:preview;align-self:start}
      /* room frame */
      #room:not(.hidden){display:grid;grid-template-columns:minmax(0,1fr) 288px;grid-template-areas:"head panel" "game panel";grid-template-rows:auto 1fr;column-gap:48px;align-items:start}
      #room>.room-head{grid-area:head}
      #room>#game{grid-area:game;min-width:0;align-self:stretch}
      .room-head .room-code-wrap>div,.room-head #share{display:none}
      body.room-lobby .room-head{min-height:48px}
      .room-panel{grid-area:panel;position:sticky;top:var(--space-lg);display:grid;gap:var(--space-md);padding:var(--space-lg);border-radius:22px;background:var(--color-paper-2)}
      .room-panel-head{display:flex;align-items:baseline;justify-content:space-between;gap:var(--space-sm)}
      .room-panel-head span,.room-panel-status span{color:var(--color-muted);font-size:var(--text-sm);font-weight:700}
      .room-panel-code{font-family:var(--font-display);font-size:2.25rem;font-weight:800;letter-spacing:.06em;line-height:1}
      .room-panel-invite{width:100%;margin:0}
      .room-panel-status{display:flex;align-items:baseline;justify-content:space-between;padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}
      .room-panel-status b{font-variant-numeric:tabular-nums}
      .room-panel-people{display:grid;gap:var(--space-3xs);margin:0;padding:0;list-style:none}
      .room-panel-people li{display:flex;align-items:center;gap:var(--space-xs);min-height:46px;padding:var(--space-2xs) var(--space-xs);border-radius:14px}
      .room-panel-people li.is-me{background:color-mix(in oklab,var(--color-ink) 7%,transparent)}
      .room-panel-people .avatar{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;font-size:.75rem}
      .room-panel-people b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
      .room-panel-people small{flex:none;color:var(--color-muted);font-size:var(--text-xs);font-weight:700}
      .room-panel-people em{flex:none;font-style:normal;font-weight:800;font-variant-numeric:tabular-nums}
      .room-panel-people em.is-done{color:var(--color-positive)}
      .room-panel-people em.is-wait{color:var(--color-muted);font-size:var(--text-sm);font-weight:600}
      .room-panel-people em.is-score{font-family:var(--font-display);font-size:1.25rem}
      .room-panel-add{display:flex;flex:1;align-items:center;gap:var(--space-xs);min-height:38px;padding:0;border:0;background:none;color:var(--color-muted);font:inherit;text-align:left;cursor:pointer}
      .room-panel-add .avatar{border:1.5px dashed var(--color-rule-2);background:none;color:var(--color-muted)}
      .room-panel-add:hover b,.room-panel-add:hover .avatar{border-color:var(--color-ink-2);color:var(--color-ink)}
      /* people now live in the room panel */
      .lobby-panel>.seats,body.room-lobby #share,#game .round-status,#game .roster-details,.wait-stage>.wait-foot{display:none}
      /* lobby stage: pick a game */
      body.room-lobby #game{display:grid;align-content:center;padding-bottom:0}
      .rules-sheet{inset:0;width:min(34rem,calc(100% - 2 * var(--space-md)));margin:auto;padding:var(--space-lg);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:22px}
      .lobby-panel .game-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-sm)}
      .lobby-panel .game-card[data-game-tone]{min-height:132px;padding:var(--space-md)}
      .lobby-panel .game-card[data-game-tone] strong{font-size:1.25rem}
      .lobby-panel .game-card[data-game-tone] p{font-size:var(--text-sm)}
      /* rounds: one stage, centred in the space */
      body.round-active #game{display:flex;flex-direction:column;justify-content:center;min-height:calc(100dvh - 9rem)}
      .prompt-card .prompt{font-size:clamp(2.25rem,3.4vw,3rem)}
      .play-panel .balance-options{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-md)}
      .play-panel .balance-option:not(.balance-answer-option){grid-template-columns:1fr;grid-template-rows:auto 1fr;align-content:start;min-height:210px;padding:var(--space-lg)}
      .play-panel .balance-option:not(.balance-answer-option)>b{grid-row:auto;justify-self:start;font-size:2.75rem}
      .play-panel .balance-option:not(.balance-answer-option) span{font-size:1.375rem;line-height:1.4}
      .prompt-card .balance-answer-options{grid-template-columns:repeat(2,minmax(0,1fr))}
      .prompt-card .balance-answer-option span{font-size:1.0625rem}
      #answer{min-height:150px;font-size:1.125rem}
      @media(hover:hover) and (pointer:fine){.balance-option:not(:disabled):hover{border-color:var(--color-ink-2)}}
      /* judging and reveal: the question board on top, what is happening below, bigger type */
      .wait-stage{min-height:calc(100dvh - 9rem);justify-content:center}
      .wait-main{gap:var(--space-md)}
      .vs-row{padding:var(--space-lg)}
      .vs-row.vs-a{padding-bottom:calc(var(--space-lg) + 22px)}
      .vs-row.vs-b{padding-top:calc(var(--space-lg) + 22px)}
      .vs-board.is-judging .vs-row.vs-a{padding-bottom:calc(var(--space-lg) + 38px)}
      .vs-board.is-judging .vs-row.vs-b{padding-top:calc(var(--space-lg) + 38px)}
      .vs-row b{font-size:2.75rem}
      .vs-row span{font-size:1.25rem}
      .topic-card{padding:var(--space-lg)}
      .topic-main{font-size:2rem}
      .judging h2{font-size:2.75rem}
      .wait-main>.reveal-stage h2{font-size:2.5rem}
      .wait-main>.reveal-stage .reveal-answer{font-size:1.3125rem}
      .reveal-score b{font-size:4.5rem}
      /* results: the winner's verdict card left, everyone else right; actions sit above, not docked */
      .results-screen .next-actions{position:static;transform:none;width:auto;padding:0;background:none}
      body.results-screen #game{padding-bottom:0}
      .results-screen .result-list{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);column-gap:var(--space-xl);align-items:start}
      .results-screen .result-list>.result{grid-column:2}
      .results-screen .result-list>.result.is-top{grid-column:1;grid-row:1 / span 12}
    }
  </style>
</head>
<body>
  <div class="noise"></div>
  <main class="app">
    <header class="brand">
      <div class="brand-lockup"><span>AI피셜</span></div>
    </header>

    <section id="landing">
      <div class="landing-shell">
        <div class="landing-intro">
          <p class="hero-kicker">친구끼리 바로 붙는 AI 게임</p>
          <h1 class="hero">오늘,<br><span>누가 이김?</span></h1>
          <p class="lead">각자 폰으로 답하면, AI가 한 줄 평과 함께 순위를 매겨요.</p>
        </div>
        <div class="landing-side">
          <div class="panel entry-panel" id="entryPanel" data-entry="choose">
            <div class="entry-choices">
              <button type="button" id="chooseCreate" class="button entry-choice">내 방 만들기</button>
              <button type="button" id="chooseJoin" class="button entry-choice entry-choice-join">초대 코드로 입장</button>
            </div>
            <div class="entry-form">
              <button type="button" id="entryBack" class="entry-back">← 처음으로</button>
              <label class="field-label" for="name">닉네임</label>
              <input id="name" maxlength="12" placeholder="예: 만두대장" autocomplete="nickname">
              <div class="consent-box" id="consentBox">
                <label class="entry-consent" for="baseConsent"><input id="baseConsent" type="checkbox" aria-required="true" aria-describedby="consentError"><span>만 19세 이상이며, 답변·사진의 Gemini 전송·판정에 동의해요.</span></label>
                <details class="consent-details" id="consentInfoLabel"><summary>전송·보관 안내</summary><p>닉네임·답변·게임 사진은 판정을 위해 Google Gemini로 전송됩니다. 앱 서버는 사진 공개 종료 후 삭제를 시도하지만 Gemini 사업자 보관은 별개일 수 있으며, 동의 철회는 이미 전송된 처리에 소급되지 않습니다. 현재 무료 API에서는 전송 데이터가 제품 개선에 사용될 수 있어요. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">자세히 보기</a></p></details>
                <p id="consentError" class="consent-error" role="alert" hidden>체크한 뒤 입장해주세요.</p>
              </div>
              <div class="entry-create-only"><button id="create" class="button">내 방 만들기</button></div>
              <div class="entry-join-only">
                <label class="field-label" for="joinCode">친구에게 받은 ${PROTOTYPE_ROOM_CODE_LENGTH}자리 코드</label>
                <div class="join-row">
                  <input id="joinCode" class="code-input" maxlength="${PROTOTYPE_ROOM_CODE_LENGTH}" inputmode="numeric" pattern="[0-9]*" placeholder="숫자 4자리" autocomplete="off" aria-label="숫자 4자리 초대 코드">
                  <button id="join" class="button violet">코드로 입장</button>
                </div>
              </div>
            </div>
          </div>
          <aside id="sampleRounds" class="sample-rounds" data-game-tone="BAL" aria-label="게임 결과 예시">
            <div class="sample-dots">${landingSampleDots}</div>
            ${landingSampleSlides}
          </aside>
        </div>
        <section id="gamePreview" class="game-preview" aria-label="현재 플레이 가능한 게임">
          <div class="game-preview-head"><h2 id="gamePreviewTitle" tabindex="-1">이런 게임을 해요</h2></div>
          <button type="button" class="game-preview-row" data-game-tone="ACT" data-rule-game="ACT" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>AI 연기대결</strong><span>${gameDescriptions.ACT}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="BAL" data-rule-game="BAL" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>지옥의 밸런스게임</strong><span>${gameDescriptions.BAL}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="COOK" data-rule-game="COOK" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>오늘은 내가 요리사</strong><span>${gameDescriptions.COOK}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="NAM" data-rule-game="NAM" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>이름 짓기</strong><span>${gameDescriptions.NAM}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="PIC" data-rule-game="PIC" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>그림 제목 짓기</strong><span>${gameDescriptions.PIC}</span></button>
          <button type="button" class="game-preview-row" data-game-tone="OBJ" data-rule-game="OBJ" aria-haspopup="dialog" aria-controls="rulesDialog"><strong>그거 찍어와</strong><span>${gameDescriptions.OBJ}</span></button>
        </section>
      </div>
    </section>

    <section id="room" class="hidden">
      <div class="room-head">
        <div class="room-code-wrap">
          <div><span class="micro-label">방 코드</span><span id="roomCode" class="room-code"></span></div>
          <span id="roundTag" class="round-tag" hidden></span>
          <button id="share" class="button ghost" aria-label="초대 링크 보내기">초대 링크 보내기</button>
        </div>
        <div class="room-actions"><span id="connection" class="connection"><i></i><span>연결 중</span></span><button id="leave" class="button ghost">나가기</button></div>
      </div>
      <div id="game" aria-live="polite"></div>
      <aside id="roomPanel" class="room-panel" aria-label="방 정보"></aside>
    </section>
  </main>
  <dialog id="rulesDialog" class="rules-sheet" data-game-tone="ACT" aria-labelledby="rulesTitle">
    <div class="rules-head"><h2 id="rulesTitle"></h2><button type="button" id="closeRules" class="button ghost" autofocus>닫기</button></div>
    <ol id="rulesSteps" class="rules-steps"></ol>
  </dialog>
  <div id="toast" class="toast" role="alert" aria-live="assertive"></div>

  <script>
    var el=function(id){return document.getElementById(id)};
    var esc=function(value){return String(value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
    var GAME_RULES=${JSON.stringify(gameRules)},lastRulesTrigger=null;
    function showGameRules(id,trigger){
      var rules=GAME_RULES[id];if(!rules)return;
      lastRulesTrigger=trigger;
      el('rulesDialog').dataset.gameTone=id;
      el('rulesTitle').textContent=rules.title;
      el('rulesSteps').innerHTML=rules.steps.map(function(step){return '<li>'+esc(step)+'</li>'}).join('');
      document.body.classList.add('rules-open');el('rulesDialog').showModal();
    }
    function bindGameRuleTriggers(){document.querySelectorAll('[data-rule-game]').forEach(function(button){button.onclick=function(){showGameRules(button.dataset.ruleGame,button)}})}
    bindGameRuleTriggers();
    function resetGameRules(){document.body.classList.remove('rules-open');if(lastRulesTrigger&&lastRulesTrigger.isConnected)lastRulesTrigger.focus({preventScroll:true})}
    function closeGameRules(){el('rulesDialog').close();resetGameRules()}
    el('closeRules').onclick=closeGameRules;
    el('rulesDialog').addEventListener('close',function(){if(!this.open)resetGameRules()});
    el('rulesDialog').addEventListener('cancel',function(event){event.preventDefault();closeGameRules()});
    // The close button is the sheet's only interactive control.
    el('rulesDialog').addEventListener('keydown',function(event){if(event.key==='Tab'){event.preventDefault();el('closeRules').focus()}});
    el('rulesDialog').onclick=function(event){if(event.target!==this)return;var rect=this.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeGameRules()};
    (function(){var box=el('sampleRounds');if(!box)return;var slides=box.querySelectorAll('.sample-round'),dots=box.querySelectorAll('[data-sample-dot]'),index=0,timer=null,paused=false,reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function show(next){index=(next+slides.length)%slides.length;slides.forEach(function(slide,i){var on=i===index;slide.classList.toggle('is-active',on);slide.setAttribute('aria-hidden',on?'false':'true');if(on)box.dataset.gameTone=slide.dataset.gameTone});dots.forEach(function(dot,i){dot.setAttribute('aria-pressed',i===index?'true':'false')})}
      function restart(){if(timer)clearInterval(timer);timer=reduce?null:setInterval(function(){if(!paused&&!document.hidden&&!el('landing').classList.contains('hidden'))show(index+1)},5000)}
      dots.forEach(function(dot,i){dot.onclick=function(){show(i);restart()}});
      box.addEventListener('mouseenter',function(){paused=true});box.addEventListener('mouseleave',function(){paused=false});box.addEventListener('focusin',function(){paused=true});box.addEventListener('focusout',function(){paused=false});
      restart()})();
    var PHOTO_EXPIRY_EARLY_MS=250,PHOTO_AUTO_CAPTURE_LEAD_MS=750,PHOTO_FETCH_RETRY_DELAY_MS=300,RESULT_REVEAL_MAX_STEP_MS=3000,WS_HEARTBEAT_INTERVAL_MS=15000,WS_HEARTBEAT_TIMEOUT_MS=40000,WS_RECONNECT_NOTICE_DELAY_MS=1800;
    var app={token:null,code:null,snapshot:null,serverClockOffsetMs:0,serverClockReady:false,bestClockRttMs:Infinity,socket:null,reconnectTimer:null,reconnectAttempt:0,connectionNoticeTimer:null,hasConnectedOnce:false,heartbeatTimer:null,lastPongAtMs:0,timer:null,busy:false,toastTimer:null,autoJudgeRound:null,autoCameraStartKey:null,autoCaptureKey:null,autoCaptureTimer:null,autoCaptureDiagnostics:{},captureDeadlineRenderedKey:null,answerDraftKey:null,answerDraft:'',photoBlob:null,photoPreviewUrl:null,photoCaptureInFlight:false,photoUploadInFlight:false,photoUploadUncertain:false,cameraStream:null,cameraVideo:null,actResultUrls:[],actPhotoExpiryTimer:null,audioContext:null,lastRenderedViewKey:null,resultRevealKey:null,resultRevealPollInFlight:false,resultRevealPollRetryAtMs:0};
    function loadInstallId(){
      var persistent=null,session=null;
      try{persistent=localStorage.getItem('aipicial-install')}catch(_){ }
      try{session=sessionStorage.getItem('aipicial-install')}catch(_){ }
      var value=persistent||session||crypto.randomUUID();
      try{localStorage.setItem('aipicial-install',value)}catch(_){ }
      try{sessionStorage.setItem('aipicial-install',value)}catch(_){ }
      return value;
    }
    var installId=loadInstallId();
    var answerGraphemeSegmenter=typeof Intl!=='undefined'&&typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
    function isAnswerGraphemeExtend(point){
      var code=point.codePointAt(0);
      return code===0x200c||code===0x20e3||code>=0x300&&code<=0x36f||code>=0x1ab0&&code<=0x1aff||code>=0x1dc0&&code<=0x1dff||code>=0x20d0&&code<=0x20ff||code>=0xfe00&&code<=0xfe0f||code>=0xfe20&&code<=0xfe2f||code>=0x1f3fb&&code<=0x1f3ff||code>=0xe0100&&code<=0xe01ef;
    }
    function fallbackAnswerGraphemes(value){
      var points=Array.from(String(value)),graphemes=[],joinNext=false,regionalRun=0;
      points.forEach(function(point){
        var code=point.codePointAt(0),regional=code>=0x1f1e6&&code<=0x1f1ff,extend=isAnswerGraphemeExtend(point);
        if(!graphemes.length)graphemes.push(point);
        else if(joinNext||code===0x200d||extend||regional&&regionalRun%2===1)graphemes[graphemes.length-1]+=point;
        else graphemes.push(point);
        if(code===0x200d)joinNext=true;else if(joinNext&&!extend)joinNext=false;
        if(regional)regionalRun+=1;else if(!extend&&code!==0x200d)regionalRun=0;
      });
      return graphemes;
    }
    function answerGraphemes(value){return answerGraphemeSegmenter?Array.from(answerGraphemeSegmenter.segment(String(value)),function(entry){return entry.segment}):fallbackAnswerGraphemes(value)}
    function trimAnswerGraphemes(value,maximum){return answerGraphemes(value).slice(0,maximum).join('')}
    var labels={PLAYTEST_CLOSED:'지금은 테스트 입장 시간이 아니에요.',RATE_LIMITED:'요청이 너무 많아요. 잠시 뒤 다시 시도해주세요.',AI_DISABLED:'AI 판정이 잠시 중단됐어요.',BODY_TIMEOUT:'전송 시간이 초과됐어요. 다시 촬영해주세요.',PAYLOAD_TOO_LARGE:'보낸 데이터가 너무 커요.',PLAYTEST_CONSENT_REQUIRED:'성인 확인과 Gemini 전송 동의가 모두 필요해요.',ROOM_NOT_FOUND:'방을 찾을 수 없어요. 코드를 다시 확인해주세요.',ROOM_FULL:'이 방은 이미 ${PROTOTYPE_MAX_PLAYERS}명으로 가득 찼어요.',ROOM_CLOSED:'이미 종료된 방이에요.',INVALID_DISPLAY_NAME:'닉네임은 1~12자로 입력해주세요.',MIN_PLAYERS:'이 게임을 시작할 인원이 부족해요.',INVALID_GAME:'지원하지 않는 게임이에요.',CARD_SKIP_UNAVAILABLE:'카드는 아무도 입력하기 전 방장이 판당 한 번만 넘길 수 있어요.',INVALID_CHOICE:'A 또는 B를 골라주세요.',INVALID_VOTE:'본인을 제외한 현재 후보 중 한 명을 골라주세요.',PHOTO_CONSENT_REQUIRED:'사진 처리 동의가 먼저 필요해요.',INVALID_PHOTO:'사진을 처리하지 못했어요. 다시 촬영해주세요.',PHOTO_RETRY_PENDING:'이전 사진을 안전하게 지우는 중이에요. 잠시 뒤 다시 촬영해주세요.',PHOTO_ATTEMPTS_EXHAUSTED:'이번 판의 사진 제출 기회를 모두 사용했어요.',INVALID_ANSWER:'답변 내용을 확인하고 다시 제출해주세요.',ALREADY_SUBMITTED:'이미 선택 또는 답변을 제출했어요.',DEADLINE_EXPIRED:'아쉽지만 입력 시간이 끝났어요.',WAITING_FOR_ANSWERS:'아직 입력을 기다리는 참가자가 있어요.',MIN_VALID_ANSWERS:'제출된 답변이 없어 이번 판을 판정할 수 없어요.',NOT_READY:'모든 참가자가 리듬게임 준비를 눌러야 시작할 수 있어요.',NOT_YOUR_TURN:'지금은 다른 사람 차례예요.',STALE_TURN:'이미 지나간 차례의 입력이에요.',NOT_HOST:'이 동작은 방장만 할 수 있어요.',INVALID_STATE:'지금 단계에서는 할 수 없는 동작이에요.',UNAUTHORIZED:'세션이 만료됐어요. 이름을 입력해 다시 들어가주세요.',REQUEST_FAILED:'서버 요청에 실패했어요.'};

    function observeHttpClock(snapshot,requestStartedAt,responseReceivedAt){
      snapshot=snapshot&&snapshot.snapshot&&snapshot.snapshot.prototype===true?snapshot.snapshot:snapshot;if(!snapshot||!Number.isFinite(snapshot.serverNowMs))return;
      var rtt=Math.max(0,responseReceivedAt-requestStartedAt);
      if(!app.serverClockReady||rtt<=app.bestClockRttMs){app.serverClockOffsetMs=snapshot.serverNowMs-(requestStartedAt+responseReceivedAt)/2;app.bestClockRttMs=rtt;app.serverClockReady=true}
    }
    function applySnapshot(snapshot){
      if(!snapshot||snapshot.prototype!==true)return false;
      if(app.snapshot&&snapshot.roomCode===app.snapshot.roomCode&&snapshot.serverSeq<app.snapshot.serverSeq)return false;
      var cardChanged=app.snapshot&&snapshot.roundId===app.snapshot.roundId&&(snapshot.prompt!==app.snapshot.prompt||snapshot.optionA!==app.snapshot.optionA||snapshot.optionB!==app.snapshot.optionB);
      if(!app.serverClockReady&&Number.isFinite(snapshot.serverNowMs)){app.serverClockOffsetMs=snapshot.serverNowMs-Date.now();app.serverClockReady=true}
      app.snapshot=snapshot;if(cardChanged)clearPhotoPreview();return true;
    }
    function serverNow(){return Date.now()+app.serverClockOffsetMs}
    function clearAnswerDraft(){app.answerDraftKey=null;app.answerDraft=''}
    function answerDraftKey(snapshot){return snapshot&&snapshot.state==='ANSWERING'?(snapshot.roomCode||app.code)+':'+snapshot.roundId+':'+snapshot.gameId:null}

    function toast(message){
      var box=el('toast');
      clearTimeout(app.toastTimer);
      box.textContent=labels[message]||message||'잠시 후 다시 시도해주세요.';
      box.classList.add('show');
      app.toastTimer=setTimeout(function(){box.classList.remove('show')},3200);
    }
    async function api(path,options){
      options=options||{};
      options.headers=Object.assign({'Content-Type':'application/json'},options.headers||{});
      if(app.token)options.headers.Authorization='Bearer '+app.token;
      var requestStartedAt=Date.now();
      var response=await fetch(path,options);
      var responseReceivedAt=Date.now();
      var data;try{data=await response.json()}catch(_){data={error:'REQUEST_FAILED'}}
      observeHttpClock(data,requestStartedAt,responseReceivedAt);
      if(!response.ok){if(data.error==='UNAUTHORIZED'&&app.token)expireSession();throw new Error(data.error||'REQUEST_FAILED')}
      return data;
    }
    function identity(){
      var name=el('name').value.trim();
      if(!name){toast('닉네임을 먼저 입력해주세요.');el('name').focus();return null}
      var consent=el('baseConsent');
      if(!consent.checked){toast('성인 확인과 Gemini 전송 동의가 필요해요.');el('consentBox').dataset.state='error';el('consentInfoLabel').hidden=true;el('consentError').hidden=false;consent.setAttribute('aria-invalid','true');consent.focus();return null}
      sessionStorage.setItem('aipicial-base-consent','accepted');
      sessionStorage.setItem('aipicial-name',name);
      return {displayName:name,installId:installId,ageConfirmed:true,aiConsentAccepted:true};
    }
    function persistSession(){if(app.token&&app.code)sessionStorage.setItem('aipicial-session',JSON.stringify({token:app.token,code:app.code}))}
    function inviteUrl(){var url=new URL(location.origin+location.pathname);url.searchParams.set('room',app.code);return url.toString()}
    function expireSession(prefillRoomCode){
      var previousCode=app.code;
      sessionStorage.removeItem('aipicial-session');clearAnswerDraft();clearPhotoPreview();clearActResultUrls();document.body.classList.remove('round-active');app.token=null;app.code=null;app.snapshot=null;app.busy=false;clearTimeout(app.reconnectTimer);clearConnectionNotice();app.hasConnectedOnce=false;stopHeartbeat();
      var socket=app.socket;app.socket=null;if(socket)socket.close();
      el('room').classList.add('hidden');el('landing').classList.remove('hidden');
      el('create').disabled=false;el('create').textContent='내 방 만들기';
      el('join').disabled=false;el('join').textContent='코드로 입장';
      el('leave').disabled=false;el('leave').textContent='나가기';
      el('joinCode').value=prefillRoomCode!==false&&previousCode?previousCode:'';setConnection('connecting');
    }
    var PHOTO_GAMES=['ACT','OBJ'];
    async function grantPhotoConsent(){
      for(var i=0;i<PHOTO_GAMES.length;i++){
        try{await api('/dev/api/rooms/'+app.code+'/photo-consent',{method:'POST',body:JSON.stringify({accepted:true,gameId:PHOTO_GAMES[i]})})}catch(_){}
      }
    }
    async function enter(data){
      app.token=data.token;app.code=data.roomCode;app.hasConnectedOnce=false;clearConnectionNotice();setConnection('connecting');applySnapshot(data.snapshot);
      persistSession();history.replaceState(null,'',inviteUrl());
      el('landing').classList.add('hidden');el('room').classList.remove('hidden');
      el('roomCode').textContent=app.code;render();connect();window.scrollTo(0,0);grantPhotoConsent();
    }
    async function createRoom(){
      var body=identity();if(!body||app.busy)return;
      app.busy=true;el('create').disabled=true;el('create').textContent='방 만드는 중…';
      try{await enter(await api('/dev/api/rooms',{method:'POST',body:JSON.stringify(body)}))}catch(e){toast(e.message);app.busy=false;el('create').disabled=false;el('create').textContent='내 방 만들기'}
    }
    async function createNextRoom(button){
      var player=me();if(!player||app.busy)return;
      if(sessionStorage.getItem('aipicial-base-consent')!=='accepted'){
        var accepted=window.confirm('만 19세 이상이며, 게임 입력과 사진 게임에서 찍은 사진이 판정을 위해 Google Gemini로 전송되는 데 동의할까요?');
        if(!accepted)return;sessionStorage.setItem('aipicial-base-consent','accepted');
      }
      app.busy=true;if(button){button.disabled=true;button.textContent='새 방 만드는 중…'}
      try{
        var previousCode=app.code;
        var data=await api('/dev/api/rooms',{method:'POST',body:JSON.stringify({displayName:player.displayName,installId:installId,ageConfirmed:true,aiConsentAccepted:true})});
        try{await api('/dev/api/rooms/'+previousCode+'/end',{method:'POST',body:'{}'})}catch(_){}
        var oldSocket=app.socket;app.socket=null;if(oldSocket)oldSocket.close();
        clearTimeout(app.reconnectTimer);await enter(data);
      }catch(e){app.busy=false;toast(labels[e.message]||e.message);render()}
    }
    async function leaveRoom(){
      if(!app.snapshot||app.busy||!window.confirm('이 방에서 나갈까요?'))return;
      app.busy=true;el('leave').disabled=true;el('leave').textContent='나가는 중…';
      try{
        await api('/dev/api/rooms/'+app.code+'/leave',{method:'POST',body:'{}',keepalive:true});
        expireSession(false);history.replaceState(null,'',location.pathname);toast('방에서 나왔어요. 새 방을 만들거나 코드로 입장하세요.');
      }catch(e){
        expireSession(false);history.replaceState(null,'',location.pathname);toast('방에서는 나왔어요. 서버 명단 반영이 잠시 늦을 수 있어요.');
      }
    }
    async function joinRoom(){
      var body=identity();if(!body||app.busy)return;
      var code=el('joinCode').value.trim().toUpperCase();
      if(code.length!==${PROTOTYPE_ROOM_CODE_LENGTH}){toast('${PROTOTYPE_ROOM_CODE_LENGTH}자리 방 코드를 입력해주세요.');el('joinCode').focus();return}
      app.busy=true;el('join').disabled=true;el('join').textContent='입장하는 중…';
      try{await enter(await api('/dev/api/rooms/'+encodeURIComponent(code)+'/join',{method:'POST',body:JSON.stringify(body)}))}catch(e){toast(e.message);app.busy=false;el('join').disabled=false;el('join').textContent='코드로 입장'}
    }
    function setConnection(status){
      var node=el('connection');if(!node)return;
      node.classList.toggle('live',status==='live');
      node.querySelector('span').textContent=status==='live'?'실시간 연결':status==='offline'?'오프라인':status==='reconnecting'?'재연결 중':'연결 중';
    }
    function clearConnectionNotice(){clearTimeout(app.connectionNoticeTimer);app.connectionNoticeTimer=null}
    function scheduleReconnectNotice(){
      clearConnectionNotice();if(!app.token)return;
      if(!navigator.onLine){setConnection('offline');return}
      app.connectionNoticeTimer=setTimeout(function(){
        app.connectionNoticeTimer=null;
        if(!app.token||(app.socket&&app.socket.readyState===WebSocket.OPEN))return;
        setConnection(app.hasConnectedOnce?'reconnecting':'connecting');
      },WS_RECONNECT_NOTICE_DELAY_MS);
    }
    function stopHeartbeat(){clearInterval(app.heartbeatTimer);app.heartbeatTimer=null}
    function startHeartbeat(socket){
      stopHeartbeat();app.lastPongAtMs=Date.now();
      app.heartbeatTimer=setInterval(function(){
        if(app.socket!==socket||socket.readyState!==WebSocket.OPEN){stopHeartbeat();return}
        if(document.visibilityState!=='visible'){app.lastPongAtMs=Date.now();return}
        if(Date.now()-app.lastPongAtMs>WS_HEARTBEAT_TIMEOUT_MS){socket.close(4000,'heartbeat timeout');return}
        try{socket.send('PING')}catch(_){socket.close(4000,'heartbeat timeout')}
      },WS_HEARTBEAT_INTERVAL_MS);
      try{socket.send('PING')}catch(_){}
    }
    function connect(){
      clearTimeout(app.reconnectTimer);if(!app.token)return;
      if(app.socket&&app.socket.readyState===WebSocket.OPEN){clearConnectionNotice();startHeartbeat(app.socket);setConnection('live');return}
      if(app.socket&&app.socket.readyState===WebSocket.CONNECTING)return;
      var scheme=location.protocol==='https:'?'wss:':'ws:';
      var socket=new WebSocket(scheme+'//'+location.host+'/dev/api/rooms/'+app.code+'/ws?token='+encodeURIComponent(app.token));
      app.socket=socket;if(app.hasConnectedOnce)scheduleReconnectNotice();else setConnection('connecting');
      socket.onopen=function(){if(app.socket===socket){app.reconnectAttempt=0;app.hasConnectedOnce=true;clearConnectionNotice();startHeartbeat(socket);setConnection('live')}};
      socket.onmessage=function(event){if(event.data==='PONG'){app.lastPongAtMs=Date.now();return}try{if(applySnapshot(JSON.parse(event.data)))render()}catch(_){}};
      socket.onclose=function(event){if(app.socket!==socket)return;stopHeartbeat();if(event.reason==='replaced'){expireSession();toast('다른 창에서 같은 세션으로 연결해 이 창의 연결을 종료했어요.');return}app.socket=null;scheduleReconnectNotice();var delay=Math.min(10000,800*Math.pow(2,app.reconnectAttempt++));app.reconnectTimer=setTimeout(async function(){if(!navigator.onLine)return;await poll();connect()},delay)};
      socket.onerror=function(){scheduleReconnectNotice()};
    }
    async function poll(){if(!app.token)return;try{if(applySnapshot(await api('/dev/api/rooms/'+app.code+'/snapshot')))render()}catch(e){if(e.message!=='UNAUTHORIZED')toast(e.message)}}
    function me(){return app.snapshot.participants.find(function(p){return p.participantId===app.snapshot.meParticipantId})}
    function participantName(id){var p=app.snapshot.participants.find(function(row){return row.participantId===id});return p?p.displayName:'참가자'}
    function initial(name){return Array.from(name.trim())[0]||'?'}
    function submittedCount(){return app.snapshot.participants.filter(function(p){return p.submitted}).length}
    function submissionObject(s){return s.gameId==='COOK'?'재료를':s.gameId==='NAM'?'이름을':s.gameId==='PIC'?'제목을':isPhotoGame(s)?'사진을':'답변을'}
    function submissionWait(s){return '다른 사람의 '+submissionObject(s)+' 기다리고 있어요.'}
    function lobbyNames(){var people=app.snapshot.participants.filter(function(p){return !p.left}),seats=people.map(function(p){return '<li class="lobby-name seat'+(p.connected?'':' is-away')+(p.isHost?' is-host':'')+'"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><b>'+esc(p.displayName)+'</b>'+(p.participantId===app.snapshot.meParticipantId?'<small class="me-tag">나</small>':'')+(p.isHost?'<small class="host-tag">방장</small>':'')+(p.connected?'':'<small>재접속 대기</small>')+'</li>'}).join('');for(var i=people.length;i<${PROTOTYPE_MAX_PLAYERS};i++)seats+='<li class="seat is-empty"><button type="button" class="seat-invite" data-invite aria-label="빈자리에 친구 초대하기">+</button></li>';return '<ul class="lobby-names seats" aria-label="참가자">'+seats+'</ul>'}
    function people(showScore){
      var visibleParticipants=app.snapshot.state==='LOBBY'
        ?app.snapshot.participants.filter(function(p){return !p.left})
        :app.snapshot.participants;
      return '<div class="people">'+visibleParticipants.map(function(p){
        var doneLabel=app.snapshot.state==='CHOOSING'?'선택 완료':app.snapshot.state==='VOTING'||app.snapshot.state==='RUNOFF'?'투표 완료':isPhotoGame(app.snapshot)?'촬영 완료':'제출 완료';
        var state=p.submitted?'<span class="person-state done"><i></i>'+doneLabel+'</span>':'<span class="person-state"><i></i>기다리는 중</span>';
        if(app.snapshot.state==='LOBBY')state='<span class="person-state"><i></i>입장 완료</span>';
        if(showScore)state='<span class="star-total">'+p.totalStars+'점</span>';
        if(app.snapshot.state!=='LOBBY'&&p.roundEligible===false)state='<span class="person-state"><i></i>다음 판 참가</span>';
        if(!p.connected)state='<span class="person-state"><i></i>재접속 대기</span>';
        if(p.left)state='<span class="person-state left"><i></i>나감</span>';
        return '<div class="person"><div class="person-main"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><span class="person-name"><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' <small style="display:inline">(나)</small>':'')+'</b><small>'+p.seatOrdinal+'번 참가자 '+(p.isHost?'<span class="host-tag">· 방장</span>':'')+'</small></span></div>'+state+'</div>';
      }).join('')+'</div>';
    }
    function roundStatus(label,done,total,completeLabel,pendingLabel){
      var complete=total>0&&done>=total,closed=pendingLabel==='접수 마감',next=closed?'접수된 사진으로 판정을 준비해요.':app.snapshot.state==='CHOOSING'?'모두 고르거나 시간이 끝나면 이유를 적어요.':'모두 제출하거나 시간이 끝나면 자동으로 판정해요.';
      var faces=(app.snapshot.participants||[]).filter(function(p){return !p.left&&p.roundEligible!==false}).map(function(p){return '<li class="'+(p.submitted?'done':'')+'">'+esc(initial(p.displayName))+'</li>'}).join('');return '<div class="round-status"><ol class="round-faces" aria-hidden="true">'+faces+'</ol><div class="round-status-top"><strong><span class="status-count">'+done+'/'+total+'</span><span class="status-label">'+label+' 완료</span></strong><span>'+(closed?pendingLabel:complete?completeLabel:'남은 '+Math.max(0,total-done)+'명')+'</span></div><div class="progress"><span style="width:'+(Math.max(0,Math.min(1,done/Math.max(1,total)))*100)+'%"></span></div><p class="round-next">'+next+'</p><details class="roster-details"><summary>참가자 현황</summary>'+people(false)+'</details></div>';
    }
    function scoreboard(){
      var rows=app.snapshot.standings||[];
      if(!rows.length||rows.every(function(p){return p.totalStars===0}))return '<p class="waiting-copy">아직 확정된 점수가 없어요.</p>';
      return '<div class="scoreboard">'+rows.map(function(p){return '<div class="score-row"><span class="score-rank">'+p.competitionRank+'위</span><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' (나)':'')+(p.left?' · 나감':'')+'</b><span class="star-total">'+p.totalStars+'점</span></div>'}).join('')+'</div>';
    }
    function finalStandings(s){
      var rows=s.standings||[],name=function(p){return esc(p.displayName)+(p.participantId===s.meParticipantId?' (나)':'')+(p.left?' · 나감':'')};
      if(!rows.length||rows.every(function(p){return p.totalStars===0}))return '<div class="scoreboard final-standings"><div class="final-empty"><div class="winner-name">최종 순위 없음</div><p class="winner-summary">아직 지급된 점수가 없어요.</p></div></div>';
      var champions=rows.filter(function(p){return p.competitionRank===1}),runnersUp=rows.filter(function(p){return p.competitionRank===2||p.competitionRank===3}),rest=rows.filter(function(p){return p.competitionRank>3}),next=rows.find(function(p){return p.competitionRank>1});
      var tied=function(p){return rows.filter(function(other){return other.competitionRank===p.competitionRank}).length>1};
      var row=function(p,rank){return '<div class="score-row">'+(rank?'<span class="score-rank">'+(tied(p)?'공동 ':'')+p.competitionRank+'위</span>':'')+'<b>'+name(p)+'</b><span class="star-total">'+p.totalStars+'점</span></div>'};
      var fx=sparkle('final:'+app.code+':'+s.roundNumber);return '<div class="scoreboard final-standings"><div class="final-champion'+fx.cls+'" style="'+fx.style+'"><div class="winner-index">#1</div><div class="winner-label">'+(champions.length>1?'최종 공동 1위':'최종 1위')+'</div>'+champions.map(function(p){return row(p,false)}).join('')+(champions.length===1&&next?'<p class="final-gap">'+next.competitionRank+'위와 '+(champions[0].totalStars-next.totalStars)+'점 차이</p>':'')+'</div>'+(runnersUp.length?'<div class="final-podium">'+runnersUp.map(function(p){return row(p,true)}).join('')+'</div>':'')+(rest.length?'<div class="final-rest">'+rest.map(function(p){return row(p,true)}).join('')+'</div>':'')+'</div>';
    }
    function isPhotoGame(s){return !!s&&(s.gameId==='ACT'||s.gameId==='OBJ')}
    function cameraMirrored(){return !app.snapshot||app.snapshot.gameId!=='OBJ'||app.cameraFacing==='user'}
    function syncCameraGame(s){var changed=app.cameraGame!==s.gameId||app.cameraRoom!==s.roomCode;if(changed||app.cameraRound!==s.roundId){stopCamera();app.cameraRound=s.roundId}if(changed){app.cameraGame=s.gameId;app.cameraRoom=s.roomCode;app.objCameraFacing='environment';app.cameraFacing=s.gameId==='OBJ'?'environment':'user'}}
    function cameraStreamLive(){return !!(app.cameraStream&&app.cameraStream.getVideoTracks().some(function(track){return track.readyState==='live'}))}
    function cameraPreviewCurrent(video){return !!(video&&video.isConnected&&video===app.cameraVideo&&video.srcObject===app.cameraStream&&cameraStreamLive())}
    function playCameraPreview(video,attempt){
      if(!cameraPreviewCurrent(video))return;video.muted=true;video.autoplay=true;video.playsInline=true;var playback=video.play();if(!playback||typeof playback.then!=='function'){scheduleActAutoCapture();return}playback.then(function(){if(!cameraPreviewCurrent(video))return;var resume=el('resumeCameraPreview');if(resume)resume.hidden=true;scheduleActAutoCapture()}).catch(function(){if(!cameraPreviewCurrent(video))return;if(attempt<2){setTimeout(function(){playCameraPreview(video,attempt+1)},120);return}var resume=el('resumeCameraPreview');if(resume)resume.hidden=false;reportActCaptureDiagnostic('PLAY_FAILED');toast('카메라 화면을 한 번 눌러 켜주세요.')})
    }
    function clearActAutoCaptureTimer(){if(app.autoCaptureTimer)clearTimeout(app.autoCaptureTimer);app.autoCaptureTimer=null}
    function reportActCaptureDiagnostic(event){var s=app.snapshot,key=s&&s.roundId+':'+event;if(!s||s.gameId!=='ACT'||app.autoCaptureDiagnostics[key])return;app.autoCaptureDiagnostics[key]=true;if(app.socket&&app.socket.readyState===WebSocket.OPEN)try{app.socket.send('ACT_CAPTURE_DIAG:'+event)}catch(_){}}
    function stopCamera(){if(app.cameraStartRequest){app.cameraStartRequest=null;app.busy=false}clearActAutoCaptureTimer();app.cameraVideo=null;if(app.cameraStream){app.cameraStream.getTracks().forEach(function(track){track.stop()});app.cameraStream=null}}
    function releaseCapturedPhoto(){stopCamera();app.photoBlob=null}
    function clearPhotoPreview(){stopCamera();if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoPreviewUrl=null;app.photoBlob=null}
    function clearActResultUrls(){if(app.actPhotoExpiryTimer)clearTimeout(app.actPhotoExpiryTimer);app.actPhotoExpiryTimer=null;app.actResultUrls.forEach(function(url){URL.revokeObjectURL(url)});app.actResultUrls=[]}
    function expireVisiblePhotos(){clearActResultUrls();document.querySelectorAll('img.act-photo,[data-room-photo]').forEach(function(node){var replacement=document.createElement('div');replacement.className='photo-placeholder';replacement.textContent='사진 공개 시간이 끝났어요.';node.replaceWith(replacement)})}
    function captureDeadlinePassed(){return !!(app.snapshot&&app.snapshot.state==='CAPTURING'&&Number.isFinite(app.snapshot.deadlineMs)&&serverNow()+PHOTO_EXPIRY_EARLY_MS>=app.snapshot.deadlineMs)}
    function photoCaptureContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!(current&&current.submitted)&&!captureDeadlinePassed()}
    function photoUploadDeadlinePassed(){var s=app.snapshot,deadline=s&&Number.isFinite(s.photoUploadDeadlineMs)?s.photoUploadDeadlineMs:s&&s.deadlineMs;return !!(s&&s.state==='CAPTURING'&&Number.isFinite(deadline)&&serverNow()+PHOTO_EXPIRY_EARLY_MS>=deadline)}
    function photoUploadContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!(current&&current.submitted)&&!photoUploadDeadlinePassed()}
    function photoRevealRemaining(expiresAt){return Number.isFinite(expiresAt)?Math.max(0,expiresAt-serverNow()-PHOTO_EXPIRY_EARLY_MS):0}
    function photoDelay(ms){return new Promise(function(resolve){setTimeout(resolve,ms)})}
    function canvasBlob(canvas,quality){return new Promise(function(resolve,reject){canvas.toBlob(function(blob){if(blob)resolve(blob);else reject(new Error('INVALID_PHOTO'))},'image/jpeg',quality)})}
    function cameraErrorMessage(error){if(error&&error.name==='NotAllowedError')return 'Chrome 주소창의 카메라 권한을 허용한 뒤 다시 눌러주세요.';if(error&&error.name==='NotFoundError')return '카메라를 찾지 못했어요.';if(error&&error.name==='NotReadableError')return '다른 앱이 카메라를 사용 중일 수 있어요. 다른 앱을 닫고 다시 시도해주세요.';return '카메라를 시작하지 못했어요.'}
    function cameraRequestContextActive(request){var s=app.snapshot;return !!s&&s.roomCode===request.roomCode&&s.gameId===request.gameId&&s.roundId===request.roundId&&s.meParticipantId===request.participantId&&app.token===request.token&&s.myPhotoConsentAccepted===true&&photoCaptureContextActive(request.roundId)}
    async function startCamera(button){
      var roundId=app.snapshot&&app.snapshot.roundId;if(!photoCaptureContextActive(roundId)){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}if(app.cameraStream&&!cameraStreamLive())stopCamera();if(app.cameraStartRequest||app.busy||cameraStreamLive()||app.snapshot.myPhotoConsentAccepted!==true)return;if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('이 브라우저에서는 카메라 촬영을 사용할 수 없어요.');return}
      var request={roomCode:app.snapshot.roomCode,gameId:app.snapshot.gameId,roundId:roundId,participantId:app.snapshot.meParticipantId,token:app.token};app.cameraStartRequest=request;
      app.busy=true;if(button){button.disabled=true;button.textContent='카메라 연결 중…'}
      try{var objectCamera=app.snapshot.gameId==='OBJ',requestedFacing=objectCamera?(app.objCameraFacing||'environment'):'user',constraints=objectCamera?{audio:false,video:{facingMode:{ideal:requestedFacing},width:{ideal:960},height:{ideal:1280}}}:{audio:false,video:{facingMode:{ideal:'user'},width:{ideal:960},height:{ideal:1280}}};var stream=await navigator.mediaDevices.getUserMedia(constraints);if(app.cameraStartRequest!==request){stream.getTracks().forEach(function(track){track.stop()});return}app.cameraStartRequest=null;app.busy=false;if(!cameraRequestContextActive(request)){stream.getTracks().forEach(function(track){track.stop()});if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}app.cameraStream=stream;var track=stream.getVideoTracks()[0],settings=track&&track.getSettings?track.getSettings():{};app.cameraFacing=settings.facingMode||requestedFacing;render()}catch(error){if(app.cameraStartRequest!==request)return;app.cameraStartRequest=null;app.busy=false;if(!cameraRequestContextActive(request))return;stopCamera();reportActCaptureDiagnostic('CAMERA_START_FAILED');toast(cameraErrorMessage(error));render()}
    }
    function releaseStaleCamera(){if(app.cameraStream&&!cameraStreamLive())stopCamera()}
    function retryActAutoCapture(key,roundId){if(app.autoCaptureTimer||photoUploadDeadlinePassed()){if(photoUploadDeadlinePassed())reportActCaptureDiagnostic('MISSED_DEADLINE');return}app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},100)}
    function attemptActAutoCapture(key,roundId){var s=app.snapshot,current=s&&me();if(!s||s.gameId!=='ACT'||s.state!=='CAPTURING'||s.roundId!==roundId||s.meRoundEligible!==true||current&&current.submitted||app.photoUploadUncertain||app.autoCaptureKey===key)return;if(photoUploadDeadlinePassed()){reportActCaptureDiagnostic('MISSED_DEADLINE');return}if(document.visibilityState!=='visible'){reportActCaptureDiagnostic('WAIT_HIDDEN');retryActAutoCapture(key,roundId);return}if(!cameraStreamLive()){reportActCaptureDiagnostic('WAIT_NO_STREAM');retryActAutoCapture(key,roundId);return}if(app.busy||app.photoCaptureInFlight||app.photoUploadInFlight){reportActCaptureDiagnostic('WAIT_BUSY');retryActAutoCapture(key,roundId);return}var video=el('cameraPreview')||app.cameraVideo;if(!video||video.videoWidth<1||video.videoHeight<1){reportActCaptureDiagnostic('WAIT_NO_FRAME');retryActAutoCapture(key,roundId);return}app.autoCaptureKey=key;reportActCaptureDiagnostic('STARTED');var countdownValue=el('captureCountdownValue');if(countdownValue)countdownValue.textContent='0';captureCameraPhoto(el('takePhoto'),true,video)}
    function scheduleActAutoCapture(){clearActAutoCaptureTimer();var s=app.snapshot,current=s&&me();if(!s||s.gameId!=='ACT'||s.state!=='CAPTURING'||!Number.isFinite(s.deadlineMs)||s.meRoundEligible!==true||current&&current.submitted||!cameraStreamLive()||app.photoUploadUncertain)return;var key=s.roundId+':'+s.deadlineMs,roundId=s.roundId,delay=Math.max(0,s.deadlineMs-serverNow()-PHOTO_AUTO_CAPTURE_LEAD_MS);reportActCaptureDiagnostic('SCHEDULED');app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},delay)}
    async function captureCameraPhoto(button,allowUploadGrace,videoOverride){
      var roundId=app.snapshot&&app.snapshot.roundId,initialContext=allowUploadGrace?photoUploadContextActive(roundId):photoCaptureContextActive(roundId);if(!initialContext){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}
      var video=videoOverride||el('cameraPreview')||app.cameraVideo;if(!video||!cameraStreamLive()||video.videoWidth<1||video.videoHeight<1){toast('카메라 화면을 준비 중이에요. 잠시 뒤 다시 눌러주세요.');return}
      if(app.busy)return;app.busy=true;app.photoCaptureInFlight=true;if(button){button.disabled=true;button.textContent='사진 만드는 중…'}
      try{var longest=Math.max(video.videoWidth,video.videoHeight),scale=Math.min(1,640/longest),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));var context=canvas.getContext('2d',{alpha:false});if(!context)throw new Error('INVALID_PHOTO');context.fillStyle='#000';context.fillRect(0,0,canvas.width,canvas.height);if(cameraMirrored()){context.translate(canvas.width,0);context.scale(-1,1)}context.drawImage(video,0,0,canvas.width,canvas.height);stopCamera();var blob=null,qualities=[.82,.72,.62,.52];for(var i=0;i<qualities.length;i++){blob=await canvasBlob(canvas,qualities[i]);if(!photoUploadContextActive(roundId)){app.busy=false;app.photoCaptureInFlight=false;clearPhotoPreview();reportActCaptureDiagnostic('BLOB_MISSED_DEADLINE');toast('DEADLINE_EXPIRED');render();return}if(blob.size<=512000)break}if(!blob||blob.size>512000)throw new Error('INVALID_PHOTO');if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoBlob=blob;app.photoPreviewUrl=URL.createObjectURL(blob);app.busy=false;app.photoCaptureInFlight=false;render();await uploadPhoto(button)}catch(_){app.busy=false;app.photoCaptureInFlight=false;reportActCaptureDiagnostic('CAPTURE_FAILED');toast('사진을 만들지 못했어요. 카메라로 다시 촬영해주세요.');render()}
    }
    async function uploadPhoto(button){
      if(photoUploadDeadlinePassed()){clearPhotoPreview();toast('DEADLINE_EXPIRED');render();return}if(app.busy||app.photoUploadUncertain||!app.photoBlob)return;app.busy=true;app.photoUploadInFlight=true;if(button){button.disabled=true;button.textContent='사진 전송 중…'}render();
      var controller=new AbortController(),uploadTimeout=setTimeout(function(){controller.abort('prototype-photo-upload-timeout')},7000);
      var responseReceived=false,validSnapshotReceived=false;
      try{
        var response=await fetch('/dev/api/rooms/'+app.code+'/photo',{method:'POST',headers:{Authorization:'Bearer '+app.token,'Content-Type':'image/jpeg','X-Photo-Bytes':String(app.photoBlob.size)},body:app.photoBlob,signal:controller.signal});
        responseReceived=true;var data;try{data=await response.json()}catch(_){data={error:'REQUEST_FAILED'}}if(!response.ok)throw new Error(data.error||'REQUEST_FAILED');if(!data||data.prototype!==true)throw new Error('REQUEST_FAILED');validSnapshotReceived=true;app.photoUploadInFlight=false;applySnapshot(data);releaseCapturedPhoto();render();
      }catch(e){app.photoUploadInFlight=false;app.busy=false;var uncertain=!responseReceived||responseReceived&&!validSnapshotReceived&&e.message==='REQUEST_FAILED';app.photoUploadUncertain=uncertain;clearPhotoPreview();toast(uncertain?'사진 업로드 결과가 불확실해 같은 사진은 다시 보내지 않습니다. 서버 상태를 확인합니다.':labels[e.message]||e.message);await poll();render()}finally{clearTimeout(uploadTimeout);app.photoUploadInFlight=false}
    }
    async function fetchVisiblePhoto(node,target,roundId,expiresAt,attempt){
      if(!node.isConnected||document.visibilityState==='hidden'||!app.snapshot||app.snapshot.roundId!==roundId||photoRevealRemaining(expiresAt)<=0)return;
      var response=null;try{response=await fetch('/dev/api/rooms/'+app.code+'/photos/'+encodeURIComponent(target),{headers:{Authorization:'Bearer '+app.token}})}catch(_){}
      if(!response||!response.ok){
        if(attempt<1&&photoRevealRemaining(expiresAt)>PHOTO_FETCH_RETRY_DELAY_MS+PHOTO_EXPIRY_EARLY_MS){node.textContent='사진을 다시 불러오는 중…';await photoDelay(PHOTO_FETCH_RETRY_DELAY_MS);return fetchVisiblePhoto(node,target,roundId,expiresAt,attempt+1)}
        if(node.isConnected&&photoRevealRemaining(expiresAt)>0)node.textContent='사진을 불러오지 못했어요. 화면을 다시 열어 확인해주세요.';return;
      }
      var blob;try{blob=await response.blob()}catch(_){if(attempt<1&&photoRevealRemaining(expiresAt)>PHOTO_FETCH_RETRY_DELAY_MS+PHOTO_EXPIRY_EARLY_MS){node.textContent='사진을 다시 불러오는 중…';await photoDelay(PHOTO_FETCH_RETRY_DELAY_MS);return fetchVisiblePhoto(node,target,roundId,expiresAt,attempt+1)}if(node.isConnected&&photoRevealRemaining(expiresAt)>0)node.textContent='사진을 불러오지 못했어요. 화면을 다시 열어 확인해주세요.';return}
      if(!node.isConnected||document.visibilityState==='hidden'||!app.snapshot||app.snapshot.roundId!==roundId||photoRevealRemaining(expiresAt)<=0)return;
      var url=URL.createObjectURL(blob);if(!node.isConnected||photoRevealRemaining(expiresAt)<=0){URL.revokeObjectURL(url);return}app.actResultUrls.push(url);var image=document.createElement('img');image.className='act-photo';image.alt='게임 제출 사진';image.src=url;node.replaceWith(image);
    }
    async function loadVisiblePhotos(){
      clearActResultUrls();if(!app.snapshot)return;var visible=isPhotoGame(app.snapshot)&&app.snapshot.state==='RESULTS'&&app.snapshot.resultRevealComplete===true;if(!visible)return;var roundId=app.snapshot.roundId,expiresAt=app.snapshot.photoRevealDeadlineMs,remaining=photoRevealRemaining(expiresAt);if(remaining<=0){expireVisiblePhotos();return}app.actPhotoExpiryTimer=setTimeout(expireVisiblePhotos,remaining);
      document.querySelectorAll('[data-room-photo]').forEach(async function(node){
        var target=node.getAttribute('data-room-photo');if(target)await fetchVisiblePhoto(node,target,roundId,expiresAt,0);
      });
    }
    function mockNote(){var s=app.snapshot,mode=s&&s.judgeMode;if(s&&(s.state==='LOBBY'||s.gameId==='RHY'))return '';if(s&&s.state!=='RESULTS'&&s.state!=='FINAL_RESULTS')return '';if(s&&s.roundOutcome==='VOID_AI_LIMIT_REACHED')return '<div class="mock-note"><b>AI 한도</b><span>오늘 판정 종료</span></div>';if(mode==='GEMINI_PENDING'||mode==='GEMINI_3_5_FLASH_LITE')return '';if(mode==='DETERMINISTIC_MOCK_FALLBACK')return '<div class="mock-note fallback"><b>대체 판정</b><span>Gemini 연결 실패</span></div>';return '<div class="mock-note"><b>모의 판정</b><span>AI가 평가한 결과가 아니에요.</span></div>'}
    function prepareRevealAudio(){try{var AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;if(!app.audioContext)app.audioContext=new AudioContext();if(app.audioContext.state==='suspended')app.audioContext.resume()}catch(_){}}
    function revealTone(finalTone){
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      prepareRevealAudio();var context=app.audioContext;if(context&&context.state==='running'){var oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;oscillator.type='square';oscillator.frequency.value=finalTone?880:520;gain.gain.setValueAtTime(finalTone?0.10:0.055,now);gain.gain.exponentialRampToValueAtTime(.0001,now+(finalTone?0.16:0.07));oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+(finalTone?0.17:0.08))}
      if(navigator.vibrate)navigator.vibrate(finalTone?[45,35,80]:24);
    }
    function objectVerdict(r){return r.submitted===false?'미제출':r.excluded===true?(r.resultReason==='JUDGE_FAILED'?'판정 실패':'안전 기준 제외'):r.duplicateCount>1?(r.objectKind||r.objectName||'같은 종류')+' — '+r.duplicateCount+'명 중복':r.passed===true?'통과':r.matchesCondition===true?'점수 없음':'조건 불일치'}
    function objectResultTone(r){return r.passed===true?'cook-pass':'cook-fail'}
    function objectDisplayName(r){var name=r.objectName||'사물 확인 없음',english=typeof r.englishName==='string'?r.englishName.trim():'';return english&&english!==name?name+' ('+english+')':name}
    var JUDGING_LINES={
      ACT:['표정을 한 장씩 뜯어보는 중','눈썹 각도까지 재는 중','누가 제일 뻔뻔한지 고르는 중'],
      OBJ:['물건 이름을 확인하는 중','조건과 하나씩 대조하는 중','같은 종류가 겹쳤는지 세는 중'],
      COOK:['재료를 냄비에 넣어보는 중','맛을 상상해 보는 중','탈락 사유를 고르는 중'],
      BAL:['두 지옥을 저울에 올리는 중','변론을 읽는 중','누가 더 설득했는지 재는 중'],
      NAM:['이름을 소리 내 읽어보는 중','성에 붙여보는 중','웃긴지 따져보는 중'],
      PIC:['그림을 다시 들여다보는 중','제목과 맞춰보는 중','웃긴지 따져보는 중']
    };
    function judgingElapsedMs(s){var key=(s.roundId||'ROUND')+':'+s.roundNumber;if(app.judgingKey!==key){app.judgingKey=key;app.judgingSince=Date.now()}return Math.max(0,Date.now()-app.judgingSince)}
    function judgingLine(s){var lines=JUDGING_LINES[s.gameId]||['채점하는 중'];return lines[Math.floor(judgingElapsedMs(s)/3000)%lines.length]}
    function judgingElapsedText(s){var seconds=Math.round(judgingElapsedMs(s)/1000);return seconds<12?seconds+'초째 채점 중':'조금 오래 걸리고 있어요 · '+seconds+'초째';}
    function gameTitle(id){return {ACT:'AI 연기대결',BAL:'지옥의 밸런스게임',COOK:'오늘은 내가 요리사',NAM:'이름 짓기',PIC:'그림 제목 짓기',OBJ:'그거 찍어와'}[id]||id}
    function gameDescription(id){return ${JSON.stringify(gameDescriptions)}[id]||''}
    function scoreSummary(total,label){return '<div class="balance-result-score"><span>총점</span><strong>'+total+'</strong><small>/100</small><em>'+label+'</em></div>'}
    function isNamingGame(s){return s.gameId==='NAM'||s.gameId==='PIC'}
    function namingPrompt(s){var prompt=s.prompt||'',match=s.gameId==='NAM'?prompt.match(/성은 ‘([^’]+)’[.]? */):null;return (match?'<div class="naming-surname">성은 ‘'+esc(match[1])+'’</div>':'')+'<p class="naming-instruction">'+esc(match?'성까지 붙여 웃긴 이름을 써 주세요.':s.gameId==='PIC'?'이 그림에 엉뚱한 제목을 붙여 주세요.':prompt)+'</p>'}
    function namingPicture(s){return s.gameId==='PIC'&&s.pictureUrl?'<div class="naming-picture-wrap"><img class="naming-picture" src="'+esc(s.pictureUrl)+'" alt="모두에게 주어진 공통 그림"><div class="naming-picture-error" role="status" hidden><p>공통 그림을 불러오지 못했어요. 다시 불러와 주세요.</p><button class="button dark" data-retry-picture>그림 다시 불러오기</button></div></div>':''}
    function bindNamingPictures(){document.querySelectorAll('.naming-picture-wrap').forEach(function(wrap){var picture=wrap.querySelector('.naming-picture'),error=wrap.querySelector('.naming-picture-error'),retry=wrap.querySelector('[data-retry-picture]');var failed=function(){picture.style.display='none';error.hidden=false;retry.disabled=false;retry.textContent='그림 다시 불러오기'};picture.onerror=failed;picture.onload=function(){picture.style.display='block';error.hidden=true;retry.disabled=false;retry.textContent='그림 다시 불러오기'};retry.onclick=function(){retry.disabled=true;retry.textContent='그림 불러오는 중…';var url=new URL(picture.src,window.location.href);url.searchParams.set('retry',String(Date.now()));picture.src=url.toString()};if(picture.complete&&picture.naturalWidth===0)failed()})}
    function resultRevealRows(s){
      if(Number.isFinite(s.resultRevealStepMs))return (s.results||[]).slice();
      if(s.gameId==='COOK'||s.gameId==='OBJ')return (s.results||[]).slice();
      return (s.results||[]).filter(function(row){return Number.isFinite(row.total)&&row.submitted!==false&&row.excluded!==true&&row.choiceSubmitted!==false}).slice().sort(function(a,b){return a.total-b.total||String(a.participantId).localeCompare(String(b.participantId))});
    }
    function resultRevealStepMs(s,rowCount){
      if(Number.isFinite(s.resultRevealStepMs))return s.resultRevealStepMs;
      void rowCount;return RESULT_REVEAL_MAX_STEP_MS;
    }
    function scoreTone(total){return !Number.isFinite(total)?'score-unrated':'score-graded '+(total<20?'score-very-low':total<40?'score-low':total<60?'score-mid':total<80?'score-high':'score-top')}
    function scoreStyle(total){if(!Number.isFinite(total))return '';var score=Math.max(0,Math.min(100,total)),start=Math.min(4,Math.floor(score/20))*20,end=start===80?100:start+19;return '--score-mix:'+(Math.max(0,Math.min(1,(score-start)/(end-start)))*100).toFixed(2)+'%'}
    function pollResultRevealIfDue(s){
      if(!Number.isFinite(s.resultRevealAtMs)||!Number.isFinite(s.resultRevealStepMs)||!Number.isFinite(s.resultRevealTotalCount)||s.resultRevealComplete===true)return;
      var visible=Math.min((s.results||[]).length,s.resultRevealTotalCount),due=s.resultRevealAtMs+visible*s.resultRevealStepMs,now=serverNow();if(now<due||now<app.resultRevealPollRetryAtMs||app.resultRevealPollInFlight)return;
      app.resultRevealPollInFlight=true;app.resultRevealPollRetryAtMs=now+250;poll().finally(function(){app.resultRevealPollInFlight=false});
    }
    function resultRevealState(s){
var authoritative=Number.isFinite(s.resultRevealStepMs)&&Number.isFinite(s.resultRevealTotalCount)&&typeof s.resultRevealComplete==='boolean';var eligible=s.state==='RESULTS'&&Number.isFinite(s.resultRevealAtMs)&&(authoritative||isPhotoGame(s)&&s.roundOutcome==='SCORED'||s.gameId==='BAL'&&['SCORED','BAL_A_WINS','BAL_B_WINS','BAL_TIE','BAL_UNANIMOUS'].includes(s.roundOutcome)||(s.gameId==='COOK'||isNamingGame(s))&&s.roundOutcome==='SCORED');
      if(!eligible)return {phase:'done',key:'done'};var now=serverNow(),remaining=s.resultRevealAtMs-now;if(remaining>0){var count=Math.max(1,Math.ceil(remaining/1000));return {phase:'countdown',count:count,key:'countdown:'+count}}
      var rows=resultRevealRows(s);if(authoritative){if(s.resultRevealComplete===true)return {phase:'done',key:'done'};if(rows.length>0)return {phase:'rank',row:rows[rows.length-1],index:rows.length-1,key:'rank:'+(rows.length-1)};return {phase:'countdown',count:1,key:'awaiting-first-row'}}var index=Math.floor((now-s.resultRevealAtMs)/resultRevealStepMs(s,rows.length));if(index<rows.length)return {phase:'rank',row:rows[Math.max(0,index)],index:index,key:'rank:'+index};return {phase:'done',key:'done'};
    }
    function sparkle(key){app.sparkles=app.sparkles||{};var now=Date.now(),started=app.sparkles[key];if(started===undefined){started=now;app.sparkles[key]=now}var elapsed=now-started;return elapsed>1600?{cls:'',style:''}:{cls:' sparkle',style:';--sparkle-offset:-'+elapsed+'ms'}}
    function roundContextMarkup(s,state){
      var judging=s.state==='JUDGING',orb=judging?'<div class="orb-seat"><div class="judge-orb" aria-hidden="true"></div></div>':'';
      if(s.gameId==='BAL'){var lit=state&&state.phase==='rank'&&state.row&&(state.row.side==='A'||state.row.side==='B')?state.row.side:'',side=function(key,text){return '<div class="vs-row vs-'+key.toLowerCase()+(lit&&lit!==key?' is-dim':'')+'"><b>'+key+'</b><span>'+esc(text||'')+'</span></div>'};return '<div class="vs-board'+(judging?' is-judging':'')+'" data-game-tone="BAL">'+side('A',s.optionA)+'<div class="vs-mark">'+(judging?orb:'<span aria-hidden="true">VS</span>')+'</div>'+side('B',s.optionB)+'</div>'}
      var prompt=String(s.prompt||''),label='',main=prompt,extra='',body;
      if(s.gameId==='COOK'){label='오늘의 음식';if(s.cookForbiddenIngredient)extra='<span class="topic-ban">금지 재료 '+esc(s.cookForbiddenIngredient)+'</span>'}else if(s.gameId==='ACT'){label='연기 주제';main='“'+prompt+'”'}else if(s.gameId==='OBJ')label='찾아올 것';else if(s.gameId==='NAM'){label='이름 짓기';main=prompt.split('.')[0]}
      if(s.gameId==='PIC')body=namingPicture(s)||'<strong class="topic-main">같은 그림에 엉뚱한 제목 붙이기</strong>';else body=(label?'<span class="topic-label">'+label+'</span>':'')+'<strong class="topic-main'+(main.length>18?' is-long':'')+'">'+esc(main)+'</strong>'+extra;
      return '<div class="topic-card'+(judging?' is-judging':'')+'" data-game-tone="'+esc(s.gameId)+'">'+body+orb+'</div>';
    }
    function roomPanelMarkup(s,state){
      var phase=s.state,people=(s.participants||[]).filter(function(p){return !p.left}),photo=isPhotoGame(s),label='',count='',marks={},order=null,i;
      var done=people.filter(function(p){return p.roundEligible!==false&&p.submitted}).length,total=people.filter(function(p){return p.roundEligible!==false}).length;
      var scoreMark=function(r){return s.gameId==='COOK'?(r.passed?'통과':'탈락'):s.gameId==='OBJ'?(r.passed?'통과':'0점'):Number.isFinite(r.total)?String(r.total):'—'};
      if(phase==='LOBBY'){label='모인 사람';count=people.length+' / ${PROTOTYPE_MAX_PLAYERS}'}
      else if(phase==='CHOOSING'||phase==='ANSWERING'||phase==='CAPTURING'||phase==='PREPARING'){label=phase==='CHOOSING'?'선택':photo?'촬영':'제출';count=done+' / '+total;people.forEach(function(p){marks[p.participantId]=p.submitted?['✓','is-done']:[phase==='CHOOSING'?'고르는 중':photo?'찍는 중':'쓰는 중','is-wait']})}
      else if(phase==='JUDGING'){label='채점 중';count=done+'명';people.forEach(function(p){if(p.submitted)marks[p.participantId]=['✓','is-done']})}
      else if(phase==='RESULTS'&&state&&state.phase!=='done'){var rows=resultRevealRows(s),shown=state.phase==='rank'?rows.slice(0,state.index+1):[],all=Number.isFinite(s.resultRevealTotalCount)?s.resultRevealTotalCount:rows.length;label='공개';count=shown.length+' / '+all;order=shown.map(function(r){return r.participantId});shown.forEach(function(r){marks[r.participantId]=[scoreMark(r),'is-score']});people.forEach(function(p){if(!marks[p.participantId]&&p.submitted)marks[p.participantId]=['???','is-wait']})}
      else if(phase==='RESULTS'){var res=(s.results||[]).slice().sort(function(a,b){return (Number.isFinite(a.competitionRank)?a.competitionRank:a.passed?1:2)-(Number.isFinite(b.competitionRank)?b.competitionRank:b.passed?1:2)});label='이번 판';order=res.map(function(r){return r.participantId});res.forEach(function(r){marks[r.participantId]=[scoreMark(r),'is-score']})}
      else if(phase==='FINAL_RESULTS'){var st=(s.standings||[]).slice().sort(function(a,b){return a.competitionRank-b.competitionRank});label='최종 점수';order=st.map(function(r){return r.participantId});st.forEach(function(r){marks[r.participantId]=[r.totalStars+'점','is-score']})}
      if(order){var rank=function(p){var k=order.indexOf(p.participantId);return k<0?order.length+p.seatOrdinal:k};people=people.slice().sort(function(a,b){return rank(a)-rank(b)})}
      var list=people.map(function(p){var m=p.roundEligible===false&&phase!=='LOBBY'?['다음 판','is-wait']:!p.connected?['재접속 대기','is-wait']:marks[p.participantId],tags=(p.participantId===s.meParticipantId?'<small>나</small>':'')+(p.isHost&&phase==='LOBBY'?'<small>방장</small>':'');return '<li class="'+(p.participantId===s.meParticipantId?'is-me':'')+'"><span class="avatar a'+(((p.seatOrdinal-1)%4)+1)+'">'+esc(initial(p.displayName))+'</span><b>'+esc(p.displayName)+'</b>'+tags+(m?'<em class="'+m[1]+'">'+esc(m[0])+'</em>':'')+'</li>'}).join('');
      if(phase==='LOBBY')for(i=people.length;i<Math.min(people.length+1,${PROTOTYPE_MAX_PLAYERS});i++)list+='<li class="is-empty"><button type="button" class="room-panel-add" data-panel-invite><span class="avatar">+</span><b>친구 부르기</b></button></li>';
      return '<div class="room-panel-head"><span>방 코드</span><strong class="room-panel-code">'+esc(app.code||s.roomCode||'')+'</strong></div><button type="button" class="button ghost room-panel-invite" data-panel-invite>초대 링크 보내기</button><div class="room-panel-status"><span>'+label+'</span><b>'+esc(count)+'</b></div><ul class="room-panel-people">'+list+'</ul>';
    }
    function waitChip(name,seat,mark,cls){return '<li class="wait-chip '+cls+'"><span class="avatar a'+((((seat||1)-1)%4)+1)+'">'+(name?esc(initial(name)):'?')+'</span><b>'+(name?esc(name):'???')+'</b>'+(mark?'<em>'+esc(mark)+'</em>':'')+'</li>'}
    function waitFooterMarkup(s,state){
      var people=(s.participants||[]).filter(function(p){return !p.left&&p.roundEligible!==false});
      if(!state){var done=people.filter(function(p){return p.submitted});return '<div class="wait-foot"><span>'+done.length+'명의 '+(isPhotoGame(s)?'사진':'답')+'을 채점하고 있어요</span><ul class="wait-people">'+people.map(function(p){return waitChip(p.displayName,p.seatOrdinal,p.submitted?'✓':'',p.submitted?'is-done':'is-waiting')}).join('')+'</ul></div>'}
      var rows=resultRevealRows(s),total=Number.isFinite(s.resultRevealTotalCount)?s.resultRevealTotalCount:rows.length,ranked=s.gameId!=='COOK'&&s.gameId!=='OBJ',chips='',i;
      if(state.phase==='countdown'){for(i=0;i<total;i++)chips+=waitChip('',i+1,'','is-hidden');return '<div class="wait-foot"><span>'+total+'명 '+(ranked?'중 누가 1위일까요':'판정을 하나씩 공개해요')+'</span><ul class="wait-people">'+chips+'</ul></div>'}
      var shown=rows.slice(0,state.index+1),seat=function(id){var p=(s.participants||[]).find(function(x){return x.participantId===id});return p?p.seatOrdinal:1};
      chips=shown.map(function(r){var mark=s.gameId==='COOK'?(r.passed?'통과':'탈락'):s.gameId==='OBJ'?(r.passed?'통과':'0점'):(Number.isFinite(r.total)?String(r.total):'—');return waitChip(r.displayName,seat(r.participantId),mark,'is-shown')}).join('');
      for(i=shown.length;i<total;i++)chips+=waitChip('',i+1,'','is-hidden');
      var dots='';for(i=0;i<total;i++)dots+='<i'+(i<shown.length?' class="on"':'')+'></i>';
      return '<div class="wait-foot"><span>공개 '+shown.length+' / '+total+'</span><div class="wait-dots">'+dots+'</div><ul class="wait-people">'+chips+'</ul></div>';
    }
    function resultRevealMarkup(state,s){
      if(state.phase==='countdown')return '<div class="reveal-stage" aria-live="polite"><div><span class="micro-label">AI피셜 결과 공개</span><div class="reveal-count">'+state.count+'</div></div></div>';
      var row=state.row,total=row.submitted===false||row.excluded===true||row.choiceSubmitted===false||String(s.roundOutcome||'').indexOf('VOID_')===0?null:row.total,content='',label='낮은 점수부터 한 명씩 공개',score='<b>'+row.total+'</b><small>/100</small>',tone=scoreTone(total);if(isNamingGame(s)){label=s.gameId==='PIC'?'한 명씩 엉뚱한 제목 공개':'한 명씩 엉뚱한 이름 공개';content=namingPicture(s)+'<div class="reveal-entry-content reveal-answer">'+(row.submitted===false?'답변 미제출':'“'+esc(row.answer)+'”')+'</div><div class="feedback">'+esc(row.feedback||'')+'</div>'}else if(s.gameId==='OBJ'){label='한 명씩 사물 판정 공개';content='<div class="reveal-entry-content reveal-answer">'+esc(objectDisplayName(row))+'</div><div class="feedback">'+esc(objectVerdict(row))+' · '+esc(row.feedback||'')+'</div>';score=(row.passed?'통과':'0점')+(s.requiredSubmissionCount===1?' · 1인 플레이':' · 누적 +'+row.stars+'점');tone=objectResultTone(row)}else if(s.gameId==='ACT')content='<div class="feedback">'+esc(row.feedback||'평가를 준비하지 못했어요.')+'</div>';else if(s.gameId==='BAL'&&row.argument)content='<div class="reveal-entry-content reveal-answer">“'+esc(row.argument)+'”</div>';else if(s.gameId==='COOK'){label='한 명씩 재료 판정 공개';content='<div class="reveal-entry-content reveal-answer">'+(row.submitted?'“'+esc(row.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(row.reason)+'</div>';score=row.forbiddenIngredientRejected===true?'금지 재료 탈락 · 0점':row.passed?'통과 · 누적 +'+row.stars+'점':'탈락 · 0점';tone=row.passed?'cook-pass':'cook-fail'}var fx=total!==null&&row.competitionRank===1&&s.gameId!=='COOK'&&s.gameId!=='OBJ'?sparkle('reveal:'+s.roundId+':'+row.participantId):{cls:'',style:''};return '<div class="reveal-stage '+tone+fx.cls+'" style="'+scoreStyle(total)+fx.style+'" aria-live="polite"><div><span class="micro-label">'+label+'</span><h2>'+esc(row.displayName)+'</h2>'+content+'<span class="reveal-score">'+score+'</span></div></div>';
    }
    function answerViewKey(s){var p=s.participants.find(function(p){return p.participantId===s.meParticipantId});return JSON.stringify([answerDraftKey(s),s.meRoundEligible,p&&p.submitted,p&&p.isHost,s.myChoice,s.prompt,s.pictureUrl,s.namingPictureUrl,s.optionA,s.optionB,s.cookForbiddenIngredient,s.judgeMode])}
    var answerRenderKey=null,viewportFrame=0;
    function updateAnswerViewport(){
      viewportFrame=0;var answer=el('answer'),composer=document.querySelector('.answer-composer'),slot=document.querySelector('.answer-composer-slot'),v=window.visualViewport;
      var open=!!(answer&&composer&&v&&composer.contains(document.activeElement)&&window.matchMedia('(pointer:coarse) and (max-width:40rem)').matches&&v.scale<1.05&&window.innerHeight-v.height>120);
      document.body.classList.toggle('keyboard-open',open);
      if(slot)slot.style.minHeight=open?composer.offsetHeight+'px':'';
      if(open){var top=Math.max(v.offsetTop,v.offsetTop+v.height-composer.offsetHeight),root=document.documentElement;root.style.setProperty('--composer-top',top+'px');root.style.setProperty('--question-top',v.offsetTop+'px');root.style.setProperty('--question-height',Math.max(0,top-v.offsetTop-8)+'px')}
    }
    function scheduleAnswerViewport(){if(!viewportFrame)viewportFrame=requestAnimationFrame(updateAnswerViewport)}
    if(window.visualViewport){window.visualViewport.addEventListener('resize',scheduleAnswerViewport);window.visualViewport.addEventListener('scroll',scheduleAnswerViewport)}
    window.addEventListener('resize',scheduleAnswerViewport);document.addEventListener('focusin',scheduleAnswerViewport);document.addEventListener('focusout',scheduleAnswerViewport);
    function prioritizeResultActions(s){
      if(s.state==='RESULTS')document.querySelectorAll('#game .result-list .result').forEach(function(row,i){var rank=row.querySelector('.rank');if(!rank||rank.textContent.trim()!=='1위'||row.classList.contains('score-unrated'))return;row.classList.add('is-top');if(!row.querySelector('.verdict-stamp'))row.insertAdjacentHTML('beforeend','<span class="verdict-stamp" aria-hidden="true">AI피셜 판정</span>');var fx=sparkle('list:'+s.roundId+':'+i);if(!fx.cls)return;row.classList.add('sparkle');row.setAttribute('style',(row.getAttribute('style')||'')+fx.style)});
      if(s.state==='RESULTS'){var lobbyButton=el('lobby'),actions=lobbyButton&&lobbyButton.closest('.result-actions'),list=actions&&actions.parentElement.querySelector('.result-list');if(actions&&window.matchMedia('(max-width:40rem)').matches)el('game').prepend(actions);else if(list)list.before(actions)}
      if(s.state==='FINAL_RESULTS'){var newRoom=el('newRoom'),finalActions=newRoom&&newRoom.closest('.next-actions'),board=document.querySelector('#game .scoreboard');if(finalActions&&window.matchMedia('(max-width:40rem)').matches)el('game').prepend(finalActions);else if(finalActions&&board)board.before(finalActions)}
    }
    function render(){
      var current=app.snapshot,existing=el('answer'),lobbyRoster=document.querySelector('.lobby-roster'),keepLobbyRosterOpen=lobbyRoster&&lobbyRoster.open;
      if(current&&current.state!=='LOBBY'&&el('rulesDialog').open)closeGameRules();
      if(current&&existing&&current.state==='ANSWERING'&&answerRenderKey===answerViewKey(current)){
        var status=document.querySelector('.round-status'),roster=status&&status.querySelector('details'),rosterOpen=roster&&roster.open;
        if(status){status.outerHTML=roundStatus('제출',submittedCount(),current.requiredSubmissionCount,'자동 판정','입력 중');if(rosterOpen)document.querySelector('.round-status details').open=true}
        if(!app.busy&&el('submit')){el('submit').disabled=false;el('submit').textContent=el('submit').dataset.idleText}
        updateTimer();scheduleAnswerViewport();return;
      }
      answerRenderKey=current?answerViewKey(current):null;
      document.body.classList.toggle('room-lobby',!!current&&current.state==='LOBBY');document.body.classList.remove('keyboard-open');
      document.body.classList.toggle('results-screen',!!current&&(current.state==='RESULTS'||current.state==='FINAL_RESULTS'));document.body.classList.toggle('capture-screen',!!current&&current.state==='CAPTURING');
      var s=app.snapshot;if(!s)return;syncCameraGame(s);var previousAnswer=el('answer'),restoreAnswerFocus=!!(previousAnswer&&document.activeElement===previousAnswer),restoreAnswerStart=previousAnswer&&previousAnswer.selectionStart,restoreAnswerEnd=previousAnswer&&previousAnswer.selectionEnd,nextAnswerDraftKey=answerDraftKey(s),nextAnswerParticipant=s.participants.find(function(p){return p.participantId===s.meParticipantId}),keepAnswerDraft=!!nextAnswerDraftKey&&!(nextAnswerParticipant&&nextAnswerParticipant.submitted);if(previousAnswer&&keepAnswerDraft){app.answerDraftKey=previousAnswer.getAttribute('data-draft-key');app.answerDraft=previousAnswer.value}if(!keepAnswerDraft)clearAnswerDraft();else if(app.answerDraftKey!==nextAnswerDraftKey){app.answerDraftKey=nextAnswerDraftKey;app.answerDraft=''}document.body.classList.toggle('round-active',s.state!=='LOBBY');document.body.dataset.activeGame=s.state==='LOBBY'||s.state==='FINAL_RESULTS'?'':s.gameId||'';var viewKey=(s.roundId||'ROOM')+':'+s.state,viewChanged=viewKey!==app.lastRenderedViewKey;app.lastRenderedViewKey=viewKey;var currentParticipant=me();if(s.state!=='CAPTURING'||currentParticipant&&currentParticipant.submitted){app.photoUploadUncertain=false;if(!app.photoUploadInFlight){if(s.state==='CAPTURING'||s.state==='JUDGING')releaseCapturedPhoto();else clearPhotoPreview()}}if(app.cameraStream&&s.state!=='CAPTURING')stopCamera();if(!app.photoUploadInFlight)app.busy=false;
      el('leave').disabled=false;el('leave').textContent='나가기';
      var mine=me();var host=mine&&mine.isHost;var html=s.state==='FINAL_RESULTS'?'':mockNote();
      var revealState=resultRevealState(s),roundTag=el('roundTag'),waitingScreen=s.state==='JUDGING'||(s.state==='RESULTS'&&revealState.phase!=='done');roundTag.hidden=!waitingScreen;roundTag.textContent=waitingScreen?s.roundNumber+'라운드 · '+gameTitle(s.gameId):'';el('roomPanel').innerHTML=roomPanelMarkup(s,revealState);if(s.state==='RESULTS'&&revealState.phase!=='done'){html+='<div class="wait-stage"><div class="wait-main">'+roundContextMarkup(s,revealState)+resultRevealMarkup(revealState,s)+'</div>'+waitFooterMarkup(s,revealState)+'</div>';el('game').innerHTML=html;bindActions();loadVisiblePhotos();updateTimer();clearInterval(app.timer);app.timer=setInterval(updateTimer,100);return}
      if(s.state==='LOBBY'){
        var activePlayers=s.participants.filter(function(p){return !p.left&&p.connected}),activeCount=activePlayers.length;var enough=activeCount>=s.minimumPlayers;
        var actCard='<span class="game-icon">ACT</span><span class="game-arrow">→</span><strong>AI 연기대결</strong><p>'+esc(gameDescription('ACT'))+'</p>';
        var objCard='<span class="game-icon">OBJ</span><span class="game-arrow">→</span><strong>그거 찍어와</strong><p>'+esc(gameDescription('OBJ'))+'</p>';
        var balCard='<span class="game-icon">BAL</span><span class="game-arrow">→</span><strong>지옥의 밸런스게임</strong><p>'+esc(gameDescription('BAL'))+'</p>';
        var cookCard='<span class="game-icon">COOK</span><span class="game-arrow">→</span><strong>오늘은 내가 요리사</strong><p>'+esc(gameDescription('COOK'))+'</p>';
        var namCard='<span class="game-icon">NAM</span><span class="game-arrow">→</span><strong>이름 짓기</strong><p>'+esc(gameDescription('NAM'))+'</p>';
        var picCard='<span class="game-icon">PIC</span><span class="game-arrow">→</span><strong>그림 제목 짓기</strong><p>'+esc(gameDescription('PIC'))+'</p>';
        var lobbyGuide=!host?'방장이 게임을 고르고 있어요. 시작 전 규칙을 확인해 보세요.':activeCount===1?'게임을 누르면 바로 시작해요. 혼자 해도 돼요.':enough?'게임을 누르면 바로 시작해요. 준비되면 골라주세요.':'최소 '+s.minimumPlayers+'명까지 '+(s.minimumPlayers-activeCount)+'명 남았어요.';
        html+='<div class="panel panel-glow lobby-panel"><div class="section-head"><div><span class="micro-label">대기실</span><h2>'+activeCount+'명이 모였어요</h2><p>'+lobbyGuide+'</p></div><span class="count-pill">'+activeCount+' / ${PROTOTYPE_MAX_PLAYERS}</span></div>'+lobbyNames()+'<details class="lobby-rules"><summary>게임 규칙 보기</summary><div class="lobby-rule-links">'+['ACT','BAL','COOK','NAM','PIC','OBJ'].map(function(id){return '<button type="button" class="button ghost" data-rule-game="'+id+'" aria-haspopup="dialog" aria-controls="rulesDialog">'+esc(gameTitle(id))+'</button>'}).join('')+'</div></details><div class="game-grid">';
        if(host)html+='<button class="game-card" data-game="ACT" data-game-tone="ACT" '+(enough?'':'disabled')+'>'+actCard+'</button><button class="game-card balance" data-game="BAL" data-game-tone="BAL" '+(enough?'':'disabled')+'>'+balCard+'</button><button class="game-card" data-game="COOK" data-game-tone="COOK" '+(enough?'':'disabled')+'>'+cookCard+'</button><button class="game-card" data-game="NAM" data-game-tone="NAM" '+(enough?'':'disabled')+'>'+namCard+'</button><button class="game-card" data-game="PIC" data-game-tone="PIC" '+(enough?'':'disabled')+'>'+picCard+'</button>';
        else html+='<div class="game-card" data-game-tone="ACT">'+actCard+'</div><div class="game-card balance" data-game-tone="BAL">'+balCard+'</div><div class="game-card" data-game-tone="COOK">'+cookCard+'</div><div class="game-card" data-game-tone="NAM">'+namCard+'</div><div class="game-card" data-game-tone="PIC">'+picCard+'</div>';
        html+=host?'<button class="game-card" data-game="OBJ" data-game-tone="OBJ" '+(enough?'':'disabled')+'>'+objCard+'</button>':'<div class="game-card" data-game-tone="OBJ">'+objCard+'</div>';
        html+='</div>'+(host?'<details class="scoreboard-details"><summary>방 관리</summary><div class="result-actions"><button id="newRoom" class="button dark">새 방 만들기</button><button id="endParty" class="button end">게임 끝내고 최종 순위 보기</button></div></details>':'')+'</div>';
      }
      if(s.state==='CHOOSING'){
        var roundEligible=s.meRoundEligible===true,chose=!!s.myChoice;var chosenA=s.myChoice==='A',chosenB=s.myChoice==='B';var choiceDone=submittedCount();
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('BAL')+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">더 나은 쪽은?</div></div>';
        html+='<div class="panel play-panel">';
        if(!roundEligible)html+='<div class="locked"><span class="locked-icon">—</span><h3>다음 판부터 참가해요</h3><p>진행 중 들어와 현재 라운드에는 참여하지 않아요. 다음 판부터 선택할 수 있어요.</p></div>';
        else{html+='<div class="balance-options"><button class="balance-option '+(chosenA?'selected':'')+'" data-side="A" '+(chose?'disabled':'')+'><b>A</b><span>'+esc(s.optionA)+'</span>'+(chosenA?'<small class="choice-state">내 선택 · 확정</small>':'')+'</button><button class="balance-option side-b '+(chosenB?'selected':'')+'" data-side="B" '+(chose?'disabled':'')+'><b>B</b><span>'+esc(s.optionB)+'</span>'+(chosenB?'<small class="choice-state">내 선택 · 확정</small>':'')+'</button></div>'}
        if(s.canSkipCard)html+='<div class="card-skip"><span>아무도 고르기 전 · 이번 판 1회</span><button id="skipCard" class="button ghost">다른 카드</button></div>';
        html+='<div class="capture-rule-strip"><b>진행 규칙</b><span>같은 쪽을 골라도 괜찮아요. 모두 고르거나 20초가 지나면 60초 변론을 시작해요. 선택은 변론이 끝날 때까지 공개하지 않아요.</span></div>';
        html+=roundStatus('선택',choiceDone,s.requiredSubmissionCount,'변론 준비','선택 중')+'</div>';
      }
      if(s.state==='PREPARING'){
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+esc(s.prompt)+'</div><div class="action-cue" style="margin-top:var(--space-lg);margin-bottom:0"><strong>'+(s.gameId==='OBJ'?'찍을 대상 찾기':'표정·포즈 준비')+'</strong><span>'+(s.gameId==='OBJ'?'다음 45초 촬영':'다음 20초 촬영')+'</span></div><div class="capture-rule-strip"><b>진행 규칙</b><span>'+(s.gameId==='OBJ'?'5초 동안 조건을 확인하세요. 45초 안에 사물을 찍고, 조건에 맞아도 같은 종류가 겹치면 모두 0점이에요.':'5초 동안 표정과 포즈를 정하세요. 촬영은 다음 화면에서 20초 동안 진행돼요.')+'</span></div></div>';
        if(s.canSkipCard)html+='<div class="card-skip"><span>준비 중 · 이번 판 1회</span><button id="skipCard" class="button ghost">다른 카드</button></div>';
        html+='<div class="panel"><div class="locked"><span class="locked-icon">5</span><h3>곧 촬영 시작</h3></div><details class="roster-details"><summary>참가자 현황</summary>'+people(false)+'</details></div>';
      }
      if(s.state==='CAPTURING'){
        var photoSubmitted=mine&&mine.submitted;var photoDone=submittedCount();var allPhotos=photoDone>=s.requiredSubmissionCount;var photoUploadPending=app.photoCaptureInFlight||app.photoUploadInFlight||app.photoUploadUncertain;
        var captureEligible=s.meRoundEligible===true,autoCaptureKey=s.roundId+':'+s.deadlineMs,autoCaptureGrace=s.gameId==='ACT'&&captureDeadlinePassed()&&!photoUploadDeadlinePassed()&&document.visibilityState==='visible'&&cameraStreamLive()&&captureEligible&&!photoSubmitted&&!app.photoUploadUncertain&&app.autoCaptureKey!==autoCaptureKey,captureClosed=captureDeadlinePassed()&&!autoCaptureGrace;
        var captureRules=s.gameId==='OBJ'?'<div class="capture-rule-strip"><b>촬영 범위</b><span>사물 하나를 직접 찍어요. 자동 촬영은 안 해요. 같은 종류는 색·모델이 달라도 중복 0점. 사람·개인정보는 담지 마세요.</span></div>':'<div class="capture-rule-strip"><b>게임 규칙</b><span>얼굴·손·상반신으로 연기해요. 실제 소품은 쓰지 않아요. 카메라를 켜두면 0초에 자동으로 찍혀요.</span></div>';
        html+='<div class="prompt-card capture-prompt"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span></div><div id="timer" class="timer">--</div></div>'+'<div class="prompt">'+esc(s.prompt)+'</div>'+'</div>';
        html+='<div class="panel play-panel">'+(captureEligible&&!photoSubmitted?captureRules+'<div id="captureCountdown" class="capture-countdown"><span>'+(s.gameId==='OBJ'||!cameraStreamLive()?'촬영 마감까지':'자동 촬영까지')+'</span><strong id="captureCountdownValue">--</strong><span>초</span></div>':'');
        if(!captureEligible){
          releaseCapturedPhoto();html+='<div class="locked"><span class="locked-icon">—</span><h3>다음 판부터 참가해요</h3><p>진행 중 들어와 현재 라운드 사진은 만들거나 볼 수 없어요. 다음 판부터 참여할 수 있어요.</p></div>';
        }else if((captureClosed||app.photoUploadUncertain)&&!photoSubmitted){
          if(!photoUploadPending)releaseCapturedPhoto();
          html+='<div class="locked"><span class="locked-icon">'+(photoUploadPending?'…':'×')+'</span><h3>'+(photoUploadPending?'사진 전송 확인 중…':'사진 제출 시간이 끝났어요')+'</h3><p>'+(photoUploadPending?'사진이 도착했는지 확인하고 있어요. 같은 사진은 다시 보내지 않아도 돼요.':'결과를 기다려주세요.')+'</p></div>';
        }else if(!s.myPhotoConsentAccepted){
          html+='<div class="photo-consent"><h3>사진 판정 동의</h3><p class="consent-lead">서버·Google Gemini로 보내고, '+'발표 뒤 같은 방에서 30초 함께 봅니다.'+'</p><details class="photo-details"><summary>전송·삭제 자세히</summary><p>'+(s.gameId==='OBJ'?'조건에 맞는 사물 한 개를 직접 찍어 보내세요. 사람이나 셀카는 답이 아니에요. 자동 촬영하지 않으며 45초 안에 전송을 마쳐야 해요. 다른 사람이나 타인의 물건은 촬영·전송·공개 동의를 먼저 받아주세요. 일반 화면·제품명·책 제목은 괜찮아요. 전화번호·주소·신분증·사적인 대화·번호판 등 개인정보는 담지 마세요.':'촬영 버튼을 누르면 즉시 전송돼요. 카메라를 켜두면 0초에 자동 촬영하고, 전송만 최대 3초 더 마무리해요.')+' 동의는 이 게임에서 방을 나갈 때까지 유지됩니다. 안전검사 실패·사진 확인 종료·판정 실패·나가기·로비 복귀 시 서버 원본 삭제를 시도합니다. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요. 개인별 점수 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요.</p></details><button id="photoConsent" class="button">동의하고 카메라 켜기</button></div>';
        }else if(app.photoUploadInFlight){
          html+='<div class="locked"><span class="locked-icon">…</span><h3>사진을 보내는 중이에요</h3><p>촬영한 한 장을 안전하게 접수하고 있어요.</p></div>';
        }else if(!photoSubmitted){
          html+='<div class="photo-picker">'+(cameraStreamLive()?'<div class="camera-stage"><video id="cameraPreview" class="camera-preview" autoplay playsinline muted></video><div class="camera-actions"><button id="takePhoto" class="button">찍고 바로 보내기</button>'+(s.gameId==='OBJ'?'<button id="objCameraToggle" class="button dark">전·후면 전환</button>':'')+'</div></div><button id="stopCamera" class="button dark">카메라 닫기</button><button id="resumeCameraPreview" class="button dark" hidden>카메라 화면 켜기</button>':'<div class="photo-placeholder">'+(s.gameId==='OBJ'?'조건에 맞는 사물 하나를 좁게 담으세요.':'전면 카메라로 얼굴·손·상반신을 연기하세요.')+'<br>촬영하면 미리보기 없이 바로 전송돼요.</div><button id="startCamera" class="button">카메라 열기</button>')+'</div>';
        }else html+='<div class="locked"><span class="locked-icon">✓</span><h3>사진 제출 완료</h3><p>'+(allPhotos?'곧 판정을 시작해요.':submissionWait(s))+'</p></div>';
        html+=roundStatus('촬영',photoDone,s.requiredSubmissionCount,captureClosed?'접수 마감':allPhotos?'자동 판정':'판정 준비',captureClosed?'접수 마감':'촬영 중');
        if(s.gameId==='OBJ')html+='<details class="photo-details"><summary>무엇을 찍으면 되나요?</summary><p>밝은 곳에서 조건에 맞는 사물 한 개를 찍으세요. 초성은 실제 사물 이름으로 확인하며 임의의 별명은 안 돼요. 같은 종류는 색이나 모델이 달라도 중복으로 모두 0점이에요.</p></details>';
        html+='</div>';
      }
      if(s.state==='ANSWERING'){
        var submitted=mine&&mine.submitted;var done=submittedCount();var allDone=done>=s.requiredSubmissionCount;var isBalance=s.gameId==='BAL',isCook=s.gameId==='COOK',isNaming=isNamingGame(s);
        if(isBalance){
          var answerChoice=function(side,text){var selected=s.myChoice===side;return '<div class="balance-option balance-answer-option '+(side==='B'?'side-b ':'')+(selected?'selected':'')+'"><div class="balance-answer-option-head"><b>'+side+'</b>'+(selected?'<em>내 선택</em>':'')+'</div><span>'+esc(text||'—')+'</span></div>'};
          html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('BAL')+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+(s.myChoice?'내 선택이 더 나은 이유는?':'먼저 A 또는 B를 골라주세요')+'</div><div class="balance-options balance-answer-options">'+answerChoice('A',s.optionA)+answerChoice('B',s.optionB)+'</div></div>';
        }else if(isCook)html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+gameTitle('COOK')+'</span></div><div id="timer" class="timer">--</div></div><span class="micro-label">오늘의 음식</span><div class="prompt">'+esc(s.prompt)+'</div>'+(s.cookForbiddenIngredient?'<div class="cook-forbidden" role="note"><span>금지 재료</span><strong>'+esc(s.cookForbiddenIngredient)+'</strong><small>다른 이름·부위도 포함 · 제출은 되지만 무조건 탈락</small></div>':'<div class="action-cue" style="margin-top:var(--space-lg);margin-bottom:0"><strong>재료 하나만 제출</strong><span>통과 또는 탈락</span></div>')+'<div class="capture-rule-strip"><b>진행 규칙</b><span>이 음식에 들어간다고 생각하는 재료를 딱 하나만 내세요. 중복 제출은 가능하고, 금지 재료가 있다면 결과에서 탈락해요.</span></div></div>';
        else if(isNaming)html+='<div class="prompt-card naming-prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span></div><div id="timer" class="timer">--</div></div>'+namingPrompt(s)+namingPicture(s)+'</div>';
        else html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · 이걸 살리네</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+esc(s.prompt)+'</div></div>';
        html+='<div class="panel play-panel'+(isNaming?' naming-play-panel':'')+'">';
        if(s.meRoundEligible!==true)html+='<div class="locked"><span class="locked-icon">—</span><h3>이번 판 입력이 끝났어요</h3><p>현재 판의 입력 대상이 아니거나 이미 입력이 마감됐어요. 다음 판부터 다시 참여할 수 있어요.</p></div>';
        else if(isBalance&&!s.myChoice)html+='<div class="balance-options"><button class="balance-option" data-side="A"><b>A</b><span>'+esc(s.optionA)+'</span></button><button class="balance-option side-b" data-side="B"><b>B</b><span>'+esc(s.optionB)+'</span></button></div><div class="capture-rule-strip"><b>중간 참가</b><span>선택 후 남은 시간 안에 의견을 제출하세요.</span></div>';
        else if(!submitted){var max=isBalance?${PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES}:isCook?${PROTOTYPE_COOK_ANSWER_MAX_GRAPHEMES}:s.gameId==='NAM'?${PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}:${PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES},draft=app.answerDraftKey===nextAnswerDraftKey?trimAnswerGraphemes(app.answerDraft,max):'';html+='<div class="answer-composer-slot"><div class="answer-composer"><div class="composer-head"><label class="field-label" for="answer">'+(isBalance?'내 선택을 지지할 한 문장':isCook?'재료 한 가지':isNaming?(s.gameId==='PIC'?'제목':'전체 이름'):'당신의 한 줄')+'</label><span id="answerTimer" class="composer-time"></span></div>'+(isBalance?'<p id="answerGuidance" class="answer-guidance">내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요.</p>':'')+'<div class="input-wrap"><textarea id="answer"'+(isBalance?' aria-describedby="answerGuidance"':'')+' data-max="'+max+'" data-draft-key="'+esc(nextAnswerDraftKey)+'" placeholder="'+(isBalance?'50자 이내':isCook?'예: 김치':isNaming?max+'자 이내':'엉뚱해도 좋아요. 딱 한 줄로 살려보세요.')+'"'+(viewChanged&&!window.matchMedia('(pointer:coarse)').matches?' autofocus':'')+'>'+esc(draft)+'</textarea><span id="counter" class="counter">'+answerGraphemes(draft).length+' / '+max+'</span></div><div class="answer-actions"><button id="submit" class="button">'+(isCook?'재료 제출':isNaming?(s.gameId==='PIC'?'제목 제출':'이름 제출'):'답변 제출')+'</button></div></div></div>'}
        else html+='<div class="locked"><span class="locked-icon">✓</span><h3>'+submissionObject(s).slice(0,-1)+' 제출 완료</h3>'+(app.mySubmitted&&app.mySubmitted.roundId===s.roundId&&app.mySubmitted.text?'<p class="locked-answer">내 답 · “'+esc(app.mySubmitted.text)+'”</p>':'')+'<p>'+(allDone?'곧 판정을 시작해요.':submissionWait(s))+'</p></div>';
        html+=roundStatus('제출',done,s.requiredSubmissionCount,'자동 판정','입력 중');
        if(!isBalance&&!isCook&&!isNaming&&host)html+='<div class="judge-zone"><p>'+(allDone?'모든 답변이 도착했어요.':'전원 제출 또는 제한시간 종료 후 판정할 수 있어요.')+'</p><button id="judge" class="button violet" '+(allDone?'':'disabled')+'>'+(allDone?'AI피셜 결과 공개':'답변을 기다리는 중')+'</button></div>';
        html+='</div>';
      }
      if(s.state==='JUDGING'){
        var judgingTitle='판정 중…';
        html+='<div class="wait-stage"><div class="wait-main">'+roundContextMarkup(s)+'<div class="panel judging"><span class="micro-label">'+s.roundNumber+'라운드 · '+esc(gameTitle(s.gameId))+'</span><h2>'+judgingTitle+'</h2>'
          +'<p class="judging-line" id="judgingLine">'+esc(judgingLine(s))+'</p>'
          +(isPhotoGame(s)&&app.photoPreviewUrl?'<img class="judging-photo" src="'+app.photoPreviewUrl+'" alt="내가 보낸 사진"><span class="judging-caption">내가 보낸 사진 · 나만 보여요</span>':'')
          +'<p class="judging-elapsed" id="judgingElapsed">'+esc(judgingElapsedText(s))+'</p><p class="judging-next">판정이 끝나면 결과가 자동으로 공개돼요.</p></div></div>'+waitFooterMarkup(s,null)+'</div>';
      }
      if(s.state==='RESULTS'){
        if(s.gameId==='SAL'||isNamingGame(s)){
          var namingResult=isNamingGame(s),namingVoid=namingResult&&s.roundOutcome!=='SCORED',namingSolo=namingResult&&s.requiredSubmissionCount===1,textWinners=s.results.filter(function(r){return r.competitionRank===1&&r.submitted!==false}),winner=textWinners[0];
          if(namingResult)html+='<div class="prompt-card"><span class="round-label">'+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span>'+namingPrompt(s)+namingPicture(s)+'</div>';
          if(!winner)html+='<div class="verdict"><h2>이번 판은 판정 없이 마쳐요</h2><p>'+(s.roundOutcome==='VOID_NAMING_AI_FAILURE'?'AI 판정을 끝내지 못했어요. 이번 판은 0점이며, 같은 게임 한 판 더로 다시 도전할 수 있어요.':'답변 또는 판정 조건을 채우지 못해 누적 점수는 그대로예요.')+'</p></div>';
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(namingSolo?(s.gameId==='PIC'?'내 그림 제목 결과':'내 이름 짓기 결과'):'AI피셜, 이번 순위')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false;return '<div class="result '+(missing||namingVoid?scoreTone(null)+' ':scoreTone(r.total)+' ')+(r.participantId===s.meParticipantId?'mine':'')+'" style="'+scoreStyle(missing||namingVoid?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+(missing||namingVoid||!Number.isFinite(r.competitionRank)?'':'<span class="rank">'+r.competitionRank+'위</span>')+'</div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+(missing||namingVoid?'<span class="result-stars">'+(missing?'미제출 · 0점':'판정 없음 · 0점')+'</span>':scoreSummary(r.total,namingSolo?'1인 플레이':'누적 +'+r.stars+'점'))+'</div><div class="answer">'+(missing?'답변 미제출':'“'+esc(r.answer)+'”')+'</div><div class="feedback">'+esc(r.feedback||'')+'</div></div>'}).join('')+'</div>';
        }else if(s.gameId==='OBJ'){
          var objSolo=s.requiredSubmissionCount===1,objScored=s.roundOutcome==='SCORED',objPassed=s.results.filter(function(r){return r.passed===true}).length;
          html+='<div class="verdict"><div class="verdict-icon">'+gameTitle('OBJ')+'</div><h2>'+(objScored?objPassed+'명 통과':'이번 판 판정 없음')+'</h2><p>조건 · '+esc(s.prompt||'')+'</p><p>조건에 맞고 겹치지 않으면 1점. 같은 종류는 모두 0점.</p></div><div class="panel">'+(s.photoRevealDeadlineMs&&s.meRoundEligible===true?'<div class="photo-expiry">사진 함께 보는 중 · <span id="photoExpiryCountdown">--</span> 뒤 공개 종료</div>':'')+(s.results.length?'<div class="result-list">'+s.results.map(function(r){return '<div class="result '+objectResultTone(r)+' '+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top"><div class="result-who"><b>'+esc(r.displayName)+'</b></div><span class="result-stars">'+(objSolo?'1인 플레이 · 누적 0점':'누적 +'+r.stars+'점')+'</span></div><div class="answer">'+esc(objectDisplayName(r))+'</div><div class="scoreline"><span class="chip">'+esc(objectVerdict(r))+'</span></div>'+(r.photoAvailable&&s.meRoundEligible===true?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+'<div class="feedback">'+esc(r.feedback||'')+'</div></div>'}).join('')+'</div>':'');
        }else if(s.gameId==='ACT'){
          var actSolo=s.requiredSubmissionCount===1,actWinners=s.results.filter(function(r){return r.submitted!==false&&!r.excluded&&r.competitionRank===1}),actWinner=actWinners[0],actPractice=actSolo&&s.roundOutcome==='SCORED'&&!!actWinner;
          if(actWinner)html+='<div class="results-hero '+scoreTone(actWinner.total)+'" style="'+scoreStyle(actWinner.total)+'"><div class="winner-index">'+(actPractice?'1인':'#1')+'</div><div class="winner-copy"><div class="winner-label">'+(actPractice?'1인 플레이 결과':actWinners.length>1?'공동 연기 1위':'오늘의 연기 1위')+'</div><div class="winner-name">'+esc(actWinners.map(function(r){return r.displayName}).join(' · '))+'</div><div class="winner-answer">주제 · “'+esc(s.prompt||'')+'”</div><span class="winner-score">점수 '+actWinner.total+'/100 · '+(actPractice?'누적 순위 미반영':'누적 +'+actWinner.stars+'점')+'</span></div></div>';
          else{var actVoidTitle=s.roundOutcome==='VOID_MIN_PHOTOS'?'사진 부족':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'사진 안전 판정 제외':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'오늘의 판정 한도에 도달했어요':'사진 판정 실패';var actVoidCopy=s.roundOutcome==='VOID_MIN_PHOTOS'?'제출된 사진이 없어 모두 0점으로 마칩니다.':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'제출 사진이 안전 기준에서 제외되어 이번 판은 0점이에요. 원본은 공개하지 않고 삭제합니다.':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'사진 문제가 아니라 오늘 허용된 AI 판정 횟수를 모두 사용했습니다. 원본은 공개하지 않고 삭제합니다.':'사진을 정상적으로 판정하지 못해 모두 0점이며 원본은 공개하지 않고 삭제합니다.';html+='<div class="verdict"><div class="verdict-icon">'+esc(gameTitle(s.gameId))+'</div><span class="micro-label">사진판 종료</span><h2>'+actVoidTitle+'</h2><p>'+actVoidCopy+'<br>이번 주제 · “'+esc(s.prompt||'')+'”</p></div>'}
          html+='<div class="panel">'+(s.photoRevealDeadlineMs&&s.meRoundEligible===true?'<div class="photo-expiry">사진 함께 보는 중 · <span id="photoExpiryCountdown">--</span> 뒤 공개 종료</div>':'')+(s.results.length?'<div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(actPractice?'내 연기 평가':actSolo?'1인 플레이 판정 없음':'AI피셜, 연기 순위')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false,safetyExcluded=r.resultReason==='SAFETY_EXCLUDED',judgeFailed=r.resultReason==='JUDGE_FAILED',excluded=r.excluded===true,winner=!missing&&!excluded&&r.competitionRank===1,excludedLabel=judgeFailed?'AI 판정 오류':'안전 기준 제외';return '<div class="result '+scoreTone(missing||excluded?null:r.total)+' '+(r.participantId===s.meParticipantId?'mine ':'')+(winner?'winner':'')+'" style="'+scoreStyle(missing||excluded?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+(missing||excluded?'':'<span class="rank">'+r.competitionRank+'위</span>')+'</div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+(missing||excluded?'<span class="result-stars">'+(missing?'미제출 · 0':excludedLabel)+'</span>':scoreSummary(r.total,actPractice?'1인 플레이':'누적 +'+r.stars+'점'))+'</div>'+(r.photoAvailable&&s.meRoundEligible===true?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+(missing?'<div class="answer">사진 미제출</div><div class="feedback">제출된 사진이 없어 점수를 만들지 않았어요.</div>':judgeFailed?'<div class="answer">AI 판정을 끝내지 못했어요.</div><div class="feedback">사진은 바로 삭제하고 이번 판만 0점 처리했어요.</div>':safetyExcluded?'<div class="answer">안전 기준상 이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':excluded?'<div class="answer">이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':'<div class="feedback">'+esc(r.feedback)+'</div>')+'</div>'}).join('')+'</div>':'');
        }else if(s.gameId==='COOK'){
          var cookSolo=s.requiredSubmissionCount===1,cookPassed=s.results.filter(function(r){return r.passed===true});
          html+='<div class="verdict"><div class="verdict-icon">'+gameTitle('COOK')+'</div><span class="micro-label">재료 판정 완료</span><h2>'+cookPassed.length+'명 통과 · '+(s.results.length-cookPassed.length)+'명 탈락</h2><p>오늘의 음식 · “'+esc(s.prompt||'')+'”</p></div>';
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>요리사의 재료 판정</h2></div></div><div class="result-list">'+s.results.map(function(r){var status=r.submitted?r.forbiddenIngredientRejected===true?'금지 재료 탈락 · 0점':r.passed?'통과 · '+(cookSolo?'1인 플레이':'누적 +'+r.stars+'점'):'탈락 · 0점':'미제출 · 0점';return '<div class="result '+(r.passed?'cook-pass ':'cook-fail ')+(r.participantId===s.meParticipantId?'mine ':'')+(r.passed?'winner':'')+'"><div class="result-top"><div class="result-who"><span class="rank">'+(r.passed?'✓':'×')+'</span><b>'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div><span class="result-stars">'+status+'</span></div><div class="answer">'+(r.submitted?'“'+esc(r.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(r.reason)+'</div></div>'}).join('')+'</div>';
        }else{
          var balancePractice=!!s.balanceIsPractice,completedBalancePractice=balancePractice&&s.roundOutcome==='SCORED';
          var outcomeTitle=completedBalancePractice?'1인 플레이 결과':s.roundOutcome==='VOID_MIN_CHOICES'?'선택 부족':s.roundOutcome==='VOID_MIN_ARGUMENTS'?'답변 부족':'';
          var outcomeText=s.roundOutcome==='VOID_MIN_CHOICES'?'선택이 부족해 이번 판은 모두 0점이에요.':s.roundOutcome==='VOID_MIN_ARGUMENTS'?'답변이 부족해 이번 판은 모두 0점이에요.':'';
          var balanceOption=function(side,text){return '<div class="balance-verdict-option '+(side==='B'?'side-b':'')+'"><b>'+side+' 선택</b><span>'+esc(text||'—')+'</span></div>'};
          html+='<div class="verdict balance-card-summary">'+(outcomeTitle?'<h2>'+outcomeTitle+'</h2>':'<span class="micro-label">이번 카드</span>')+(outcomeText?'<p>'+outcomeText+'</p>':'')+'<div class="balance-verdict-options">'+balanceOption('A',s.optionA)+balanceOption('B',s.optionB)+'</div></div>';
          var balanceResults=s.results.slice().sort(function(left,right){var submittedDifference=Number(right.choiceSubmitted!==false&&right.submitted!==false)-Number(left.choiceSubmitted!==false&&left.submitted!==false);return submittedDifference||right.total-left.total});
          var balanceResultCards=balanceResults.map(function(r){
            var choiceMissing=r.choiceSubmitted===false,argumentMissing=r.submitted===false;
            var sideLabel=choiceMissing?'선택 없음':r.side+' 선택';
            var opinionRank=!choiceMissing&&!argumentMissing&&Number.isFinite(r.competitionRank)?'<span class="rank">'+r.competitionRank+'위</span>':'';
            var scoreLabel=choiceMissing?'선택 미제출 · 0':argumentMissing?'변론 미제출 · 0':balancePractice?'1인 플레이':'누적 +'+r.stars+'점';
            var scoreCell=choiceMissing||argumentMissing?'<span class="result-stars">'+scoreLabel+'</span>':scoreSummary(r.total,scoreLabel);
            var resultBody=choiceMissing?'<div class="answer">선택 미제출</div>':argumentMissing?'<div class="answer">변론 미제출</div>':'<div class="answer">“'+esc(r.argument)+'”</div>';
            return '<div class="result '+scoreTone(choiceMissing||argumentMissing?null:r.total)+' '+(r.participantId===s.meParticipantId?'mine':'')+'" style="'+scoreStyle(choiceMissing||argumentMissing?null:r.total)+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+opinionRank+'<span class="side-chip '+(r.side==='B'?'side-b':'')+'">'+sideLabel+'</span></div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+scoreCell+'</div>'+resultBody+'<div class="feedback">'+esc(r.feedback)+'</div></div>';
          }).join('');
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(completedBalancePractice?'내 의견 평가':'개인 의견 순위')+'</h2></div></div>'+(balanceResults.length?'<div class="result-list">'+balanceResultCards+'</div>':'<p class="waiting-copy">공개할 답변이 없어요.</p>');
        }
        if(host)html+='<div class="result-actions next-actions">'+(isPhotoGame(s)||s.gameId==='BAL'||s.gameId==='COOK'||isNamingGame(s)?'<button class="button" data-game="'+s.gameId+'">같은 게임 한 판 더</button>':'')+'<button id="lobby" class="button dark">다른 게임 고르기</button></div><details class="scoreboard-details"><summary>방 관리</summary><div class="result-actions"><button id="newRoom" class="button dark">새 방 만들기</button><button id="endParty" class="button end">게임 끝내고 최종 순위 보기</button></div></details>';
        else html+='<p class="waiting-copy">방장이 다음 게임을 준비하고 있어요.</p>';
        var compactNamingSolo=isNamingGame(s)&&s.requiredSubmissionCount===1;
        if(compactNamingSolo)html+='<p class="waiting-copy">1인 플레이는 누적 순위에 반영되지 않아요.</p>';
        html+='</div>'+(compactNamingSolo?'':(s.gameId==='BAL'&&s.balanceIsPractice)||(s.gameId==='ACT'&&actSolo)||(s.gameId==='OBJ'&&objSolo)||(s.gameId==='COOK'&&s.requiredSubmissionCount===1)?'<div class="panel soft"><div class="action-cue" style="margin:0"><strong>1인 플레이</strong><span>누적 순위 미반영</span></div></div>':'<div class="panel soft"><details class="scoreboard-details"><summary>누적 순위 보기</summary>'+scoreboard()+'</details></div>');
      }
      if(s.state==='FINAL_RESULTS'){
        html+='<div class="final-head"><span class="micro-label">게임 종료'+(s.roundNumber>0?' · '+s.roundNumber+'판':'')+'</span><h2>최종 순위</h2></div>'+finalStandings(s)+'<div class="result-actions next-actions"><button id="newRoom" class="button">새 방 만들기</button></div>';
      }
      el('game').innerHTML=html;prioritizeResultActions(s);if(keepLobbyRosterOpen&&document.querySelector('.lobby-roster'))document.querySelector('.lobby-roster').open=true;if(viewChanged)window.scrollTo(0,0);bindActions();releaseStaleCamera();if(restoreAnswerFocus){var restoredAnswer=el('answer');if(restoredAnswer&&restoredAnswer.getAttribute('data-draft-key')===app.answerDraftKey){restoredAnswer.focus({preventScroll:true});if(Number.isInteger(restoreAnswerStart)&&Number.isInteger(restoreAnswerEnd))restoredAnswer.setSelectionRange(Math.min(restoreAnswerStart,restoredAnswer.value.length),Math.min(restoreAnswerEnd,restoredAnswer.value.length))}}loadVisiblePhotos();updateTimer();scheduleAnswerViewport();clearInterval(app.timer);app.timer=setInterval(updateTimer,250);
    }
    function bindActions(){
      bindGameRuleTriggers();
      bindNamingPictures();
      var submit=el('submit'),judge=el('judge'),answer=el('answer'),skipCard=el('skipCard'),lobby=el('lobby'),endParty=el('endParty'),newRoom=el('newRoom'),photoConsent=el('photoConsent'),cameraPreview=el('cameraPreview'),resumeCameraPreviewButton=el('resumeCameraPreview'),startCameraButton=el('startCamera'),takePhoto=el('takePhoto'),stopCameraButton=el('stopCamera');
      document.querySelectorAll('[data-invite]').forEach(function(button){button.onclick=function(){el('share').click()}});
      document.querySelectorAll('[data-game]').forEach(function(button){button.onclick=function(){clearPhotoPreview();action('start',{gameId:button.getAttribute('data-game')},button,'게임 여는 중…')}});
      document.querySelectorAll('[data-side]').forEach(function(button){button.onclick=function(){action('choice',{side:button.getAttribute('data-side')},button,'선택 잠그는 중…')}});
      if(submit){submit.dataset.idleText=submit.textContent;submit.onclick=function(){if(answer._composing)return;answer.oninput();action('answer',{answer:answer.value},submit,'답변 잠그는 중…')}};
      if(skipCard)skipCard.onclick=function(){action('skip-card',null,skipCard,'카드 바꾸는 중…')};
      if(judge)judge.onclick=function(){prepareRevealAudio();action('judge',null,judge,'순위 계산 중…')};
      if(lobby)lobby.onclick=function(){action('lobby',null,lobby,'게임 목록 여는 중…')};
      if(endParty)endParty.onclick=function(){if(window.confirm('지금 게임을 끝내고 최종 순위를 확정할까요?'))action('end',null,endParty,'최종 순위 확정 중…')};
      if(newRoom)newRoom.onclick=function(){if(window.confirm('현재 방을 닫고 새 방을 만들까요? 친구들은 새 코드로 다시 들어와야 해요.'))createNextRoom(newRoom)};
      if(photoConsent)photoConsent.onclick=async function(){var accepted=await action('photo-consent',{accepted:true},photoConsent,'동의 저장 중…');if(accepted&&accepted.state==='CAPTURING'&&accepted.myPhotoConsentAccepted===true&&!app.cameraStream)await startCamera(el('startCamera'))};
      if(cameraPreview&&cameraStreamLive()){app.cameraVideo=cameraPreview;cameraPreview.srcObject=app.cameraStream;cameraPreview.style.transform=cameraMirrored()?'scaleX(-1)':'none';playCameraPreview(cameraPreview,0)}
      if(resumeCameraPreviewButton)resumeCameraPreviewButton.onclick=function(){resumeCameraPreviewButton.hidden=true;playCameraPreview(cameraPreview,0)};
      if(startCameraButton)startCameraButton.onclick=function(){startCamera(startCameraButton)};
      var objCameraToggle=el('objCameraToggle');if(objCameraToggle)objCameraToggle.onclick=function(){if(app.snapshot.gameId!=='OBJ'||app.busy||captureDeadlinePassed())return;app.objCameraFacing=app.cameraFacing==='user'?'environment':'user';stopCamera();startCamera(objCameraToggle)};
      if(takePhoto)takePhoto.onclick=function(){captureCameraPhoto(takePhoto)};
      if(stopCameraButton)stopCameraButton.onclick=function(){stopCamera();render()};
      if(answer){answer.addEventListener('compositionstart',function(){answer._composing=true});answer.addEventListener('compositionend',function(){answer._composing=false;answer.oninput()});answer.oninput=function(event){var maximum=Number(answer.getAttribute('data-max')),selectionStart=answer.selectionStart,selectionEnd=answer.selectionEnd,trimmed=trimAnswerGraphemes(answer.value,maximum);if(!answer._composing&&!(event&&event.isComposing)&&trimmed!==answer.value){answer.value=trimmed;if(Number.isInteger(selectionStart)&&Number.isInteger(selectionEnd))answer.setSelectionRange(Math.min(selectionStart,trimmed.length),Math.min(selectionEnd,trimmed.length))}app.answerDraftKey=answer.getAttribute('data-draft-key');app.answerDraft=answer.value;el('counter').textContent=answerGraphemes(answer.value).length+' / '+maximum};answer.onkeydown=function(event){if(answer._composing||event.isComposing||event.keyCode===229)return;if(event.key==='Enter'&&(event.metaKey||event.ctrlKey||(!event.shiftKey&&window.matchMedia('(hover:hover) and (pointer:fine)').matches))){event.preventDefault();submit.click()}}}
    }
    async function action(name,body,button,busyText){
      prepareRevealAudio();if(app.busy)return;app.busy=true;if(button){button.disabled=true;button.textContent=busyText;if(name==='start'){button.dataset.state='loading';button.setAttribute('aria-busy','true')}}
      try{var snapshot=await api('/dev/api/rooms/'+app.code+'/'+name,{method:'POST',body:JSON.stringify(body||{})});if(name==='answer'){clearAnswerDraft();app.mySubmitted={roundId:snapshot&&snapshot.roundId,text:String(body&&body.answer||'')}}applySnapshot(snapshot);render();return snapshot}catch(e){app.busy=false;if(name==='judge'&&e.message==='INVALID_STATE'){await poll();return null}toast(e.message);render();return null}
    }
    function updateTimer(){
      if(app.snapshot&&app.snapshot.state==='RESULTS'){
        pollResultRevealIfDue(app.snapshot);
        var reveal=resultRevealState(app.snapshot),revealKey=(app.snapshot.roundId||'ROUND')+':'+reveal.key;
        if(revealKey!==app.resultRevealKey){var finished=app.resultRevealKey&&reveal.phase==='done';app.resultRevealKey=revealKey;revealTone(!!finished);render();return}
      }else{app.resultRevealKey=null;app.resultRevealPollRetryAtMs=0}
      var photoTimer=el('photoExpiryCountdown');if(photoTimer&&app.snapshot.photoRevealDeadlineMs){var photoRemaining=photoRevealRemaining(app.snapshot.photoRevealDeadlineMs);photoTimer.textContent=Math.ceil(photoRemaining/1000)+'초';if(photoRemaining===0)expireVisiblePhotos()}
      var judgingLineNode=el('judgingLine');
      if(judgingLineNode&&app.snapshot.state==='JUDGING'){
        judgingLineNode.textContent=judgingLine(app.snapshot);
        var judgingElapsedNode=el('judgingElapsed');if(judgingElapsedNode)judgingElapsedNode.textContent=judgingElapsedText(app.snapshot);
      }
      var timer=el('timer');if(!timer||!app.snapshot.deadlineMs)return;
      var remaining=Math.max(0,app.snapshot.deadlineMs-serverNow());var seconds=Math.ceil(remaining/1000);
      var duration=app.snapshot.state==='PREPARING'?${PROTOTYPE_ACT_PREPARE_DURATION_MS}:app.snapshot.state==='CHOOSING'?${PROTOTYPE_BAL_CHOICE_DURATION_MS}:app.snapshot.state==='CAPTURING'?(app.snapshot.gameId==='ACT'?${PROTOTYPE_ACT_CAPTURE_DURATION_MS}:${PROTOTYPE_OBJ_CAPTURE_DURATION_MS}):app.snapshot.state==='DISCUSSING'?30000:app.snapshot.state==='VOTING'?10000:app.snapshot.state==='RUNOFF'?5000:app.snapshot.state==='GUESSING'?10000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='BAL'?${PROTOTYPE_BAL_ANSWER_DURATION_MS}:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='COOK'?${PROTOTYPE_COOK_ANSWER_DURATION_MS}:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='PIC'?${PROTOTYPE_PIC_ANSWER_DURATION_MS}:${PROTOTYPE_NAM_ANSWER_DURATION_MS};
      var answerTimer=el('answerTimer');if(answerTimer)answerTimer.textContent='남은 '+seconds+'초';timer.textContent=seconds+'초';timer.style.setProperty('--progress',Math.min(1,remaining/duration));timer.classList.toggle('danger',seconds<=5);
      var captureCountdown=el('captureCountdown'),captureCountdownValue=el('captureCountdownValue');if(captureCountdown&&captureCountdownValue){captureCountdownValue.textContent=String(seconds);captureCountdown.classList.toggle('danger',seconds<=5)}
      if(app.snapshot.state==='CAPTURING'&&app.snapshot.gameId==='ACT'&&remaining<=PHOTO_AUTO_CAPTURE_LEAD_MS){
        attemptActAutoCapture(app.snapshot.roundId+':'+app.snapshot.deadlineMs,app.snapshot.roundId)
      }
      if(remaining===0){
        if(app.snapshot.state==='CAPTURING'){var captureKey=app.snapshot.roundId+':'+app.snapshot.deadlineMs,autoParticipant=me(),autoCaptureWaiting=app.snapshot.gameId==='ACT'&&document.visibilityState==='visible'&&cameraStreamLive()&&app.snapshot.meRoundEligible===true&&!(autoParticipant&&autoParticipant.submitted)&&!app.photoUploadUncertain&&app.autoCaptureKey!==captureKey&&!photoUploadDeadlinePassed();if(autoCaptureWaiting)return;if(app.captureDeadlineRenderedKey!==captureKey){app.captureDeadlineRenderedKey=captureKey;if(!app.photoCaptureInFlight&&!app.photoUploadInFlight)clearPhotoPreview();render();return}}
        var judge=el('judge'),mine=me(),phaseKey=app.snapshot.roundId+':'+app.snapshot.state,advanceDeadline=app.snapshot.state==='CAPTURING'&&app.snapshot.gameId==='ACT'&&Number.isFinite(app.snapshot.photoUploadDeadlineMs)?app.snapshot.photoUploadDeadlineMs:app.snapshot.deadlineMs,uploadGraceComplete=serverNow()>=advanceDeadline;var canAdvance=uploadGraceComplete&&app.snapshot.state!=='PREPARING'&&(app.snapshot.gameId==='BAL'||isPhotoGame(app.snapshot)||app.snapshot.gameId==='COOK'||isNamingGame(app.snapshot)||submittedCount()>=(app.snapshot.minimumValidAnswers||1));if(canAdvance&&!app.busy&&mine&&mine.isHost&&app.autoJudgeRound!==phaseKey){app.autoJudgeRound=phaseKey;if(judge){judge.disabled=false;judge.textContent='진행 중…'}action('judge',null,judge,'진행 중…')}
      }
    }
    el('create').onclick=createRoom;function setEntryMode(mode){var panel=el('entryPanel');if(!panel)return;panel.dataset.entry=mode;if(mode==='choose'){el(app.lastEntryChoice||'chooseCreate').focus({preventScroll:true});return}app.lastEntryChoice=mode==='join'?'chooseJoin':'chooseCreate';var target=!el('name').value.trim()?el('name'):mode==='join'&&!el('joinCode').value.trim()?el('joinCode'):null;if(target)target.focus({preventScroll:true})}el('chooseCreate').onclick=function(){setEntryMode('create')};el('chooseJoin').onclick=function(){setEntryMode('join')};el('entryBack').onclick=function(){setEntryMode('choose')};el('join').onclick=joinRoom;
    el('baseConsent').onchange=function(){delete el('consentBox').dataset.state;el('consentInfoLabel').hidden=false;el('consentError').hidden=true;this.removeAttribute('aria-invalid')};
    el('joinCode').oninput=function(){this.value=this.value.replace(/[^0-9]/g,'')};
    el('joinCode').onkeydown=function(event){if(event.key==='Enter')joinRoom()};
    el('name').onkeydown=function(event){if(event.key==='Enter'&&!el('joinCode').value)createRoom()};
    function copyInvite(fromPanel){var link=inviteUrl();return navigator.clipboard.writeText(link).then(function(){if(fromPanel){toast('초대 링크를 복사했어요. 친구에게 붙여넣어 보내세요.');return}el('share').textContent='복사됨';setTimeout(function(){el('share').textContent='초대 링크 보내기'},1500)}).catch(function(){window.prompt('이 링크를 복사해 친구에게 보내주세요.',link)})}
    
    function shareInvite(fromPanel){var link=inviteUrl();if(navigator.share&&window.matchMedia('(pointer:coarse)').matches)navigator.share({title:'AI피셜 초대',text:'AI피셜 방 '+app.code+'에 들어와!',url:link}).catch(function(error){if(error.name!=='AbortError')copyInvite(fromPanel)});else copyInvite(fromPanel)}
    el('share').onclick=function(){shareInvite(false)};
    el('leave').onclick=leaveRoom;
    el('roomPanel').addEventListener('click',function(event){if(event.target.closest('[data-panel-invite]'))shareInvite(true)});
    // PC keyboard: A/B picks a side when no field is focused.
    document.addEventListener('keydown',function(event){if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return;var target=event.target,tag=target&&target.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(target&&target.isContentEditable))return;var key=String(event.key||'').toUpperCase();if(key!=='A'&&key!=='B')return;var option=document.querySelector('#game [data-side="'+key+'"]');if(option&&!option.disabled){event.preventDefault();option.click()}});
    document.addEventListener('pointerdown',prepareRevealAudio,{once:true,passive:true});
    document.addEventListener('keydown',prepareRevealAudio,{once:true});
    window.addEventListener('online',function(){app.lastPongAtMs=Date.now();if(app.token){scheduleReconnectNotice();poll();connect()}});
    window.addEventListener('offline',function(){clearTimeout(app.reconnectTimer);clearConnectionNotice();stopHeartbeat();setConnection('offline')});
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){clearPhotoPreview();expireVisiblePhotos();return}if(app.token){poll();connect()}});
    window.addEventListener('pagehide',function(){clearPhotoPreview();expireVisiblePhotos()});
    window.addEventListener('pagehide',stopCamera);
    window.addEventListener('pageshow',function(event){if(event.persisted&&app.token){poll();connect()}});
    async function boot(){
      sessionStorage.removeItem('aipicial-access');
      el('name').value=sessionStorage.getItem('aipicial-name')||'';
      var requested=(new URL(location.href)).searchParams.get('room');requested=requested?requested.toUpperCase().replace(/[^0-9ABCDEFGHJKMNPQRSTVWXYZ]/g,''):'';
      if(requested.length===${PROTOTYPE_ROOM_CODE_LENGTH}){el('joinCode').value=requested;el('entryPanel').dataset.entry='join'}
      var raw=sessionStorage.getItem('aipicial-session');if(!raw)return;
      try{
        var saved=JSON.parse(raw);if(!saved||typeof saved.token!=='string'||typeof saved.code!=='string'||(requested&&requested!==saved.code)){sessionStorage.removeItem('aipicial-session');return}
        app.token=saved.token;app.code=saved.code;applySnapshot(await api('/dev/api/rooms/'+encodeURIComponent(saved.code)+'/snapshot'));
        await enter({token:saved.token,roomCode:saved.code,snapshot:app.snapshot});
      }catch(error){expireSession();if(error.message!=='UNAUTHORIZED')toast(error.message)}
    }
    boot();
  </script>
</body>
</html>`;
}
