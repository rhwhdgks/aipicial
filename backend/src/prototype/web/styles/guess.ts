// Anonymous ballots and points use the same game accent as their lobby tiles.
export const guessStyles = `    .guess-prompt.prompt-card{margin-bottom:var(--space-xs);padding:var(--space-xs) 0}
    .guess-prompt.prompt-card .section-head{min-height:44px;margin-bottom:var(--space-xs)}
    .guess-prompt .naming-instruction,.guess-context,.guess-note,.guess-detail{margin:var(--space-xs) 0 0;color:var(--color-muted);font-size:var(--text-sm);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
    .guess-prompt .naming-picture{margin-top:var(--space-xs)}
    .guess-prompt:not(.naming-prompt-card) .naming-picture{max-height:clamp(116px,23svh,260px)}
    .guess-prompt .prompt{font-size:clamp(1.25rem,5vw,1.75rem);line-height:1.45}
    .guess-focus .answer{margin:var(--space-sm) 0 0;font-size:clamp(1.25rem,5vw,1.75rem);line-height:1.4;font-weight:700;overflow-wrap:anywhere}
    .guess-focus h2{margin:var(--space-sm) 0 0;color:var(--game-accent);font-size:var(--text-md);overflow-wrap:anywhere}
    .guess-focus .feedback{display:block;margin:var(--space-xs) 0 0;padding:0;border:0;font-size:var(--text-base);line-height:1.45;overflow-wrap:anywhere}
    .guess-focus .feedback:before{content:"AI";font-size:var(--text-xs);font-weight:800;color:var(--game-accent);margin-right:var(--space-xs)}
    .guess-note:empty{display:none}
    .guess-options{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-xs)}
    .guess-options.is-who{grid-template-columns:repeat(2,minmax(0,1fr))}
    .guess-option{display:flex;align-items:center;gap:var(--space-xs);min-width:0;min-height:48px;padding:var(--space-xs) var(--space-sm);border:1px solid var(--color-rule-2);border-radius:var(--radius-card);background:var(--color-paper-2);color:var(--color-ink);text-align:left;font-size:var(--text-base);font-weight:600;line-height:1.4}
    .guess-text{min-width:0;flex:1;overflow-wrap:anywhere}
    .guess-index,.guess-rank,.guess-option b{color:var(--game-accent);font-variant-numeric:tabular-nums;font-weight:600}
    .guess-option small,.guess-option b{flex:none}
    .guess-option small{font-size:var(--text-xs)}
    .guess-option.is-own{background:none;border-style:dashed;color:var(--color-muted)}
    .guess-option.is-picked,.guess-option.is-correct{background:color-mix(in oklab,var(--game-accent) 13%,var(--color-paper));border-color:var(--game-accent)}
    .guess-option.is-correct{border-style:solid;color:var(--color-positive);border-color:currentColor}
    .guess-option.is-correct b{color:inherit}
    .is-who .guess-option{display:grid;grid-template-columns:minmax(0,1fr) auto;row-gap:0}
    .is-who .guess-option small{grid-row:2;grid-column:1 / -1}
    .is-who .guess-option b{grid-column:2;grid-row:1}
    .results-screen .guess-result .result-top:not(.balance-result-top){display:flex;flex-wrap:nowrap;gap:var(--space-xs)}
    .guess-result .result-top>b{flex:1;min-width:0;overflow-wrap:anywhere}
    .guess-result .result-top>strong{color:var(--game-accent);font-family:var(--font-display);font-weight:400;font-size:var(--text-md)}
    .guess-result .guess-detail{margin-top:0}
    @media(hover:hover){button.guess-option:hover{border-color:var(--game-accent);background:var(--color-paper-3)}}
    @media(min-width:40.0625rem){
      .guess-options.is-find{grid-template-columns:repeat(2,minmax(0,1fr))}
      .guess-option{min-height:56px;padding:var(--space-sm) var(--space-md)}
      .guess-focus .answer{font-size:var(--text-xl)}
    }`;
