// First screen: entry choices, consent and the rules sheet.

export const entryStyles = `    /* Entry consent: the age and Gemini consent box with its storage note. */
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
    #landing .join-row{grid-template-columns:minmax(0,1fr) auto}
    #landing .game-preview{border-top:var(--rule-hair) solid var(--color-rule-2);scroll-margin-top:var(--space-md)}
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
    @media(hover:hover) and (pointer:fine){
      .lobby-panel button.game-card[data-game-tone]:hover:not(:disabled){background:oklch(42% .09 var(--game-hue));border-color:var(--game-tone)}
    }
    .lobby-panel button.game-card[data-game-tone]:active:not(:disabled){background:var(--color-paper-2);transform:translateY(1px)}
    @media(min-width:45rem){
      #landing .landing-shell{column-gap:var(--space-xl);row-gap:var(--space-md);grid-template-rows:auto 1fr}
      #landing .landing-side{grid-area:entry;align-self:stretch;display:flex;flex-direction:column;gap:var(--space-md);min-width:0}
      #landing .sample-rounds{flex:1}
      #landing .sample-rows{grid-auto-rows:1fr}
      #landing .landing-shell>.game-preview{align-self:start;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none}
      #landing .landing-side .entry-panel{align-self:stretch}
    }
    #landing .landing-shell{gap:var(--space-md)}
    #landing .landing-intro{padding:0}
    #landing .hero{font-size:var(--text-xl)}
    #landing .hero span:before{content:' '}
    #landing .lead{margin-top:var(--space-xs)}
    #landing .entry-panel{padding:var(--space-md)}
    .lobby-panel .section-head{padding-bottom:var(--space-md)}
    .lobby-panel .game-grid{grid-template-columns:minmax(0,1fr);gap:var(--space-xs)}
    .lobby-panel .game-card[data-game-tone]{min-height:80px;padding:var(--space-sm) var(--space-md);gap:var(--space-2xs) var(--space-sm)}
    .lobby-panel .game-card[data-game-tone] .game-icon{display:none}
    .lobby-panel .game-card[data-game-tone] strong{font-size:var(--text-base)}
    .lobby-panel .game-card[data-game-tone] p{font-size:var(--text-sm)}
    .lobby-panel .game-card[data-game-tone] p+p{grid-row:3;margin-top:var(--space-2xs);font-size:var(--text-xs)}
    .lobby-panel .game-arrow{grid-row:1 / 4}
    @media(prefers-reduced-motion:reduce){
      .lobby-panel button.game-card[data-game-tone]:active:not(:disabled){transform:none}
    }
    .verdict-icon+.micro-label{display:block;margin-top:var(--space-sm)}
    #landing .game-preview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-xs);border-top:0}
    #landing .game-preview-row[data-game-tone]{align-content:start;gap:var(--space-3xs);padding:var(--space-sm) var(--space-md);border:var(--rule-hair) solid oklch(70% .12 var(--game-hue));border-radius:var(--radius-card);background-color:oklch(35% .065 var(--game-hue));background-image:linear-gradient(100deg,oklch(40% .085 var(--game-hue)),oklch(30% .045 var(--game-hue)))}
    #landing .game-preview-row[data-game-tone] span{color:var(--color-ink-2);word-break:keep-all;overflow-wrap:anywhere}
    @media(hover:hover) and (pointer:fine){
      #landing .entry-consent:hover{color:var(--color-ink)}
      #landing .entry-consent input:hover:not(:disabled){border-color:var(--color-ink)}
      #landing .consent-details summary:hover{color:var(--color-ink)}
    }
    .final-head{margin:var(--space-md) 0}
    .final-head h2{margin:var(--space-2xs) 0 0;font-family:var(--font-display);font-size:var(--text-xl);letter-spacing:-.04em}
    .final-standings{display:grid;gap:var(--space-sm)}
    .final-head~.next-actions{grid-template-columns:minmax(0,1fr);margin:0 0 var(--space-md)}
    .final-champion,.final-empty{padding:var(--space-xl) var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);text-align:center}
    .final-champion{border-top:var(--rule-fine) solid var(--color-warning);background:linear-gradient(160deg,color-mix(in oklab,var(--color-warning) 14%,var(--color-paper-2)),var(--color-paper-2) 70%)}
    .final-champion .winner-index{font-size:4rem;line-height:1;letter-spacing:-.06em}
    .final-champion .winner-label{margin-top:var(--space-xs);font-size:var(--text-xs)}
    .final-champion .score-row{grid-template-columns:minmax(0,1fr);justify-items:center;gap:var(--space-2xs);padding:var(--space-sm) 0 0;border:0}
    .final-champion b{font-family:var(--font-display);font-size:clamp(2rem,9vw,2.75rem);font-weight:900;line-height:1.1;letter-spacing:-.05em;word-break:keep-all}
    .final-champion .star-total{font-family:var(--font-outlier);font-size:var(--text-lg)}
    .final-gap{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-sm)}
    .final-empty .winner-name{font-family:var(--font-display);font-size:var(--text-lg);font-weight:800}
    .final-empty .winner-summary{margin:var(--space-xs) 0 0;color:var(--color-muted)}
    .final-podium{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:var(--space-sm)}
    .final-podium .score-row{grid-template-columns:minmax(0,1fr);align-content:start;gap:var(--space-2xs);padding:var(--space-md);border:var(--rule-hair) solid var(--color-rule);border-radius:var(--radius-card);background:var(--color-paper-2)}
    .final-podium b{font-family:var(--font-display);font-size:var(--text-md);letter-spacing:-.03em}
    .final-rest{border-top:var(--rule-hair) solid var(--color-rule)}
    .final-standings .score-row .score-rank{color:var(--color-muted)}
    .final-podium .star-total,.final-rest .star-total{font-family:var(--font-outlier);color:var(--color-ink-2)}
    /* First-screen refinements and the rules sheet. */
    #landing #joinCode:placeholder-shown{font-family:var(--font-body);letter-spacing:normal;font-weight:400;text-transform:none}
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
    .rules-sheet{position:fixed;margin:auto;max-width:none;padding:var(--space-lg);border:var(--rule-hair) solid var(--color-rule-2);border-top:var(--rule-fine) solid var(--game-tone);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);overflow-y:auto;overscroll-behavior:contain;inset:auto 0 0;width:100%;max-height:90dvh}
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
    @media(hover:hover) and (pointer:fine){
      #landing button.game-preview-row:hover:not(:disabled){border-color:var(--game-tone)}
    }
    @media(max-width:25rem){
      #landing .game-preview{grid-template-columns:minmax(0,1fr)}
    }
    .rules-sheet{margin:0;padding:var(--space-lg) var(--space-md) calc(var(--space-lg) + env(safe-area-inset-bottom,0px));border-bottom:0;border-radius:var(--radius-card) var(--radius-card) 0 0}
    @media(min-width:75rem){
      body:has(#landing:not(.hidden)) .app{max-width:1040px}
    }
    @media(prefers-reduced-motion:reduce){
      .rules-sheet[open]{animation:none}
      #landing button.game-preview-row:active:not(:disabled){transform:none}
    }`;
