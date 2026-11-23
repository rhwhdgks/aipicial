// Design tokens, page frame and shared components (buttons, fields, panels).

export const tokensAndBaseStyles = `    /* Tokens (party-purple surfaces, chalk ink, verdict red), the page frame and shared components · design-system: design.md */
    :root{color-scheme:dark;--color-paper:oklch(20% .035 292);--color-paper-2:oklch(25.5% .04 292);--color-paper-3:oklch(30.5% .045 292);--color-rule:oklch(37% .045 292);--color-rule-2:oklch(58% .04 292);--color-muted:oklch(78% .025 292);--color-neutral:oklch(85% .015 292);--color-ink-2:oklch(92% .01 292);--color-ink:oklch(98% .006 292);--color-accent:oklch(55% .220 29);--color-accent-text:oklch(70% .180 29);--color-accent-strong:oklch(49% .220 29);--color-accent-ink:oklch(98% .006 292);--color-focus:oklch(98% .006 292);--color-positive:oklch(76% .105 162);--color-warning:oklch(82% .115 86);--color-score-very-low-start:oklch(76% .09 29);--color-score-very-low-end:oklch(78% .125 29);--color-score-low-start:oklch(76% .09 55);--color-score-low-end:oklch(81% .12 55);--color-score-mid-start:oklch(76% .08 235);--color-score-mid-end:oklch(83% .09 235);--color-score-high-start:oklch(76% .09 162);--color-score-high-end:oklch(83% .13 162);--color-score-top-start:oklch(76% .10 86);--color-score-top-end:oklch(85% .14 86);--color-game-act:oklch(82% .13 55);--color-game-bal:oklch(82% .13 300);--color-game-cook:oklch(82% .13 135);--color-game-nam:oklch(82% .13 235);--color-game-pic:oklch(82% .13 350);--color-game-obj:oklch(82% .13 185);--font-body:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;--text-xs:.75rem;--text-sm:.875rem;--text-base:1rem;--text-md:1.25rem;--text-lg:1.5rem;--text-xl:2rem;--text-2xl:2.5rem;--text-display:clamp(2.75rem,8vw + .5rem,5rem);--space-3xs:.125rem;--space-2xs:.25rem;--space-xs:.5rem;--space-sm:.75rem;--space-md:1rem;--space-lg:1.5rem;--space-xl:2.5rem;--space-2xl:4rem;--space-3xl:6rem;--rule-hair:1px;--rule-fine:2px;--radius-card:.5rem;--radius-input:.375rem;--radius-pill:999px;--ease-out:cubic-bezier(.16,1,.3,1);--dur-micro:100ms;--dur-short:160ms;--dur-long:300ms;--z-base:1;--z-raised:10;--z-sticky:200;--z-toast:500;--font-display:"AI Display","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif;--font-outlier:var(--font-display)}
    *{box-sizing:border-box}
    html{min-height:100%;background:var(--color-paper);overflow-x:clip;scrollbar-color:var(--color-rule-2) var(--color-paper)}
    html{touch-action:manipulation}
    body{margin:0;width:100%;max-width:100%;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse 120% 480px at 50% -80px,oklch(38% .13 300 / .55),transparent 70%) no-repeat,var(--color-paper);color:var(--color-ink);font-family:var(--font-body);overflow-x:clip;--game-accent:var(--color-rule-2)}
    .noise{display:none}
    button,input,textarea{font:inherit}
    button{border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
    details summary{list-style:none}
    details summary::-webkit-details-marker{display:none}
    button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:1px}
    button:disabled{cursor:not-allowed;opacity:.42}
    .app{width:100%;max-width:900px;min-height:100svh;margin:0 auto;padding:var(--space-md) var(--space-lg) max(var(--space-2xl),env(safe-area-inset-bottom))}
    .brand{display:flex;align-items:center;justify-content:space-between;gap:var(--space-md);margin-bottom:var(--space-md);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .brand-lockup{display:flex;align-items:baseline;gap:var(--space-sm);font-family:var(--font-display);font-size:var(--text-md);font-weight:900;letter-spacing:-.045em}
    .brand-lockup small{color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.08em}
    .connection{display:inline-flex;align-items:center;gap:var(--space-xs);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:.625rem;font-weight:700;letter-spacing:.04em;white-space:nowrap}
    .connection i{display:block;width:6px;height:6px;border-radius:50%;background:var(--color-warning)}
    .connection.live{color:var(--color-ink-2);border-color:transparent;padding-inline:var(--space-2xs)}
    .connection.live i{background:var(--color-positive)}
    .connection.live{background:transparent}
    .connection.live span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .landing-shell{display:grid;gap:var(--space-lg);grid-template-areas:"intro" "entry" "preview" "sample"}
    .landing-side{display:contents}
    .sample-rounds{grid-area:sample}
    .landing-intro{grid-area:intro;min-width:0;padding-top:var(--space-sm)}
    .entry-panel{grid-area:entry}
    .game-preview{grid-area:preview;border-top:var(--rule-fine) solid var(--color-ink)}
    .hero-kicker{margin:0 0 var(--space-sm);color:var(--color-accent-text);font-size:var(--text-sm);font-weight:850;letter-spacing:-.01em}
    .hero{min-width:0;max-width:12ch;margin:0;color:var(--color-ink);font-family:var(--font-display);font-size:var(--text-display);font-weight:900;line-height:.94;letter-spacing:-.075em;overflow-wrap:anywhere;word-break:keep-all}
    .hero span{color:var(--color-accent)}
    .lead{max-width:58ch;margin:var(--space-lg) 0 0;color:var(--color-muted);font-size:var(--text-base);line-height:1.65;word-break:keep-all}
    .game-preview{margin-top:0}
    .game-preview-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:var(--space-md);padding:var(--space-md) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .game-preview-row strong{font-size:var(--text-base);letter-spacing:-.02em}
    .game-preview-row span{color:var(--color-muted);font-size:var(--text-xs);text-align:right}
    .panel{position:relative;margin-bottom:var(--space-md);padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);overflow:hidden}
    .panel.soft{background:var(--color-paper)}
    .panel-glow{padding:0;border:0;background:transparent;overflow:visible}
    .panel-glow:after{content:none}
    .entry-panel{align-self:start}
    .field-label,.micro-label{display:block;margin:0 0 var(--space-xs);color:var(--color-muted);font-size:.6875rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
    input,textarea{width:100%;min-height:50px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper);color:var(--color-ink);padding:var(--space-sm) var(--space-md);outline:var(--rule-fine) solid transparent;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out)}
    input::placeholder,textarea::placeholder{color:var(--color-muted)}
    input:hover:not(:disabled),textarea:hover:not(:disabled){border-color:var(--color-ink-2)}
    input:focus,textarea:focus{border-color:var(--color-focus);background:var(--color-paper-2)}
    input[aria-invalid="true"],textarea[aria-invalid="true"]{border-color:var(--color-accent);outline-color:var(--color-accent-text)}
    input:disabled,textarea:disabled{cursor:not-allowed;opacity:.55;border-color:var(--color-rule);background:var(--color-rule)}
    input.code-input{text-transform:uppercase;letter-spacing:.16em;font-family:var(--font-outlier);font-weight:800}
    textarea{min-height:138px;resize:vertical;font-size:var(--text-md);line-height:1.45;padding-bottom:var(--space-xl)}
    .input-wrap{position:relative}
    .counter{position:absolute;right:var(--space-sm);bottom:var(--space-sm);color:var(--color-muted);font-size:.6875rem}
    .join-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-xs);align-items:stretch}
    .join-row .button{width:auto;margin:0}
    .consent-box{display:grid;gap:var(--space-xs);margin-top:var(--space-md);padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .entry-consent{display:grid;grid-template-columns:1.25rem minmax(0,1fr);align-items:start;gap:var(--space-xs);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:750;line-height:1.5;cursor:pointer}
    .entry-consent input{width:1.125rem;min-height:1.125rem;margin:.1rem 0 0;padding:0;accent-color:var(--color-accent)}
    .consent-box a{color:var(--color-ink-2);text-decoration:underline;text-underline-offset:3px}
    .consent-details{border-top:var(--rule-hair) solid var(--color-rule)}
    .consent-details summary{min-height:44px;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;line-height:44px;cursor:pointer}
    .consent-details p{margin:0 0 var(--space-sm);color:var(--color-muted);font-size:var(--text-xs);line-height:1.55}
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
    .room-code-wrap{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}
    .room-code{font-family:var(--font-outlier);font-size:var(--text-md);font-weight:800;letter-spacing:.15em;font-variant-numeric:tabular-nums}
    .mock-note{display:flex;align-items:center;gap:var(--space-xs);margin-bottom:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25}
    .mock-note.live{border-color:var(--color-rule);color:var(--color-ink-2)}
    .mock-note.fallback{border-color:var(--color-warning);color:var(--color-ink-2)}
    .mock-note b{flex:none;color:var(--color-ink)}
    .section-head{position:relative;display:block;margin-bottom:var(--space-lg);padding-right:0;padding-bottom:var(--space-md);border-bottom:var(--rule-fine) solid var(--color-ink)}
    .section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-xl))}
    .section-head:has(>.count-pill){padding-right:calc(var(--space-2xl) + var(--space-md))}
    .section-head>.timer,.section-head>.count-pill{position:absolute;top:0;right:0}
    .section-head>div{min-width:0}
    .section-head h2{min-width:0;margin:var(--space-2xs) 0 0;font-family:var(--font-display);font-size:var(--text-xl);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .section-head p{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-xs)}
    .count-pill{flex:none;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800}
    .progress{height:4px;margin:0 0 var(--space-lg);background:var(--color-rule);overflow:hidden}
    .progress span{display:block;width:0;height:100%;background:var(--game-accent)}
    .people{display:grid}
    .person{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);padding:var(--space-sm) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .person-main{display:flex;align-items:center;min-width:0;gap:var(--space-sm)}
    .avatar{display:grid;place-items:center;flex:none;width:38px;height:38px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink);font-weight:800;font-size:var(--text-xs)}
    .avatar.a2,.avatar.a3,.avatar.a4{background:var(--color-paper-3)}
    .person-name{min-width:0}
    .person-name b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--text-sm)}
    .person-name small{display:block;margin-top:var(--space-2xs);color:var(--color-muted);font-size:.625rem}
    .host-tag{color:var(--color-warning)}
    .person-state{display:flex;align-items:center;gap:var(--space-xs);flex:none;color:var(--color-muted);font-size:.6875rem;font-weight:700}
    .person-state i{width:6px;height:6px;border-radius:50%;background:var(--color-rule-2)}
    .person-state.done{color:var(--color-positive)}
    .person-state.done i{background:var(--color-positive)}
    .person-state.left{color:var(--color-muted)}
    .person-state.left i{background:var(--color-rule)}
    .star-total{color:var(--color-warning);font-weight:800;font-variant-numeric:tabular-nums}
    .waiting-copy{margin:var(--space-md) 0 0;color:var(--color-muted);font-size:var(--text-xs);text-align:center}
    .action-cue{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-md);padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2)}
    .action-cue strong{min-width:0;font-size:var(--text-md);letter-spacing:-.03em;overflow-wrap:anywhere}
    .action-cue span{flex:none;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;white-space:nowrap}
    .cook-forbidden{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:var(--space-2xs) var(--space-md);margin-top:var(--space-lg);padding:var(--space-md);border:var(--rule-fine) solid var(--color-accent);border-radius:var(--radius-input);background:color-mix(in oklch,var(--color-accent) 14%,var(--color-paper-2))}
    .cook-forbidden span{grid-row:1/3;color:var(--color-accent-text);font-size:var(--text-xs);font-weight:950;letter-spacing:.04em}
    .cook-forbidden strong{min-width:0;color:var(--color-accent-text);font-family:var(--font-display);font-size:clamp(1.55rem,7vw,2.25rem);font-weight:950;line-height:1;letter-spacing:-.045em;overflow-wrap:anywhere}
    .cook-forbidden small{color:var(--color-ink);font-size:var(--text-xs);font-weight:850;line-height:1.35}
    .round-status{margin-top:var(--space-lg);padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .round-status-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-sm)}
    .round-status-top strong{display:flex;align-items:baseline;gap:var(--space-xs);font-family:var(--font-display);font-weight:900;font-variant-numeric:tabular-nums}
    .status-count{color:var(--color-ink);font-family:var(--font-outlier);font-size:var(--text-lg);letter-spacing:-.06em}
    .status-label{color:var(--color-muted);font-size:var(--text-xs);letter-spacing:0}
    .round-status-top>span{color:var(--color-muted);font-size:var(--text-xs);font-weight:850;white-space:nowrap}
    .round-status .progress{height:6px;margin-bottom:var(--space-xs)}
    .roster-details,.scoreboard-details{border-top:var(--rule-hair) solid var(--color-rule)}
    .roster-details summary,.scoreboard-details summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;cursor:pointer}
    .roster-details summary:after,.scoreboard-details summary:after{content:"+";color:var(--color-ink);font-size:var(--text-base)}
    .roster-details[open] summary:after,.scoreboard-details[open] summary:after{content:"−"}
    .roster-details .people,.scoreboard-details .scoreboard{padding-bottom:var(--space-xs)}
    .game-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-lg)}
    .game-card{position:relative;padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:left;color:var(--color-ink);overflow:hidden;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out)}
    .game-card strong{display:block;margin:var(--space-md) 0 var(--space-xs);font-size:var(--text-md);letter-spacing:-.03em}
    .game-card p{margin:0;color:var(--color-muted);font-size:var(--text-sm);font-weight:700;line-height:1.4}
    .game-icon{display:grid;place-items:center;width:40px;height:28px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-3);font-size:.625rem;font-weight:800}
    .game-card.balance .game-icon{background:var(--color-paper-3)}
    .game-arrow{position:absolute;right:var(--space-md);top:var(--space-md);color:var(--color-muted);font-weight:800}
    .balance-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin:var(--space-md) 0}`;
