// Per-game guidance, rules strips and capture screens.

export const gameGuidanceStyles = `    /* Game guidance: what to do now, rules strips and the capture screens. */
    .play-panel .field-label{font-size:var(--text-sm);font-weight:650;letter-spacing:0;text-transform:none;line-height:1.5}
    .play-panel .counter{font-size:var(--text-xs);font-variant-numeric:tabular-nums}
    .answer-guidance{margin:0 0 var(--space-sm);color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .photo-details summary{display:flex;align-items:center}
    .capture-rule-strip{font-size:var(--text-sm);line-height:1.5}
    .capture-rule-strip span{min-width:0;overflow-wrap:anywhere}
    .locked p,.waiting-copy,.round-status .status-label,.round-status-top>span,.photo-details summary,.photo-details p,.roster-details summary{font-size:var(--text-sm);line-height:1.5}
    .locked p{max-width:45ch;margin-inline:auto;word-break:keep-all;overflow-wrap:anywhere}
    .round-next{margin:var(--space-sm) 0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .round-status-top{flex-wrap:wrap}
    .round-status-top strong{min-width:0}
    .round-status-top>span{white-space:normal}
    .judging .judging-elapsed,.judging .judging-next{display:block;font-size:var(--text-sm);line-height:1.5}
    .judging .judging-next{margin-top:var(--space-sm);color:var(--color-ink-2)}
    .lobby-rules{margin:var(--space-xs) 0;border-top:var(--rule-hair) solid var(--color-rule)}
    .lobby-rules summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;color:var(--color-ink-2);font-size:var(--text-sm);cursor:pointer}
    .lobby-rules summary:after{content:'+'}
    .lobby-rules[open] summary:after{content:'−'}
    .lobby-rule-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs);padding-bottom:var(--space-sm)}
    .lobby-rule-links .button{width:100%;margin:0;padding-inline:var(--space-xs);font-size:var(--text-sm);white-space:nowrap}
    .play-panel .balance-option span,.prompt-card .balance-answer-option span{font-size:var(--text-base);line-height:1.5}
    .naming-prompt-card{margin-bottom:var(--space-sm);padding-bottom:var(--space-sm)}
    .naming-play-panel textarea{min-height:96px;height:96px;font-size:var(--text-base)}
    .naming-picture{display:block;width:100%;max-height:360px;object-fit:contain;margin:var(--space-sm) auto 0;border-radius:var(--radius-card)}
    .naming-prompt-card .naming-picture{max-height:min(360px,32svh)}
    .composer-head{display:flex;align-items:center;gap:var(--space-xs)}
    .composer-head .field-label{flex:1}
    .composer-time{display:none;color:var(--game-accent)}
    .lobby-roster summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-size:var(--text-sm)}
    .landing-shell{gap:var(--space-sm)}
    .landing-intro .hero{font-size:var(--text-xl);line-height:1.15}
    .landing-intro .hero br{display:none}
    .landing-intro .hero span:before{content:' '}
    .landing-intro .lead{margin-top:var(--space-sm)}
    .landing-intro .hero-kicker{display:none}
    body.room-lobby .brand{display:none}
    .lobby-panel .game-grid{gap:var(--space-xs);margin-top:var(--space-xs)}
    .lobby-panel{padding:0}
    .lobby-panel .section-head{margin-bottom:var(--space-xs);padding-bottom:var(--space-sm)}
    .lobby-panel .section-head h2{font-size:var(--text-lg)}
    .lobby-panel .section-head .micro-label{display:none}
    .lobby-panel .section-head p{margin-top:var(--space-xs)}
    .lobby-panel .game-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2xs);padding:var(--space-sm);min-height:68px;text-align:left}
    .lobby-panel .game-icon{display:none}
    .lobby-panel .game-card strong{grid-column:1;grid-row:1;margin:0;font-size:var(--text-base)}
    .lobby-panel .game-card p{grid-column:1;grid-row:2;margin:0;font-size:var(--text-xs)}
    .lobby-panel .game-arrow{grid-column:2;grid-row:1 / 3;position:static;align-self:center}
    .play-panel textarea{font-size:var(--text-base);min-height:96px;height:96px}
    body.keyboard-open #game>.play-panel{animation:none;transform:none}
    body.keyboard-open #game>.prompt-card{position:fixed;top:var(--question-top);left:max(var(--space-sm),env(safe-area-inset-left));right:max(var(--space-sm),env(safe-area-inset-right));height:var(--question-height);max-height:var(--question-height);z-index:var(--z-sticky);display:flex;flex-direction:column;gap:var(--space-xs);margin:0;padding:var(--space-xs) var(--space-sm);overflow:auto;overscroll-behavior:contain;background:var(--color-paper-2);animation:none;transform:none;border:0}
    body.keyboard-open .prompt-card>.section-head,body.keyboard-open .prompt-card>.capture-rule-strip{display:none}
    body.keyboard-open .prompt-card .prompt{font-size:var(--text-md);margin:0;line-height:1.3;flex:none}
    body.keyboard-open .naming-surname{font-size:var(--text-lg);margin:0}
    body.keyboard-open .naming-instruction{font-size:var(--text-sm);margin:0;line-height:1.4;flex:none}
    body.keyboard-open .prompt-card:has(.naming-picture-wrap)>.naming-instruction{display:none}
    body.keyboard-open .naming-picture-wrap{flex:1;min-height:0;height:100%}
    body.keyboard-open .naming-prompt-card .naming-picture{height:100%;max-height:100%;margin:0;object-fit:contain}
    body.keyboard-open .prompt-card:has(.balance-answer-options)>.prompt{display:none}
    body.keyboard-open .balance-answer-options{gap:var(--space-xs);margin:0}
    body.keyboard-open .balance-answer-option{padding:var(--space-xs);min-height:0;display:grid;grid-template-columns:44px minmax(0,1fr);gap:var(--space-xs);align-items:center}
    body.keyboard-open .balance-answer-option span{font-size:var(--text-sm);line-height:1.3}
    body.keyboard-open .cook-forbidden{margin:0;padding:var(--space-xs)}
    body.keyboard-open .cook-forbidden strong{font-size:var(--text-base)}
    body.keyboard-open .balance-answer-option-head{flex-direction:column;align-items:center;gap:var(--space-2xs);margin:0}
    body.keyboard-open .balance-answer-option-head b{width:24px;height:24px;margin:0}
    body.keyboard-open .balance-answer-option-head em{padding:0 var(--space-2xs);line-height:1.3}
    body.keyboard-open .answer-composer{position:fixed;top:var(--composer-top);left:max(var(--space-sm),env(safe-area-inset-left));right:max(var(--space-sm),env(safe-area-inset-right));z-index:var(--z-sticky);padding:var(--space-xs) var(--space-sm);background:var(--color-paper);border-top:var(--rule-hair) solid var(--color-rule-2)}
    body.keyboard-open .composer-head{min-height:28px}
    body.keyboard-open .composer-head .field-label{margin:0}
    body.keyboard-open .composer-time{display:block;font-size:var(--text-xs);white-space:nowrap;font-variant-numeric:tabular-nums}
    body.keyboard-open .answer-composer textarea{height:88px;min-height:88px;padding:var(--space-xs) var(--space-sm) var(--space-lg)}
    body.keyboard-open .answer-actions .button{min-height:44px;margin-top:var(--space-xs)}
    body.keyboard-compact .answer-composer textarea{height:64px;min-height:64px;padding-bottom:var(--space-md)}
    body.keyboard-compact .composer-head{min-height:22px}
    body.keyboard-compact .answer-actions .button{min-height:44px;margin-top:var(--space-2xs)}
    body.keyboard-compact #game>.prompt-card{padding:var(--space-2xs) var(--space-xs)}
    body.keyboard-compact .guess-prompt .naming-instruction{display:none}
    .capture-screen .capture-prompt{margin-bottom:var(--space-xs);padding:var(--space-xs) 0}
    .capture-screen .capture-prompt .section-head{margin-bottom:var(--space-xs)}
    .capture-screen .capture-prompt .prompt{font-size:var(--text-md);line-height:1.35}
    .capture-screen .capture-countdown{padding:var(--space-xs);margin-bottom:var(--space-xs)}
    .capture-screen .capture-countdown strong{font-size:var(--text-lg)}
    .capture-screen .photo-placeholder{min-height:80px;padding:var(--space-sm)}
    .capture-screen .camera-preview{max-height:clamp(120px,calc(100svh - 29rem),260px);object-fit:contain}
    /* Camera on: the countdown floats on the preview and the close button shares the shutter row, so the screen fits without scrolling. */
    .capture-screen .camera-stage{position:relative}
    .capture-screen .camera-stage>.capture-countdown{position:absolute;z-index:var(--z-raised);top:var(--space-xs);left:50%;margin:0;padding:4px var(--space-sm);border-radius:var(--radius-pill);background:color-mix(in oklab,var(--color-paper) 80%,transparent);white-space:nowrap;transform:translateX(-50%)}
    .capture-screen .camera-stage>.capture-countdown strong{font-size:var(--text-lg)}
    .capture-screen .camera-actions{position:static;padding:0;border:0;background:transparent}
    .capture-screen .camera-actions{grid-template-columns:minmax(0,1fr) auto;gap:var(--space-xs)}
    .capture-screen .camera-actions>#takePhoto:nth-last-child(3){grid-column:1 / -1}
    .capture-screen .capture-rule-strip{margin:var(--space-xs) 0;padding:var(--space-xs);gap:var(--space-xs)}
    @media(max-width:40rem) and (max-height:38rem){
      .capture-screen .prompt-card.capture-prompt{padding:0;margin-bottom:0}
      .capture-screen .capture-prompt .prompt{margin-top:var(--space-xs)}
      .photo-check{gap:var(--space-xs)}
      .photo-check .photo-review{height:clamp(8rem,100dvh - 26rem,12rem)}
    }
    .results-screen .results-hero{padding:var(--space-md);gap:var(--space-sm)}
    .results-screen .winner-index{font-size:var(--text-xl);letter-spacing:-.05em}
    .results-screen .winner-name{font-size:var(--text-lg);line-height:1.25}
    .results-screen .winner-answer{font-size:var(--text-base);margin-top:var(--space-xs);overflow-wrap:anywhere}
    .results-screen .winner-score{margin-top:var(--space-sm)}
    .results-screen .verdict{padding:var(--space-md)}
    .results-screen .verdict h2{font-size:var(--text-lg);overflow-wrap:anywhere}
    .results-screen .section-head{margin-bottom:var(--space-sm)}
    .results-screen .section-head h2{font-size:var(--text-lg)}
    .results-screen .result-top:not(.balance-result-top){display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-xs)}
    .results-screen .result-who b{font-size:var(--text-base)}
    .results-screen .result-stars{justify-self:start;max-width:100%;white-space:normal;overflow-wrap:anywhere}
    .results-screen .act-photo{max-height:min(300px,38svh);object-fit:contain}
    .results-screen .photo-placeholder{min-height:96px;padding:var(--space-sm)}
    .results-screen .feedback{font-size:var(--text-base);line-height:1.5;gap:var(--space-2xs);margin-top:var(--space-sm);padding-top:var(--space-sm)}
    .results-screen .scoreline:not(.balance-scoreline){grid-template-columns:repeat(2,minmax(0,1fr))}
    .results-screen .scoreline .chip{min-width:0;white-space:normal;overflow-wrap:anywhere}
    .results-screen .score-row{grid-template-columns:2rem minmax(0,1fr) auto}
    .results-screen .score-row>*{min-width:0;overflow-wrap:anywhere}
    .results-screen .reveal-stage{min-height:0;padding:var(--space-md)}
    .results-screen .reveal-stage h2{font-size:var(--text-lg);line-height:1.25;margin-top:var(--space-sm)}
    .results-screen .reveal-stage .naming-picture{max-height:28svh}
    .results-screen .reveal-answer{font-size:var(--text-base);padding:var(--space-sm)}
    .results-screen .reveal-score{margin-top:var(--space-sm)}
    .results-screen .next-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr));gap:var(--space-xs);margin:var(--space-md) 0}
    .results-screen .next-actions .button{min-height:48px;padding-inline:var(--space-xs);font-size:var(--text-sm);white-space:normal;word-break:keep-all}
    .results-screen .scoreline>.chip:only-child{grid-column:1 / -1}
    .capture-screen .photo-placeholder{font-size:var(--text-sm);line-height:1.5;padding:var(--space-xs)}`;
