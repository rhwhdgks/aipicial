// Game selection tiles and the lobby game grid.

export const gameCardsStyles = `    /* Game tiles: each game keeps its own colour tone through data-game-tone. */
    [data-game-tone="ACT"]{--game-tone:var(--color-game-act);--game-hue:55}
    [data-game-tone="BAL"]{--game-tone:var(--color-game-bal);--game-hue:300}
    [data-game-tone="COOK"]{--game-tone:var(--color-game-cook);--game-hue:135}
    [data-game-tone="NAM"]{--game-tone:var(--color-game-nam);--game-hue:235}
    [data-game-tone="PIC"]{--game-tone:var(--color-game-pic);--game-hue:350}
    [data-game-tone="OBJ"]{--game-tone:var(--color-game-obj);--game-hue:185}
    [data-game-tone="WHO"]{--game-tone:var(--color-game-who);--game-hue:92}
    [data-game-tone="FIND"]{--game-tone:var(--color-game-find);--game-hue:262}
    body[data-active-game="ACT"]{--game-accent:var(--color-game-act)}
    body[data-active-game="BAL"]{--game-accent:var(--color-game-bal)}
    body[data-active-game="COOK"]{--game-accent:var(--color-game-cook)}
    body[data-active-game="NAM"]{--game-accent:var(--color-game-nam)}
    body[data-active-game="PIC"]{--game-accent:var(--color-game-pic)}
    body[data-active-game="OBJ"]{--game-accent:var(--color-game-obj)}
    body[data-active-game="WHO"]{--game-accent:var(--color-game-who)}
    body[data-active-game="FIND"]{--game-accent:var(--color-game-find)}
    div.game-card .game-arrow{display:none}
    .game-card[data-game-tone],.game-preview-row[data-game-tone]{--game-fill:color-mix(in oklab,oklch(34% .083 var(--game-hue)) 51%,var(--color-paper-2));background:var(--game-fill);color:var(--color-ink)}
    .game-card[data-game-tone]{border:1.5px solid color-mix(in oklab,var(--game-tone) 43%,var(--color-paper-2))}
    .game-card[data-game-tone] strong,.game-card[data-game-tone] .game-arrow{color:var(--game-tone)}
    .game-card[data-game-tone] p{color:var(--color-ink-2)}
    .game-card[data-game-tone] .game-icon{background:var(--game-fill);border-color:var(--game-tone);color:var(--game-tone)}
    .game-card[data-game-tone]:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:2px}
    button.game-card[data-game-tone]:active:not(:disabled),.game-card[data-game-tone].is-active{background:var(--color-paper-2);color:var(--color-ink);border-color:var(--game-tone)}
    .game-card[data-game-tone]:disabled{opacity:.8;cursor:not-allowed}
    .lobby-panel .game-card[data-game-tone] p+p{grid-row:3}
    .lobby-panel .game-card[data-game-tone] .game-arrow{grid-row:1 / 4}
    .game-card[data-game-tone][data-state="loading"]{opacity:1;cursor:wait}
    .game-card[data-game-tone][data-state="error"]{border-color:var(--color-accent-text);border-style:dashed}
    .game-card[data-game-tone][data-state="success"]{border-color:var(--color-positive)}
    @media(hover:hover) and (pointer:fine){
      button.game-card[data-game-tone]:hover:not(:disabled){background:color-mix(in oklab,var(--game-tone) 28%,var(--color-paper-2));color:var(--color-ink);border-color:var(--game-tone)}
    }
    .balance-option{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:164px;padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);text-align:left;transition:border-color var(--dur-micro) var(--ease-out),background var(--dur-micro) var(--ease-out),transform var(--dur-micro) var(--ease-out)}
    .balance-option.side-b{background:var(--color-paper-2)}
    .balance-option b{display:inline-grid;place-items:center;width:40px;height:40px;margin-bottom:var(--space-md);border:var(--rule-fine) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink);font-family:var(--font-display);font-size:var(--text-sm)}
    .balance-option.side-b b{border-color:var(--color-rule-2);color:var(--color-ink-2)}
    .balance-option span{display:block;font-size:1.0625rem;font-weight:800;line-height:1.42;word-break:keep-all}
    .balance-option.selected{border:var(--rule-fine) solid var(--color-ink);background:var(--color-paper-3)}
    .balance-option.selected b{border-color:var(--color-ink)}
    .balance-option.selected:disabled{opacity:1}
    .balance-option:not(.selected):disabled{opacity:.28}
    .balance-answer-options{margin-bottom:0}
    .balance-answer-option{min-height:132px}
    .balance-answer-option-head{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-sm);margin-bottom:var(--space-md)}
    .balance-answer-option-head b{margin-bottom:0}
    .balance-answer-option-head em{padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-ink-2);border-radius:var(--radius-input);color:var(--color-ink);font-size:.625rem;font-style:normal;font-weight:800;white-space:nowrap}
    .verdict{margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-accent);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .verdict-icon{display:inline-block;padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);font-size:var(--text-xs)}
    .verdict h2{min-width:0;margin:var(--space-md) 0 var(--space-xs);font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}
    .verdict p{max-width:62ch;margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.6}
    .balance-verdict-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm);margin-top:var(--space-md)}
    .balance-verdict-option{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule);border-radius:0;background:transparent}
    .balance-verdict-option b{display:block;margin-bottom:var(--space-xs);color:var(--color-ink-2);font-size:var(--text-xs)}
    .balance-verdict-option.side-b b{color:var(--color-ink-2)}
    .balance-verdict-option span{display:block;min-width:0;font-size:var(--text-sm);font-weight:750;line-height:1.45;overflow-wrap:anywhere;word-break:keep-all}
    .balance-verdict-option em{display:inline-block;margin-top:var(--space-sm);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-muted);font-size:.625rem;font-style:normal;font-weight:800}
    .balance-verdict-option.winner{border-color:var(--color-warning);border-width:var(--rule-fine)}
    .balance-verdict-option.winner em{border-color:var(--color-warning);color:var(--color-ink)}
    .side-chip{display:inline-flex;align-items:center;gap:var(--space-2xs);padding:var(--space-2xs) var(--space-xs);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:.625rem;font-weight:800}
    .side-chip.side-b{border-style:dashed}
    .result-meta{display:flex;align-items:center;gap:var(--space-xs);flex-wrap:wrap}
    .result-actions{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);margin-top:var(--space-md)}
    .result-actions .button{margin-top:0}
    .prompt-card{position:relative;margin-bottom:var(--space-lg);padding:var(--space-md) 0 var(--space-xl);border:0;border-top:var(--rule-fine) solid var(--game-accent);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent;overflow:visible}
    .prompt-card:before{content:none}
    .prompt-card .section-head{min-height:72px;margin-bottom:var(--space-lg);padding-top:var(--space-xs);padding-bottom:var(--space-sm);border-bottom:var(--rule-hair) solid var(--color-rule)}
    .round-label{color:var(--game-accent);font-size:.6875rem;font-weight:600;letter-spacing:0}
    .prompt{position:relative;min-width:0;max-width:24ch;margin:var(--space-md) 0 0;font-family:var(--font-display);font-size:clamp(1.85rem,7vw,3rem);font-weight:900;line-height:1.15;letter-spacing:-.055em;overflow-wrap:anywhere;word-break:keep-all}
    .timer{--progress:1;position:relative;display:grid;grid-template-rows:auto auto;place-content:center;flex:none;width:88px;height:64px;padding-top:var(--space-xs);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);background:var(--color-paper-2);color:var(--color-ink);font-size:var(--text-lg);font-weight:700;line-height:1;font-variant-numeric:tabular-nums;overflow:hidden}
    .timer:before{content:"남은 시간";color:var(--color-muted);font-family:var(--font-body);font-size:.625rem;font-weight:800;letter-spacing:.04em;text-align:center}
    .timer:after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:var(--game-accent);transform:scaleX(var(--progress));transform-origin:left center}
    .timer.danger{border-color:var(--color-accent);color:var(--color-accent-text)}
    .timer.danger:after{background:var(--color-accent)}
    .play-panel{padding:0;border:0;background:transparent;overflow:visible}
    .answer-actions{display:grid;grid-template-columns:1fr;gap:var(--space-xs)}
    .locked{padding:var(--space-lg) 0;text-align:center;border:0;border-top:var(--rule-hair) solid var(--color-positive);border-bottom:var(--rule-hair) solid var(--color-positive);border-radius:0;background:transparent}
    .locked-icon{display:grid;place-items:center;width:48px;height:36px;margin:0 auto var(--space-md);border:var(--rule-hair) solid var(--color-positive);border-radius:var(--radius-input);color:var(--color-positive);font-size:var(--text-xs);font-weight:800}
    .locked h3{margin:0 0 var(--space-xs);font-size:var(--text-md)}
    .locked p{margin:0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.5}
    .judging{padding:var(--space-2xl) var(--space-lg);text-align:center}
    .judge-orb{position:relative;width:70px;height:70px;margin:0 auto var(--space-lg);border:var(--rule-fine) solid var(--color-ink);border-radius:50%;background:var(--color-paper)}
    .judge-orb:before{content:"AI";position:absolute;inset:0;display:grid;place-items:center;font-size:var(--text-sm);font-weight:900}
    .judge-orb:after{content:"";position:absolute;inset:-7px;border:var(--rule-fine) solid transparent;border-top-color:var(--game-accent);border-radius:50%;animation:spin 1.15s linear infinite}
    .judging h2{min-width:0;margin:0;font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em;overflow-wrap:anywhere;word-break:keep-all}
    .judging p{display:none}
    .judging .judging-line{display:block;margin:var(--space-sm) 0 0;color:var(--color-ink-2);font-size:var(--text-base)}
    .judging .judging-elapsed{display:block;margin:var(--space-md) 0 0;color:var(--color-muted);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
    .judging-photo{display:block;width:min(100%,220px);margin:var(--space-lg) auto 0;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card)}
    .judge-zone{margin-top:var(--space-md);padding-top:var(--space-md);border-top:var(--rule-hair) solid var(--color-rule)}
    .judge-zone p{margin:0 0 var(--space-xs);color:var(--color-muted);font-size:.6875rem;text-align:center}
    .photo-consent{padding:var(--space-md) 0;border:0;border-top:var(--rule-hair) solid var(--color-rule-2);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:0;background:transparent}
    .photo-consent h3{margin:0 0 var(--space-xs)}
    .photo-consent .consent-lead{margin:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.55;word-break:keep-all}
    .photo-details{margin-top:var(--space-sm);padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}
    .photo-details summary{min-height:44px;cursor:pointer;color:var(--color-muted);font-size:var(--text-xs);font-weight:800;line-height:44px}
    .photo-details p{margin:0 0 var(--space-sm);color:var(--color-muted);font-size:.6875rem;line-height:1.6}
    .capture-rule-strip{display:flex;align-items:flex-start;gap:var(--space-sm);margin:var(--space-sm) 0;padding:var(--space-sm) 0;border-top:var(--rule-hair) solid var(--color-rule);border-bottom:var(--rule-hair) solid var(--color-rule);font-size:var(--text-xs);line-height:1.45}
    .capture-rule-strip b{flex:none;color:var(--color-ink)}
    .capture-rule-strip span{color:var(--color-muted);word-break:keep-all}
    .photo-review{display:block;width:100%;height:clamp(140px,32dvh,360px);object-fit:contain;border-radius:var(--radius-card)}
    .photo-picker{display:grid;gap:var(--space-sm)}
    .photo-check{width:100%;max-width:34rem;margin-inline:auto;grid-template-columns:minmax(0,1fr)}
    .photo-review-note{margin:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.5;text-align:center;word-break:keep-all;text-wrap:balance}
    .photo-review-actions{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:var(--space-xs)}
    .photo-review-actions .button{margin:0;border-radius:14px;padding-inline:var(--space-xs)}
    .capture-countdown{display:flex;align-items:baseline;justify-content:center;gap:var(--space-xs);padding:var(--space-sm) var(--space-md);border:var(--rule-fine) solid var(--color-ink);border-radius:var(--radius-input);background:var(--color-paper-2);font-size:var(--text-sm);font-weight:800}
    .capture-countdown strong{color:var(--game-accent);font-family:var(--font-display);font-size:2.5rem;line-height:1;font-variant-numeric:tabular-nums}
    .capture-countdown.danger{border-color:var(--color-accent);background:color-mix(in oklch,var(--color-accent) 8%,var(--color-paper-2))}
    .camera-stage{display:grid;gap:var(--space-sm)}
    .camera-preview{display:block;width:100%;max-height:430px;aspect-ratio:3/4;border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper);object-fit:cover}
    .camera-preview{transform:scaleX(-1)}
    .camera-actions{display:grid;grid-template-columns:1fr;gap:var(--space-sm)}
    .camera-actions .button{margin-top:0}
    .photo-placeholder{display:grid;place-items:center;min-height:260px;padding:var(--space-lg);border:var(--rule-hair) dashed var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper);color:var(--color-muted);text-align:center;line-height:1.55}
    .act-photo{display:block;width:100%;max-height:460px;margin:var(--space-sm) 0;border-radius:var(--radius-card);background:var(--color-paper);object-fit:contain}
    .photo-expiry{margin:0 0 var(--space-md);padding:var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink-2);font-size:var(--text-xs);font-weight:800;text-align:center}
    .results-hero{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:var(--space-lg);margin-bottom:var(--space-md);padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--color-warning);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .results-hero.score-graded,.results-hero.cook-pass{border-top-color:var(--result-tone);background:var(--result-tint);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 18%,var(--color-paper-2)),var(--result-tint) 48%,var(--color-paper-2) 100%)}
    .results-hero.score-graded .winner-index,.results-hero.cook-pass .winner-index,.results-hero.score-graded .winner-label,.results-hero.cook-pass .winner-label{color:var(--result-tone)}
    .results-hero.score-graded .winner-score,.results-hero.cook-pass .winner-score{border-color:var(--result-tone);color:var(--result-tone)}
    .winner-index{color:var(--color-warning);font-family:var(--font-display);font-size:clamp(3.25rem,10vw,5rem);font-weight:900;line-height:.85;letter-spacing:-.1em;font-variant-numeric:tabular-nums}
    .winner-copy{min-width:0}
    .winner-label{margin:0 0 var(--space-xs);color:var(--color-warning);font-size:.6875rem;font-weight:900;letter-spacing:.08em}
    .winner-name{font-family:var(--font-display);font-size:clamp(2rem,6vw,3.5rem);font-weight:900;line-height:1.02;letter-spacing:-.065em;overflow-wrap:anywhere;word-break:keep-all}
    .winner-answer{max-width:65ch;margin:var(--space-md) 0 0;font-size:var(--text-md);font-weight:750;line-height:1.45;word-break:keep-all}
    .winner-summary{max-width:65ch;margin:var(--space-sm) 0 0;color:var(--color-muted);font-size:var(--text-xs);line-height:1.55}
    .winner-score{display:inline-block;margin-top:var(--space-md);padding:var(--space-xs) var(--space-sm);border:var(--rule-hair) solid var(--color-warning);border-radius:var(--radius-input);color:var(--color-ink);font-weight:800;font-size:.6875rem;font-variant-numeric:tabular-nums}
    .result-list{display:grid;margin-top:var(--space-md);border-top:var(--rule-fine) solid var(--color-ink)}
    .result{position:relative;padding:var(--space-lg) 0;border-bottom:var(--rule-hair) solid var(--color-rule)}
    .result.mine{border-bottom-color:var(--color-rule)}`;
