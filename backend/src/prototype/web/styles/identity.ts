// The redesign identity (poster font, seats, chips, verdict card); the base for every width.

export const identityStyles = `    /* Redesign identity (2026-11-20): poster display font, seats, game chips and a stamped verdict card as the one bold moment.
       Written phone-first; these rules are the base for every width and pc-layout.ts adds the wide-screen structure. */
    @font-face{font-family:"AI Display";src:url("/dev/assets/fonts/BlackHanSans-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
    .round-faces,.verdict-stamp{display:none}
    html{font-synthesis-weight:none}
    /* Keep longer disclosures in the platform reading face. */
    .entry-consent,.consent-details p,.photo-consent .consent-lead,.photo-details p{font-family:var(--font-reading)}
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
    #landing .sample-prompt{color:var(--color-ink);font-weight:700}
    #landing .sample-row+.sample-row{border-top:1px solid var(--color-rule);padding-top:var(--space-xs);border-radius:0}
    #landing .sample-row:last-child .sample-result{color:var(--color-score-very-low-end)}
    #landing .sample-row{grid-template-columns:minmax(0,1fr) auto;padding:0;background:none}
    #landing .sample-line{grid-column:1 / 3}
    #landing .sample-result{white-space:nowrap;color:var(--color-warning);font-family:var(--font-display);font-size:1.375rem;font-weight:400;line-height:1.2}
    #landing .entry-panel[data-entry="choose"]{margin:0;padding:0;border-radius:0;background:none}
    #landing .entry-panel[data-entry="choose"] .entry-choices{gap:var(--space-2xs)}
    #landing .entry-choice{min-height:58px;border-radius:18px;font-size:1.0625rem}
    #landing .entry-choice-join{min-height:44px;border:0;background:transparent;font-size:var(--text-base);text-decoration:underline;text-decoration-color:var(--color-muted);text-underline-offset:4px}
    #landing .entry-panel:not([data-entry="choose"]){border-radius:20px}
    #landing #create,#submit,.results-screen .next-actions .button{border-radius:18px}
    /* lobby */
    body.room-lobby .room-code-wrap .micro-label{display:none}
    body.room-lobby .room-code{font-family:var(--font-display);font-size:1.75rem;font-weight:400;letter-spacing:.08em}
    body.room-lobby .room-code:before{content:"방";margin-right:var(--space-xs);color:var(--color-muted);font-family:var(--font-body);font-size:var(--text-sm);font-weight:500;letter-spacing:0}
    body.room-lobby #share{width:auto;min-width:64px;min-height:44px;margin:0;padding:0 var(--space-sm);font-size:var(--text-sm)}
    body.room-lobby .room-code-wrap{gap:var(--space-sm)}
    @media(max-width:40rem){body.room-lobby .room-head{margin-bottom:var(--space-sm)}}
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
    .lobby-panel .game-card[data-game-tone]{border:0;border-radius:18px;background-image:none;background:oklch(30% .06 var(--game-hue))}
    .lobby-panel .game-card[data-game-tone]{grid-template-columns:minmax(0,1fr)}
    .lobby-panel button.game-card[data-game-tone]{grid-template-rows:auto 1fr auto}
    .lobby-panel .game-start{grid-column:1 / -1;justify-self:end;align-self:end;color:var(--game-tone);font-size:.8125rem;font-weight:700;line-height:1.25}
    .lobby-panel .game-start span{font-size:.75em}
    .game-grid:has([data-state="loading"]) .game-start{visibility:hidden}
    .lobby-panel .game-card[data-game-tone] strong{color:oklch(92% .08 var(--game-hue))}
    /* rounds */
    body.round-active .room-head .room-code{display:none}
    .prompt-card .timer{width:auto;min-width:64px;height:40px;padding:0 var(--space-sm);border:0;border-radius:var(--radius-pill);background:var(--color-paper-2);font-family:var(--font-display);font-size:1.25rem;font-weight:400}
    .prompt-card .timer:before{display:none}
    .prompt-card .section-head{min-height:48px}
    .prompt-card .prompt,.prompt-card>h2,.prompt-card .section-head+h2{font-family:var(--font-display);font-weight:400;letter-spacing:-.01em}
    .prompt-card .balance-answer-option .balance-answer-option-head em{display:none}
    .answer-composer .field-label,#answerGuidance{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    .round-status{display:flex;align-items:center;justify-content:center;gap:var(--space-sm);margin-top:var(--space-sm);padding:0;border:0;background:none}
    .round-status>:not(.round-faces,.round-count){display:none}
    .round-count{flex:none;white-space:nowrap;font-size:var(--text-sm);font-weight:700;color:var(--color-ink-2);font-variant-numeric:tabular-nums}
    .round-faces{display:flex;min-width:0;justify-content:center;margin:0;padding:0;list-style:none}
    .round-faces li{display:grid;place-items:center;width:clamp(23px,8vw,34px);aspect-ratio:1;margin-left:-4px;border:2px solid var(--color-paper);border-radius:50%;background:var(--color-paper-3);color:var(--color-muted);font-size:.75rem;font-weight:700}
    .round-faces li:first-child{margin-left:0}
    .round-faces li.done{background:var(--game-accent);color:var(--color-paper)}
    #submit{min-height:58px}
    /* results */
    .results-screen .panel>.section-head{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    .results-screen .result{border-radius:0;background:none!important;border-bottom:var(--rule-hair) solid var(--color-rule)!important;padding-left:var(--space-2xs);padding-right:var(--space-2xs)}
    .results-screen .result-list .result .rank{color:var(--color-muted);font-family:var(--font-display);font-size:1.375rem;font-weight:400}
    .results-screen .balance-result-score strong{font-family:var(--font-display);font-weight:400}
    .results-screen .result.is-top{position:relative;margin-bottom:var(--space-sm);padding:var(--space-lg) var(--space-md) var(--space-md);border:0!important;border-radius:24px;background:linear-gradient(160deg,color-mix(in oklab,var(--game-accent) 24%,var(--color-paper-2)),var(--color-paper-2) 62%)!important}
    .results-screen .result-list .result.is-top .rank{color:var(--game-accent)}
    .results-screen .result.is-top .balance-result-name,.results-screen .result.is-top .result-who b{font-family:var(--font-display);font-size:2rem;font-weight:400;line-height:1.05}
    .results-screen .result.is-top .balance-result-score strong{color:var(--game-accent);font-size:3.25rem}
    .results-screen .result.is-top .answer{font-size:1.125rem}
    .results-screen .result.is-top .feedback{padding-right:6.5rem}
    .verdict-stamp{position:absolute;right:var(--space-md);bottom:var(--space-md);z-index:3;transform:rotate(-10deg);padding:var(--space-3xs) var(--space-xs);border:var(--rule-fine) solid var(--game-accent);border-radius:var(--radius-input);color:var(--game-accent);font-family:var(--font-display);font-size:.9375rem;pointer-events:none}
    .results-screen .result.is-top .verdict-stamp{display:block}`;
