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
    .who-match,.who-list{width:100%;max-width:34rem;margin-inline:auto}
    .who-labels,.who-board{display:grid;grid-template-columns:54% 28%;justify-content:space-between}
    .who-labels{margin:var(--space-md) 0 var(--space-xs);font-size:var(--text-sm);color:var(--color-muted)}
    .who-labels span:last-child{text-align:center}
    .who-board{position:relative;row-gap:clamp(12px,2.3svh,22px)}
    .who-board button{position:relative;display:flex;align-items:center;gap:4px;min-width:0;min-height:48px;padding:8px;background:var(--color-paper-2);border:1px solid var(--color-rule-2);border-radius:15px;color:var(--color-ink);font-size:var(--text-base);font-weight:600;line-height:1.4;overflow-wrap:anywhere;word-break:keep-all;touch-action:manipulation}
    .who-board button:disabled{opacity:1;cursor:default}
    .who-board .who-answer{min-height:clamp(64px,10svh,84px);border-bottom-left-radius:4px;text-align:left;padding-inline:12px}
    .who-person{align-self:center;justify-content:center}
    .who-face{width:26px;height:26px;flex:none;color:var(--pair)}
    .who-board.compact{row-gap:6px}
    .who-match.many .who-labels{display:none}
    .who-match.many .guess-prompt{padding:0;margin-bottom:var(--space-sm)}
    .who-match.many .guess-prompt .prompt{font-size:var(--text-md);line-height:1.3}
    .who-match.many .who-controls{margin:0}
    .who-match.many .who-board button{padding-block:5px;font-size:15px}
    .who-match.many .who-face{width:22px;height:22px}
    .who-match.many #whoSubmit{min-height:44px;margin:0;padding-block:8px}
    @media(max-height:46rem) and (max-width:40rem){
      body.round-active:has(.who-match.many) .room-head{margin-bottom:0;padding-bottom:0}
      .who-match.many .guess-prompt .prompt{font-size:var(--text-base)}
      .who-match.many .guess-prompt .guess-note{margin-top:4px;line-height:1.35}
    }
    .who-board.compact button{min-height:44px}
    #whoLines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;overflow:visible}
    .who-board [data-color="0"]{--pair:#8ed8ff}
    .who-board [data-color="1"]{--pair:#85e4be}
    .who-board [data-color="2"]{--pair:#ffa5be}
    .who-board [data-color="3"]{--pair:#ffb880}
    .who-board [data-color="4"]{--pair:#bca2ff}
    .who-board [data-color="5"]{--pair:#84ecf4}
    .who-board [data-color="6"]{--pair:#e1eb90}
    .who-board button:after{content:attr(data-link);display:grid;place-items:center;position:absolute;top:50%;transform:translateY(-50%);width:16px;height:16px;background:var(--pair);color:var(--color-paper);font-size:11px;font-weight:800;line-height:1;border-radius:50%;z-index:2}
    .who-answer:after{left:100%;margin-left:-8px}
    .who-person:after{right:100%;margin-right:-8px}
    .who-board [data-link=""]:after{width:8px;height:8px;background:var(--color-rule-2);margin-inline:-4px}
    .who-board button:not([data-link=""]){background:color-mix(in oklab,var(--pair) 10%,var(--color-paper-2));border-color:var(--pair)}
    .who-board button[aria-pressed=true]{border-color:var(--game-accent);box-shadow:inset 0 0 0 1px var(--game-accent);background:color-mix(in oklab,var(--game-accent) 12%,var(--color-paper-2))}
    .who-board button[aria-pressed=true][data-link=""]:after{background:var(--game-accent);box-shadow:0 0 0 3px var(--color-paper),0 0 0 4px var(--game-accent)}
    .who-controls{display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:var(--space-xs);color:var(--color-muted);font-size:var(--text-sm)}
    .who-controls b{margin-right:4px;color:var(--game-accent)}
    #whoReset{min-height:44px;min-width:52px;border:0;background:none;color:inherit;font-size:inherit}
    #whoReset:disabled{visibility:hidden}
    #whoSubmit{background:var(--game-accent);color:var(--color-paper);border:0;margin-top:4px}
    #whoSubmit:disabled{background:var(--color-paper-3);color:var(--color-muted);opacity:1}
    .who-list .who-card{min-width:0;padding:var(--space-sm) 0;border-top:1px solid var(--color-rule)}
    .who-card .result-top{display:flex;align-items:center;gap:var(--space-xs)}
    .who-card .result-top strong{flex:none}
    .who-card .more-button{flex:none;margin-right:0}
    .who-card.mine .result-top{padding-right:calc(36px + var(--space-xs))}
    .who-list .who-card .answer{font:600 var(--text-base)/1.45 var(--font-body);margin:var(--space-xs) 0 0;overflow-wrap:anywhere}
    .who-ranked{--rank-width:3.5rem}
    .who-rank{flex:none;width:var(--rank-width);color:var(--color-muted);font-size:var(--text-sm);font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
    .who-rank.first{color:var(--game-accent)}
    .who-rank.first:not(.tied){font:400 var(--text-md)/1.2 var(--font-display);padding-top:3px}
    .who-ranked .result-top strong{min-width:38px;text-align:right}
    .who-ranked .result-top>b:first-child,.who-ranked .answer,.who-ranked .guess-detail{padding-left:calc(var(--rank-width) + var(--space-xs))}
    .who-card .guess-detail{margin-top:6px;color:var(--color-ink-2)}
    .who-card .who-perfect{color:var(--color-positive);font-weight:600}
    .who-missed span{color:var(--color-accent-text);font-weight:600;white-space:nowrap}
    @media(max-width:22.5rem){.who-board button{font-size:15px}.who-face{display:none}.who-controls{font-size:13px}.who-labels{margin-top:6px}}
    @media(max-height:42rem){.who-board{row-gap:10px}.who-board:not(.compact) .who-answer{min-height:58px}.who-labels{margin-top:6px}}
    @media(hover:hover){button.guess-option:hover{border-color:var(--game-accent);background:var(--color-paper-3)}}
    @media(min-width:40.0625rem){
      .results-screen .result-list.who-ranked{max-width:none;grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr))}
      .guess-options.is-find{grid-template-columns:repeat(2,minmax(0,1fr))}
      .guess-option{min-height:56px;padding:var(--space-sm) var(--space-md)}
      .guess-focus .answer{font-size:var(--text-xl)}
    }`;
