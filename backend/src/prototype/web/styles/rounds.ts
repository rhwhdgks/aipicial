// Round workbench: prompts, timers and answer composer.

export const roundsStyles = `    /* Rounds: prompt card, timer and the answer composer. */
    .brand-lockup small{font-size:var(--text-xs);font-weight:400;letter-spacing:0}
    #landing .landing-shell{gap:var(--space-xl)}
    #landing .landing-intro{padding:0 0 var(--space-sm)}
    #landing .hero-kicker{margin-bottom:var(--space-xs);color:var(--color-accent-text);font-weight:700}
    #landing .hero{font-size:clamp(2rem,5vw,3.5rem);line-height:1.16;letter-spacing:-.055em;max-width:none}
    #landing .hero span{color:var(--color-accent)}
    #landing .lead{margin-top:var(--space-sm);color:var(--color-ink-2);font-size:var(--text-md);font-weight:500;line-height:1.5}
    #landing .entry-panel{margin:0;padding:var(--space-md) var(--space-lg);border:0;background:var(--color-paper-2);color:var(--color-ink);overflow:visible}
    #landing .field-label{color:var(--color-ink-2);font-size:var(--text-sm);font-weight:500;letter-spacing:0;text-transform:none}
    #landing input:not([type="checkbox"]){font-size:var(--text-base)}
    #landing label[for="name"]{color:var(--color-ink);font-weight:700}
    #landing #name{min-height:64px;font-size:var(--text-md);font-weight:700}
    #landing #create{min-height:56px;font-size:1.0625rem}
    #landing .sample-rounds{position:relative;display:grid;align-content:stretch;margin:0;padding:var(--space-md) var(--space-lg);border-top:var(--rule-fine) solid var(--game-tone);border-radius:var(--radius-card);background:var(--color-paper-2);transition:border-color var(--dur-long) var(--ease-out)}
    #landing .sample-round{grid-area:1 / 1;display:flex;flex-direction:column;gap:var(--space-xs);min-width:0;opacity:0;visibility:hidden;transition:opacity var(--dur-long) var(--ease-out),visibility 0s linear var(--dur-long)}
    #landing .sample-round.is-active{opacity:1;visibility:visible;transition-delay:0s}
    #landing .sample-round p{margin:0}
    #landing .sample-label{padding-right:5rem;color:var(--color-muted);font-size:var(--text-xs)}
    #landing .sample-label span{color:var(--game-tone);font-weight:700}
    #landing .sample-prompt{display:grid;gap:var(--space-3xs);color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.45;word-break:keep-all}
    #landing .sample-rows{flex:1;display:grid;gap:var(--space-xs);margin:var(--space-2xs) 0 0;padding:0;list-style:none}
    #landing .sample-row{display:grid;grid-template-columns:1.5rem minmax(0,1fr) auto;align-content:center;column-gap:var(--space-sm);row-gap:var(--space-3xs);align-items:center;padding:var(--space-xs) var(--space-sm);border-radius:var(--radius-input);background:var(--color-paper)}
    #landing .sample-rows.is-unranked .sample-row{grid-template-columns:minmax(0,1fr) auto}
    #landing .sample-rank{grid-row:1 / 3;align-self:center;display:grid;place-items:center;width:1.5rem;height:1.5rem;border:var(--rule-hair) solid var(--color-rule-2);border-radius:var(--radius-input);color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-xs);font-weight:900}
    #landing .sample-row:first-child .sample-rank{border:var(--rule-fine) solid var(--color-warning);color:var(--color-ink)}
    #landing .sample-answer{min-width:0;color:var(--color-ink-2);font-size:var(--text-sm);line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}
    #landing .sample-answer strong{margin-right:var(--space-xs);color:var(--color-ink);font-weight:700}
    #landing .sample-result{color:var(--color-ink-2);font-family:var(--font-outlier);font-size:var(--text-sm);font-weight:900;font-variant-numeric:tabular-nums}
    #landing .sample-row:first-child .sample-result{color:var(--game-tone)}
    #landing .sample-result.is-pass{color:var(--color-positive);font-family:var(--font-body)}
    #landing .sample-result.is-fail{color:var(--color-accent-text);font-family:var(--font-body)}
    #landing .sample-line{grid-column:2 / 4;color:var(--color-muted);font-size:var(--text-xs);line-height:1.45;word-break:keep-all}
    #landing .sample-rows.is-unranked .sample-line{grid-column:1 / 3}
    #landing .sample-dots{position:absolute;top:var(--space-sm);right:var(--space-md);z-index:1;display:flex}
    #landing .sample-dots button{display:grid;place-items:center;width:24px;height:24px;min-height:0;padding:0;background:transparent;border-radius:50%}
    #landing .sample-dots button:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--color-rule-2);transition:background var(--dur-micro) var(--ease-out)}
    #landing .sample-dots button[aria-pressed="true"]:before{background:var(--game-tone)}
    #landing .sample-dots button:focus-visible{outline:var(--rule-fine) solid var(--color-focus);outline-offset:0}
    @media(prefers-reduced-motion:reduce){
      #landing .sample-rounds,#landing .sample-round{transition:none}
    }
    #landing #name::placeholder{font-weight:400}`;
