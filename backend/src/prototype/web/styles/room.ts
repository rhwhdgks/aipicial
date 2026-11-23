// Room polish: roster, invite, winner sparkle, waiting moments and calm rounds.

export const roomStyles = `    /* Room polish: visible roster, single invite, compact results and answer options. */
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
    @media(min-width:40.0625rem){
      .lobby-panel .game-card[data-game-tone]{display:flex;flex-direction:column;justify-content:center;min-height:0;padding:var(--space-md) calc(var(--space-lg) + var(--space-xl)) var(--space-md) var(--space-lg)}
      .lobby-panel .game-card[data-game-tone] strong{margin:0 0 var(--space-xs)}
      .lobby-panel .game-card[data-game-tone] .game-arrow{top:50%;transform:translateY(-50%)}
    }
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
    @media(prefers-reduced-motion:reduce){
      .sparkle:before,.sparkle:after{animation:none;opacity:0}
    }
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
      #landing:not(.hidden){display:grid;align-content:center;min-height:calc(100svh - 11rem);padding-bottom:var(--space-xl)}
      #landing .landing-shell{column-gap:var(--space-2xl);row-gap:var(--space-lg)}
      #landing .landing-intro .hero{font-size:clamp(2.5rem,5.4vw,4.25rem)}
      #landing .lead{margin-top:var(--space-md)}
    }
    /* Waiting moments (judging, countdown, one-by-one reveal): round context on top, card centred, people below. */
    .wait-stage{display:flex;flex-direction:column;justify-content:space-between;gap:var(--space-md);min-height:calc(100svh - 7.5rem)}
    .wait-stage>.panel,.wait-stage>.reveal-stage{margin:0}
    .wait-foot{display:grid;gap:var(--space-xs);justify-items:center;text-align:center}
    .wait-foot>span{color:var(--color-muted);font-size:var(--text-sm)}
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
    .results-screen .result.score-graded,.results-screen .result.cook-pass,.results-screen .result.cook-fail{border-bottom-color:var(--color-rule);background-image:linear-gradient(110deg,color-mix(in oklab,var(--result-tone) 10%,var(--color-paper-2)),var(--color-paper-2) 65%)}`;
