// Score display, result rows and their responsive tweaks.

export const scoresStyles = `    /* Score colours: five bands from very low to top, plus unrated and pass/fail tones. */
    .score-very-low{--score-start:var(--color-score-very-low-start);--score-end:var(--color-score-very-low-end)}
    .score-low{--score-start:var(--color-score-low-start);--score-end:var(--color-score-low-end)}
    .score-mid{--score-start:var(--color-score-mid-start);--score-end:var(--color-score-mid-end)}
    .score-high{--score-start:var(--color-score-high-start);--score-end:var(--color-score-high-end)}
    .score-top{--score-start:var(--color-score-top-start);--score-end:var(--color-score-top-end)}
    .score-graded{--result-tone:color-mix(in oklab,var(--score-start),var(--score-end) var(--score-mix,0%));--result-tint:color-mix(in oklab,var(--result-tone) 7%,var(--color-paper-2))}
    .score-unrated{--result-tone:var(--color-muted);--result-tint:var(--color-paper-2)}
    .score-unrated .result-stars,.score-unrated .reveal-score{border-color:var(--color-rule-2);color:var(--color-muted)}
    .results-hero.score-unrated,.reveal-stage.score-unrated{border-top-color:var(--color-rule-2)}
    .cook-fail{--result-tone:var(--color-accent-text);--result-tint:color-mix(in oklab,var(--color-accent) 10%,var(--color-paper-2))}
    .cook-pass{--result-tone:var(--color-positive);--result-tint:color-mix(in oklab,var(--color-positive) 11%,var(--color-paper-2))}
    .result.score-graded,.result.cook-pass,.result.cook-fail{padding-right:var(--space-sm);padding-left:var(--space-sm);border-bottom-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}
    .result.score-graded .rank,.result.cook-pass .rank,.result.cook-fail .rank,.result.score-graded .result-stars,.result.cook-pass .result-stars,.result.cook-fail .result-stars{border-color:var(--result-tone);color:var(--result-tone)}
    .result.score-graded .chip.total,.result.score-graded .balance-result-score strong{color:var(--result-tone)}
    .card-skip{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm);margin-top:var(--space-md);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}
    .card-skip span{color:var(--color-muted);font-size:var(--text-xs)}
    .card-skip .button{width:auto;margin:0}
    .reveal-stage{display:grid;place-items:center;min-height:420px;padding:var(--space-xl);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-accent);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:center}
    .reveal-stage.score-graded,.reveal-stage.cook-pass,.reveal-stage.cook-fail{border-top-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}
    .reveal-count{font-family:var(--font-display);font-size:clamp(6rem,28vw,11rem);font-weight:900;line-height:.9;color:var(--game-accent);font-variant-numeric:tabular-nums}
    .reveal-stage h2{max-width:14ch;margin:var(--space-md) auto 0;font-family:var(--font-display);font-size:clamp(2rem,8vw,3.5rem);line-height:1.05;letter-spacing:-.055em;overflow-wrap:anywhere}
    .reveal-stage p{margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-sm)}
    .reveal-entry-content{width:min(100%,460px);margin:var(--space-md) auto 0}
    .reveal-entry-content .act-photo,.reveal-entry-content .photo-placeholder{max-height:310px;min-height:220px;margin:0}
    .reveal-answer{padding:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);font-size:clamp(1.1rem,4.5vw,1.5rem);font-weight:800;line-height:1.45;word-break:keep-all}
    .reveal-score{display:inline-block;margin-top:var(--space-lg);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-md);font-weight:900}
    .reveal-stage.score-graded .reveal-score,.reveal-stage.cook-pass .reveal-score,.reveal-stage.cook-fail .reveal-score{border-color:var(--result-tone);color:var(--result-tone)}
    .result-top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm)}
    .result-who{display:flex;align-items:center;min-width:0;gap:var(--space-sm)}
    .result-who b{min-width:0;font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}
    .rank{display:grid;place-items:center;flex:none;width:44px;height:44px;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-sm);font-weight:900;font-variant-numeric:tabular-nums}
    .result.winner .rank{border:var(--rule-fine) solid var(--color-warning);color:var(--color-ink)}
    .result.score-graded.winner .rank,.result.cook-pass.winner .rank{border-color:var(--result-tone);color:var(--result-tone)}
    .result-stars{flex:none;padding:var(--space-xs);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-warning);font-size:var(--text-xs);font-weight:900;font-variant-numeric:tabular-nums}
    .answer{min-width:0;margin:var(--space-md) 0;font-size:1.0625rem;font-weight:750;line-height:1.5;letter-spacing:-.02em;overflow-wrap:anywhere;word-break:keep-all}
    .scoreline{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .chip{display:flex;align-items:center;min-height:44px;padding:var(--space-xs);border:0;border-right:var(--rule-hair) solid var(--color-rule);border-radius:0;color:var(--color-muted);font-size:var(--text-xs);font-weight:750;line-height:1.25;white-space:nowrap}
    .chip:last-child{border-right:0}
    .chip.total{background:var(--color-paper-3);color:var(--color-ink);font-weight:900}
    .reveal-answer+.feedback{margin-top:0;border-top:0}
    .feedback{display:grid;grid-template-columns:1fr;align-items:start;gap:var(--space-xs);min-width:0;margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule-2);color:var(--color-ink-2);font-size:var(--text-base);font-weight:650;line-height:1.5;overflow-wrap:anywhere;word-break:keep-all}
    .balance-result-top{align-items:flex-start}
    .balance-result-person{min-width:0}
    .balance-result-name{display:block;min-width:0;margin-top:var(--space-xs);font-family:var(--font-display);font-size:var(--text-md);overflow-wrap:anywhere}
    .balance-result-score{display:grid;grid-template-columns:auto auto;align-items:baseline;justify-items:end;column-gap:var(--space-2xs);flex:none;min-width:96px;padding-left:var(--space-sm);border-left:var(--rule-hair) solid var(--color-rule)}
    .balance-result-score>span{grid-column:1/-1;color:var(--color-muted);font-size:.625rem;font-weight:900}
    .balance-result-score strong{font-family:var(--font-display);font-size:var(--text-xl);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
    .balance-result-score small{color:var(--color-muted);font-size:.625rem;font-weight:800}
    .balance-result-score em{grid-column:1/-1;margin-top:var(--space-xs);color:var(--color-warning);font-size:.6875rem;font-style:normal;font-weight:900;white-space:nowrap}
    .scoreboard{display:grid}
    .score-row{display:grid;grid-template-columns:2.5rem 1fr auto;align-items:center;gap:var(--space-xs);padding:var(--space-sm) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .score-row:last-child{border-bottom:0}
    .score-rank{color:var(--color-muted);font-size:var(--text-xs);font-weight:800;font-variant-numeric:tabular-nums}
    .score-row:first-child .score-rank{color:var(--color-warning)}
    .toast{position:fixed;z-index:var(--z-toast);left:50%;bottom:max(var(--space-lg),env(safe-area-inset-bottom));width:min(530px,calc(100% - 2rem));padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid var(--color-accent);border-radius:var(--radius-input);background:var(--color-paper-3);color:var(--color-ink);font-size:var(--text-xs);line-height:1.45;transform:translate(-50%,4px);opacity:0;pointer-events:none;transition:opacity var(--dur-short) var(--ease-out),transform var(--dur-short) var(--ease-out)}
    .toast.show{transform:translate(-50%,0);opacity:1}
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
    @media(hover:hover) and (pointer:fine){
      .button:hover:not(:disabled){background:var(--color-accent-strong);border-color:var(--color-accent-strong)}
      .button.violet:hover:not(:disabled),.button.dark:hover:not(:disabled),.button.ghost:hover:not(:disabled){background:var(--color-rule)}
      .game-card:hover:not(:disabled),.balance-option:hover:not(:disabled){border-color:var(--color-ink-2);background:var(--color-paper-3)}
    }
    @media(min-width:45rem){
      .landing-shell{grid-template-columns:minmax(0,1.1fr) minmax(20rem,.9fr);grid-template-areas:"intro entry" "preview entry";align-items:start;column-gap:var(--space-lg);row-gap:var(--space-xl)}
      .entry-panel{margin-top:var(--space-sm)}
    }
    .app{padding:var(--space-md) var(--space-sm) max(var(--space-xl),env(safe-area-inset-bottom))}
    .brand{margin-bottom:var(--space-sm)}
    .game-grid{grid-template-columns:1fr}
    .panel{padding:var(--space-md)}
    .play-panel{padding:0}
    .section-head h2{font-size:1.7rem}
    .room-code{font-size:1.125rem}
    .answer{font-size:var(--text-base)}
    .balance-option{min-height:148px;padding:var(--space-sm)}
    .result-actions{grid-template-columns:1fr}
    .action-cue strong{font-size:var(--text-base)}
    @media(max-width:30rem){
      .game-preview-row{grid-template-columns:minmax(0,1fr)}
      .game-preview-row span{grid-column:1;text-align:left}
      .join-row{grid-template-columns:1fr}
      .join-row .button{width:100%}
      .balance-options,.balance-verdict-options{grid-template-columns:1fr}
      .balance-option{min-height:auto}
      .balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;min-height:88px;column-gap:var(--space-sm);row-gap:var(--space-2xs);align-items:center}
      .balance-option:not(.balance-answer-option)>b{grid-row:1 / -1;margin-bottom:0}
      .balance-option span{font-size:var(--text-sm)}
      .balance-answer-option{min-height:auto}
      .balance-verdict-option{padding:var(--space-sm) 0}
      .prompt-card{margin-bottom:var(--space-md);padding:var(--space-sm) 0 var(--space-lg)}
      .prompt-card .section-head{min-height:60px;margin-bottom:var(--space-sm)}
      .section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-md))}
      .timer{width:72px;height:56px;font-size:var(--text-base)}
      .prompt{max-width:none;font-size:clamp(1.5rem,6.4vw,1.75rem)}
      .camera-stage{position:relative}
      .camera-actions{position:absolute;z-index:var(--z-raised);left:var(--space-sm);right:var(--space-sm);bottom:var(--space-sm);padding:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2)}
      .result{padding:var(--space-md) 0}
      .feedback{padding-top:var(--space-sm);line-height:1.55}
      .results-hero{grid-template-columns:auto minmax(0,1fr);gap:var(--space-md);padding:var(--space-lg) var(--space-md)}
      .winner-index{font-size:2.75rem}
      .result-top{align-items:flex-start}
      .result-stars{font-size:.6875rem;white-space:nowrap}
      .balance-result-score{min-width:80px;padding-left:var(--space-xs)}
      .balance-result-score strong{font-size:1.75rem}
    }
    @media(max-width:24.375rem){
      .hero{font-size:2.65rem}
      .brand-lockup{font-size:1.125rem}
      .section-head:has(>.timer){padding-right:calc(var(--space-2xl) + var(--space-sm))}
      .timer{width:68px;height:54px}
      .prompt{font-size:1.5rem}
      body.round-active .connection{max-width:98px;overflow:hidden;text-overflow:ellipsis}
      .round-status{padding:var(--space-sm)}
    }
    @media(prefers-reduced-motion:reduce){
      *,*:before,*:after{scroll-behavior:auto!important;animation:none!important;transition-duration:1ms!important}
    }
    .naming-surname{margin-top:16px;font-size:24px;font-weight:800;line-height:1.3}
    .naming-instruction{margin:var(--space-sm) 0 0;font-size:var(--text-base);font-weight:500;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}`;
