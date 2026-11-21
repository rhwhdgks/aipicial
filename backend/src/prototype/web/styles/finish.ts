// Finish pass: flat fields and buttons, A/B colours, done states, phone-only fixes.

export const finishStyles = `    /* Finish pass: the parts still in the old style (fields, secondary buttons, option cards, done states, boxed panels) move to the new language. */
    :root{--vs-a:oklch(70% .16 22);--vs-b:oklch(72% .12 238)}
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
    .judging-photo{border:0;border-radius:18px}
    @media(max-width:40rem) and (max-height:720px){
      #landing .landing-intro .hero{margin-top:var(--space-sm);font-size:3rem}
      #landing .landing-intro .lead{margin-top:var(--space-xs)}
      #landing .landing-shell{gap:var(--space-sm)}
    }
    @media(max-width:40rem){
      body:has(.entry-panel[data-entry="choose"]:not(.hidden)) .toast{bottom:calc(132px + env(safe-area-inset-bottom,0px))}
      body.room-lobby .toast,body.results-screen .toast{bottom:calc(84px + env(safe-area-inset-bottom,0px))}
      #landing:has(.entry-panel:not([data-entry="choose"])) .landing-intro,#landing:has(.entry-panel:not([data-entry="choose"])) .landing-shell>.game-preview,#landing:has(.entry-panel:not([data-entry="choose"])) .sample-rounds{display:none}
    }
    #landing .game-preview,#landing .landing-shell>.game-preview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:none;gap:var(--space-xs)}
    #landing button.game-preview-row,#landing .game-preview-row[data-game-tone]{justify-content:center;width:100%;min-height:52px;padding:var(--space-xs) var(--space-sm);border-radius:16px;text-align:center}
    #landing .game-preview-row strong{line-height:1.3;word-break:keep-all;text-wrap:balance}`;
