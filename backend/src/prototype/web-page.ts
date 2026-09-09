import { RHYTHM_CLIENT_CONFIG } from "./rhythm-engine";
import { PROTOTYPE_ROOM_CODE_LENGTH } from "./room-code";

export function prototypePage(): string {
  const rhythmConfig = JSON.stringify(RHYTHM_CLIENT_CONFIG).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#211d1c">
  <title>AI피셜 · 브라우저 프로토타입</title>
  <style>
    /* Hallmark · genre: editorial · tone: live-scoreboard · palette: warm-charcoal/signal-red · macrostructure: Workbench · theme: Sport · design-system: design.md · designed-as-app · nav: N9 · footer: Ft2 · contrast: pass (40–41) · slop: pass (42–45) · honest: pass (46) · chrome: pass (47) · tokens: pass (48) · responsive: pass (49) · icons: pass (30) · mobile: pass (34,49,50–57) */
    /* Hallmark · pre-emit critique: P5 H4 E4 S5 R4 V4 · scope: entry, naming input, solo naming results */
    :root{
      color-scheme:dark;
      --color-paper:oklch(14% .014 32);
      --color-paper-2:oklch(18% .016 32);
      --color-paper-3:oklch(22% .018 32);
      --color-rule:oklch(31% .018 32);
      --color-rule-2:oklch(43% .018 32);
      --color-muted:oklch(72% .012 45);
      --color-neutral:oklch(82% .010 55);
      --color-ink-2:oklch(88% .009 70);
      --color-ink:oklch(96% .008 80);
      --color-accent:oklch(55% .220 29);
      --color-accent-text:oklch(64% .200 29);
      --color-accent-strong:oklch(49% .220 29);
      --color-accent-ink:oklch(97% .008 80);
      --color-focus:oklch(90% .120 95);
      --color-positive:oklch(76% .105 162);
      --color-warning:oklch(82% .115 86);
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
    body{margin:0;width:100%;max-width:100%;min-height:100vh;min-height:100dvh;background:var(--color-paper);color:var(--color-ink);font-family:var(--font-body);overflow-x:clip}
    .noise{display:none}
    button,input,textarea{font:inherit}
    button{border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
    details summary{list-style:none}details summary::-webkit-details-marker{display:none}
    button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:1px}
    button:disabled{cursor:not-allowed;opacity:.42}
    .app{width:100%;max-width:900px;min-height:100dvh;margin:0 auto;padding:var(--space-lg) var(--space-lg) max(var(--space-2xl),env(safe-area-inset-bottom))}
    .brand{display:flex;align-items:center;justify-content:space-between;gap:var(--space-md);margin-bottom:var(--space-xl);padding-bottom:var(--space-md);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .brand-lockup{display:flex;align-items:baseline;gap:var(--space-sm);font-family:var(--font-display);font-size:var(--text-md);font-weight:900;letter-spacing:-.045em}
    .brand-lockup small{color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.08em}
    .brand-mark{display:none}
    .mode-badge,.connection{display:inline-flex;align-items:center;gap:var(--space-xs);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.04em;white-space:nowrap}
    .mode-short{display:none}
    .mode-badge i,.connection i{display:block;width:6px;height:6px;border-radius:50%;background:var(--color-warning)}
    .connection.live{color:var(--color-ink-2)}.connection.live i{background:var(--color-positive)}
    .landing-shell{display:grid;gap:var(--space-lg);grid-template-areas:"intro" "entry" "preview"}.landing-intro{grid-area:intro}.entry-panel{grid-area:entry}.game-preview{grid-area:preview}
    .landing-intro{min-width:0;padding-top:var(--space-sm)}
    .hero-kicker{margin:0 0 var(--space-sm);color:var(--color-accent-text);font-size:var(--text-sm);font-weight:850;letter-spacing:-.01em}
    .hero{min-width:0;max-width:12ch;margin:0;color:var(--color-ink);font-family:var(--font-display);font-size:var(--text-display);font-weight:900;line-height:.94;letter-spacing:-.075em;overflow-wrap:anywhere;word-break:keep-all}
    .hero span{color:var(--color-accent)}
    .lead{max-width:58ch;margin:var(--space-lg) 0 0;color:var(--color-muted);font-size:var(--text-base);line-height:1.65;word-break:keep-all}
    .game-preview{margin-top:0;border-top:var(--rule-fine) solid var(--color-ink)}
    .game-preview-row{display:grid;grid-template-columns:3.25rem minmax(0,1fr) auto;align-items:baseline;gap:var(--space-md);padding:var(--space-md) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .game-preview-row b{color:var(--color-accent-text);font-size:var(--text-xs)}
    .game-preview-row strong{font-size:var(--text-base);letter-spacing:-.02em}
    .game-preview-row span{color:var(--color-muted);font-size:var(--text-xs);text-align:right}
    .panel{position:relative;margin-bottom:var(--space-md);padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);overflow:hidden}
    .panel.soft{background:var(--color-paper)}
    .panel-glow{padding:0;border:0;background:transparent;overflow:visible}.panel-glow:after{content:none}
    .entry-panel{align-self:start}
    .entry-title{margin:0 0 var(--space-lg);font-family:var(--font-display);font-size:var(--text-lg);letter-spacing:-.04em}
    .entry-choice-copy{display:grid;gap:var(--space-2xs);margin:var(--space-md) 0 0}.entry-choice-copy strong{font-size:var(--text-sm);letter-spacing:-.02em}.entry-choice-copy span{color:var(--color-muted);font-size:var(--text-xs);line-height:1.45;word-break:keep-all}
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
    .button{display:inline-flex;justify-content:center;align-items:center;gap:var(--space-xs);width:100%;min-height:50px;margin-top:var(--space-sm);padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);background:var(--color-accent);color:var(--color-accent-ink);font-weight:850;line-height:1;white-space:nowrap;transition:background var(--dur-micro) var(--ease-out),border-color var(--dur-micro) var(--ease-out),transform var(--dur-micro) var(--ease-out)}
    .button:active:not(:disabled){transform:translateY(1px)}
    .button.violet,.button.dark{border-color:var(--color-rule-2);background:var(--color-paper-3);color:var(--color-ink)}
    .button.ghost{width:auto;min-height:44px;margin:0;padding:var(--space-xs) var(--space-sm);border-color:var(--color-rule);background:var(--color-paper-2);color:var(--color-ink-2);font-size:var(--text-xs)}
    .button:disabled{cursor:not-allowed;opacity:.55;border-color:var(--color-rule-2);background:var(--color-rule)}
    .button.end{margin-top:var(--space-sm);border-color:var(--color-accent);background:transparent;color:var(--color-ink)}
    .button[aria-busy="true"]{cursor:progress}
    .app-footer{display:flex;justify-content:space-between;gap:var(--space-md);margin-top:var(--space-xl);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule);color:var(--color-muted);font-size:.625rem;letter-spacing:.04em}
    .room-head{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);flex-wrap:wrap;margin:0 0 var(--space-lg)}
    .room-actions{display:flex;align-items:center;gap:var(--space-xs);margin-left:auto}
    .room-code-wrap{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}.room-code{font-family:var(--font-outlier);font-size:var(--text-md);font-weight:800;letter-spacing:.15em;font-variant-numeric:tabular-nums}
    .mock-note{display:flex;align-items:center;gap:var(--space-xs);margin-bottom:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25}
    .mock-note.live{border-color:var(--color-positive);color:var(--color-ink-2)}.mock-note.fallback{border-color:var(--color-warning);color:var(--color-ink-2)}
    .mock-note b{flex:none;color:var(--color-ink)}
    .section-head{position:relative;display:block;margin-bottom:var(--space-lg);padding-right:0;padding-bottom:var(--space-md);border-bottom:var(--rule-fine) solid var(--color-ink)}
    .section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-xl))}.section-head:has(>.count-pill){padding-right:calc(var(--space-2xl) + var(--space-md))}
    .section-head>.timer,.section-head>.count-pill{position:absolute;top:0;right:0}
    .section-head>div{min-width:0}.section-head h2{min-width:0;margin:var(--space-2xs) 0 0;font-family:var(--font-display);font-size:var(--text-xl);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .section-head p{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-xs)}
    .section-head.status-head{margin-top:var(--space-lg);margin-bottom:var(--space-sm)}
    .section-head.status-head h2{font-size:var(--text-md);letter-spacing:-.035em}
    .count-pill{flex:none;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800}
    .progress{height:4px;margin:0 0 var(--space-lg);background:var(--color-rule);overflow:hidden}.progress span{display:block;width:0;height:100%;background:var(--color-accent)}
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
    .round-status{margin-top:var(--space-lg);padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}.round-status-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-sm)}.round-status-top strong{display:flex;align-items:baseline;gap:var(--space-xs);font-family:var(--font-display);font-weight:900;font-variant-numeric:tabular-nums}.status-count{color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-lg);letter-spacing:-.06em}.status-label{color:var(--color-muted);font-size:var(--text-xs);letter-spacing:0}.round-status-top>span{color:var(--color-positive);font-size:var(--text-xs);font-weight:850;white-space:nowrap}.round-status .progress{height:6px;margin-bottom:var(--space-xs)}
    .roster-details,.scoreboard-details{border-top:var(--rule-hair) solid var(--color-rule)}.roster-details summary,.scoreboard-details summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;cursor:pointer}.roster-details summary:after,.scoreboard-details summary:after{content:"+";color:var(--color-ink);font-size:var(--text-base)}.roster-details[open] summary:after,.scoreboard-details[open] summary:after{content:"−"}.roster-details .people,.scoreboard-details .scoreboard{padding-bottom:var(--space-xs)}
    .game-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-lg)}
    .game-card{position:relative;padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:left;color:var(--color-ink);overflow:hidden;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out)}
    .game-card strong{display:block;margin:var(--space-md) 0 var(--space-xs);font-size:var(--text-md);letter-spacing:-.03em}.game-card p{margin:0;color:var(--color-muted);font-size:var(--text-sm);font-weight:700;line-height:1.4}
    .game-icon{display:grid;place-items:center;width:40px;height:28px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-3);font-size:.625rem;font-weight:800}
    .game-card.balance .game-icon{background:var(--color-paper-3)}.game-arrow{position:absolute;right:var(--space-md);top:var(--space-md);color:var(--color-muted);font-weight:800}
    .balance-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin:var(--space-md) 0}
    .balance-option{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:164px;padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);text-align:left;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out),transform var(--dur-micro) var(--ease-out)}
    .balance-option.side-b{background:var(--color-paper-2)}.balance-option b,.side-label{display:inline-grid;place-items:center;width:40px;height:40px;margin-bottom:var(--space-md);border:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-input);color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-sm)}
    .balance-option.side-b b,.side-label.side-b{border-color:var(--color-ink-2);color:var(--color-ink-2)}
    .balance-option span{display:block;font-size:1.0625rem;font-weight:800;line-height:1.42;word-break:keep-all}.balance-option.selected{border:var(--rule-fine) solid var(--color-accent);background:color-mix(in oklch,var(--color-accent) 10%,var(--color-paper-2))}.balance-option.selected:disabled{opacity:1}.choice-state{align-self:end;margin-top:var(--space-md);color:var(--color-accent-text);font-size:.6875rem;font-weight:900;letter-spacing:.04em}.balance-option:not(.selected):disabled{opacity:.28}
    .balance-answer-options{margin-bottom:0}.balance-answer-option{min-height:132px}.balance-answer-option-head{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-md)}
    .balance-answer-option-head b{margin-bottom:0}.balance-answer-option-head em{padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);color:var(--color-ink);font-size:.625rem;font-style:normal;font-weight:800;white-space:nowrap}
    .verdict{margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .verdict-icon{display:inline-block;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);font-size:var(--text-xs)}
    .verdict h2{min-width:0;margin:var(--space-md) 0 var(--space-xs);font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}.verdict p{max-width:62ch;margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.6}
    .balance-verdict-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-md)}
    .balance-verdict-option{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule);border-radius:0;background:transparent}
    .balance-verdict-option b{display:block;margin-bottom:var(--space-xs);color:var(--color-ink-2);font-size:var(--text-xs)}.balance-verdict-option.side-b b{color:var(--color-ink-2)}
    .balance-verdict-option span{display:block;min-width:0;font-size:var(--text-sm);font-weight:750;line-height:1.45;overflow-wrap:anywhere;word-break:keep-all}.balance-verdict-option em{display:inline-block;margin-top:var(--space-sm);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-muted);font-size:.625rem;font-style:normal;font-weight:800}
    .balance-verdict-option.winner{border-color:var(--color-accent);border-width:var(--rule-fine)}.balance-verdict-option.winner em{border-color:var(--color-accent);color:var(--color-ink)}
    .balance-average{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:var(--space-lg);border-top:var(--rule-fine) solid var(--color-ink);border-bottom:var(--rule-hair) solid var(--color-rule)}.balance-average-item{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:var(--space-2xs) var(--space-xs);min-width:0;padding:var(--space-sm)}.balance-average-item.side-b{border-left:var(--rule-hair) dashed var(--color-rule-2)}.balance-average-item span{grid-column:1/-1;color:var(--color-muted);font-size:.6875rem;font-weight:800}.balance-average-item strong{font-family:var(--font-display);font-size:var(--text-lg);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}.balance-average-item small{color:var(--color-muted);font-size:.625rem;font-weight:800}.balance-average-item.score-low strong,.balance-average-item.score-mid strong,.balance-average-item.score-high strong,.balance-average-item.score-top strong{color:var(--result-tone)}
    .side-chip,.rep-chip{display:inline-flex;align-items:center;gap:var(--space-2xs);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:.625rem;font-weight:800}
    .side-chip.side-b{border-style:dashed}.rep-chip{border-color:var(--color-warning);color:var(--color-warning)}
    .result-meta{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}.result-actions{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);margin-top:var(--space-md)}.result-actions .button{margin-top:0}
    .prompt-card{position:relative;margin-bottom:var(--space-lg);padding:var(--space-md) 0 var(--space-xl);border:0;border-top:var(--rule-fine) solid var(--color-ink);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent;overflow:visible}
    .prompt-card:before{content:none}
    .prompt-card .section-head{min-height:72px;margin-bottom:var(--space-lg);padding-top:var(--space-xs);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .round-label{color:var(--color-accent-text);font-size:.6875rem;font-weight:850;letter-spacing:.08em}.prompt{position:relative;min-width:0;max-width:24ch;margin:var(--space-md) 0 0;font-family:var(--font-display);font-size:clamp(1.85rem,7vw,3rem);font-weight:900;line-height:1.15;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .timer{--progress:1;position:relative;display:grid;grid-template-rows:auto auto;place-content:center;flex:none;width:88px;height:64px;padding-top:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-lg);font-weight:900;line-height:1;font-variant-numeric:tabular-nums;overflow:hidden}.timer:before{content:"남은 시간";color:var(--color-muted);font-family:var(--font-body);font-size:.625rem;font-weight:800;letter-spacing:.04em;text-align:center}.timer:after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:var(--color-positive);transform:scaleX(var(--progress));transform-origin:left center}.timer.danger{border-color:var(--color-accent);color:var(--color-accent-text)}.timer.danger:after{background:var(--color-accent)}
    .play-panel{padding:0;border:0;background:transparent;overflow:visible}
    .answer-actions{display:grid;grid-template-columns:1fr;gap:var(--space-xs)}
    .locked{padding:var(--space-lg) 0;text-align:center;border:0;border-top:var(--rule-hair) solid var(--color-positive);border-bottom:var(--rule-hair) solid var(--color-positive);border-radius:0;background:transparent}
    .locked-icon{display:grid;place-items:center;width:48px;height:36px;margin:0 auto var(--space-md);border:var(--rule-hair) solid var(--color-positive);border-radius:var(--radius-input);color:var(--color-positive);font-size:var(--text-xs);font-weight:800}.locked h3{margin:0 0 var(--space-xs);font-size:var(--text-md)}.locked p{margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.5}
    .judging{padding:var(--space-2xl) var(--space-lg);text-align:center}.judge-orb{position:relative;width:70px;height:70px;margin:0 auto var(--space-lg);border:var(--rule-fine) solid var(--color-ink);border-radius:50%;background:var(--color-paper)}
    .judge-orb:before{content:"AI";position:absolute;inset:0;display:grid;place-items:center;font-size:var(--text-sm);font-weight:900}.judge-orb:after{content:"";position:absolute;inset:-7px;border:var(--rule-fine) solid transparent;border-top-color:var(--color-accent);border-radius:50%;animation:spin 1.15s linear infinite}
    .judging h2{min-width:0;margin:0;font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}.judging p{display:none}.judging-dots{display:none}
    .judge-zone{margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule)}.judge-zone p{margin:0 0 var(--space-xs);color:var(--color-muted);font-size:.6875rem;text-align:center}
    .photo-consent{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent}.photo-consent h3{margin:0 0 var(--space-xs)}.photo-consent .consent-lead{margin:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.55;word-break:keep-all}.photo-details{margin-top:var(--space-sm);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}.photo-details summary{min-height:44px;cursor:pointer;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;line-height:44px}.photo-details p{margin:0 0 var(--space-sm);color:var(--color-muted);font-size:.6875rem;line-height:1.6}
    .capture-rule-strip{display:flex;align-items:flex-start;gap:var(--space-sm);margin:var(--space-sm) 0;padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule);font-size:var(--text-xs);line-height:1.45}.capture-rule-strip b{flex:none;color:var(--color-ink)}.capture-rule-strip span{color:var(--color-muted);word-break:keep-all}
    .photo-picker{display:grid;gap:var(--space-sm)}.capture-countdown{display:flex;align-items:baseline;justify-content:center;gap:var(--space-xs);padding:var(--space-sm) var(--space-md);border:var(--rule-fine) solid var(--color-ink);border-radius:var(--radius-input);background:var(--color-paper-2);font-size:var(--text-sm);font-weight:800}.capture-countdown strong{color:var(--color-accent-text);font-family:var(--font-display);font-size:2.5rem;line-height:1;font-variant-numeric:tabular-nums}.capture-countdown.danger{border-color:var(--color-accent);background:color-mix(in oklch,var(--color-accent) 8%,var(--color-paper-2))}.camera-stage{display:grid;gap:var(--space-sm)}.photo-preview,.camera-preview{display:block;width:100%;max-height:430px;aspect-ratio:3/4;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper);object-fit:cover}.camera-preview{transform:scaleX(-1)}
    .camera-actions{display:grid;grid-template-columns:1fr;gap:var(--space-sm)}.camera-actions .button{margin-top:0}.photo-placeholder{display:grid;place-items:center;min-height:260px;padding:var(--space-lg);border:var(--rule-hair) dashed var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper);color:var(--color-muted);text-align:center;line-height:1.55}
    .photo-guide{margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:.6875rem;line-height:1.5}.act-photo{display:block;width:100%;max-height:460px;margin:var(--space-sm) 0;border-radius:var(--radius-card);background:var(--color-paper);object-fit:cover}.photo-expiry{margin:0 0 var(--space-md);padding:var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800;text-align:center}
    .results-hero{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:var(--space-lg);margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-card);background:var(--color-paper-2)}.results-hero.score-low,.results-hero.score-mid,.results-hero.score-high,.results-hero.score-top,.results-hero.cook-pass{border-top-color:var(--result-tone);background:var(--result-tint)}.results-hero.score-low .winner-index,.results-hero.score-mid .winner-index,.results-hero.score-high .winner-index,.results-hero.score-top .winner-index,.results-hero.cook-pass .winner-index,.results-hero.score-low .winner-label,.results-hero.score-mid .winner-label,.results-hero.score-high .winner-label,.results-hero.score-top .winner-label,.results-hero.cook-pass .winner-label{color:var(--result-tone)}.results-hero.score-low .winner-score,.results-hero.score-mid .winner-score,.results-hero.score-high .winner-score,.results-hero.score-top .winner-score,.results-hero.cook-pass .winner-score{border-color:var(--result-tone);color:var(--result-tone)}
    .winner-index{color:var(--color-accent);font-family:var(--font-display);font-size:clamp(3.25rem,10vw,5rem);font-weight:900;line-height:.85;letter-spacing:-.1em;font-variant-numeric:tabular-nums}.winner-copy{min-width:0}.winner-label{margin:0 0 var(--space-xs);color:var(--color-accent-text);font-size:.6875rem;font-weight:900;letter-spacing:.08em}.winner-name{font-family:var(--font-display);font-size:clamp(2rem,6vw,3.5rem);font-weight:900;line-height:1.02;letter-spacing:-.065em;overflow-wrap:anywhere;word-break:keep-all}.winner-answer{max-width:65ch;margin:var(--space-md) 0 0;font-size:var(--text-md);font-weight:750;line-height:1.45;word-break:keep-all}.winner-summary{max-width:65ch;margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.55}.winner-score{display:inline-block;margin-top:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);color:var(--color-ink);font-weight:800;font-size:.6875rem;font-variant-numeric:tabular-nums}
    .result-list{display:grid;margin-top:var(--space-md);border-top:var(--rule-fine) solid var(--color-ink)}.result{position:relative;padding:var(--space-lg) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}.result.mine{border-bottom-color:var(--color-accent)}
    .score-low,.cook-fail{--result-tone:var(--color-accent-text);--result-tint:color-mix(in oklch,var(--color-accent) 10%,var(--color-paper-2))}.score-mid{--result-tone:var(--color-ink-2);--result-tint:var(--color-paper-2)}.score-high{--result-tone:var(--color-warning);--result-tint:color-mix(in oklch,var(--color-warning) 9%,var(--color-paper-2))}.score-top,.cook-pass{--result-tone:var(--color-positive);--result-tint:color-mix(in oklch,var(--color-positive) 11%,var(--color-paper-2))}
    .result.score-low,.result.score-mid,.result.score-high,.result.score-top,.result.cook-pass,.result.cook-fail{padding-right:var(--space-sm);padding-left:var(--space-sm);border-bottom-color:var(--result-tone);background:var(--result-tint)}.result.score-low .rank,.result.score-mid .rank,.result.score-high .rank,.result.score-top .rank,.result.cook-pass .rank,.result.cook-fail .rank,.result.score-low .result-stars,.result.score-mid .result-stars,.result.score-high .result-stars,.result.score-top .result-stars,.result.cook-pass .result-stars,.result.cook-fail .result-stars{border-color:var(--result-tone);color:var(--result-tone)}.result.score-low .chip.total,.result.score-mid .chip.total,.result.score-high .chip.total,.result.score-top .chip.total,.result.score-low .balance-result-score strong,.result.score-mid .balance-result-score strong,.result.score-high .balance-result-score strong,.result.score-top .balance-result-score strong{color:var(--result-tone)}
    .card-skip{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-top:var(--space-md);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}.card-skip span{color:var(--color-muted);font-size:var(--text-xs)}.card-skip .button{width:auto;margin:0}
    .reveal-stage{display:grid;place-items:center;min-height:420px;padding:var(--space-xl);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:center}.reveal-stage.score-low,.reveal-stage.score-mid,.reveal-stage.score-high,.reveal-stage.score-top,.reveal-stage.cook-pass,.reveal-stage.cook-fail{border-top-color:var(--result-tone);background:var(--result-tint)}.reveal-count{font-family:var(--font-display);font-size:clamp(6rem,28vw,11rem);font-weight:900;line-height:.9;color:var(--color-accent);font-variant-numeric:tabular-nums}.reveal-stage h2{max-width:14ch;margin:var(--space-md) auto 0;font-family:var(--font-display);font-size:clamp(2rem,8vw,3.5rem);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere}.reveal-stage p{margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-sm)}.reveal-entry-content{width:min(100%,460px);margin:var(--space-md) auto 0}.reveal-entry-content .act-photo,.reveal-entry-content .photo-placeholder{max-height:310px;min-height:220px;margin:0}.reveal-answer{padding:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);font-size:clamp(1.1rem,4.5vw,1.5rem);font-weight:800;line-height:1.45;word-break:keep-all}.reveal-score{display:inline-block;margin-top:var(--space-lg);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-md);font-weight:900}.reveal-stage.score-low .reveal-score,.reveal-stage.score-mid .reveal-score,.reveal-stage.score-high .reveal-score,.reveal-stage.score-top .reveal-score,.reveal-stage.cook-pass .reveal-score,.reveal-stage.cook-fail .reveal-score{border-color:var(--result-tone);color:var(--result-tone)}
    .result-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm)}.result-who{display:flex;align-items:center;min-width:0;gap:var(--space-sm)}.result-who b{min-width:0;font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}.rank{display:grid;place-items:center;flex:none;width:44px;height:44px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-sm);font-weight:900;font-variant-numeric:tabular-nums}.result.winner .rank{border:var(--rule-fine) solid var(--color-accent);color:var(--color-ink)}.result.score-low.winner .rank,.result.score-mid.winner .rank,.result.score-high.winner .rank,.result.score-top.winner .rank,.result.cook-pass.winner .rank{border-color:var(--result-tone);color:var(--result-tone)}.result-stars{flex:none;padding:var(--space-xs);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-xs);font-weight:900;font-variant-numeric:tabular-nums}.answer{min-width:0;margin:var(--space-md) 0;font-size:1.0625rem;font-weight:750;line-height:1.5;letter-spacing:-.02em;overflow-wrap:anywhere;word-break:keep-all}
    .scoreline{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule)}.chip{display:flex;align-items:center;min-height:44px;padding:var(--space-xs);border:0;border-right:var(--rule-hair) solid var(--color-rule);border-radius:0;color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25;white-space:nowrap}.chip:last-child{border-right:0}.chip.total{background:var(--color-paper-3);color:var(--color-ink);font-weight:900}
    .feedback{display:grid;grid-template-columns:1fr;align-items:start;gap:var(--space-xs);min-width:0;margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);color:var(--color-ink-2);font-size:var(--text-base);font-weight:650;line-height:1.6;overflow-wrap:anywhere;word-break:keep-all}.feedback:before{content:"AI 평가";display:inline-flex;align-items:center;justify-content:center;width:max-content;height:28px;padding:0 var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink);font-size:var(--text-xs);font-weight:900;line-height:1;white-space:nowrap}
    .balance-result-top{align-items:flex-start}.balance-result-person{min-width:0}.balance-result-name{display:block;min-width:0;margin-top:var(--space-xs);font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}.balance-result-score{display:grid;grid-template-columns:auto auto;align-items:baseline;justify-items:end;column-gap:var(--space-2xs);flex:none;min-width:96px;padding-left:var(--space-sm);border-left:var(--rule-hair) solid var(--color-rule)}.balance-result-score>span{grid-column:1/-1;color:var(--color-muted);font-size:.625rem;font-weight:900}.balance-result-score strong{font-family:var(--font-display);font-size:var(--text-xl);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}.balance-result-score small{color:var(--color-muted);font-size:.625rem;font-weight:800}.balance-result-score em{grid-column:1/-1;margin-top:var(--space-xs);color:var(--color-warning);font-size:.6875rem;font-style:normal;font-weight:900;white-space:nowrap}.balance-scoreline{grid-template-columns:repeat(4,minmax(0,1fr))}.balance-scoreline .chip{justify-content:space-between;gap:var(--space-xs);min-width:0;white-space:normal}.balance-scoreline .chip b{color:var(--color-ink);font-weight:900;font-variant-numeric:tabular-nums}
    .scoreboard{display:grid}.score-row{display:grid;grid-template-columns:2.5rem 1fr auto;align-items:center;gap:var(--space-xs);padding:var(--space-sm) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}.score-row:last-child{border-bottom:0}.score-rank{color:var(--color-muted);font-size:var(--text-xs);font-weight:800;font-variant-numeric:tabular-nums}.score-row:first-child .score-rank{color:var(--color-accent-text)}
    .game-card.rhythm{background:var(--color-paper-2)}.game-card.rhythm .game-icon{background:var(--color-paper-3)}
    .rhythm-help{margin-top:var(--space-sm);padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper);color:var(--color-muted);font-size:var(--text-xs);line-height:1.6}.rhythm-help summary{cursor:pointer;color:var(--color-ink);font-weight:800}.rhythm-help strong{color:var(--color-warning)}
    .rhythm-shell{display:grid;gap:var(--space-md)}.rhythm-hud{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-xs)}.rhythm-stat{padding:var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper);text-align:center}.rhythm-stat span{display:block;color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.06em}.rhythm-stat b{display:block;margin-top:var(--space-2xs);font-size:var(--text-md);font-variant-numeric:tabular-nums}
    .rhythm-callout{text-align:center}.rhythm-callout .micro-label{margin-bottom:var(--space-2xs)}.rhythm-callout h2{margin:0;font-size:clamp(1.7rem,7vw,2.5rem);letter-spacing:-.055em}.rhythm-callout p{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-xs)}
    .beat-bars{display:grid;gap:var(--space-xs)}.beat-bar{display:grid;grid-template-columns:repeat(4,1fr);gap:var(--space-xs)}.beat-cell{display:grid;place-items:center;min-height:58px;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper);color:var(--color-muted);font-size:var(--text-md);font-weight:900;transition:transform var(--dur-micro) var(--ease-out),border-color var(--dur-micro) var(--ease-out)}.beat-cell.active{transform:scale(1.02);border-color:var(--color-warning);color:var(--color-warning)}.beat-cell.hit{border-color:var(--color-positive);color:var(--color-positive)}.beat-cell.miss{border-color:var(--color-accent);color:var(--color-accent-text)}
    .fruit-board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"a b" "c c" "d e";gap:var(--space-sm);padding:var(--space-2xs)}.fruit-button{display:grid;place-items:center;min-height:112px;padding:var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);touch-action:manipulation;user-select:none;transition:transform var(--dur-micro) var(--ease-out),border-color var(--dur-micro) var(--ease-out)}.fruit-button:nth-child(1){grid-area:a}.fruit-button:nth-child(2){grid-area:b}.fruit-button:nth-child(3){grid-area:c;width:calc(50% - .375rem);justify-self:center}.fruit-button:nth-child(4){grid-area:d}.fruit-button:nth-child(5){grid-area:e}.fruit-button:not(:disabled):active{transform:scale(.97)}.fruit-button .fruit-emoji{font-size:2.5rem;line-height:1}.fruit-button .fruit-label{margin-top:var(--space-xs);font-size:var(--text-sm);font-weight:900}.fruit-button.flash{border-color:var(--color-positive)}
    .rhythm-feedback{min-height:25px;text-align:center;color:var(--color-positive);font-size:var(--text-sm);font-weight:900}.rhythm-feedback.perfect{color:var(--color-warning)}.rhythm-feedback.bad{color:var(--color-accent-text)}.rhythm-sequence{padding:var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink-2);text-align:center;font-size:var(--text-xs);font-weight:800;word-break:keep-all}.rhythm-result{padding:var(--space-xl) var(--space-lg);border:var(--rule-fine) solid var(--color-ink);border-radius:var(--radius-card);background:var(--color-paper-2)}.rhythm-result .result-emoji{font-size:2.25rem}.rhythm-result h2{margin:var(--space-xs) 0;font-size:var(--text-xl);letter-spacing:-.05em}.rhythm-result p{margin:0;color:var(--color-muted);font-size:var(--text-xs)}.rhythm-result-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-xs);margin-top:var(--space-md)}.rhythm-result-grid div{padding:var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper)}.rhythm-result-grid span{display:block;color:var(--color-muted);font-size:.625rem}.rhythm-result-grid b{display:block;margin-top:var(--space-2xs);font-size:var(--text-base);font-variant-numeric:tabular-nums}
    body.rhythm-active .brand{display:none}body.rhythm-active .app{padding-top:var(--space-xs);padding-bottom:max(var(--space-lg),env(safe-area-inset-bottom))}body.rhythm-active .room-head{justify-content:flex-end;margin:0 0 var(--space-xs)}body.rhythm-active .room-code-wrap{display:none}body.rhythm-active .rhythm-shell{gap:var(--space-xs)}body.rhythm-active .rhythm-shell>.panel{margin:0;padding:var(--space-sm)}body.rhythm-active .rhythm-hud{gap:var(--space-xs)}body.rhythm-active .rhythm-stat{padding:var(--space-xs)}body.rhythm-active .rhythm-stat b{font-size:1.0625rem}body.rhythm-active .rhythm-callout h2{font-size:1.5625rem}body.rhythm-active .rhythm-callout p{margin-top:var(--space-2xs);font-size:.6875rem}body.rhythm-active .beat-cell{min-height:48px;font-size:1.1875rem}body.rhythm-active .fruit-board{gap:var(--space-xs);padding:0}body.rhythm-active .fruit-button{min-height:82px;padding:var(--space-xs)}body.rhythm-active .fruit-button:nth-child(3){width:calc(50% - .25rem)}body.rhythm-active .fruit-button .fruit-emoji{font-size:1.9375rem}body.rhythm-active .fruit-button .fruit-label{margin-top:var(--space-2xs);font-size:.8125rem}
    .toast{position:fixed;z-index:var(--z-toast);left:50%;bottom:max(var(--space-lg),env(safe-area-inset-bottom));width:min(530px,calc(100% - 2rem));padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink);font-size:var(--text-xs);line-height:1.45;transform:translate(-50%,4px);opacity:0;pointer-events:none;transition:opacity var(--dur-short) var(--ease-out),transform var(--dur-short) var(--ease-out)}.toast.show{transform:translate(-50%,0);opacity:1}
    body.round-active .brand{display:none}
    body.round-active .app{padding-top:var(--space-sm)}
    body.round-active .room-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:var(--space-sm);min-height:48px;margin-bottom:var(--space-sm);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    body.round-active .room-code-wrap{min-width:0;flex-wrap:nowrap}
    body.round-active .room-code-wrap>div{min-width:0}
    body.round-active .room-code-wrap .micro-label{display:none}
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
    @media(max-width:38.75rem){.app{padding:var(--space-md) var(--space-sm) max(var(--space-xl),env(safe-area-inset-bottom))}.brand{margin-bottom:var(--space-lg)}.game-grid{grid-template-columns:1fr}.panel{padding:var(--space-md)}.play-panel{padding:0}.section-head h2{font-size:1.7rem}.room-code{font-size:1.125rem}.answer{font-size:var(--text-base)}.balance-option{min-height:148px;padding:var(--space-sm)}.result-actions{grid-template-columns:1fr}.fruit-button{min-height:100px}.fruit-button .fruit-emoji{font-size:2.25rem}.action-cue strong{font-size:var(--text-base)}}
    @media(max-width:30rem){.game-preview-row{grid-template-columns:2.75rem minmax(0,1fr)}.game-preview-row span{grid-column:2;text-align:left}.join-row{grid-template-columns:1fr}.join-row .button{width:100%}.balance-options,.balance-verdict-options{grid-template-columns:1fr}.balance-option{min-height:auto}.balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;min-height:88px;column-gap:var(--space-sm);row-gap:var(--space-2xs);align-items:center}.balance-option:not(.balance-answer-option)>b{grid-row:1 / -1;margin-bottom:0}.balance-option:not(.balance-answer-option)>.choice-state{grid-column:2;margin-top:0}.balance-option span{font-size:var(--text-sm)}.balance-answer-option{min-height:auto}.balance-verdict-option{padding:var(--space-sm) 0}.balance-average-item{padding:var(--space-sm) var(--space-xs)}.balance-average-item strong{font-size:var(--text-md)}.prompt-card{margin-bottom:var(--space-md);padding:var(--space-sm) 0 var(--space-lg)}.prompt-card .section-head{min-height:60px;margin-bottom:var(--space-sm)}.section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-md))}.timer{width:72px;height:56px;font-size:var(--text-base)}.prompt{max-width:none;font-size:clamp(1.5rem,6.4vw,1.75rem)}.camera-stage{position:relative}.camera-actions{position:absolute;z-index:var(--z-raised);left:var(--space-sm);right:var(--space-sm);bottom:var(--space-sm);padding:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}.result{padding:var(--space-md) 0}.feedback{padding-top:var(--space-sm);line-height:1.55}.results-hero{grid-template-columns:auto minmax(0,1fr);gap:var(--space-md);padding:var(--space-lg) var(--space-md)}.winner-index{font-size:2.75rem}.result-top{align-items:flex-start}.result-stars{font-size:.6875rem;white-space:nowrap}.balance-result-score{min-width:80px;padding-left:var(--space-xs)}.balance-result-score strong{font-size:1.75rem}.balance-scoreline{grid-template-columns:repeat(2,minmax(0,1fr))}.balance-scoreline .chip:nth-child(2n){border-right:0}.balance-scoreline .chip:nth-child(-n+2){border-bottom:var(--rule-hair) solid var(--color-rule)}.app-footer{display:grid}}
    @media(max-width:24.375rem){.hero{font-size:2.65rem}.brand-lockup{font-size:1.125rem}.mode-badge{font-size:.625rem}.mode-full{display:none}.mode-short{display:inline}.section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-sm))}.timer{width:68px;height:54px}.prompt{font-size:1.5rem}body.round-active .connection{max-width:98px;overflow:hidden;text-overflow:ellipsis}.round-status{padding:var(--space-sm)}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;animation:none!important;transition-duration:1ms!important}}
    .naming-surname{margin-top:16px;font-size:24px;font-weight:800;line-height:1.3}
    .naming-instruction{margin:var(--space-sm) 0 0;font-size:var(--text-base);font-weight:500;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}
    .naming-prompt-card{margin-bottom:var(--space-sm);padding-bottom:var(--space-sm)}
    .naming-play-panel textarea{min-height:96px;height:96px;font-size:var(--text-base)}
    .naming-picture{display:block;width:100%;max-height:360px;object-fit:contain;margin:var(--space-sm) auto 0;border-radius:var(--radius-card)}
    .naming-prompt-card .naming-picture{max-height:min(360px,32svh)}
    .composer-head{display:flex;align-items:center;gap:var(--space-xs)}.composer-head .field-label{flex:1}.composer-time,.prompt-peek{display:none}
    .lobby-roster summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-size:var(--text-sm)}
    @media(max-width:40rem){
      .landing-shell{gap:var(--space-sm)}.landing-intro .hero{font-size:var(--text-xl);line-height:1.15}.landing-intro .hero br{display:none}.landing-intro .hero span:before{content:' '}.landing-intro .lead{margin-top:var(--space-sm)}.landing-intro .hero-kicker{display:none}
      body.room-lobby .brand{display:none}.lobby-panel .game-grid{gap:var(--space-xs);margin-top:var(--space-xs)}
      .lobby-panel{padding:0}.lobby-panel .section-head{margin-bottom:var(--space-xs);padding-bottom:var(--space-sm)}.lobby-panel .section-head h2{font-size:var(--text-lg)}.lobby-panel .section-head .micro-label{display:none}.lobby-panel .section-head p{margin-top:var(--space-xs)}
      .lobby-panel .game-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2xs);padding:var(--space-sm);min-height:68px;text-align:left}.lobby-panel .game-icon{display:none}.lobby-panel .game-card strong{grid-column:1;grid-row:1;margin:0;font-size:var(--text-base)}.lobby-panel .game-card p{grid-column:1;grid-row:2;margin:0;font-size:var(--text-xs)}.lobby-panel .game-arrow{grid-column:2;grid-row:1 / 3;position:static;align-self:center}
      .play-panel textarea{font-size:var(--text-base);min-height:96px;height:96px}
      body.keyboard-open #game>.play-panel{animation:none;transform:none}
      body.keyboard-open .answer-composer{position:fixed;top:var(--composer-top);left:max(var(--space-sm),env(safe-area-inset-left));right:max(var(--space-sm),env(safe-area-inset-right));z-index:var(--z-sticky);padding:var(--space-xs) var(--space-sm);background:var(--color-paper);border-top:var(--rule-hair) solid var(--color-rule-2)}
      body.keyboard-open .composer-head{min-height:44px}body.keyboard-open .composer-head .field-label{margin:0}body.keyboard-open .composer-time{display:block;font-size:var(--text-xs);white-space:nowrap;font-variant-numeric:tabular-nums}
      body.keyboard-open .prompt-peek{display:block;min-height:44px;padding:0 var(--space-xs);font-size:var(--text-xs);color:var(--color-ink);background:transparent;border:0;text-decoration:underline}
      body.keyboard-open .answer-composer textarea{height:88px;min-height:88px;padding:var(--space-xs) var(--space-sm) var(--space-lg)}body.keyboard-open .answer-actions .button{min-height:44px;margin-top:var(--space-xs)}
    }
  </style>
