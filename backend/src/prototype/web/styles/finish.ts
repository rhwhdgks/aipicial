// Finish pass: flat fields and buttons, A/B colours, done states, phone-only fixes.

export const finishStyles = `    /* Finish pass: the parts still in the old style (fields, secondary buttons, option cards, done states, boxed panels) move to the new language. */
    :root{--vs-a:oklch(70% .16 22);--vs-b:oklch(72% .12 238);--color-raised:oklch(34% .055 292);--color-edge:oklch(57% .07 292)}
    .button.ghost,.button.dark,.button.violet{border:1.5px solid var(--color-edge);border-radius:14px;background:var(--color-raised);color:var(--color-ink);font-size:var(--text-sm);font-weight:600}
    .button.ghost:hover:not(:disabled),.button.dark:hover:not(:disabled),.button.violet:hover:not(:disabled){background:color-mix(in oklab,var(--color-ink) 12%,var(--color-raised))}
    input:not([type="checkbox"]),textarea{border:1.5px solid var(--color-edge);border-radius:16px;background:var(--color-paper-3)}
    input:not([type="checkbox"]):hover:not(:disabled),textarea:hover:not(:disabled){border-color:oklch(62% .07 292);background:color-mix(in oklab,var(--color-ink) 5%,var(--color-paper-3))}
    input:not([type="checkbox"]):focus,textarea:focus,textarea:focus-visible{border-color:var(--game-accent,var(--color-focus));background:var(--color-paper-3)}
    input[aria-invalid="true"]:not([type="checkbox"]),textarea[aria-invalid="true"]{border-color:var(--color-accent)}
    #landing .entry-consent input{border-color:color-mix(in oklab,var(--color-ink) 45%,transparent);border-radius:6px}
    #landing .entry-consent input:checked{border-color:var(--color-accent);background:var(--color-accent);color:#fff}
    .panel,.verdict{border:0}
    .verdict{background:var(--color-paper-2)}
    .prompt-card{border-top:0}
    .balance-option{border:1.5px solid color-mix(in oklab,var(--vs-a) 62%,var(--color-paper));border-radius:18px;background:var(--color-paper-2)}
    .balance-option.side-b{border-color:color-mix(in oklab,var(--vs-b) 62%,var(--color-paper))}
    .balance-option.selected{border:1.5px solid var(--vs-a);background:color-mix(in oklab,var(--vs-a) 22%,var(--color-paper-2))}
    .balance-option.side-b.selected{border-color:var(--vs-b);background:color-mix(in oklab,var(--vs-b) 22%,var(--color-paper-2))}
    .balance-option:hover:not(:disabled){background:var(--color-paper-3)}
    .prompt-card .balance-answer-option .balance-answer-option-head b,.play-panel .balance-option:not(.balance-answer-option)>b,.prompt-card .balance-answer-option.selected .balance-answer-option-head b,.play-panel .balance-option.selected>b,.balance-verdict-option b{color:var(--vs-a)}
    .prompt-card .balance-answer-option.side-b .balance-answer-option-head b,.play-panel .balance-option.side-b:not(.balance-answer-option)>b,.prompt-card .balance-answer-option.side-b.selected .balance-answer-option-head b,.play-panel .balance-option.side-b.selected>b,.balance-verdict-option.side-b b{color:var(--vs-b)}
    .locked{padding:var(--space-xl) 0;border:0}
    .locked-icon{width:56px;height:56px;border:0;border-radius:50%;background:color-mix(in oklab,var(--color-positive) 22%,transparent);font-size:1.5rem}
    .locked h3{font-family:var(--font-display);font-size:1.5rem;font-weight:800}
    .action-cue{padding:var(--space-sm) var(--space-md);border:0;border-radius:14px;background:var(--color-paper-2)}
    .capture-countdown{border:0;border-radius:14px;background:var(--color-paper-2)}
    .capture-countdown.danger{background:color-mix(in oklab,var(--color-accent) 18%,var(--color-paper-2))}
    .photo-placeholder{border:0;background:var(--color-paper-2)}
    .cook-forbidden{border:0;border-radius:18px;background:color-mix(in oklab,var(--color-accent) 16%,var(--color-paper-2))}
    .toast{border:0;border-radius:14px}
    .judging-photo{border:0;border-radius:18px}
    @media(max-width:40rem) and (max-height:720px){
      #landing .landing-intro .hero{margin-top:var(--space-sm);font-size:3rem}
      #landing .landing-intro .lead{margin-top:var(--space-xs)}
      #landing .landing-shell{gap:var(--space-sm)}
    }
    @media(max-width:40rem){
      #landing:has(.entry-panel:not([data-entry="choose"])) .landing-intro,#landing:has(.entry-panel:not([data-entry="choose"])) .landing-shell>.game-preview,#landing:has(.entry-panel:not([data-entry="choose"])) .sample-rounds{display:none}
    }
    #landing .game-preview,#landing .landing-shell>.game-preview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:none;gap:var(--space-xs)}
    @media(max-width:40rem){
      #landing .landing-shell:has(.entry-panel[data-entry="choose"]){grid-template-areas:"intro" "preview" "sample" "entry"}
      #landing .landing-shell{gap:var(--space-sm)}
      #landing .landing-intro .hero{font-size:clamp(2.75rem,7.25svh,4.25rem);margin-top:var(--space-xs)}
      #landing .landing-intro .lead{margin-top:var(--space-xs);font-size:var(--text-base)}
      #landing .sample-rounds{padding:var(--space-sm) var(--space-md)}
      #landing .sample-round{gap:var(--space-2xs)}
      #landing .game-preview,#landing .landing-shell>.game-preview{gap:6px}
    }
    #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{min-width:0;justify-content:center;width:100%;min-height:52px;padding:var(--space-xs) var(--space-2xs);border-radius:16px;text-align:center}
    #landing .game-preview-row strong{line-height:1.3;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
    @media(max-width:40rem) and (max-height:42rem){
      #landing .landing-shell:has(.entry-panel[data-entry="choose"]){grid-template-areas:"intro" "entry" "preview" "sample"}
    }
    @media(max-width:22.5rem){
      #landing .game-preview-row strong{font-size:.8125rem}
      #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{padding-inline:1px}
    }
    /* Readability floor: what players read mid-game stays at 13px or more; buttons and the round name at 14px. */
    .round-label{font-size:var(--text-sm)}
    .micro-label,.lobby-panel .seat b,.play-panel .counter,.counter,.composer-time,#landing .sample-label,.consent-details summary,.consent-details p,.round-faces li,.cook-forbidden span,.cook-forbidden small{font-size:.8125rem}
    #landing .sample-line,.lobby-panel .game-card[data-game-tone] p{font-size:var(--text-sm)}
    @media(max-width:22.5rem){
      #landing .sample-line,.lobby-panel .game-card[data-game-tone] p{font-size:.8125rem}
    }
    .host-tag,.me-tag,.lobby-name small.host-tag,.results-screen .result small,.wait-chip .avatar,.room-panel-people small{font-size:var(--text-xs)}
    .results-screen .side-chip,.results-screen .result em,.balance-verdict-option b{font-size:.8125rem}
    body.room-lobby #share{border:1.5px solid var(--color-edge);background:var(--color-raised)}
    .lobby-panel .game-card[data-game-tone]{border:1.5px solid oklch(55% .09 var(--game-hue))}

    /* Pass/fail games (cook, object hunt): a filled pill where the scored games show the rank, and a count under the topic. */
    .pass-pill{display:inline-flex;align-items:center;min-height:24px;padding:2px 10px;border-radius:var(--radius-pill);font-size:.8125rem;font-weight:800;line-height:1.2;white-space:nowrap}
    .pass-pill.is-pass{background:var(--color-positive);color:var(--color-paper)}
    .pass-pill.is-fail{background:color-mix(in oklab,var(--color-accent) 34%,var(--color-paper-3));color:var(--color-ink)}
    .result.cook-pass,.result.cook-fail{border-color:var(--color-rule)}
    .prompt-card .result-summary{margin:var(--space-xs) 0 0;color:var(--game-accent);font-family:var(--font-display);font-size:var(--text-md);line-height:1.2}
    /* Photo reveal: one quiet line instead of a yellow box. */
    .photo-expiry{margin:0 0 var(--space-sm);padding:0;border:0;background:none;color:var(--color-muted);font-size:var(--text-sm);font-weight:600;text-align:center}
    /* Photo consent: the same box as the rule strips, no rules above and below. */
    .photo-consent{display:grid;gap:var(--space-xs);padding:var(--space-md);border:0;border-radius:var(--radius-input);background:var(--color-paper-2)}
    .photo-consent h3{margin:0}
    .photo-consent .photo-details{margin:0;padding:0;border:0}
    .photo-consent .button{margin-top:var(--space-xs)}
    /* Balance results: the card's two sides under the game name, A and B in the VS board colours. */
    .prompt-card.balance-result-card .balance-verdict-options{grid-template-columns:minmax(0,1fr);gap:var(--space-xs);margin-top:var(--space-sm)}
    .prompt-card.balance-result-card .balance-verdict-option{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:var(--space-sm);align-items:baseline;padding:0;border:0;background:none}
    .prompt-card.balance-result-card .balance-verdict-option b{margin:0;color:var(--vs-a);font-family:var(--font-display);font-size:1.25rem;line-height:1}
    .prompt-card.balance-result-card .balance-verdict-option.side-b b{color:var(--vs-b)}
    .prompt-card.balance-result-card .balance-verdict-option span{color:var(--color-ink);font-size:var(--text-base);font-weight:700;line-height:1.4;text-wrap:balance}
    @media(min-width:40.0625rem){.prompt-card.balance-result-card .balance-verdict-option b{font-size:1.5rem}.prompt-card.balance-result-card .balance-verdict-option span{font-size:var(--text-md);line-height:1.35}}
    /* One-by-one reveal of pass/fail games ends on the results pill. */
    .reveal-stage .reveal-pill{margin-top:var(--space-md);min-height:32px;padding:4px 16px;font-size:var(--text-base)}
    /* The 5-second prepare uses the capture screen's prompt size, so the topic keeps its size when the camera screen opens. */
    .prompt-card.capture-prompt{margin-bottom:var(--space-xs);padding:var(--space-xs) 0}
    .prompt-card.capture-prompt .section-head{margin-bottom:var(--space-xs)}
    .prompt-card.capture-prompt .prompt{font-size:var(--text-md);line-height:1.35}
    /* Give the verdict a full line on phones, including when a long nickname wraps. */
    @media(max-width:40rem){
      .results-screen .result.is-top .balance-result-name,.results-screen .result.is-top .result-who b{font-size:1.125rem}
      .results-screen .result.is-top .balance-result-score{padding-left:0}
      .results-screen .result.is-top .balance-result-score strong{font-size:clamp(2.25rem,11vw,3rem)}
      .results-screen .result.is-top .verdict-stamp{position:static;width:fit-content;margin:var(--space-sm) 0 var(--space-2xs) auto;transform:rotate(-6deg);font-size:.8125rem}
    }
    /* The quoted jamo or letter in an object-hunt condition, in the reading face so ㅌ never reads as E. */
    .prompt-key{display:inline-block;margin:0 .1em;padding:.06em .3em .02em;border-radius:.28em;background:color-mix(in oklab,var(--game-accent) 24%,transparent);color:var(--game-accent);font-family:var(--font-body);font-weight:900;line-height:1.1}
`;