</head>
<body>
  <div class="noise"></div>
  <main class="app">
    <header class="brand">
      <div class="brand-lockup"><span>AI피셜</span><small>오늘의 판정</small></div>
      <span class="mode-badge"><i></i><span class="mode-full">개발판 · 5가지 게임</span><span class="mode-short">개발판</span></span>
    </header>

    <section id="landing">
      <div class="landing-shell">
        <div class="landing-intro">
          <p class="hero-kicker">친구끼리 바로 붙는 AI 게임</p>
          <h1 class="hero">오늘,<br><span>누가 이김?</span></h1>
          <p class="lead">찍고 우기면 AI가 순위를 냅니다.</p>
        </div>
        <div class="panel entry-panel">
          <h2 class="entry-title">어떻게 시작할까요?</h2>
          <label class="field-label" for="name">닉네임</label>
          <input id="name" maxlength="12" placeholder="예: 만두대장" autocomplete="nickname">
          <div class="consent-box">
            <label class="entry-consent" for="baseConsent"><input id="baseConsent" type="checkbox"><span>만 19세 이상이며, 게임 입력의 Gemini 판정에 동의해요.</span></label>
            <details class="consent-details"><summary>전송·보관 안내</summary><p>닉네임·답변·AI 연기대결 사진은 판정을 위해 Google Gemini로 전송됩니다. 앱 서버는 사진 공개 종료 후 삭제를 시도하지만 Gemini 사업자 보관은 별개일 수 있으며, 동의 철회는 이미 전송된 처리에 소급되지 않습니다. 현재 무료 API에서는 전송 데이터가 제품 개선에 사용될 수 있어요. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">자세히 보기</a></p></details>
          </div>
          <p class="entry-choice-copy"><strong>내가 방을 열어요</strong><span>방을 만든 뒤 친구에게 코드를 공유해요.</span></p>
          <button id="create" class="button">내 방 만들기</button>
          <div class="entry-divider">초대받았다면</div>
          <label class="field-label" for="joinCode">친구에게 받은 ${PROTOTYPE_ROOM_CODE_LENGTH}자리 코드</label>
          <div class="join-row">
            <input id="joinCode" class="code-input" maxlength="${PROTOTYPE_ROOM_CODE_LENGTH}" placeholder="AB12" autocomplete="off" aria-label="초대 코드">
            <button id="join" class="button violet">코드로 입장</button>
          </div>
        </div>
        <div class="game-preview" aria-label="현재 플레이 가능한 게임">
          <div class="game-preview-row"><b>ACT</b><strong>AI 연기대결</strong><span>표정 · 사진</span></div>
          <div class="game-preview-row"><b>BAL</b><strong>지옥의 밸런스게임</strong><span>선택 · 변론</span></div>
          <div class="game-preview-row"><b>COOK</b><strong>오늘은 내가 요리사</strong><span>재료 · 생존</span></div>
          <div class="game-preview-row"><b>NAM</b><strong>이름 짓기</strong><span>성 · 말장난</span></div>
          <div class="game-preview-row"><b>PIC</b><strong>그림 제목 짓기</strong><span>공통 그림 · 엉뚱한 제목</span></div>
        </div>
      </div>
      <footer class="app-footer"><span>AI피셜 · 비공개 개발판</span><span>친구끼리 쓰는 개발 플레이테스트</span></footer>
    </section>

    <section id="room" class="hidden">
      <div class="room-head">
        <div class="room-code-wrap">
          <div><span class="micro-label">방 코드</span><span id="roomCode" class="room-code"></span></div>
          <button id="copy" class="button ghost" aria-label="초대 링크 복사">링크 복사</button>
          <button id="share" class="button ghost" aria-label="초대 링크 공유">공유</button>
        </div>
        <div class="room-actions"><span id="connection" class="connection"><i></i><span>연결 중</span></span><button id="leave" class="button ghost">나가기</button></div>
      </div>
      <div id="game" aria-live="polite"></div>
    </section>
  </main>
  <div id="toast" class="toast" role="alert" aria-live="assertive"></div>

  <script>
    var RHYTHM_CONFIG=${rhythmConfig};
    var PHOTO_EXPIRY_EARLY_MS=250,PHOTO_AUTO_CAPTURE_LEAD_MS=750,PHOTO_FETCH_RETRY_DELAY_MS=300,RESULT_REVEAL_MAX_STEP_MS=3000,WS_HEARTBEAT_INTERVAL_MS=15000,WS_HEARTBEAT_TIMEOUT_MS=40000,WS_RECONNECT_NOTICE_DELAY_MS=1800;
    var app={token:null,code:null,snapshot:null,serverClockOffsetMs:0,serverClockReady:false,bestClockRttMs:Infinity,socket:null,reconnectTimer:null,reconnectAttempt:0,connectionNoticeTimer:null,hasConnectedOnce:false,heartbeatTimer:null,lastPongAtMs:0,timer:null,busy:false,toastTimer:null,autoJudgeRound:null,autoCameraStartKey:null,autoCaptureKey:null,autoCaptureTimer:null,autoCaptureDiagnostics:{},captureDeadlineRenderedKey:null,answerDraftKey:null,answerDraft:'',photoBlob:null,photoPreviewUrl:null,photoCaptureInFlight:false,photoUploadInFlight:false,photoUploadUncertain:false,cameraStream:null,cameraVideo:null,actResultUrls:[],actPhotoExpiryTimer:null,rhythm:null,lastRhythmLayout:null,lastRhythmResultRound:null,rhythmFrame:null,rhythmTimers:[],audioContext:null,lastRenderedViewKey:null,resultRevealKey:null,resultRevealPollInFlight:false,resultRevealPollRetryAtMs:0};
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
    var el=function(id){return document.getElementById(id)};
    var esc=function(value){return String(value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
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
    var labels={PLAYTEST_CLOSED:'지금은 테스트 입장 시간이 아니에요.',RATE_LIMITED:'요청이 너무 많아요. 잠시 뒤 다시 시도해주세요.',AI_DISABLED:'AI 판정이 잠시 중단됐어요.',BODY_TIMEOUT:'전송 시간이 초과됐어요. 다시 촬영해주세요.',PAYLOAD_TOO_LARGE:'보낸 데이터가 너무 커요.',PLAYTEST_CONSENT_REQUIRED:'성인 확인과 Gemini 전송 동의가 모두 필요해요.',ROOM_NOT_FOUND:'방을 찾을 수 없어요. 코드를 다시 확인해주세요.',ROOM_FULL:'이 방은 이미 12명으로 가득 찼어요.',ROOM_CLOSED:'이미 종료된 방이에요.',INVALID_DISPLAY_NAME:'닉네임은 1~12자로 입력해주세요.',MIN_PLAYERS:'이 게임을 시작할 인원이 부족해요.',INVALID_GAME:'지원하지 않는 게임이에요.',CARD_SKIP_UNAVAILABLE:'카드는 아무도 입력하기 전 방장이 판당 한 번만 넘길 수 있어요.',INVALID_CHOICE:'A 또는 B를 골라주세요.',INVALID_VOTE:'본인을 제외한 현재 후보 중 한 명을 골라주세요.',PHOTO_CONSENT_REQUIRED:'사진 처리 동의가 먼저 필요해요.',INVALID_PHOTO:'사진을 처리하지 못했어요. 다시 촬영해주세요.',PHOTO_RETRY_PENDING:'이전 사진을 안전하게 지우는 중이에요. 잠시 뒤 다시 촬영해주세요.',PHOTO_ATTEMPTS_EXHAUSTED:'이번 판의 사진 제출 기회를 모두 사용했어요.',INVALID_ANSWER:'답변 내용을 확인하고 다시 제출해주세요.',ALREADY_SUBMITTED:'이미 선택 또는 답변을 제출했어요.',DEADLINE_EXPIRED:'아쉽지만 입력 시간이 끝났어요.',WAITING_FOR_ANSWERS:'아직 입력을 기다리는 참가자가 있어요.',MIN_VALID_ANSWERS:'제출된 답변이 없어 이번 판을 판정할 수 없어요.',NOT_READY:'모든 참가자가 리듬게임 준비를 눌러야 시작할 수 있어요.',NOT_YOUR_TURN:'지금은 다른 사람 차례예요.',STALE_TURN:'이미 지나간 차례의 입력이에요.',INVALID_RHYTHM_INPUT:'리듬 입력을 확인하지 못했어요.',NOT_HOST:'이 동작은 방장만 할 수 있어요.',INVALID_STATE:'지금 단계에서는 할 수 없는 동작이에요.',UNAUTHORIZED:'세션이 만료됐어요. 이름을 입력해 다시 들어가주세요.',REQUEST_FAILED:'서버 요청에 실패했어요.'};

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
    function rhythmServerNow(){return Date.now()+app.serverClockOffsetMs}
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
      if(!consent.checked){toast('성인 확인과 Gemini 전송 동의가 필요해요.');consent.focus();return null}
      sessionStorage.setItem('aipicial-base-consent','accepted');
      sessionStorage.setItem('aipicial-name',name);
      return {displayName:name,installId:installId,ageConfirmed:true,aiConsentAccepted:true};
    }
    function persistSession(){if(app.token&&app.code)sessionStorage.setItem('aipicial-session',JSON.stringify({token:app.token,code:app.code}))}
    function inviteUrl(){var url=new URL(location.origin+location.pathname);url.searchParams.set('room',app.code);return url.toString()}
    function expireSession(prefillRoomCode){
      var previousCode=app.code;
      sessionStorage.removeItem('aipicial-session');rhythmStop(false);clearAnswerDraft();clearPhotoPreview();clearActResultUrls();document.body.classList.remove('round-active');app.token=null;app.code=null;app.snapshot=null;app.busy=false;clearTimeout(app.reconnectTimer);clearConnectionNotice();app.hasConnectedOnce=false;stopHeartbeat();
      var socket=app.socket;app.socket=null;if(socket)socket.close();
      el('room').classList.add('hidden');el('landing').classList.remove('hidden');
      el('create').disabled=false;el('create').textContent='내 방 만들기';
      el('join').disabled=false;el('join').textContent='코드로 입장';
      el('leave').disabled=false;el('leave').textContent='나가기';
      el('joinCode').value=prefillRoomCode!==false&&previousCode?previousCode:'';setConnection('connecting');
    }
    async function enter(data){
      app.token=data.token;app.code=data.roomCode;app.hasConnectedOnce=false;clearConnectionNotice();setConnection('connecting');applySnapshot(data.snapshot);
      persistSession();history.replaceState(null,'',inviteUrl());
      el('landing').classList.add('hidden');el('room').classList.remove('hidden');
      el('roomCode').textContent=app.code;render();connect();window.scrollTo(0,0);
    }
    async function createRoom(){
      var body=identity();if(!body||app.busy)return;
      app.busy=true;el('create').disabled=true;el('create').textContent='방 만드는 중…';
      try{await enter(await api('/dev/api/rooms',{method:'POST',body:JSON.stringify(body)}))}catch(e){toast(e.message);app.busy=false;el('create').disabled=false;el('create').textContent='내 방 만들기'}
    }
    async function createNextRoom(button){
      var player=me();if(!player||app.busy)return;
      if(sessionStorage.getItem('aipicial-base-consent')!=='accepted'){
        var accepted=window.confirm('만 19세 이상이며, 게임 입력이 판정을 위해 Google Gemini로 전송되는 데 동의할까요?');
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
      rhythmStop(false);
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
    function people(showScore){
      var visibleParticipants=app.snapshot.state==='LOBBY'
        ?app.snapshot.participants.filter(function(p){return !p.left})
        :app.snapshot.participants;
      return '<div class="people">'+visibleParticipants.map(function(p){
        var doneLabel=app.snapshot.state==='CHOOSING'?'선택 완료':app.snapshot.state==='VOTING'||app.snapshot.state==='RUNOFF'?'투표 완료':app.snapshot.gameId==='ACT'||app.snapshot.gameId==='LIAR'?'촬영 완료':'제출 완료';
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
      var complete=done>=total;return '<div class="round-status"><div class="round-status-top"><strong><span class="status-count">'+done+'/'+total+'</span><span class="status-label">'+label+' 완료</span></strong><span>'+(complete?completeLabel:pendingLabel)+'</span></div><div class="progress"><span style="width:'+(done/Math.max(1,total)*100)+'%"></span></div><details class="roster-details"><summary>참가자 현황</summary>'+people(false)+'</details></div>';
    }
    function scoreboard(){
      var rows=app.snapshot.standings||[];
      if(!rows.length||rows.every(function(p){return p.totalStars===0}))return '<p class="waiting-copy">아직 확정된 점수가 없어요.</p>';
      return '<div class="scoreboard">'+rows.map(function(p){return '<div class="score-row"><span class="score-rank">'+p.competitionRank+'위</span><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' (나)':'')+(p.left?' · 나감':'')+'</b><span class="star-total">'+p.totalStars+'점</span></div>'}).join('')+'</div>';
    }
    function rhythmFruit(id){return RHYTHM_CONFIG.fruits.find(function(fruit){return fruit.id===id})}
    function rhythmClearClock(){app.rhythmTimers.forEach(function(timer){clearTimeout(timer)});app.rhythmTimers=[];if(app.rhythmFrame!==null)cancelAnimationFrame(app.rhythmFrame);app.rhythmFrame=null}
    function rhythmQueue(callback,delay){var timer=setTimeout(callback,Math.max(0,delay));app.rhythmTimers.push(timer);return timer}
    function rhythmAudio(){
      if(app.audioContext)return app.audioContext;
      var AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass)return null;
      app.audioContext=new AudioContextClass();return app.audioContext;
    }
    function rhythmTone(frequency,duration,volume,type){
      var context=rhythmAudio();if(!context)return;
      var oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
      oscillator.type=type||'sine';oscillator.frequency.setValueAtTime(frequency,now);gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+duration);
    }
    function rhythmBeatSound(accent){rhythmTone(accent?880:540,.07,accent ? .11 : .065,'square')}
    function rhythmFailureSound(){rhythmTone(190,.32,.13,'sawtooth');rhythmQueue(function(){rhythmTone(125,.38,.1,'sawtooth')},110)}
    function rhythmFruitSound(id){
      var index=RHYTHM_CONFIG.fruits.findIndex(function(row){return row.id===id});if(index<0)return;
      var frequencies=[760,620,470,690,550],types=['triangle','square','sine','triangle','sine'];rhythmTone(frequencies[index],.115,.12,types[index]);
    }
    function rhythmGameLayout(){
      var result=RHYTHM_CONFIG.fruits.map(function(fruit){return fruit.id});
      for(var index=result.length-1;index>0;index--){var bytes=new Uint32Array(1);crypto.getRandomValues(bytes);var swap=bytes[0]%(index+1),value=result[index];result[index]=result[swap];result[swap]=value}
      var signature=result.join(':');if(signature===app.lastRhythmLayout){var first=result[0];result[0]=result[1];result[1]=first;signature=result.join(':')}app.lastRhythmLayout=signature;return result;
    }
    function rhythmPhaseBeatCount(){
      var rhythm=app.rhythm;if(!rhythm)return 0;
      if(rhythm.phase==='COUNTDOWN')return RHYTHM_CONFIG.countInBeats;
      if(rhythm.phase==='PREP')return RHYTHM_CONFIG.preparationBeats;
      return rhythm.pattern?rhythm.pattern.length:0;
    }
    function rhythmBeatBarsHtml(count){
      var bars=[];for(var start=0;start<count;start+=4){var cells=[];for(var index=start;index<Math.min(count,start+4);index++)cells.push('<span class="beat-cell" data-rhythm-beat="'+index+'">○</span>');bars.push('<div class="beat-bar">'+cells.join('')+'</div>')}return '<div class="beat-bars">'+bars.join('')+'</div>';
    }
    function rhythmFailureTitle(reason){
      var titles={WRONG_FRUIT:['과일 바구니 대참사','손가락이 과일을 배신했다'],REST_INPUT:['참지 못한 손가락','쉼표에 과일 투척'],EARLY_OR_LATE:['마음이 박자보다 앞섰다','과일 열차를 놓쳤다'],MISSING:['손가락이 잠시 파업했다','과일이 기다리다 떠났다'],EXTRA_INPUT:['열정이 한 번 넘쳤다','손가락 과속'],APP_HIDDEN:['리듬이 화면 밖으로 탈출했다']};
      var pool=titles[reason]||['리듬 증발'];var bytes=new Uint32Array(1);crypto.getRandomValues(bytes);return pool[bytes[0]%pool.length];
    }
    function rhythmFailureLabel(reason){return{WRONG_FRUIT:'틀린 과일',REST_INPUT:'쉼표 입력',EARLY_OR_LATE:'빠름 또는 늦음',MISSING:'입력 누락',EXTRA_INPUT:'중복 입력',DISCONNECTED:'연결 종료',APP_HIDDEN:'화면 이탈'}[reason]||'판정 실패'}
    function rhythmStop(returnToLobby){
      rhythmClearClock();app.rhythm=null;document.body.classList.remove('rhythm-active');
      if(returnToLobby)render();
    }
    function rhythmFinish(reason,beatIndex){
      var rhythm=app.rhythm;if(!rhythm||!rhythm.running)return;
      rhythm.running=false;rhythm.phase='RESULT';rhythm.failureReason=reason;rhythm.failureTitle=rhythmFailureTitle(reason);rhythm.failedBeat=beatIndex;
      if(Array.isArray(rhythm.marks)&&Number.isInteger(beatIndex)&&beatIndex>=0&&beatIndex<rhythm.marks.length)rhythm.marks[beatIndex]='✕';
      rhythmClearClock();rhythmFailureSound();if(navigator.vibrate)navigator.vibrate([90,50,150]);renderRhythmPractice();
    }
    function rhythmAdvanceDifficulty(){
      var rhythm=app.rhythm;if(rhythm.direction==='UP'){if(rhythm.level<8)rhythm.level++;else{rhythm.level=7;rhythm.direction='DOWN'}}else if(rhythm.level>1)rhythm.level--;else{rhythm.level=2;rhythm.direction='UP';rhythm.bpm=Math.min(RHYTHM_CONFIG.maximumBpm,rhythm.bpm+RHYTHM_CONFIG.bpmStepAfterCycle)}
      rhythm.maxLevel=Math.max(rhythm.maxLevel,rhythm.level);rhythm.maxBpm=Math.max(rhythm.maxBpm,rhythm.bpm);
    }
    function rhythmSchedulePhase(phase,beatCount,startAt,onComplete){
      var rhythm=app.rhythm;if(!rhythm||!rhythm.running)return;
      rhythmClearClock();rhythm.generation++;var generation=rhythm.generation;rhythm.phase=phase;rhythm.phaseStartAt=startAt;rhythm.phaseBeatCount=beatCount;rhythm.beatDurationMs=60000/rhythm.bpm;rhythm.phaseEndAt=startAt+beatCount*rhythm.beatDurationMs;
      renderRhythmPractice();
      for(var index=0;index<beatCount;index++){(function(beat){rhythmQueue(function(){if(app.rhythm&&app.rhythm.generation===generation&&app.rhythm.running)rhythmBeatSound(beat%4===0)},startAt+beat*rhythm.beatDurationMs-performance.now())})(index)}
      function frame(){if(!app.rhythm||app.rhythm.generation!==generation||!app.rhythm.running)return;rhythmUpdateFrame(generation);app.rhythmFrame=requestAnimationFrame(frame)}
      app.rhythmFrame=requestAnimationFrame(frame);
      rhythmQueue(function(){if(app.rhythm&&app.rhythm.generation===generation&&app.rhythm.running)onComplete(rhythm.phaseEndAt)},rhythm.phaseEndAt-performance.now());
    }
    function rhythmBeginPreparation(startAt){
      var rhythm=app.rhythm;if(!rhythm||!rhythm.running)return;rhythm.pattern=RHYTHM_CONFIG.patterns[rhythm.level-1].slice();rhythm.marks=[];rhythm.feedback='이번 판의 과일 위치는 그대로예요';rhythm.feedbackKind='';
      if(RHYTHM_CONFIG.preparationBeats===0){rhythmBeginTurn(startAt);return}
      rhythmSchedulePhase('PREP',RHYTHM_CONFIG.preparationBeats,startAt,rhythmBeginTurn);
    }
    function rhythmBeginTurn(startAt){
      var rhythm=app.rhythm;if(!rhythm||!rhythm.running)return;rhythm.consumed=new Array(rhythm.pattern.length).fill(false);rhythm.acceptedAt=new Array(rhythm.pattern.length).fill(null);rhythm.marks=new Array(rhythm.pattern.length).fill('');rhythm.feedback='정답은 보이지 않아요. 박자를 기억하세요';rhythm.feedbackKind='';
      rhythmSchedulePhase('TURN',rhythm.pattern.length,startAt,function(endAt){
        if(!app.rhythm||!app.rhythm.running)return;var required=app.rhythm.pattern.reduce(function(total,fruit){return total+(fruit?1:0)},0),done=app.rhythm.consumed.filter(Boolean).length;if(done!==required){rhythmFinish('MISSING',app.rhythm.pattern.findIndex(function(fruit,index){return fruit&&!app.rhythm.consumed[index]}));return}app.rhythm.completedTurns++;rhythmAdvanceDifficulty();rhythmBeginPreparation(endAt);
      });
    }
    function rhythmUpdateFrame(generation){
      var rhythm=app.rhythm;if(!rhythm||rhythm.generation!==generation)return;var now=performance.now(),duration=rhythm.beatDurationMs,index=Math.floor((now-rhythm.phaseStartAt)/duration);rhythm.activeBeat=index>=0&&index<rhythm.phaseBeatCount?index:-1;
      if(rhythm.phase==='TURN'){
        for(var beat=0;beat<rhythm.pattern.length;beat++){
          var targetAt=rhythm.phaseStartAt+beat*duration;
          if(rhythm.pattern[beat]===null&&now>targetAt+RHYTHM_CONFIG.judgmentWindowMs&&rhythm.marks[beat]==='')rhythm.marks[beat]='—';
          var lateWindow=RHYTHM_CONFIG.judgmentWindowMs;if(rhythm.pattern[beat]!==null&&rhythm.pattern[beat+1]===null)lateWindow=Math.max(lateWindow,duration/2+RHYTHM_CONFIG.restBoundaryGraceMs);
          if(rhythm.pattern[beat]!==null&&!rhythm.consumed[beat]&&now>targetAt+lateWindow){rhythmFinish('MISSING',beat);return}
        }
      }
      rhythmPaintBeatTrack();
    }
    function rhythmPaintBeatTrack(){
      var rhythm=app.rhythm;if(!rhythm)return;document.querySelectorAll('[data-rhythm-beat]').forEach(function(node){var index=Number(node.getAttribute('data-rhythm-beat')),mark=rhythm.marks&&rhythm.marks[index]||'';node.className='beat-cell';if(index===rhythm.activeBeat)node.classList.add('active');if(mark==='—')node.classList.add('rest');else if(mark==='✕')node.classList.add('miss');else if(mark){node.classList.add('hit')}node.textContent=mark||((rhythm.phase==='COUNTDOWN'||rhythm.phase==='PREP')?String(index+1):'○')});
      var feedback=el('rhythmFeedback');if(feedback){feedback.textContent=rhythm.feedback||'';feedback.className='rhythm-feedback '+(rhythm.feedbackKind||'')}
    }
    function rhythmTap(fruitId){
      var rhythm=app.rhythm;if(!rhythm||!rhythm.running||rhythm.phase!=='TURN')return;var now=performance.now(),duration=rhythm.beatDurationMs,nearest=Math.round((now-rhythm.phaseStartAt)/duration),usedRestGrace=false;
      if(nearest<0||nearest>=rhythm.pattern.length){rhythmFinish('EARLY_OR_LATE',Math.max(0,Math.min(rhythm.pattern.length-1,nearest)));return}
      if(rhythm.pattern[nearest]===null){var rescued=[nearest-1,nearest+1].filter(function(index){if(index<0||index>=rhythm.pattern.length||rhythm.pattern[index]!==fruitId||rhythm.consumed[index])return false;var distance=Math.abs(now-(rhythm.phaseStartAt+index*duration));return distance<=duration/2+RHYTHM_CONFIG.restBoundaryGraceMs}).sort(function(left,right){return Math.abs(now-(rhythm.phaseStartAt+left*duration))-Math.abs(now-(rhythm.phaseStartAt+right*duration))});if(rescued.length){nearest=rescued[0];usedRestGrace=true}}
      var delta=now-(rhythm.phaseStartAt+nearest*duration),absolute=Math.abs(delta),allowedWindow=usedRestGrace?Math.max(RHYTHM_CONFIG.judgmentWindowMs,duration/2+RHYTHM_CONFIG.restBoundaryGraceMs):RHYTHM_CONFIG.judgmentWindowMs;if(absolute>allowedWindow){rhythmFinish('EARLY_OR_LATE',nearest);return}
      if(rhythm.pattern[nearest]===null){rhythmFinish('REST_INPUT',nearest);return}
      if(rhythm.consumed[nearest]){if(now-rhythm.acceptedAt[nearest]<=RHYTHM_CONFIG.debounceMs)return;rhythmFinish('EXTRA_INPUT',nearest);return}
      if(rhythm.pattern[nearest]!==fruitId){rhythmFinish('WRONG_FRUIT',nearest);return}
      rhythm.consumed[nearest]=true;rhythm.acceptedAt[nearest]=now;var fruit=rhythmFruit(fruitId);rhythm.marks[nearest]=fruit?fruit.emoji:'✓';rhythm.feedback=usedRestGrace?'GOOD · 쉼표 경계 구제':absolute<=RHYTHM_CONFIG.perfectWindowMs?'PERFECT · '+Math.round(delta)+'ms':'GOOD · '+Math.round(delta)+'ms';rhythm.feedbackKind=absolute<=RHYTHM_CONFIG.perfectWindowMs&&!usedRestGrace?'perfect':'';rhythmFruitSound(fruitId);if(navigator.vibrate)navigator.vibrate(28);var button=document.querySelector('[data-rhythm-fruit="'+fruitId+'"]');if(button){button.classList.add('flash');rhythmQueue(function(){button.classList.remove('flash')},130)}rhythmPaintBeatTrack();
    }
    function renderRhythmPractice(){
      var rhythm=app.rhythm;if(!rhythm)return;var game=el('game');app.busy=false;el('leave').disabled=false;el('leave').textContent='나가기';
      if(rhythm.phase==='RESULT'){
        game.innerHTML='<div class="rhythm-result"><div class="result-emoji">🍉</div><span class="micro-label">1인 플레이 결과</span><h2>'+esc(rhythm.failureTitle)+'</h2><p>'+esc(rhythmFailureLabel(rhythm.failureReason))+' · 1인 플레이는 감점하지 않아요.</p><div class="rhythm-result-grid"><div><span>성공한 턴</span><b>'+rhythm.completedTurns+'</b></div><div><span>도달 난이도</span><b>'+rhythm.maxLevel+'</b></div><div><span>최고 속도</span><b>'+rhythm.maxBpm+'</b></div></div></div><div class="panel"><div class="result-actions"><button id="rhythmRestart" class="button">다시 시작</button><button id="rhythmExit" class="button dark">다른 게임 고르기</button></div><p class="waiting-copy">현재 판정창 ±'+RHYTHM_CONFIG.judgmentWindowMs+'ms · 쉼표 경계 구제 '+RHYTHM_CONFIG.restBoundaryGraceMs+'ms</p></div>';
        el('rhythmRestart').onclick=startRhythmPractice;el('rhythmExit').onclick=function(){rhythmStop(true)};return;
      }
      var phaseTitle=rhythm.phase==='COUNTDOWN'?'4박 뒤 시작':rhythm.phase==='PREP'?'2박 동안 박자 준비':'LEVEL '+rhythm.level+' · 내 차례';var phaseCopy=rhythm.phase==='COUNTDOWN'?'소리를 켜고 박자를 느껴보세요.':rhythm.phase==='PREP'?'과일 위치는 바뀌지 않아요.':'박자에 맞는 과일을 눌러주세요.';
      var board='<div class="fruit-board">'+rhythm.layout.map(function(id){var fruit=rhythmFruit(id);return '<button class="fruit-button" data-rhythm-fruit="'+id+'" '+(rhythm.phase==='TURN'?'':'disabled')+'><span class="fruit-emoji">'+fruit.emoji+'</span><span class="fruit-label">'+fruit.label+'</span></button>'}).join('')+'</div>';
      game.innerHTML='<div class="rhythm-shell"><div class="panel"><div class="rhythm-hud"><div class="rhythm-stat"><span>LEVEL</span><b>'+rhythm.level+'</b></div><div class="rhythm-stat"><span>BPM</span><b>'+rhythm.bpm+'</b></div><div class="rhythm-stat"><span>SUCCESS</span><b>'+rhythm.completedTurns+'</b></div></div></div><div class="panel"><div class="rhythm-callout"><span class="micro-label">딸기당근수박참외메론</span><h2>'+phaseTitle+'</h2><p>'+phaseCopy+'</p></div><div style="margin-top:var(--space-lg)">'+rhythmBeatBarsHtml(rhythmPhaseBeatCount())+'</div><div id="rhythmFeedback" class="rhythm-feedback" style="margin-top:var(--space-sm)">'+esc(rhythm.feedback||'')+'</div></div><div class="panel">'+board+'</div></div>';
      document.querySelectorAll('[data-rhythm-fruit]').forEach(function(button){button.onclick=function(){rhythmTap(button.getAttribute('data-rhythm-fruit'))}});rhythmPaintBeatTrack();
    }
    function startRhythmPractice(){
      if(!app.snapshot)return;var active=app.snapshot.participants.filter(function(player){return !player.left&&player.connected});if(active.length!==1){toast('1인 손맛 검수는 방에 혼자 있을 때 시작할 수 있어요.');return}
      rhythmStop(false);document.body.classList.add('rhythm-active');window.scrollTo(0,0);var context=rhythmAudio();if(context&&context.state==='suspended')context.resume();app.rhythm={mode:'SOLO',phase:'COUNTDOWN',running:true,generation:0,level:1,direction:'UP',bpm:RHYTHM_CONFIG.baseBpm,maxLevel:1,maxBpm:RHYTHM_CONFIG.baseBpm,completedTurns:0,layout:rhythmGameLayout(),pattern:[],marks:[],consumed:[],acceptedAt:[],feedback:'소리를 켜고 준비하세요',feedbackKind:'',activeBeat:-1,failureReason:null,failureTitle:null,failedBeat:null};var startAt=performance.now()+180;rhythmSchedulePhase('COUNTDOWN',RHYTHM_CONFIG.countInBeats,startAt,rhythmBeginPreparation);
    }
    function rhythmMultiplayerMarks(rhythmView,pattern){
      var marks=new Array(pattern.length).fill('');(rhythmView.acceptedBeatIndices||[]).forEach(function(index){var fruit=rhythmFruit(pattern[index]);if(fruit)marks[index]=fruit.emoji});return marks;
    }
    function syncRhythmMultiplayer(){
      var s=app.snapshot,r=s&&s.rhythm;if(!s||s.gameId!=='RHY'||s.state!=='PLAYING'||!r)return null;
      var key=r.turnId+':'+r.phase+':'+r.turnStartAtMs,pattern=RHYTHM_CONFIG.patterns[r.level-1].slice();
      if(!app.rhythm||app.rhythm.mode!=='MULTI'||app.rhythm.syncKey!==key){
        rhythmClearClock();document.body.classList.add('rhythm-active');var runtime={mode:'MULTI',syncKey:key,running:r.phase==='PLAYING',phase:r.phase==='PAUSED'?'PAUSED':rhythmServerNow()<r.turnStartAtMs&&r.turnNumber===1?'COUNTDOWN':'TURN',turnId:r.turnId,turnNumber:r.turnNumber,level:r.level,bpm:r.bpm,layout:r.layout.slice(),pattern:pattern,marks:rhythmMultiplayerMarks(r,pattern),consumed:new Array(pattern.length).fill(false),acceptedAt:new Array(pattern.length).fill(null),feedback:'',feedbackKind:'',activeBeat:-1,beatDurationMs:60000/r.bpm,phaseStartAt:performance.now()+(r.turnStartAtMs-rhythmServerNow()),nextSequenceNo:r.nextSequenceNo,generation:1};
        (r.acceptedBeatIndices||[]).forEach(function(index){runtime.consumed[index]=true});app.rhythm=runtime;
        if(r.phase==='PLAYING'){
          var now=rhythmServerNow(),duration=60000/r.bpm;
          if(r.turnNumber===1&&now<r.turnStartAtMs){for(var count=-RHYTHM_CONFIG.countInBeats;count<0;count++){(function(beat){rhythmQueue(function(){if(app.rhythm&&app.rhythm.syncKey===key)rhythmBeatSound(beat===-RHYTHM_CONFIG.countInBeats)},r.turnStartAtMs+beat*duration-rhythmServerNow())})(count)}}
          for(var beat=0;beat<pattern.length;beat++){(function(index){var delay=r.turnStartAtMs+index*duration-rhythmServerNow();if(delay>=-80)rhythmQueue(function(){if(app.rhythm&&app.rhythm.syncKey===key)rhythmBeatSound(index%4===0)},delay)})(beat)}
          function frame(){if(!app.rhythm||app.rhythm.mode!=='MULTI'||app.rhythm.syncKey!==key)return;rhythmPaintMultiplayer();app.rhythmFrame=requestAnimationFrame(frame)}app.rhythmFrame=requestAnimationFrame(frame);
        }
      }else{
        app.rhythm.marks=rhythmMultiplayerMarks(r,pattern);app.rhythm.nextSequenceNo=Math.max(app.rhythm.nextSequenceNo,r.nextSequenceNo);app.rhythm.running=r.phase==='PLAYING';
      }
      return app.rhythm;
    }
    function rhythmPaintMultiplayer(){
      var s=app.snapshot,r=s&&s.rhythm,runtime=app.rhythm;if(!s||!r||!runtime||runtime.mode!=='MULTI')return;var now=rhythmServerNow(),duration=60000/r.bpm,index=Math.floor((now-r.turnStartAtMs)/duration),beforeStart=now<r.turnStartAtMs;
      runtime.phase=r.phase==='PAUSED'?'PAUSED':beforeStart&&r.turnNumber===1?'COUNTDOWN':'TURN';runtime.activeBeat=!beforeStart&&r.phase==='PLAYING'&&index>=0&&index<r.beatCount?index:-1;rhythmPaintBeatTrack();
      var mine=r.currentParticipantId===s.meParticipantId,canTap=mine&&r.phase==='PLAYING'&&!beforeStart&&index<r.beatCount;document.querySelectorAll('[data-rhythm-multi-fruit]').forEach(function(button){button.disabled=!canTap});
      var title=el('rhythmPhaseTitle'),copy=el('rhythmPhaseCopy');
      if(title){
        if(r.phase==='PAUSED')title.textContent='잠시 멈춤';
        else if(beforeStart&&r.turnNumber===1)title.textContent=Math.max(1,Math.ceil((r.turnStartAtMs-now)/duration))+'박 뒤 시작';
        else title.textContent=mine?'내 차례':'지금은 '+participantName(r.currentParticipantId)+' 차례';
      }
      if(copy){
        if(r.phase==='PAUSED'){var seconds=Math.max(0,Math.ceil(((r.reconnectDeadlineMs||now)-now)/1000));copy.textContent=participantName(r.reconnectParticipantId)+' 재접속 대기 · '+seconds+'초'}
        else if(beforeStart)copy.textContent='섞인 과일 위치를 확인하세요.';
        else copy.textContent=mine?'정답은 보이지 않아요. 박자에 맞춰 누르세요.':'다음 차례: '+participantName(r.nextParticipantId);
      }
    }
    function rhythmLocalBeatForFruit(runtime,fruitId,inputAtMs){
      var duration=runtime.beatDurationMs,nearest=Math.round((inputAtMs-(app.snapshot.rhythm.turnStartAtMs))/duration),pattern=runtime.pattern;if(nearest<0||nearest>=pattern.length)return null;if(pattern[nearest]===null){var rescued=[nearest-1,nearest+1].filter(function(index){return index>=0&&index<pattern.length&&pattern[index]===fruitId&&Math.abs(inputAtMs-(app.snapshot.rhythm.turnStartAtMs+index*duration))<=duration/2+RHYTHM_CONFIG.restBoundaryGraceMs});if(rescued.length)nearest=rescued[0]}return pattern[nearest]===fruitId?nearest:null;
    }
    async function rhythmMultiplayerTap(fruitId){
      var s=app.snapshot,r=s&&s.rhythm,runtime=app.rhythm;if(!s||!r||!runtime||runtime.mode!=='MULTI'||r.phase!=='PLAYING'||r.currentParticipantId!==s.meParticipantId)return;var inputAtMs=Math.round(rhythmServerNow()),sequenceNo=runtime.nextSequenceNo++,localBeat=rhythmLocalBeatForFruit(runtime,fruitId,inputAtMs);if(localBeat!==null){var fruit=rhythmFruit(fruitId);runtime.marks[localBeat]=fruit?fruit.emoji:'✓';runtime.feedback='입력 확인 중…';rhythmFruitSound(fruitId);rhythmPaintBeatTrack()}try{var snapshot=await api('/dev/api/rooms/'+app.code+'/rhythm-tap',{method:'POST',body:JSON.stringify({turnId:r.turnId,fruit:fruitId,sequenceNo:sequenceNo,inputAtMs:inputAtMs})});if(applySnapshot(snapshot))render()}catch(error){if(error.message==='STALE_TURN'){await poll();return}toast(error.message);await poll()}
    }
    function renderRhythmMultiplayer(){
      var s=app.snapshot,r=s.rhythm,runtime=syncRhythmMultiplayer();if(!r||!runtime)return;clearInterval(app.timer);var game=el('game'),currentName=participantName(r.currentParticipantId),mine=r.currentParticipantId===s.meParticipantId,paused=r.phase==='PAUSED',beforeStart=rhythmServerNow()<r.turnStartAtMs&&r.turnNumber===1;var board='<div class="fruit-board">'+r.layout.map(function(id){var fruit=rhythmFruit(id);return '<button class="fruit-button" data-rhythm-multi-fruit="'+id+'" disabled><span class="fruit-emoji">'+fruit.emoji+'</span><span class="fruit-label">'+fruit.label+'</span></button>'}).join('')+'</div>';
      game.innerHTML='<div class="rhythm-shell"><div class="panel"><div class="rhythm-hud"><div class="rhythm-stat"><span>LEVEL</span><b>'+r.level+'</b></div><div class="rhythm-stat"><span>BPM</span><b>'+r.bpm+'</b></div><div class="rhythm-stat"><span>TURN</span><b>'+r.turnNumber+'</b></div></div></div><div class="panel"><div class="rhythm-callout"><span class="micro-label">'+(mine?'ACTIVE PLAYER · 나':'ACTIVE PLAYER · '+esc(currentName))+'</span><h2 id="rhythmPhaseTitle">'+(paused?'잠시 멈춤':beforeStart?'4박 뒤 시작':mine?'내 차례':'지금은 '+esc(currentName)+' 차례')+'</h2><p id="rhythmPhaseCopy">'+(paused?'재접속을 기다리는 중이에요.':beforeStart?'섞인 과일 위치를 확인하세요.':mine?'정답은 보이지 않아요. 박자에 맞춰 누르세요.':'다음 차례: '+esc(participantName(r.nextParticipantId)))+'</p></div><div style="margin-top:var(--space-sm)">'+rhythmBeatBarsHtml(r.beatCount)+'</div><div id="rhythmFeedback" class="rhythm-feedback" style="margin-top:var(--space-xs)">'+esc(runtime.feedback||'')+'</div></div><div class="panel">'+board+'</div></div>';
      document.querySelectorAll('[data-rhythm-multi-fruit]').forEach(function(button){button.onclick=function(){rhythmMultiplayerTap(button.getAttribute('data-rhythm-multi-fruit'))}});rhythmPaintMultiplayer();
    }
    function cameraStreamLive(){return !!(app.cameraStream&&app.cameraStream.getVideoTracks().some(function(track){return track.readyState==='live'}))}
    function cameraPreviewCurrent(video){return !!(video&&video.isConnected&&video===app.cameraVideo&&video.srcObject===app.cameraStream&&cameraStreamLive())}
    function playCameraPreview(video,attempt){
      if(!cameraPreviewCurrent(video))return;video.muted=true;video.autoplay=true;video.playsInline=true;var playback=video.play();if(!playback||typeof playback.then!=='function'){scheduleActAutoCapture();return}playback.then(function(){if(!cameraPreviewCurrent(video))return;var resume=el('resumeCameraPreview');if(resume)resume.hidden=true;scheduleActAutoCapture()}).catch(function(){if(!cameraPreviewCurrent(video))return;if(attempt<2){setTimeout(function(){playCameraPreview(video,attempt+1)},120);return}var resume=el('resumeCameraPreview');if(resume)resume.hidden=false;reportActCaptureDiagnostic('PLAY_FAILED');toast('카메라 화면을 한 번 눌러 켜주세요.')})
    }
    function clearActAutoCaptureTimer(){if(app.autoCaptureTimer)clearTimeout(app.autoCaptureTimer);app.autoCaptureTimer=null}
    function reportActCaptureDiagnostic(event){var s=app.snapshot,key=s&&s.roundId+':'+event;if(!s||s.gameId!=='ACT'||app.autoCaptureDiagnostics[key])return;app.autoCaptureDiagnostics[key]=true;if(app.socket&&app.socket.readyState===WebSocket.OPEN)try{app.socket.send('ACT_CAPTURE_DIAG:'+event)}catch(_){}}
    function stopCamera(){clearActAutoCaptureTimer();app.cameraVideo=null;if(app.cameraStream){app.cameraStream.getTracks().forEach(function(track){track.stop()});app.cameraStream=null}}
    function clearPhotoPreview(){stopCamera();if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoPreviewUrl=null;app.photoBlob=null}
    function clearActResultUrls(){if(app.actPhotoExpiryTimer)clearTimeout(app.actPhotoExpiryTimer);app.actPhotoExpiryTimer=null;app.actResultUrls.forEach(function(url){URL.revokeObjectURL(url)});app.actResultUrls=[]}
    function expireVisiblePhotos(){clearActResultUrls();document.querySelectorAll('img.act-photo,[data-room-photo]').forEach(function(node){var replacement=document.createElement('div');replacement.className='photo-placeholder';replacement.textContent='사진 공개 시간이 끝났어요.';node.replaceWith(replacement)})}
    function captureDeadlinePassed(){return !!(app.snapshot&&app.snapshot.state==='CAPTURING'&&Number.isFinite(app.snapshot.deadlineMs)&&rhythmServerNow()+PHOTO_EXPIRY_EARLY_MS>=app.snapshot.deadlineMs)}
    function photoCaptureContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!(current&&current.submitted)&&!captureDeadlinePassed()}
    function photoUploadDeadlinePassed(){var s=app.snapshot,deadline=s&&Number.isFinite(s.photoUploadDeadlineMs)?s.photoUploadDeadlineMs:s&&s.deadlineMs;return !!(s&&s.state==='CAPTURING'&&Number.isFinite(deadline)&&rhythmServerNow()+PHOTO_EXPIRY_EARLY_MS>=deadline)}
    function photoUploadContextActive(roundId){var s=app.snapshot;if(!s)return false;var current=s.participants.find(function(p){return p.participantId===s.meParticipantId});return document.visibilityState==='visible'&&s.state==='CAPTURING'&&s.roundId===roundId&&s.meRoundEligible===true&&!(current&&current.submitted)&&!photoUploadDeadlinePassed()}
    function photoRevealRemaining(expiresAt){return Number.isFinite(expiresAt)?Math.max(0,expiresAt-rhythmServerNow()-PHOTO_EXPIRY_EARLY_MS):0}
    function photoDelay(ms){return new Promise(function(resolve){setTimeout(resolve,ms)})}
    function canvasBlob(canvas,quality){return new Promise(function(resolve,reject){canvas.toBlob(function(blob){if(blob)resolve(blob);else reject(new Error('INVALID_PHOTO'))},'image/jpeg',quality)})}
    function cameraErrorMessage(error){if(error&&error.name==='NotAllowedError')return 'Chrome 주소창의 카메라 권한을 허용한 뒤 다시 눌러주세요.';if(error&&error.name==='NotFoundError')return '전면 카메라를 찾지 못했어요.';if(error&&error.name==='NotReadableError')return '다른 앱이 카메라를 사용 중일 수 있어요. 다른 앱을 닫고 다시 시도해주세요.';return '전면 카메라를 시작하지 못했어요.'}
    async function startCamera(button){
      var roundId=app.snapshot&&app.snapshot.roundId;if(!photoCaptureContextActive(roundId)){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}if(app.cameraStream&&!cameraStreamLive())stopCamera();if(app.busy||cameraStreamLive())return;if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('이 브라우저에서는 전면 카메라 촬영을 사용할 수 없어요.');return}
      app.busy=true;if(button){button.disabled=true;button.textContent='카메라 연결 중…'}
      try{var stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:960},height:{ideal:1280}}});if(!photoCaptureContextActive(roundId)){stream.getTracks().forEach(function(track){track.stop()});app.busy=false;clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}app.cameraStream=stream;app.busy=false;render()}catch(error){app.busy=false;stopCamera();reportActCaptureDiagnostic('CAMERA_START_FAILED');toast(cameraErrorMessage(error));render()}
    }
    function maybeAutoStartActCamera(){var s=app.snapshot,current=s&&me(),key=s&&s.roundId+':'+s.deadlineMs;if(app.cameraStream&&!cameraStreamLive())stopCamera();if(!s||s.gameId!=='ACT'||s.state!=='CAPTURING'||s.myPhotoConsentAccepted!==true||s.meRoundEligible!==true||current&&current.submitted||cameraStreamLive()||app.busy||app.photoUploadUncertain||captureDeadlinePassed()||app.autoCameraStartKey===key)return;app.autoCameraStartKey=key;startCamera(el('startCamera'))}
    function retryActAutoCapture(key,roundId){if(app.autoCaptureTimer||photoUploadDeadlinePassed()){if(photoUploadDeadlinePassed())reportActCaptureDiagnostic('MISSED_DEADLINE');return}app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},100)}
    function attemptActAutoCapture(key,roundId){var s=app.snapshot,current=s&&me();if(!s||s.gameId!=='ACT'||s.state!=='CAPTURING'||s.roundId!==roundId||s.meRoundEligible!==true||current&&current.submitted||app.photoUploadUncertain||app.autoCaptureKey===key)return;if(photoUploadDeadlinePassed()){reportActCaptureDiagnostic('MISSED_DEADLINE');return}if(document.visibilityState!=='visible'){reportActCaptureDiagnostic('WAIT_HIDDEN');retryActAutoCapture(key,roundId);return}if(!cameraStreamLive()){reportActCaptureDiagnostic('WAIT_NO_STREAM');retryActAutoCapture(key,roundId);return}if(app.busy||app.photoCaptureInFlight||app.photoUploadInFlight){reportActCaptureDiagnostic('WAIT_BUSY');retryActAutoCapture(key,roundId);return}var video=el('cameraPreview')||app.cameraVideo;if(!video||video.videoWidth<1||video.videoHeight<1){reportActCaptureDiagnostic('WAIT_NO_FRAME');retryActAutoCapture(key,roundId);return}app.autoCaptureKey=key;reportActCaptureDiagnostic('STARTED');var countdownValue=el('captureCountdownValue');if(countdownValue)countdownValue.textContent='0';captureCameraPhoto(el('takePhoto'),true,video)}
    function scheduleActAutoCapture(){clearActAutoCaptureTimer();var s=app.snapshot,current=s&&me();if(!s||s.gameId!=='ACT'||s.state!=='CAPTURING'||!Number.isFinite(s.deadlineMs)||s.meRoundEligible!==true||current&&current.submitted||!cameraStreamLive()||app.photoUploadUncertain)return;var key=s.roundId+':'+s.deadlineMs,roundId=s.roundId,delay=Math.max(0,s.deadlineMs-rhythmServerNow()-PHOTO_AUTO_CAPTURE_LEAD_MS);reportActCaptureDiagnostic('SCHEDULED');app.autoCaptureTimer=setTimeout(function(){app.autoCaptureTimer=null;attemptActAutoCapture(key,roundId)},delay)}
    async function captureCameraPhoto(button,allowUploadGrace,videoOverride){
      var roundId=app.snapshot&&app.snapshot.roundId,initialContext=allowUploadGrace?photoUploadContextActive(roundId):photoCaptureContextActive(roundId);if(!initialContext){clearPhotoPreview();if(captureDeadlinePassed())toast('DEADLINE_EXPIRED');render();return}
      var video=videoOverride||el('cameraPreview')||app.cameraVideo;if(!video||!cameraStreamLive()||video.videoWidth<1||video.videoHeight<1){toast('카메라 화면을 준비 중이에요. 잠시 뒤 다시 눌러주세요.');return}
      if(app.busy)return;app.busy=true;app.photoCaptureInFlight=true;if(button){button.disabled=true;button.textContent='사진 만드는 중…'}
      try{var longest=Math.max(video.videoWidth,video.videoHeight),scale=Math.min(1,640/longest),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));var context=canvas.getContext('2d',{alpha:false});if(!context)throw new Error('INVALID_PHOTO');context.fillStyle='#000';context.fillRect(0,0,canvas.width,canvas.height);context.translate(canvas.width,0);context.scale(-1,1);context.drawImage(video,0,0,canvas.width,canvas.height);stopCamera();var blob=null,qualities=[.82,.72,.62,.52];for(var i=0;i<qualities.length;i++){blob=await canvasBlob(canvas,qualities[i]);if(!photoUploadContextActive(roundId)){app.busy=false;app.photoCaptureInFlight=false;clearPhotoPreview();reportActCaptureDiagnostic('BLOB_MISSED_DEADLINE');toast('DEADLINE_EXPIRED');render();return}if(blob.size<=512000)break}if(!blob||blob.size>512000)throw new Error('INVALID_PHOTO');if(app.photoPreviewUrl)URL.revokeObjectURL(app.photoPreviewUrl);app.photoBlob=blob;app.photoPreviewUrl=URL.createObjectURL(blob);app.busy=false;app.photoCaptureInFlight=false;render();await uploadPhoto(button)}catch(_){app.busy=false;app.photoCaptureInFlight=false;reportActCaptureDiagnostic('CAPTURE_FAILED');toast('사진을 만들지 못했어요. 전면 카메라로 다시 촬영해주세요.');render()}
    }
    async function uploadPhoto(button){
      if(photoUploadDeadlinePassed()){clearPhotoPreview();toast('DEADLINE_EXPIRED');render();return}if(app.busy||app.photoUploadUncertain||!app.photoBlob)return;app.busy=true;app.photoUploadInFlight=true;if(button){button.disabled=true;button.textContent='사진 전송 중…'}render();
      var controller=new AbortController(),uploadTimeout=setTimeout(function(){controller.abort('prototype-photo-upload-timeout')},7000);
      var responseReceived=false,validSnapshotReceived=false;
      try{
        var response=await fetch('/dev/api/rooms/'+app.code+'/photo',{method:'POST',headers:{Authorization:'Bearer '+app.token,'Content-Type':'image/jpeg','X-Photo-Bytes':String(app.photoBlob.size)},body:app.photoBlob,signal:controller.signal});
        responseReceived=true;var data;try{data=await response.json()}catch(_){data={error:'REQUEST_FAILED'}}if(!response.ok)throw new Error(data.error||'REQUEST_FAILED');if(!data||data.prototype!==true)throw new Error('REQUEST_FAILED');validSnapshotReceived=true;app.photoUploadInFlight=false;applySnapshot(data);clearPhotoPreview();render();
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
      clearActResultUrls();if(!app.snapshot)return;var visible=app.snapshot.gameId==='ACT'&&app.snapshot.state==='RESULTS'&&app.snapshot.resultRevealComplete===true||app.snapshot.gameId==='LIAR'&&['DISCUSSING','VOTING','RUNOFF','GUESSING','RESULTS'].includes(app.snapshot.state);if(!visible)return;var roundId=app.snapshot.roundId,expiresAt=app.snapshot.photoRevealDeadlineMs,remaining=photoRevealRemaining(expiresAt);if(remaining<=0){expireVisiblePhotos();return}app.actPhotoExpiryTimer=setTimeout(expireVisiblePhotos,remaining);
      document.querySelectorAll('[data-room-photo]').forEach(async function(node){
        var target=node.getAttribute('data-room-photo');if(target)await fetchVisiblePhoto(node,target,roundId,expiresAt,0);
      });
    }
    function liarPhotoGrid(){var ids=app.snapshot.liarVoteCandidateIds||[];return '<div class="result-list">'+app.snapshot.participants.filter(function(p){return ids.includes(p.participantId)}).map(function(p){return '<div class="result '+(p.participantId===app.snapshot.meParticipantId?'mine':'')+'"><div class="result-top"><b>'+esc(p.displayName)+(p.participantId===app.snapshot.meParticipantId?' (나)':'')+'</b></div><div class="photo-placeholder" data-room-photo="'+esc(p.participantId)+'">사진을 불러오는 중…</div></div>'}).join('')+'</div>'}
    function mockNote(){var s=app.snapshot,mode=s&&s.judgeMode;if(s&&s.gameId==='RHY')return '';if(s&&s.roundOutcome==='VOID_NAMING_AI_FAILURE')return '<div class="mock-note fallback"><b>판정 실패</b><span>이번 판 0점 · 같은 게임으로 다시 도전해 주세요.</span></div>';if(s&&s.roundOutcome==='VOID_AI_LIMIT_REACHED')return '<div class="mock-note"><b>AI 한도</b><span>오늘 판정 종료</span></div>';if(s&&['VOID_MIN_CHOICES','VOID_MIN_ARGUMENTS','VOID_MIN_PHOTOS','VOID_PHOTO_SAFETY_BLOCK','VOID_PHOTO_AI_FAILURE','VOID_MIN_VOTES','LIAR_PHOTO_MISSING'].includes(s.roundOutcome))return '<div class="mock-note"><b>판정 없음</b><span>이번 판 0점</span></div>';if(mode==='GEMINI_PENDING')return '<div class="mock-note live"><b>AI</b><span>Gemini 판정 대기</span></div>';if(mode==='GEMINI_3_5_FLASH_LITE')return '<div class="mock-note live"><b>AI</b><span>Gemini 판정 완료</span></div>';if(mode==='DETERMINISTIC_MOCK_FALLBACK')return '<div class="mock-note fallback"><b>대체 판정</b><span>Gemini 연결 실패</span></div>';return '<div class="mock-note"><b>테스트 판정</b><span>결과 재현 모드</span></div>'}
    function prepareRevealAudio(){try{var AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;if(!app.audioContext)app.audioContext=new AudioContext();if(app.audioContext.state==='suspended')app.audioContext.resume()}catch(_){}}
    function revealTone(finalTone){
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      prepareRevealAudio();var context=app.audioContext;if(context&&context.state==='running'){var oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;oscillator.type='square';oscillator.frequency.value=finalTone?880:520;gain.gain.setValueAtTime(finalTone?0.10:0.055,now);gain.gain.exponentialRampToValueAtTime(.0001,now+(finalTone?0.16:0.07));oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+(finalTone?0.17:0.08))}
      if(navigator.vibrate)navigator.vibrate(finalTone?[45,35,80]:24);
    }
    function isNamingGame(s){return s.gameId==='NAM'||s.gameId==='PIC'}
    function namingPrompt(s){var prompt=s.prompt||'',match=s.gameId==='NAM'?prompt.match(/성은 ‘([^’]+)’[.]? */):null;return (match?'<div class="naming-surname">성은 ‘'+esc(match[1])+'’</div>':'')+'<p class="naming-instruction">'+esc(match?'성까지 붙여 웃긴 이름을 써 주세요.':s.gameId==='PIC'?'이 그림에 엉뚱한 제목을 붙여 주세요.':prompt)+'</p>'}
    function namingPicture(s){return s.gameId==='PIC'&&s.pictureUrl?'<div class="naming-picture-wrap"><img class="naming-picture" src="'+esc(s.pictureUrl)+'" alt="모두에게 주어진 공통 그림"><div class="naming-picture-error" role="status" hidden><p>공통 그림을 불러오지 못했어요. 다시 불러와 주세요.</p><button class="button dark" data-retry-picture>그림 다시 불러오기</button></div></div>':''}
    function bindNamingPictures(){document.querySelectorAll('.naming-picture-wrap').forEach(function(wrap){var picture=wrap.querySelector('.naming-picture'),error=wrap.querySelector('.naming-picture-error'),retry=wrap.querySelector('[data-retry-picture]');var failed=function(){picture.style.display='none';error.hidden=false;retry.disabled=false;retry.textContent='그림 다시 불러오기'};picture.onerror=failed;picture.onload=function(){picture.style.display='block';error.hidden=true;retry.disabled=false;retry.textContent='그림 다시 불러오기'};retry.onclick=function(){retry.disabled=true;retry.textContent='그림 불러오는 중…';var url=new URL(picture.src,window.location.href);url.searchParams.set('retry',String(Date.now()));picture.src=url.toString()};if(picture.complete&&picture.naturalWidth===0)failed()})}
    function resultRevealRows(s){
      if(Number.isFinite(s.resultRevealStepMs))return (s.results||[]).slice();
      if(s.gameId==='COOK')return (s.results||[]).slice();
      return (s.results||[]).filter(function(row){return Number.isFinite(row.total)&&row.submitted!==false&&row.excluded!==true&&row.choiceSubmitted!==false}).slice().sort(function(a,b){return a.total-b.total||String(a.participantId).localeCompare(String(b.participantId))});
    }
    function resultRevealStepMs(s,rowCount){
      if(Number.isFinite(s.resultRevealStepMs))return s.resultRevealStepMs;
      void rowCount;return RESULT_REVEAL_MAX_STEP_MS;
    }
    function scoreTone(total){return !Number.isFinite(total)||total<50?'score-low':total<65?'score-mid':total<80?'score-high':'score-top'}
    function pollResultRevealIfDue(s){
      if(!Number.isFinite(s.resultRevealAtMs)||!Number.isFinite(s.resultRevealStepMs)||!Number.isFinite(s.resultRevealTotalCount)||s.resultRevealComplete===true)return;
      var visible=Math.min((s.results||[]).length,s.resultRevealTotalCount),due=s.resultRevealAtMs+visible*s.resultRevealStepMs,now=rhythmServerNow();if(now<due||now<app.resultRevealPollRetryAtMs||app.resultRevealPollInFlight)return;
      app.resultRevealPollInFlight=true;app.resultRevealPollRetryAtMs=now+250;poll().finally(function(){app.resultRevealPollInFlight=false});
    }
    function resultRevealState(s){
      var authoritative=Number.isFinite(s.resultRevealStepMs)&&Number.isFinite(s.resultRevealTotalCount)&&typeof s.resultRevealComplete==='boolean';var eligible=s.state==='RESULTS'&&Number.isFinite(s.resultRevealAtMs)&&(authoritative||s.gameId==='ACT'&&s.roundOutcome==='SCORED'||s.gameId==='BAL'&&['BAL_A_WINS','BAL_B_WINS','BAL_TIE','BAL_UNANIMOUS'].includes(s.roundOutcome)||(s.gameId==='COOK'||isNamingGame(s))&&s.roundOutcome==='SCORED');
      if(!eligible)return {phase:'done',key:'done'};var now=rhythmServerNow(),remaining=s.resultRevealAtMs-now;if(remaining>0){var count=Math.max(1,Math.ceil(remaining/1000));return {phase:'countdown',count:count,key:'countdown:'+count}}
      var rows=resultRevealRows(s);if(authoritative){if(s.resultRevealComplete===true)return {phase:'done',key:'done'};if(rows.length>0)return {phase:'rank',row:rows[rows.length-1],index:rows.length-1,key:'rank:'+(rows.length-1)};return {phase:'countdown',count:1,key:'awaiting-first-row'}}var index=Math.floor((now-s.resultRevealAtMs)/resultRevealStepMs(s,rows.length));if(index<rows.length)return {phase:'rank',row:rows[Math.max(0,index)],index:index,key:'rank:'+index};return {phase:'done',key:'done'};
    }
    function resultRevealMarkup(state,s){
      if(state.phase==='countdown')return '<div class="reveal-stage" aria-live="polite"><div><span class="micro-label">AI피셜 결과 공개</span><div class="reveal-count">'+state.count+'</div><p>모두 같은 순간에 결과를 봅니다.</p></div></div>';
      var row=state.row,content='',label='낮은 점수부터 한 명씩 공개',score='AI 평가 '+row.total+'/100',tone=scoreTone(row.total);if(isNamingGame(s)){label=s.gameId==='PIC'?'한 명씩 엉뚱한 제목 공개':'한 명씩 엉뚱한 이름 공개';content=namingPicture(s)+'<div class="reveal-entry-content reveal-answer">'+(row.submitted===false?'답변 미제출':'“'+esc(row.answer)+'”')+'</div><div class="feedback">'+esc(row.feedback||'')+'</div>'}else if(s.gameId==='ACT')content='<div class="feedback">'+esc(row.feedback||'평가를 준비하지 못했어요.')+'</div>';else if(s.gameId==='BAL'&&row.argument)content='<div class="reveal-entry-content reveal-answer">“'+esc(row.argument)+'”</div>';else if(s.gameId==='COOK'){label='한 명씩 재료 판정 공개';content='<div class="reveal-entry-content reveal-answer">'+(row.submitted?'“'+esc(row.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(row.reason)+'</div>';score=row.forbiddenIngredientRejected===true?'금지 재료 탈락 · 0점':row.passed?'통과 · 누적 +'+row.stars+'점':'탈락 · 0점';tone=row.passed?'cook-pass':'cook-fail'}return '<div class="reveal-stage '+tone+'" aria-live="polite"><div><span class="micro-label">'+label+'</span><h2>'+esc(row.displayName)+'</h2>'+content+'<span class="reveal-score">'+score+'</span></div></div>';
    }
    function answerViewKey(s){var p=s.participants.find(function(p){return p.participantId===s.meParticipantId});return JSON.stringify([answerDraftKey(s),s.meRoundEligible,p&&p.submitted,p&&p.isHost,s.myChoice,s.prompt,s.pictureUrl,s.namingPictureUrl,s.optionA,s.optionB,s.cookForbiddenIngredient,s.judgeMode])}
    var answerRenderKey=null,viewportFrame=0;
    function updateAnswerViewport(){
      viewportFrame=0;var answer=el('answer'),composer=document.querySelector('.answer-composer'),slot=document.querySelector('.answer-composer-slot'),v=window.visualViewport;
      var open=!!(answer&&composer&&v&&composer.contains(document.activeElement)&&window.matchMedia('(pointer:coarse) and (max-width:40rem)').matches&&v.scale<1.05&&window.innerHeight-v.height>120);
      document.body.classList.toggle('keyboard-open',open);
      if(slot)slot.style.minHeight=open?composer.offsetHeight+'px':'';
      if(open)document.documentElement.style.setProperty('--composer-top',Math.max(v.offsetTop,v.offsetTop+v.height-composer.offsetHeight)+'px');
    }
    function scheduleAnswerViewport(){if(!viewportFrame)viewportFrame=requestAnimationFrame(updateAnswerViewport)}
    if(window.visualViewport){window.visualViewport.addEventListener('resize',scheduleAnswerViewport);window.visualViewport.addEventListener('scroll',scheduleAnswerViewport)}
    window.addEventListener('resize',scheduleAnswerViewport);document.addEventListener('focusin',scheduleAnswerViewport);document.addEventListener('focusout',scheduleAnswerViewport);
    function render(){
      var current=app.snapshot,existing=el('answer'),lobbyRoster=document.querySelector('.lobby-roster'),keepLobbyRosterOpen=lobbyRoster&&lobbyRoster.open;
      if(current&&existing&&current.state==='ANSWERING'&&answerRenderKey===answerViewKey(current)){
        var status=document.querySelector('.round-status'),roster=status&&status.querySelector('details'),rosterOpen=roster&&roster.open;
        if(status){status.outerHTML=roundStatus('제출',submittedCount(),current.requiredSubmissionCount,'자동 판정','입력 중');if(rosterOpen)document.querySelector('.round-status details').open=true}
        if(!app.busy&&el('submit')){el('submit').disabled=false;el('submit').textContent=el('submit').dataset.idleText}
        updateTimer();scheduleAnswerViewport();return;
      }
      answerRenderKey=current?answerViewKey(current):null;
      document.body.classList.toggle('room-lobby',!!current&&current.state==='LOBBY');document.body.classList.remove('keyboard-open');
      var s=app.snapshot;if(!s)return;var previousAnswer=el('answer'),restoreAnswerFocus=!!(previousAnswer&&document.activeElement===previousAnswer),restoreAnswerStart=previousAnswer&&previousAnswer.selectionStart,restoreAnswerEnd=previousAnswer&&previousAnswer.selectionEnd,nextAnswerDraftKey=answerDraftKey(s),nextAnswerParticipant=s.participants.find(function(p){return p.participantId===s.meParticipantId}),keepAnswerDraft=!!nextAnswerDraftKey&&!(nextAnswerParticipant&&nextAnswerParticipant.submitted);if(previousAnswer&&keepAnswerDraft){app.answerDraftKey=previousAnswer.getAttribute('data-draft-key');app.answerDraft=previousAnswer.value}if(!keepAnswerDraft)clearAnswerDraft();else if(app.answerDraftKey!==nextAnswerDraftKey){app.answerDraftKey=nextAnswerDraftKey;app.answerDraft=''}document.body.classList.toggle('round-active',s.state!=='LOBBY');var viewKey=(s.roundId||'ROOM')+':'+s.state,viewChanged=viewKey!==app.lastRenderedViewKey;app.lastRenderedViewKey=viewKey;var currentParticipant=me();if(s.state!=='CAPTURING'||currentParticipant&&currentParticipant.submitted){app.photoUploadUncertain=false;if(!app.photoUploadInFlight)clearPhotoPreview()}if(app.cameraStream&&s.state!=='CAPTURING')stopCamera();if(!app.photoUploadInFlight)app.busy=false;
      el('leave').disabled=false;el('leave').textContent='나가기';
      if(s.gameId==='RHY'&&s.state==='PLAYING'&&s.rhythm){renderRhythmMultiplayer();return}
      if(app.rhythm&&app.rhythm.mode==='MULTI'){rhythmClearClock();app.rhythm=null;document.body.classList.remove('rhythm-active');if(s.gameId==='RHY'&&s.state==='RESULTS'&&app.lastRhythmResultRound!==s.roundId){app.lastRhythmResultRound=s.roundId;rhythmFailureSound()}}
      if(app.rhythm){renderRhythmPractice();return}
      var mine=me();var host=mine&&mine.isHost;var html=s.state==='FINAL_RESULTS'?'':mockNote();
      var revealState=resultRevealState(s);if(s.state==='RESULTS'&&revealState.phase!=='done'){html+=resultRevealMarkup(revealState,s);el('game').innerHTML=html;bindActions();loadVisiblePhotos();updateTimer();clearInterval(app.timer);app.timer=setInterval(updateTimer,100);return}
      if(s.state==='LOBBY'){
        var activePlayers=s.participants.filter(function(p){return !p.left&&p.connected}),activeCount=activePlayers.length;var enough=activeCount>=s.minimumPlayers;
        var actCard='<span class="game-icon">ACT</span><span class="game-arrow">→</span><strong>AI 연기대결</strong><p>표정 연기 · AI 순위</p>';
        var balCard='<span class="game-icon">BAL</span><span class="game-arrow">→</span><strong>지옥의 밸런스게임</strong><p>선택 · 한 줄 변론</p>';
        var cookCard='<span class="game-icon">COOK</span><span class="game-arrow">→</span><strong>오늘은 내가 요리사</strong><p>재료 제출 · 통과 또는 탈락</p>';
        var namCard='<span class="game-icon">NAM</span><span class="game-arrow">→</span><strong>이름 짓기</strong><p>성에 이름 붙이기 · 말장난 한 방</p>';
        var picCard='<span class="game-icon">PIC</span><span class="game-arrow">→</span><strong>그림 제목 짓기</strong><p>같은 그림 · 엉뚱한 한 줄</p>';
        var lobbyGuide=activeCount===1?'혼자 시작해도 돼요. 친구가 오면 함께 대결해요.':enough?'플레이할 게임을 직접 골라주세요.':'최소 '+s.minimumPlayers+'명까지 '+(s.minimumPlayers-activeCount)+'명 남았어요.';
        html+='<div class="panel panel-glow lobby-panel"><div class="section-head"><div><span class="micro-label">대기실</span><h2>'+activeCount+'명이 모였어요</h2><p>'+lobbyGuide+'</p></div><span class="count-pill">'+activeCount+' / 12</span></div><details class="lobby-roster"><summary>참가자 보기</summary>'+people(false)+'</details><div class="game-grid">';
        if(host)html+='<button class="game-card" data-game="ACT" '+(enough?'':'disabled')+'>'+actCard+'</button><button class="game-card balance" data-game="BAL" '+(enough?'':'disabled')+'>'+balCard+'</button><button class="game-card" data-game="COOK" '+(enough?'':'disabled')+'>'+cookCard+'</button><button class="game-card" data-game="NAM" '+(enough?'':'disabled')+'>'+namCard+'</button><button class="game-card" data-game="PIC" '+(enough?'':'disabled')+'>'+picCard+'</button>';
        else html+='<div class="game-card">'+actCard+'</div><div class="game-card balance">'+balCard+'</div><div class="game-card">'+cookCard+'</div><div class="game-card">'+namCard+'</div><div class="game-card">'+picCard+'</div>';
        html+='</div>'+(host?'<div class="result-actions"><button id="newRoom" class="button dark">새 방 만들기</button><button id="endParty" class="button end">게임 끝내고 최종 순위 보기</button></div>':'<p class="waiting-copy">방장이 게임을 고르면 모두 동시에 넘어가요.</p>')+'</div>';
      }
      if(s.state==='CHOOSING'){
        var roundEligible=s.meRoundEligible===true,chose=!!s.myChoice;var chosenA=s.myChoice==='A',chosenB=s.myChoice==='B';var choiceDone=submittedCount();
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · BAL</span></div><div id="timer" class="timer">--</div></div><div class="prompt">둘 중 더 나은 쪽을 골라라</div></div>';
        html+='<div class="panel play-panel">';
        if(!roundEligible)html+='<div class="locked"><span class="locked-icon">—</span><h3>다음 판부터 참가해요</h3><p>진행 중 들어와 현재 라운드에는 참여하지 않아요. 다음 판부터 선택할 수 있어요.</p></div>';
        else{html+='<div class="balance-options"><button class="balance-option '+(chosenA?'selected':'')+'" data-side="A" '+(chose?'disabled':'')+'><b>A</b><span>'+esc(s.optionA)+'</span>'+(chosenA?'<small class="choice-state">내 선택 · 잠금 완료</small>':'')+'</button><button class="balance-option side-b '+(chosenB?'selected':'')+'" data-side="B" '+(chose?'disabled':'')+'><b>B</b><span>'+esc(s.optionB)+'</span>'+(chosenB?'<small class="choice-state">내 선택 · 잠금 완료</small>':'')+'</button></div>'}
        if(s.canSkipCard)html+='<div class="card-skip"><span>아무도 고르기 전 · 이번 판 1회</span><button id="skipCard" class="button ghost">다른 카드</button></div>';
        html+='<div class="capture-rule-strip"><b>진행 규칙</b><span>같은 쪽을 골라도 괜찮아요. 모두 고르거나 20초가 지나면 60초 변론을 시작해요. 선택은 변론이 끝날 때까지 공개하지 않아요.</span></div>';
        html+=roundStatus('선택',choiceDone,s.requiredSubmissionCount,'변론 준비','선택 중')+'</div>';
      }
      if(s.state==='PREPARING'){
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · ACT</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+esc(s.prompt)+'</div><div class="action-cue" style="margin-top:var(--space-lg);margin-bottom:0"><strong>표정·포즈 준비</strong><span>다음 20초 촬영</span></div><div class="capture-rule-strip"><b>진행 규칙</b><span>5초 동안 표정과 포즈를 정하세요. 촬영은 다음 화면에서 20초 동안 진행돼요.</span></div></div>';
        if(s.canSkipCard)html+='<div class="card-skip"><span>준비 중 · 이번 판 1회</span><button id="skipCard" class="button ghost">다른 카드</button></div>';
        html+='<div class="panel"><div class="locked"><span class="locked-icon">5</span><h3>곧 촬영 시작</h3></div><details class="roster-details"><summary>참가자 현황</summary>'+people(false)+'</details></div>';
      }
      if(s.state==='CAPTURING'){
        var photoSubmitted=mine&&mine.submitted;var photoDone=submittedCount();var allPhotos=photoDone>=s.requiredSubmissionCount;var photoUploadPending=app.photoCaptureInFlight||app.photoUploadInFlight||app.photoUploadUncertain;
        var isLiarGame=s.gameId==='LIAR',captureEligible=s.meRoundEligible===true,autoCaptureKey=s.roundId+':'+s.deadlineMs,autoCaptureGrace=s.gameId==='ACT'&&captureDeadlinePassed()&&!photoUploadDeadlinePassed()&&document.visibilityState==='visible'&&cameraStreamLive()&&captureEligible&&!photoSubmitted&&!app.photoUploadUncertain&&app.autoCaptureKey!==autoCaptureKey,captureClosed=captureDeadlinePassed()&&!autoCaptureGrace;
        var captureRules=isLiarGame?'<div class="capture-rule-strip"><b>게임 규칙</b><span>공통 장소에 맞춰 자기 직업을 얼굴·손·상반신으로 연기</span></div>':'<div class="capture-rule-strip"><b>게임 규칙</b><span>주제를 얼굴·손·상반신으로 연기 · 실제 소품 금지</span></div>';
        html+='<div class="prompt-card capture-prompt"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+(isLiarGame?'직업 라이어':'ACT')+'</span></div><div id="timer" class="timer">--</div></div>'+(isLiarGame?'<span class="micro-label">공통 장소</span><div class="prompt">'+esc(s.prompt)+'</div><span class="micro-label">내 직업</span><div class="prompt" style="font-size:30px">'+esc(s.myLiarJob)+'</div>':'<div class="prompt">'+esc(s.prompt)+'</div>')+'</div>';
        html+='<div class="panel play-panel">'+(captureEligible&&!photoSubmitted?captureRules+'<div id="captureCountdown" class="capture-countdown"><span>자동 촬영까지</span><strong id="captureCountdownValue">--</strong><span>초</span></div>':'');
        if(!captureEligible){
          clearPhotoPreview();html+='<div class="locked"><span class="locked-icon">—</span><h3>다음 판부터 참가해요</h3><p>진행 중 들어와 현재 라운드 사진은 만들거나 볼 수 없어요. 다음 판부터 참여할 수 있어요.</p></div>';
        }else if((captureClosed||app.photoUploadUncertain)&&!photoSubmitted){
          if(!photoUploadPending)clearPhotoPreview();
          html+='<div class="locked"><span class="locked-icon">'+(photoUploadPending?'…':'×')+'</span><h3>'+(photoUploadPending?'업로드 접수 결과를 확인 중이에요':'사진 제출 시간이 끝났어요')+'</h3><p>'+(photoUploadPending?'사진이 도착했는지 확인하고 있어요. 같은 사진은 다시 보내지 않아도 돼요.':'새 카메라·사진 선택·제출은 잠겼어요. 서버가 이번 판을 마무리하고 있습니다.')+'</p></div>';
        }else if(!s.myPhotoConsentAccepted){
          html+='<div class="photo-consent"><h3>사진 판정 동의</h3><p class="consent-lead">서버·Google Gemini로 보내고, '+(isLiarGame?'같은 방에서만 공개합니다.':'발표 뒤 같은 방에서 30초 함께 봅니다.')+'</p><details class="photo-details"><summary>전송·삭제 자세히</summary><p>촬영 버튼을 누르면 즉시 전송돼요. 카메라를 켜두면 0초에 자동 촬영하고, 전송만 최대 3초 더 마무리해요. 동의는 이 방에서 나갈 때까지 유지됩니다. 안전검사 실패·사진 확인 종료·판정 실패·나가기·로비 복귀 시 서버 원본 삭제를 시도합니다. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요. 개인별 점수 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요.</p></details><button id="photoConsent" class="button violet">동의하고 카메라 켜기</button></div>';
        }else if(app.photoUploadInFlight){
          html+='<div class="locked"><span class="locked-icon">…</span><h3>사진을 보내는 중이에요</h3><p>촬영한 한 장을 안전하게 접수하고 있어요.</p></div>';
        }else if(!photoSubmitted){
          html+='<div class="photo-picker">'+(cameraStreamLive()?'<div class="camera-stage"><video id="cameraPreview" class="camera-preview" autoplay playsinline muted></video><div class="camera-actions"><button id="takePhoto" class="button">찍고 바로 보내기</button></div></div><button id="stopCamera" class="button dark">카메라 닫기</button><button id="resumeCameraPreview" class="button dark" hidden>카메라 화면 켜기</button>':'<div class="photo-placeholder">전면 카메라로 얼굴·손·상반신을 연기하세요.<br>촬영하면 미리보기 없이 바로 전송돼요.</div><button id="startCamera" class="button dark">전면 카메라 시작</button>')+'</div>';
        }else html+='<div class="locked"><span class="locked-icon">✓</span><h3>사진 제출 완료</h3><p>'+(isLiarGame?'토론 화면에서 공개':'발표 뒤 30초 공개')+'</p></div>';
        html+=roundStatus('촬영',photoDone,s.requiredSubmissionCount,captureClosed?'접수 마감':allPhotos?'자동 판정':'판정 준비',captureClosed?'접수 마감':'촬영 중');
        if(isLiarGame&&host)html+='<div class="judge-zone"><p>'+(captureClosed?'서버가 접수된 사진으로 이번 판을 마무리하고 있어요.':allPhotos?'모든 사진이 도착했어요.':'전원 촬영 또는 제한시간 종료 후 진행할 수 있어요.')+'</p><button id="judge" class="button violet" '+(captureClosed||!allPhotos?'disabled':'')+'>'+(captureClosed?'판정 진행 중…':allPhotos?'안전검사 후 토론 시작':'사진을 기다리는 중')+'</button></div>';
        else if(!isLiarGame)html+='<details class="photo-details"><summary>판정 시점</summary><p>'+(captureClosed?'서버가 접수된 사진으로 이번 판을 마무리하고 있어요.':allPhotos?'모든 사진이 도착해 자동 판정을 시작해요.':'전원 촬영 시 바로 판정하고, 미제출이 있으면 제한시간 종료 후 진행해요.')+'</p></details>';
        html+='</div>';
      }
      if(s.state==='DISCUSSING'){
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · 직업 라이어</span></div><div id="timer" class="timer">--</div></div><span class="micro-label">공통 장소</span><div class="prompt">'+esc(s.prompt)+'</div><span class="micro-label">내 직업</span><div class="prompt" style="font-size:28px">'+esc(s.myLiarJob)+'</div></div>';
        html+='<div class="panel"><div class="section-head"><div><span class="micro-label">DISCUSSION</span><h2>사진을 보고 이야기하세요</h2><p>자기 직업은 말하지 말고, 누가 다른 직업을 받은 것 같은지 찾아보세요.</p></div></div>'+liarPhotoGrid()+'<p class="waiting-copy">30초 뒤 지목 투표가 자동으로 열려요.</p></div>';
      }
      if(s.state==='VOTING'||s.state==='RUNOFF'){
        var liarVoted=!!s.myLiarVoteTargetId;var voteCandidates=s.participants.filter(function(p){return s.liarVoteCandidateIds.includes(p.participantId)&&p.participantId!==s.meParticipantId});
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · '+(s.state==='RUNOFF'?'동률 재투표':'라이어 지목')+'</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+(s.state==='RUNOFF'?'동률 후보 중 다시 골라라':'다른 직업을 받은 사람은 누구?')+'</div></div>';
        html+='<div class="panel"><span class="micro-label">SECRET VOTE</span><h2 style="margin-top:var(--space-xs)">본인을 제외한 한 명을 골라주세요</h2><div class="balance-options">'+voteCandidates.map(function(p){return '<button class="balance-option" data-liar-vote="'+esc(p.participantId)+'" '+(liarVoted?'disabled':'')+'><b>'+p.seatOrdinal+'</b><span>'+esc(p.displayName)+'</span></button>'}).join('')+'</div>';
        if(liarVoted)html+='<div class="locked"><span class="locked-icon">✓</span><h3>'+esc(participantName(s.myLiarVoteTargetId))+'에게 투표했어요</h3><p>모두 투표하거나 시간이 끝나면 결과가 이어집니다.</p></div>';
        html+='<div class="section-head" style="margin-top:var(--space-lg)"><div><span class="micro-label">VOTES</span><h2 style="font-size:20px">'+submittedCount()+' / '+s.requiredSubmissionCount+' 투표</h2></div></div><div class="progress"><span style="width:'+(submittedCount()/Math.max(1,s.requiredSubmissionCount)*100)+'%"></span></div>'+liarPhotoGrid()+'</div>';
      }
      if(s.state==='GUESSING'){
        var accusedName=participantName(s.liarAccusedParticipantId);var iAmAccused=s.liarAccusedParticipantId===s.meParticipantId;
        html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · 최후의 추측</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+esc(accusedName)+' 지목</div></div>';
        html+='<div class="panel">'+(iAmAccused?'<span class="micro-label">ONE CHANCE</span><h2>다수에게 주어진 직업은?</h2><p class="waiting-copy">직업명을 한 번만 입력하세요. 정확히 같지 않은 표현은 Gemini가 같은 직업인지 확인합니다.</p><div class="input-wrap"><input id="liarGuess" maxlength="20" placeholder="직업명" autocomplete="off"></div><button id="submitLiarGuess" class="button">이 직업으로 추측하기</button>':'<div class="locked"><h3>'+esc(accusedName)+'의 추측을 기다리는 중</h3><p>맞히면 라이어가 살아나고, 틀리면 검거한 사람들이 더 높은 점수를 받아요.</p></div>')+liarPhotoGrid()+'</div>';
      }
      if(s.state==='ANSWERING'){
        var submitted=mine&&mine.submitted;var done=submittedCount();var allDone=done>=s.requiredSubmissionCount;var isBalance=s.gameId==='BAL',isCook=s.gameId==='COOK',isNaming=isNamingGame(s);
        if(isBalance){
          var answerChoice=function(side,text){var selected=s.myChoice===side;return '<div class="balance-option balance-answer-option '+(side==='B'?'side-b ':'')+(selected?'selected':'')+'"><div class="balance-answer-option-head"><b>'+side+'</b>'+(selected?'<em>내 선택</em>':'')+'</div><span>'+esc(text||'—')+'</span></div>'};
          html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · BAL</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+(s.myChoice?'두 선택지를 비교해 한 줄로 밀어붙이세요':'먼저 둘 중 더 나은 쪽을 고르세요')+'</div><div class="balance-options balance-answer-options">'+answerChoice('A',s.optionA)+answerChoice('B',s.optionB)+'</div></div>';
        }else if(isCook)html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · COOK</span></div><div id="timer" class="timer">--</div></div><span class="micro-label">오늘의 음식</span><div class="prompt">'+esc(s.prompt)+'</div>'+(s.cookForbiddenIngredient?'<div class="cook-forbidden" role="note"><span>금지 재료</span><strong>'+esc(s.cookForbiddenIngredient)+'</strong><small>제출은 되지만 무조건 탈락</small></div>':'<div class="action-cue" style="margin-top:var(--space-lg);margin-bottom:0"><strong>재료 하나만 제출</strong><span>통과 또는 탈락</span></div>')+'<div class="capture-rule-strip"><b>진행 규칙</b><span>이 음식에 들어간다고 생각하는 재료를 딱 하나만 내세요. 중복 제출은 가능하고, 금지 재료가 있다면 결과에서 탈락해요.</span></div></div>';
        else if(isNaming)html+='<div class="prompt-card naming-prompt-card"><div class="section-head"><div><span class="round-label">'+s.roundNumber+'라운드 · '+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span></div><div id="timer" class="timer">--</div></div>'+namingPrompt(s)+namingPicture(s)+'</div>';
        else html+='<div class="prompt-card"><div class="section-head"><div><span class="round-label">ROUND '+s.roundNumber+' · 이걸 살리네</span></div><div id="timer" class="timer">--</div></div><div class="prompt">'+esc(s.prompt)+'</div></div>';
        html+='<div class="panel play-panel'+(isNaming?' naming-play-panel':'')+'">';
        if(s.meRoundEligible!==true)html+='<div class="locked"><span class="locked-icon">—</span><h3>이번 판 입력이 끝났어요</h3><p>현재 판의 입력 대상이 아니거나 이미 입력이 마감됐어요. 다음 판부터 다시 참여할 수 있어요.</p></div>';
        else if(isBalance&&!s.myChoice)html+='<div class="balance-options"><button class="balance-option" data-side="A"><b>A</b><span>'+esc(s.optionA)+'</span></button><button class="balance-option side-b" data-side="B"><b>B</b><span>'+esc(s.optionB)+'</span></button></div><div class="capture-rule-strip"><b>중간 참가</b><span>선택을 잠그면 남은 시간 동안 바로 한 줄 변론을 쓸 수 있어요.</span></div>';
        else if(!submitted){var max=isBalance?50:isCook?30:s.gameId==='NAM'?12:40,draft=app.answerDraftKey===nextAnswerDraftKey?trimAnswerGraphemes(app.answerDraft,max):'';html+='<div class="answer-composer-slot"><div class="answer-composer"><div class="composer-head"><label class="field-label" for="answer">'+(isBalance?'내 편을 이기게 할 한 문장':isCook?'재료 한 가지':isNaming?(s.gameId==='PIC'?'제목':'전체 이름'):'당신의 한 줄')+'</label><span id="answerTimer" class="composer-time"></span><button type="button" id="promptPeek" class="prompt-peek">문제 보기</button></div><div class="input-wrap"><textarea id="answer" data-max="'+max+'" data-draft-key="'+esc(nextAnswerDraftKey)+'" placeholder="'+(isBalance?'내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요. 50자 안에 핵심만.':isCook?'예: 김치':isNaming?max+'자 이내':'엉뚱해도 좋아요. 딱 한 줄로 살려보세요.')+'"'+(viewChanged&&!window.matchMedia('(pointer:coarse)').matches?' autofocus':'')+'>'+esc(draft)+'</textarea><span id="counter" class="counter">'+answerGraphemes(draft).length+' / '+max+'</span></div><div class="answer-actions"><button id="submit" class="button">'+(isCook?'이 재료로 잠그기':isNaming?(s.gameId==='PIC'?'이 제목으로 잠그기':'이 이름으로 잠그기'):'이 답변으로 잠그기')+'</button></div></div></div>'}
        else html+='<div class="locked"><span class="locked-icon">✓</span><h3>'+(isCook?'재료':'답변')+' 제출 완료</h3><p>결과까지 비공개</p></div>';
        html+=roundStatus('제출',done,s.requiredSubmissionCount,'자동 판정','입력 중');
        if(isBalance||isCook||isNaming)html+='<details class="photo-details"><summary>판정 시점</summary><p>'+(allDone?(isCook?'모든 재료가 도착해 자동 판정을 시작해요.':'모든 답변이 도착해 자동 판정을 시작해요.'):'전원 제출 시 바로 판정하고, 미제출이 있으면 제한시간 종료 후 진행해요.')+'</p></details>';
        else if(host)html+='<div class="judge-zone"><p>'+(allDone?'모든 답변이 도착했어요.':'전원 제출 또는 제한시간 종료 후 판정할 수 있어요.')+'</p><button id="judge" class="button violet" '+(allDone?'':'disabled')+'>'+(allDone?'AI피셜 결과 공개':'답변을 기다리는 중')+'</button></div>';
        html+='</div>';
      }
      if(s.state==='JUDGING'){
        var judgingTitle=s.gameId==='BAL'?'모든 의견을 채점하고 있어요':s.gameId==='ACT'?'사진 속 연기를 채점하고 있어요':s.gameId==='COOK'?'이 음식에 어울리는 재료인지 보고 있어요':s.gameId==='LIAR'?'사진과 직업 표현을 확인하고 있어요':isNamingGame(s)?'누가 가장 엉뚱하게 지었을까요?':'한 줄을 읽고 있어요';
        var judgingText=s.gameId==='BAL'?'판정이 끝나면 A/B 선택과 모든 의견의 AI 점수를 공개해요.':s.gameId==='ACT'?'결과가 준비되면 닉네임·AI 평가·점수를 한 명씩 공개해요.':s.gameId==='COOK'?'누가 통과하고 탈락했는지 이유와 함께 한 명씩 공개해요.':isNamingGame(s)?'답변을 읽고 점수를 매기고 있어요.':s.judgeMode==='GEMINI_PENDING'?'Gemini가 정해진 기준으로 확인하는 중이에요.':'결과를 계산하는 중이에요.';
        html+='<div class="panel judging"><div class="judge-orb" aria-hidden="true"></div><span class="micro-label">'+s.roundNumber+'라운드 · 판정 중</span><h2>'+judgingTitle+'</h2><p>'+judgingText+'</p><div class="judging-dots"><i></i><i></i><i></i></div></div>';
      }
      if(s.state==='RESULTS'){
        if(s.gameId==='RHY'){
          var rhythmResult=s.rhythm,failedName=rhythmResult&&rhythmResult.failedParticipantId?participantName(rhythmResult.failedParticipantId):'참가자',rhythmVoid=s.roundOutcome==='RHY_VOID_DISCONNECT';
          html+='<div class="verdict"><div class="verdict-icon">🍓</div><span class="micro-label">RHYTHM RESULT</span><h2>'+(rhythmVoid?'이번 판 무효':esc(failedName)+' 실패')+'</h2><p>'+(rhythmVoid?'재접속 제한시간이 지나 점수 변화 없이 종료했어요.':esc(rhythmFailureLabel(rhythmResult&&rhythmResult.failureReason))+' · '+esc(failedName)+' -1점')+'</p></div><div class="panel"><div class="section-head"><div><span class="micro-label">ROUND '+s.roundNumber+' RESULT</span><h2>성공한 턴 '+(rhythmResult?rhythmResult.completedTurns:0)+'</h2><p>최고 난이도 '+(rhythmResult?rhythmResult.level:1)+' · '+(rhythmResult?rhythmResult.bpm:100)+' BPM</p></div></div></div>';
        }else if(s.gameId==='SAL'||isNamingGame(s)){
          var namingResult=isNamingGame(s),namingVoid=namingResult&&s.roundOutcome!=='SCORED',namingSolo=namingResult&&s.requiredSubmissionCount===1,textWinners=s.results.filter(function(r){return r.competitionRank===1&&r.submitted!==false}),winner=textWinners[0];
          if(namingResult)html+='<div class="prompt-card"><span class="round-label">'+(s.gameId==='PIC'?'그림 제목 짓기':'이름 짓기')+'</span>'+namingPrompt(s)+namingPicture(s)+'</div>';
          if(winner&&!namingSolo)html+='<div class="results-hero"><div class="winner-index">'+(namingSolo?'1인':'#1')+'</div><div class="winner-copy"><div class="winner-label">'+(namingSolo?'1인 플레이 결과':textWinners.length>1?'이번 라운드 공동 1위':'이번 라운드 1위')+'</div><div class="winner-name">'+esc(textWinners.map(function(r){return r.displayName}).join(' · '))+'</div><div class="winner-answer">'+textWinners.map(function(r){return '“'+esc(r.answer)+'”'}).join('<br>')+'</div><span class="winner-score">AI 평가 '+winner.total+'점 · '+(namingSolo?'누적 순위 미반영':'누적 +'+winner.stars+'점')+'</span></div></div>';
          else if(!winner)html+='<div class="verdict"><h2>이번 판은 판정 없이 마쳐요</h2><p>'+(s.roundOutcome==='VOID_NAMING_AI_FAILURE'?'AI 판정을 끝내지 못했어요. 이번 판은 0점이며, 같은 게임 한 판 더로 다시 도전할 수 있어요.':'답변 또는 판정 조건을 채우지 못해 누적 점수는 그대로예요.')+'</p></div>';
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(namingSolo?(s.gameId==='PIC'?'내 그림 제목 결과':'내 이름 짓기 결과'):'AI피셜, 이번 순위')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false;return '<div class="result '+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top"><div class="result-who"><span class="rank">'+(missing||namingVoid||!Number.isFinite(r.competitionRank)?'—':r.competitionRank)+'</span><b>'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div><span class="result-stars">'+(missing?'미제출 · 0점':namingVoid?'판정 없음 · 0점':namingSolo?'1인 플레이':'+'+r.stars+'점')+'</span></div><div class="answer">'+(missing?'답변 미제출':'“'+esc(r.answer)+'”')+'</div>'+(missing||namingVoid?'':'<div class="scoreline">'+(namingResult?'':'<span class="chip">뒤집기 '+r.goalFlip+'</span><span class="chip">재치 '+r.wit+'</span><span class="chip">의외성 '+r.surpriseFit+'</span><span class="chip">간결 '+r.concise+'</span>')+'<span class="chip total">AI 평가 '+r.total+'/100</span></div>')+'<div class="feedback">'+esc(r.feedback||'')+'</div></div>'}).join('')+'</div>';
        }else if(s.gameId==='ACT'){
          var actSolo=s.requiredSubmissionCount===1,actWinners=s.results.filter(function(r){return r.submitted!==false&&!r.excluded&&r.competitionRank===1}),actWinner=actWinners[0],actPractice=actSolo&&s.roundOutcome==='SCORED'&&!!actWinner;
          if(actWinner)html+='<div class="results-hero '+scoreTone(actWinner.total)+'"><div class="winner-index">'+(actPractice?'1인':'#1')+'</div><div class="winner-copy"><div class="winner-label">'+(actPractice?'1인 플레이 결과':actWinners.length>1?'공동 연기 1위':'오늘의 연기 1위')+'</div><div class="winner-name">'+esc(actWinners.map(function(r){return r.displayName}).join(' · '))+'</div><div class="winner-answer">주제 · “'+esc(s.prompt||'')+'”</div><span class="winner-score">AI 평가 '+actWinner.total+'/100 · '+(actPractice?'누적 순위 미반영':'누적 +'+actWinner.stars+'점')+'</span></div></div>';
          else{var actVoidTitle=s.roundOutcome==='VOID_MIN_PHOTOS'?'사진 부족':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'사진 안전 판정 제외':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'오늘의 AI 테스트 한도 소진':'사진 판정 실패';var actVoidCopy=s.roundOutcome==='VOID_MIN_PHOTOS'?'제출된 사진이 없어 모두 0점으로 마칩니다.':s.roundOutcome==='VOID_PHOTO_SAFETY_BLOCK'?'제출 사진이 안전 기준에서 제외되어 이번 판은 0점이에요. 원본은 공개하지 않고 삭제합니다.':s.roundOutcome==='VOID_AI_LIMIT_REACHED'?'사진 문제가 아니라 오늘 허용된 AI 판정 횟수를 모두 사용했습니다. 원본은 공개하지 않고 삭제합니다.':'사진을 정상적으로 판정하지 못해 모두 0점이며 원본은 공개하지 않고 삭제합니다.';html+='<div class="verdict"><div class="verdict-icon">ACT</div><span class="micro-label">사진판 종료</span><h2>'+actVoidTitle+'</h2><p>'+actVoidCopy+'<br>이번 주제 · “'+esc(s.prompt||'')+'”</p></div>'}
          html+='<div class="panel">'+(s.photoRevealDeadlineMs&&s.meRoundEligible===true?'<div class="photo-expiry">사진 함께 보는 중 · <span id="photoExpiryCountdown">--</span> 뒤 자동 삭제</div>':'')+'<div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(actPractice?'내 연기 평가':actSolo?'1인 플레이 판정 없음':'AI피셜, 연기 순위')+'</h2></div></div>'+(s.results.length?'<div class="result-list">'+s.results.map(function(r){var missing=r.submitted===false,safetyExcluded=r.resultReason==='SAFETY_EXCLUDED',judgeFailed=r.resultReason==='JUDGE_FAILED',excluded=r.excluded===true,winner=!missing&&!excluded&&r.competitionRank===1,excludedLabel=judgeFailed?'AI 판정 오류':'안전 기준 제외';return '<div class="result '+scoreTone(r.total)+' '+(r.participantId===s.meParticipantId?'mine ':'')+(winner?'winner':'')+'"><div class="result-top"><div class="result-who"><span class="rank">'+(missing||excluded?'—':r.competitionRank)+'</span><b>'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div><span class="result-stars">'+(missing?'미제출 · 0':excluded?excludedLabel:actPractice?'1인 플레이':'누적 +'+r.stars+'점')+'</span></div>'+(r.photoAvailable&&s.meRoundEligible===true?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+(missing?'<div class="answer">사진 미제출</div><div class="feedback">제출된 사진이 없어 점수를 만들지 않았어요.</div>':judgeFailed?'<div class="answer">AI 판정을 끝내지 못했어요.</div><div class="feedback">사진은 바로 삭제하고 이번 판만 0점 처리했어요.</div>':safetyExcluded?'<div class="answer">안전 기준상 이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':excluded?'<div class="answer">이번 판정에서 제외했어요.</div><div class="feedback">사진은 공개하지 않고 바로 삭제해요.</div>':'<div class="scoreline"><span class="chip">주제 전달 '+r.topicClear+'</span><span class="chip">표현력 '+r.expression+'</span><span class="chip">재미 '+r.creativeFun+'</span><span class="chip total">AI 평가 '+r.total+'/100</span></div><div class="feedback">'+esc(r.feedback)+'</div>')+'</div>'}).join('')+'</div>':'<p class="waiting-copy">공개할 연기 점수가 없어요.</p>');
        }else if(s.gameId==='COOK'){
          var cookSolo=s.requiredSubmissionCount===1,cookPassed=s.results.filter(function(r){return r.passed===true}),cookLead=cookPassed[0];
          html+='<div class="verdict"><div class="verdict-icon">COOK</div><span class="micro-label">재료 판정 완료</span><h2>'+cookPassed.length+'명 통과 · '+(s.results.length-cookPassed.length)+'명 탈락</h2><p>오늘의 음식 · “'+esc(s.prompt||'')+'”<br>각 재료의 판정과 이유를 공개합니다.</p></div>';
          if(cookLead)html+='<div class="results-hero cook-pass"><div class="winner-index">'+(cookSolo?'1인':'PASS')+'</div><div class="winner-copy"><div class="winner-label">'+(cookSolo?'1인 플레이 통과':'통과 재료')+'</div><div class="winner-name">'+esc(cookPassed.map(function(r){return r.displayName}).join(' · '))+'</div><div class="winner-answer">'+esc(cookPassed.map(function(r){return r.ingredient}).join(' · '))+'</div><span class="winner-score">'+(cookSolo?'누적 순위 미반영':'각 누적 +1점')+'</span></div></div>';
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>요리사의 재료 판정</h2></div></div><div class="result-list">'+s.results.map(function(r){var status=r.submitted?r.forbiddenIngredientRejected===true?'금지 재료 탈락 · 0점':r.passed?'통과 · '+(cookSolo?'1인 플레이':'누적 +'+r.stars+'점'):'탈락 · 0점':'미제출 · 0점';return '<div class="result '+(r.passed?'cook-pass ':'cook-fail ')+(r.participantId===s.meParticipantId?'mine ':'')+(r.passed?'winner':'')+'"><div class="result-top"><div class="result-who"><span class="rank">'+(r.passed?'✓':'×')+'</span><b>'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div><span class="result-stars">'+status+'</span></div><div class="answer">'+(r.submitted?'“'+esc(r.ingredient)+'”':'재료 미제출')+'</div><div class="feedback">'+esc(r.reason)+'</div></div>'}).join('')+'</div>';
        }else if(s.gameId==='LIAR'){
          var liarRow=s.results.find(function(r){return r.isLiar===true});
          var liarOutcomeTitle=s.roundOutcome==='LIAR_CAUGHT_WRONG'?'라이어 검거 성공':s.roundOutcome==='LIAR_CAUGHT_CORRECT'?'직업 정답 · 라이어 생존':s.roundOutcome==='LIAR_SURVIVED'?'엉뚱한 사람 지목 · 라이어 생존':s.roundOutcome==='LIAR_RUNOFF_TIE'?'재투표 동률 · 라이어 생존':s.roundOutcome==='LIAR_PHOTO_MISSING'?'사진 누락':s.roundOutcome==='VOID_MIN_VOTES'?'투표 부족':'사진 안전 확인 실패';
          var liarOutcomeText=s.liarRolesRevealed?(liarRow?liarRow.displayName+'이(가) 다른 직업을 받은 사람이었어요.':'정상 승패 결과예요.'):'이번 판은 역할을 공개하지 않고 종료합니다.';
          html+='<div class="verdict"><div class="verdict-icon">◈</div><span class="micro-label">JOB LIAR RESULT</span><h2>'+esc(liarOutcomeTitle)+'</h2><p>'+esc(liarOutcomeText)+'</p></div>';
          html+='<div class="panel">'+(s.photoRevealDeadlineMs?'<div class="photo-expiry">결과 사진 표시 중 · <span id="photoExpiryCountdown">--</span> 뒤 서버 원본 자동 삭제</div>':'')+'<div class="section-head"><div><span class="micro-label">ROUND '+s.roundNumber+' RESULT</span><h2>'+(s.liarRolesRevealed?'직업과 점수 공개':'이번 판 점수')+'</h2></div></div><div class="result-list">'+s.results.map(function(r){var voted=r.effectiveVoteTargetId?participantName(r.effectiveVoteTargetId):'투표 누락';return '<div class="result '+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top"><div><b>'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b>'+(s.liarRolesRevealed?'<div class="result-meta"><span class="side-chip '+(r.isLiar?'side-b':'')+'">'+esc(r.assignedJob)+(r.isLiar?' · 다른 직업':'')+'</span></div>':'')+'</div><span class="result-stars">+'+r.stars+'점</span></div>'+(r.photoAvailable?'<div class="photo-placeholder" data-room-photo="'+esc(r.participantId)+'">사진을 불러오는 중…</div>':'')+(s.liarRolesRevealed?'<div class="feedback">지목: '+esc(voted)+(r.voteMissing?' · 미제출 0점':'')+'</div>':'<div class="feedback">'+(r.stars?'유효 사진 제출 +1점':'사진 또는 판정 조건 미충족')+'</div>')+'</div>'}).join('')+'</div>';
        }else{
          var balancePractice=!!s.balanceIsPractice,completedBalancePractice=balancePractice&&s.roundOutcome==='BAL_UNANIMOUS',winningSide=s.roundOutcome==='BAL_A_WINS'?'A':s.roundOutcome==='BAL_B_WINS'?'B':null,unanimousSide=s.roundOutcome==='BAL_UNANIMOUS'&&s.results.length?s.results.find(function(r){return r.choiceSubmitted!==false}).side:null;
          var outcomeTitle=completedBalancePractice?'1인 플레이 결과':s.roundOutcome==='BAL_A_WINS'?'A 진영 승리':s.roundOutcome==='BAL_B_WINS'?'B 진영 승리':s.roundOutcome==='BAL_TIE'?'대등한 재판':s.roundOutcome==='BAL_UNANIMOUS'?'의견 순위':s.roundOutcome==='VOID_MIN_CHOICES'?'선택 부족':'변론 부족';
          var outcomeText=completedBalancePractice?'내 의견을 100점 기준으로 평가했어요. 1인 플레이는 누적 순위에 반영되지 않아요.':s.roundOutcome==='BAL_UNANIMOUS'?'유효 선택이 같은 쪽으로 모여, 진영 승패 없이 각 의견을 AI 점수순으로 세웠어요.':s.roundOutcome==='VOID_MIN_CHOICES'?'필요한 유효 선택 수를 채우지 못해 이번 판은 모두 0점이에요.':s.roundOutcome==='VOID_MIN_ARGUMENTS'?'필요한 유효 변론 수를 채우지 못해 이번 판은 모두 0점이에요.':s.roundOutcome==='BAL_TIE'?'유효 선택자 전원의 AI 평균 점수가 정확히 같았어요. 변론 미제출은 0점으로 포함합니다.':'유효 선택자 전원의 AI 평균 점수를 비교했어요. 변론 미제출은 0점으로 포함하고 진영 인원수 합계는 사용하지 않습니다.';
          var balanceTag=function(side){return winningSide===side?'승리':s.roundOutcome==='BAL_TIE'?'동률':unanimousSide===side?'의견 일치':''};
          var balanceOption=function(side,text){var tag=balanceTag(side);return '<div class="balance-verdict-option '+(side==='B'?'side-b ':'')+(winningSide===side?'winner':'')+'"><b>'+side+' 선택</b><span>'+esc(text||'—')+'</span>'+(tag?'<em>'+tag+'</em>':'')+'</div>'};
          var averageText=Number.isFinite(s.balanceAverageScoreA)&&Number.isFinite(s.balanceAverageScoreB)?'<div class="balance-average" aria-label="진영 평균 점수"><div class="balance-average-item '+scoreTone(s.balanceAverageScoreA)+'"><span>A 평균</span><strong>'+Number(s.balanceAverageScoreA).toFixed(2)+'</strong><small>/100</small></div><div class="balance-average-item side-b '+scoreTone(s.balanceAverageScoreB)+'"><span>B 평균</span><strong>'+Number(s.balanceAverageScoreB).toFixed(2)+'</strong><small>/100</small></div></div>':'';
          html+='<div class="verdict"><div class="verdict-icon">판정 완료</div><span class="micro-label">AI 판정</span><h2>'+outcomeTitle+'</h2><p>'+outcomeText+'</p>'+averageText+'<div class="balance-verdict-options">'+balanceOption('A',s.optionA)+balanceOption('B',s.optionB)+'</div></div>';
          var balanceResults=s.results.slice().sort(function(left,right){var leftWinner=winningSide!==null&&left.side===winningSide?1:0,rightWinner=winningSide!==null&&right.side===winningSide?1:0;if(rightWinner!==leftWinner)return rightWinner-leftWinner;if(!!right.isRepresentative!==!!left.isRepresentative)return right.isRepresentative?-1:1;return right.total-left.total});
          var balanceResultCards=balanceResults.map(function(r){
            var choiceMissing=r.choiceSubmitted===false,argumentMissing=r.submitted===false;
            var sideLabel=choiceMissing?'선택 없음':r.side+' 진영';
            var opinionRank=s.roundOutcome==='BAL_UNANIMOUS'&&!choiceMissing&&!argumentMissing&&Number.isFinite(r.competitionRank)?'<span class="rank">'+r.competitionRank+'위</span>':'';
            var scoreLabel=choiceMissing?'선택 미제출 · 0':argumentMissing?'변론 미제출 · 0':balancePractice?'1인 플레이':'누적 +'+r.stars+'점';
            var scoreSummary=choiceMissing||argumentMissing?'<span class="result-stars">'+scoreLabel+'</span>':'<div class="balance-result-score"><span>AI 평가 총점</span><strong>'+r.total+'</strong><small>/100</small><em>'+scoreLabel+'</em></div>';
            var resultBody=choiceMissing?'<div class="answer">선택 미제출</div>':argumentMissing?'<div class="answer">변론 미제출</div>':'<div class="answer">“'+esc(r.argument)+'”</div><div class="scoreline balance-scoreline"><span class="chip">설득 <b>'+r.persuasive+'</b></span><span class="chip">반박 난도 <b>'+r.hardToRebut+'</b></span><span class="chip">창의성 <b>'+r.novelAngle+'</b></span><span class="chip">간결 <b>'+r.concisePoint+'</b></span></div>';
            return '<div class="result '+scoreTone(r.total)+' '+(r.participantId===s.meParticipantId?'mine':'')+'"><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta">'+opinionRank+'<span class="side-chip '+(r.side==='B'?'side-b':'')+'">'+sideLabel+'</span>'+(r.isRepresentative?'<span class="rep-chip">'+(s.roundOutcome==='BAL_UNANIMOUS'?'최고 의견':'대표 변론')+'</span>':'')+'</div><b class="balance-result-name">'+esc(r.displayName)+(r.participantId===s.meParticipantId?' (나)':'')+'</b></div>'+scoreSummary+'</div>'+resultBody+'<div class="feedback">'+esc(r.feedback)+'</div></div>';
          }).join('');
          html+='<div class="panel"><div class="section-head"><div><span class="micro-label">'+s.roundNumber+'라운드 결과</span><h2>'+(completedBalancePractice?'내 의견 평가':s.roundOutcome==='BAL_UNANIMOUS'?'개인 의견 순위':'개인 변론 결과')+'</h2></div></div>'+(balanceResults.length?'<div class="result-list">'+balanceResultCards+'</div>':'<p class="waiting-copy">공개할 유효 변론이 없어요.</p>');
        }
        if(host)html+='<div class="result-actions">'+(s.gameId==='ACT'||s.gameId==='BAL'||s.gameId==='COOK'||isNamingGame(s)?'<button class="button" data-game="'+s.gameId+'">같은 게임 한 판 더</button>':'')+'<button id="lobby" class="button dark">다른 게임 고르기</button></div><details class="scoreboard-details"><summary>방 관리</summary><div class="result-actions"><button id="newRoom" class="button dark">새 방 만들기</button><button id="endParty" class="button end">게임 끝내고 최종 순위 보기</button></div></details>';
        else html+='<p class="waiting-copy">방장이 다음 게임을 준비하고 있어요.</p>';
        var compactNamingSolo=isNamingGame(s)&&s.requiredSubmissionCount===1;
        if(compactNamingSolo)html+='<p class="waiting-copy">1인 플레이는 누적 순위에 반영되지 않아요.</p>';
        html+='</div>'+(compactNamingSolo?'':(s.gameId==='BAL'&&s.balanceIsPractice)||(s.gameId==='ACT'&&actSolo)||(s.gameId==='COOK'&&s.requiredSubmissionCount===1)?'<div class="panel soft"><div class="action-cue" style="margin:0"><strong>1인 플레이</strong><span>누적 순위 미반영</span></div><details class="photo-details"><summary>점수 안내</summary><p>1인 플레이는 누적 순위에 반영되지 않아요. 친구가 들어오면 다음 판부터 대결 점수가 시작돼요.</p></details></div>':'<div class="panel soft"><details class="scoreboard-details"><summary>누적 순위 보기</summary>'+scoreboard()+'</details></div>');
      }
      if(s.state==='FINAL_RESULTS'){
        var winners=s.standings.filter(function(row){return row.competitionRank===1});
        var winnerNames=winners.map(function(row){return row.displayName}).join(' · ');
        html+='<div class="results-hero"><div class="winner-index">'+(winners.length?'#1':'—')+'</div><div class="winner-copy"><div class="winner-label">'+(winners.length>1?'최종 공동 1위':winners.length?'최종 1위':'최종 결과')+'</div><div class="winner-name">'+esc(winnerNames||'최종 순위 없음')+'</div><p class="winner-summary">'+(!winners.length?'아직 지급된 점수가 없어 순위를 만들지 않았어요.':winners.length>1?'공동 1위로 게임을 마쳤어요.':'이번 게임의 최종 1위예요.')+'</p></div></div>';
        html+='<div class="panel"><div class="section-head"><div><span class="micro-label">게임 종료</span><h2>최종 순위</h2><p>종료 순간의 점수와 공동 순위가 서버에 고정됐어요.</p></div></div>'+scoreboard()+'<button id="newRoom" class="button">새 방 만들기</button></div>';
      }
      el('game').innerHTML=html;if(keepLobbyRosterOpen&&document.querySelector('.lobby-roster'))document.querySelector('.lobby-roster').open=true;if(viewChanged)window.scrollTo(0,0);bindActions();maybeAutoStartActCamera();if(restoreAnswerFocus){var restoredAnswer=el('answer');if(restoredAnswer&&restoredAnswer.getAttribute('data-draft-key')===app.answerDraftKey){restoredAnswer.focus({preventScroll:true});if(Number.isInteger(restoreAnswerStart)&&Number.isInteger(restoreAnswerEnd))restoredAnswer.setSelectionRange(Math.min(restoreAnswerStart,restoredAnswer.value.length),Math.min(restoreAnswerEnd,restoredAnswer.value.length))}}loadVisiblePhotos();updateTimer();scheduleAnswerViewport();clearInterval(app.timer);app.timer=setInterval(updateTimer,250);
    }
    function bindActions(){
      bindNamingPictures();
      var submit=el('submit'),judge=el('judge'),answer=el('answer'),skipCard=el('skipCard'),lobby=el('lobby'),endParty=el('endParty'),newRoom=el('newRoom'),rhythmReady=el('rhythmReady'),photoConsent=el('photoConsent'),cameraPreview=el('cameraPreview'),resumeCameraPreviewButton=el('resumeCameraPreview'),startCameraButton=el('startCamera'),takePhoto=el('takePhoto'),stopCameraButton=el('stopCamera'),liarGuess=el('liarGuess'),submitLiarGuess=el('submitLiarGuess');
      document.querySelectorAll('[data-game]').forEach(function(button){button.onclick=function(){clearPhotoPreview();if(button.getAttribute('data-game')==='RHY'){var context=rhythmAudio();if(context&&context.state==='suspended')context.resume()}action('start',{gameId:button.getAttribute('data-game')},button,'게임 여는 중…')}});
      if(rhythmReady)rhythmReady.onclick=function(){var context=rhythmAudio();if(context&&context.state==='suspended')context.resume();action('rhythm-ready',{ready:!me().ready},rhythmReady,'준비 저장 중…')};
      document.querySelectorAll('[data-side]').forEach(function(button){button.onclick=function(){action('choice',{side:button.getAttribute('data-side')},button,'선택 잠그는 중…')}});
      document.querySelectorAll('[data-liar-vote]').forEach(function(button){button.onclick=function(){action('liar-vote',{targetParticipantId:button.getAttribute('data-liar-vote')},button,'투표 잠그는 중…')}});
      if(submit){submit.dataset.idleText=submit.textContent;submit.onclick=function(){if(answer._composing)return;answer.oninput();action('answer',{answer:answer.value},submit,'답변 잠그는 중…')}};
      var peek=el('promptPeek');if(peek){peek.onpointerdown=function(event){event.preventDefault()};peek.onclick=function(){answer.blur();peek.blur();updateAnswerViewport();var prompt=document.querySelector('.prompt-card');if(prompt)prompt.scrollIntoView({block:'start'});scheduleAnswerViewport()}}
      if(skipCard)skipCard.onclick=function(){action('skip-card',null,skipCard,'카드 바꾸는 중…')};
      if(judge)judge.onclick=function(){prepareRevealAudio();action('judge',null,judge,'순위 계산 중…')};
      if(lobby)lobby.onclick=function(){action('lobby',null,lobby,'게임 목록 여는 중…')};
      if(endParty)endParty.onclick=function(){if(window.confirm('지금 게임을 끝내고 최종 순위를 확정할까요?'))action('end',null,endParty,'최종 순위 확정 중…')};
      if(newRoom)newRoom.onclick=function(){if(window.confirm('현재 방을 닫고 새 방을 만들까요? 친구들은 새 코드로 다시 들어와야 해요.'))createNextRoom(newRoom)};
      if(photoConsent)photoConsent.onclick=async function(){var accepted=await action('photo-consent',{accepted:true},photoConsent,'동의 저장 중…');if(accepted&&accepted.state==='CAPTURING'&&accepted.myPhotoConsentAccepted===true&&!app.cameraStream)await startCamera(el('startCamera'))};
      if(cameraPreview&&cameraStreamLive()){app.cameraVideo=cameraPreview;cameraPreview.srcObject=app.cameraStream;playCameraPreview(cameraPreview,0)}
      if(resumeCameraPreviewButton)resumeCameraPreviewButton.onclick=function(){resumeCameraPreviewButton.hidden=true;playCameraPreview(cameraPreview,0)};
      if(startCameraButton)startCameraButton.onclick=function(){startCamera(startCameraButton)};
      if(takePhoto)takePhoto.onclick=function(){captureCameraPhoto(takePhoto)};
      if(stopCameraButton)stopCameraButton.onclick=function(){stopCamera();render()};
      if(submitLiarGuess)submitLiarGuess.onclick=function(){action('liar-guess',{guess:liarGuess.value},submitLiarGuess,'정답 확인 중…')};
      if(liarGuess)liarGuess.onkeydown=function(event){if(event.key==='Enter')submitLiarGuess.click()};
      if(answer){answer.addEventListener('compositionstart',function(){answer._composing=true});answer.addEventListener('compositionend',function(){answer._composing=false;answer.oninput()});answer.oninput=function(event){var maximum=Number(answer.getAttribute('data-max')),selectionStart=answer.selectionStart,selectionEnd=answer.selectionEnd,trimmed=trimAnswerGraphemes(answer.value,maximum);if(!answer._composing&&!(event&&event.isComposing)&&trimmed!==answer.value){answer.value=trimmed;if(Number.isInteger(selectionStart)&&Number.isInteger(selectionEnd))answer.setSelectionRange(Math.min(selectionStart,trimmed.length),Math.min(selectionEnd,trimmed.length))}app.answerDraftKey=answer.getAttribute('data-draft-key');app.answerDraft=answer.value;el('counter').textContent=answerGraphemes(answer.value).length+' / '+maximum};answer.onkeydown=function(event){if(answer._composing||event.isComposing||event.keyCode===229)return;if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){event.preventDefault();submit.click()}}}
    }
    async function action(name,body,button,busyText){
      prepareRevealAudio();if(app.busy)return;app.busy=true;if(button){button.disabled=true;button.textContent=busyText}
      try{var snapshot=await api('/dev/api/rooms/'+app.code+'/'+name,{method:'POST',body:JSON.stringify(body||{})});if(name==='answer')clearAnswerDraft();applySnapshot(snapshot);render();return snapshot}catch(e){app.busy=false;if(name==='judge'&&e.message==='INVALID_STATE'){await poll();return null}toast(e.message);render();return null}
    }
    function updateTimer(){
      if(app.snapshot&&app.snapshot.state==='RESULTS'){
        pollResultRevealIfDue(app.snapshot);
        var reveal=resultRevealState(app.snapshot),revealKey=(app.snapshot.roundId||'ROUND')+':'+reveal.key;
        if(revealKey!==app.resultRevealKey){var finished=app.resultRevealKey&&reveal.phase==='done';app.resultRevealKey=revealKey;revealTone(!!finished);render();return}
      }else{app.resultRevealKey=null;app.resultRevealPollRetryAtMs=0}
      var photoTimer=el('photoExpiryCountdown');if(photoTimer&&app.snapshot.photoRevealDeadlineMs){var photoRemaining=photoRevealRemaining(app.snapshot.photoRevealDeadlineMs);photoTimer.textContent=Math.ceil(photoRemaining/1000)+'초';if(photoRemaining===0)expireVisiblePhotos()}
      var timer=el('timer');if(!timer||!app.snapshot.deadlineMs)return;
      var remaining=Math.max(0,app.snapshot.deadlineMs-rhythmServerNow());var seconds=Math.ceil(remaining/1000);
      var duration=app.snapshot.state==='PREPARING'?5000:app.snapshot.state==='CHOOSING'?20000:app.snapshot.state==='CAPTURING'?(app.snapshot.gameId==='ACT'?20000:45000):app.snapshot.state==='DISCUSSING'?30000:app.snapshot.state==='VOTING'?10000:app.snapshot.state==='RUNOFF'?5000:app.snapshot.state==='GUESSING'?10000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='BAL'?60000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='COOK'?20000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='PIC'?40000:30000;
      var answerTimer=el('answerTimer');if(answerTimer)answerTimer.textContent='남은 '+seconds+'초';timer.textContent=seconds+'s';timer.style.setProperty('--progress',Math.min(1,remaining/duration));timer.classList.toggle('danger',seconds<=5);
      var captureCountdown=el('captureCountdown'),captureCountdownValue=el('captureCountdownValue');if(captureCountdown&&captureCountdownValue){captureCountdownValue.textContent=String(seconds);captureCountdown.classList.toggle('danger',seconds<=5)}
      if(app.snapshot.state==='CAPTURING'&&app.snapshot.gameId==='ACT'&&remaining<=PHOTO_AUTO_CAPTURE_LEAD_MS){
        attemptActAutoCapture(app.snapshot.roundId+':'+app.snapshot.deadlineMs,app.snapshot.roundId)
      }
      if(remaining===0){
        if(app.snapshot.state==='CAPTURING'){var captureKey=app.snapshot.roundId+':'+app.snapshot.deadlineMs,autoParticipant=me(),autoCaptureWaiting=app.snapshot.gameId==='ACT'&&document.visibilityState==='visible'&&cameraStreamLive()&&app.snapshot.meRoundEligible===true&&!(autoParticipant&&autoParticipant.submitted)&&!app.photoUploadUncertain&&app.autoCaptureKey!==captureKey&&!photoUploadDeadlinePassed();if(autoCaptureWaiting)return;if(app.captureDeadlineRenderedKey!==captureKey){app.captureDeadlineRenderedKey=captureKey;if(!app.photoCaptureInFlight&&!app.photoUploadInFlight)clearPhotoPreview();render();return}}
        var judge=el('judge'),mine=me(),phaseKey=app.snapshot.roundId+':'+app.snapshot.state,advanceDeadline=app.snapshot.state==='CAPTURING'&&app.snapshot.gameId==='ACT'&&Number.isFinite(app.snapshot.photoUploadDeadlineMs)?app.snapshot.photoUploadDeadlineMs:app.snapshot.deadlineMs,uploadGraceComplete=rhythmServerNow()>=advanceDeadline;var canAdvance=uploadGraceComplete&&app.snapshot.state!=='PREPARING'&&(app.snapshot.gameId==='BAL'||app.snapshot.gameId==='ACT'||app.snapshot.gameId==='COOK'||app.snapshot.gameId==='LIAR'||isNamingGame(app.snapshot)||submittedCount()>=(app.snapshot.minimumValidAnswers||1));if(canAdvance&&!app.busy&&mine&&mine.isHost&&app.autoJudgeRound!==phaseKey){app.autoJudgeRound=phaseKey;if(judge){judge.disabled=false;judge.textContent='진행 중…'}action('judge',null,judge,'진행 중…')}
      }
    }
    el('create').onclick=createRoom;el('join').onclick=joinRoom;
    el('joinCode').oninput=function(){this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};
    el('joinCode').onkeydown=function(event){if(event.key==='Enter')joinRoom()};
    el('name').onkeydown=function(event){if(event.key==='Enter'&&!el('joinCode').value)createRoom()};
    function copyInvite(){var link=inviteUrl();return navigator.clipboard.writeText(link).then(function(){el('copy').textContent='복사됨';setTimeout(function(){el('copy').textContent='링크 복사'},1500)}).catch(function(){window.prompt('이 링크를 복사해 친구에게 보내주세요.',link)})}
    el('copy').onclick=copyInvite;
    el('share').onclick=function(){var link=inviteUrl();if(navigator.share)navigator.share({title:'AI피셜 초대',text:'AI피셜 방 '+app.code+'에 들어와!',url:link}).catch(function(error){if(error.name!=='AbortError')copyInvite()});else copyInvite()};
    el('leave').onclick=leaveRoom;
    document.addEventListener('pointerdown',prepareRevealAudio,{once:true,passive:true});
    document.addEventListener('keydown',prepareRevealAudio,{once:true});
    window.addEventListener('online',function(){app.lastPongAtMs=Date.now();if(app.token){scheduleReconnectNotice();poll();connect()}});
    window.addEventListener('offline',function(){clearTimeout(app.reconnectTimer);clearConnectionNotice();stopHeartbeat();setConnection('offline')});
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){clearPhotoPreview();expireVisiblePhotos();if(app.rhythm&&app.rhythm.mode==='SOLO'&&app.rhythm.running)rhythmFinish('APP_HIDDEN',app.rhythm.activeBeat);return}if(app.token){poll();connect()}});
    window.addEventListener('pagehide',function(){clearPhotoPreview();expireVisiblePhotos()});
    window.addEventListener('pagehide',stopCamera);
    window.addEventListener('pageshow',function(event){if(event.persisted&&app.token){poll();connect()}});
    async function boot(){
      sessionStorage.removeItem('aipicial-access');
      el('name').value=sessionStorage.getItem('aipicial-name')||'';
      var requested=(new URL(location.href)).searchParams.get('room');requested=requested?requested.toUpperCase().replace(/[^0-9ABCDEFGHJKMNPQRSTVWXYZ]/g,''):'';
      if(requested.length===${PROTOTYPE_ROOM_CODE_LENGTH}){el('joinCode').value=requested}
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
