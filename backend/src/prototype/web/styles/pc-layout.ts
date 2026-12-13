// PC layout: stage on the left, room panel on the right.

export const pcLayoutStyles = `    /* PC: the phone design language with a wide-screen structure. A stage on the left shows the current step;
       the room panel on the right keeps the room code, invite and everyone's status in one place from lobby to results. */
    .room-panel{display:none}
    @media(min-width:40.0625rem){
      .app,body:has(#landing:not(.hidden)) .app{max-width:1180px;padding:var(--space-lg) var(--space-xl) var(--space-2xl)}
      /* first screen: poster headline and games left, sample verdict and entry right */
      #landing:not(.hidden){display:grid;align-content:center;min-height:calc(100dvh - 8rem)}
      #landing .landing-shell{grid-template-columns:minmax(0,1.1fr) minmax(22rem,.9fr);grid-template-areas:"intro entry" "preview entry";grid-template-rows:auto auto;column-gap:72px;row-gap:28px;align-items:center}
      #landing .landing-intro .hero{margin-top:0;font-size:clamp(4.5rem,7.5vw,6.75rem)}
      #landing .landing-side{grid-area:entry;display:flex;flex-direction:column-reverse;gap:var(--space-md);align-self:center}
      #landing .landing-shell>.game-preview{grid-area:preview;align-self:start}
      @media(max-width:58rem){
        #landing .landing-shell{column-gap:var(--space-lg);grid-template-columns:minmax(0,1fr) minmax(18rem,1fr)}
        #landing .landing-shell>.game-preview{grid-template-columns:repeat(2,minmax(0,1fr))}
      }
      /* room frame */
      #room:not(.hidden){display:grid;grid-template-columns:minmax(0,1fr) 288px;grid-template-areas:"head panel" "game panel";grid-template-rows:auto 1fr;column-gap:48px;align-items:start}
      #room>.room-head{grid-area:head}
      #room>#game{grid-area:game;min-width:0;align-self:stretch}
      .room-head .room-code-wrap>div,.room-head #share{display:none}
      body.room-lobby .room-head{min-height:48px}
      .room-panel{grid-area:panel;display:grid;gap:var(--space-md);padding:var(--space-lg);border-radius:22px;background:var(--color-paper-2)}
      .room-panel-head{display:flex;align-items:baseline;justify-content:space-between;gap:var(--space-sm)}
      .room-panel-head span,.room-panel-status span{color:var(--color-muted);font-size:var(--text-sm);font-weight:700}
      .room-panel-code{font-variant-numeric:tabular-nums;font-size:2rem;font-weight:700;letter-spacing:.06em;line-height:1}
      .room-panel-invite{width:100%;margin:0}
      .room-panel-status{display:flex;align-items:baseline;justify-content:space-between;padding-top:var(--space-sm);border-top:var(--rule-hair) solid var(--color-rule)}
      .room-panel-status b{font-variant-numeric:tabular-nums}
      .room-panel-people{display:grid;gap:var(--space-3xs);margin:0;padding:0;list-style:none}
      .room-panel-people li{display:flex;align-items:center;gap:var(--space-xs);min-height:46px;padding:var(--space-2xs) var(--space-xs);border-radius:14px}
      .room-panel-people li.is-me{background:color-mix(in oklab,var(--color-ink) 7%,transparent)}
      .room-panel-people .avatar{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;font-size:.75rem}
      .room-panel-people b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
      .room-panel-people small{flex:none;color:var(--color-muted);font-size:var(--text-xs);font-weight:700}
      .room-panel-people em{flex:none;font-style:normal;font-weight:800;font-variant-numeric:tabular-nums}
      .room-panel-people em.is-done{color:var(--color-positive)}
      .room-panel-people em.is-wait{color:var(--color-muted);font-size:var(--text-sm);font-weight:600}
      .room-panel-people em.is-score{font-weight:700;font-size:1rem}
      /* people now live in the room panel */
      .lobby-panel>.seats,body.room-lobby #share,#game .round-status,#game .roster-details,.wait-stage>.wait-foot{display:none}
      /* lobby stage: pick a game */
      body.room-lobby #game{display:grid;align-content:center;padding-bottom:0}
      .rules-sheet{inset:0;width:min(34rem,calc(100% - 2 * var(--space-md)));margin:auto;padding:var(--space-lg);border-bottom:var(--rule-hair) solid var(--color-rule-2);border-radius:22px}
      .lobby-panel .game-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-sm)}
      @media(min-width:69rem){.lobby-panel .game-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @media(max-width:52rem){
        #room:not(.hidden){grid-template-columns:minmax(0,1fr) 14rem;column-gap:var(--space-md)}
        .room-panel{padding:var(--space-sm)}
      }
      .lobby-panel .game-card[data-game-tone]{min-height:132px;padding:var(--space-md)}
      .lobby-panel .game-card[data-game-tone] strong{font-size:1.25rem}
      .lobby-panel .game-card[data-game-tone] p{font-size:var(--text-sm)}
      /* rounds: one stage, centred in the space */
      body.round-active #game{display:flex;flex-direction:column;justify-content:center;min-height:calc(100dvh - 9rem)}
      .prompt-card .prompt{font-size:clamp(2.25rem,3.4vw,3rem)}
      .prompt-card.capture-prompt .prompt{max-width:none;margin-top:var(--space-xs);font-size:clamp(1.5rem,2.5vw,2rem);line-height:1.3;text-wrap:balance}
      .capture-prompt .round-label{font-size:var(--text-base)}
      .capture-prompt .timer{font-size:var(--text-md);min-width:4.5rem}
      .capture-prompt .capture-rule-strip,.capture-screen .capture-rule-strip{padding:var(--space-xs) var(--space-sm);gap:var(--space-sm);font-size:clamp(1rem,1vw + .375rem,1.125rem)}
      .capture-prompt .capture-rule-strip span,.capture-screen .capture-rule-strip span{color:var(--color-ink-2)}
      .capture-screen .capture-countdown,.photo-review-note,.photo-review-actions .button{font-size:var(--text-base)}
      .photo-check .photo-review{height:clamp(9rem,100dvh - 29rem,25.5rem)}
      .play-panel .balance-options{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-md)}
      .play-panel .balance-option:not(.balance-answer-option){grid-template-columns:1fr;grid-template-rows:auto 1fr;align-content:start;min-height:210px;padding:var(--space-lg)}
      .play-panel .balance-option:not(.balance-answer-option)>b{grid-row:auto;justify-self:start;font-size:2.75rem}
      .play-panel .balance-option:not(.balance-answer-option) span{font-size:1.375rem;line-height:1.4}
      .prompt-card .balance-answer-options{grid-template-columns:repeat(2,minmax(0,1fr))}
      .prompt-card .balance-answer-option span{font-size:1.0625rem}
      #answer{min-height:150px;font-size:1.125rem}
      @media(hover:hover) and (pointer:fine){
        .balance-option:not(:disabled):hover{border-color:var(--color-ink-2)}
      }
      /* judging and reveal: the question board on top, what is happening below, bigger type */
      .wait-stage{min-height:calc(100dvh - 9rem);justify-content:center}
      .wait-main{gap:var(--space-md)}
      .vs-row{padding:var(--space-lg)}
      .vs-row.vs-a{padding-bottom:calc(var(--space-lg) + 22px)}
      .vs-row.vs-b{padding-top:calc(var(--space-lg) + 22px)}
      .vs-board.is-judging .vs-row.vs-a{padding-bottom:calc(var(--space-lg) + 38px)}
      .vs-board.is-judging .vs-row.vs-b{padding-top:calc(var(--space-lg) + 38px)}
      .vs-row b{font-size:2.75rem}
      .vs-row span{font-size:1.25rem}
      .topic-card{padding:var(--space-lg)}
      .topic-main{font-size:2rem}
      .judging h2{font-size:2.75rem}
      .wait-main>.reveal-stage h2{font-size:2.5rem}
      .wait-main>.reveal-stage .reveal-answer{font-size:1.3125rem}
      .reveal-score b{font-size:4.5rem}
      /* results: the winner's verdict card across the top, everyone else in rows of three below; actions sit above, not docked */
      body.results-screen #game{padding-bottom:0}
      body.results-screen #game{justify-content:flex-start}
      /* As many columns as there are results, up to three, so one or two results do not sit in a mostly empty row. */
      .results-screen .result-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));column-gap:var(--space-lg);align-items:stretch}
      .results-screen .result-list>.result.is-top{grid-column:1 / -1}
      /* Every cell in a row has the same head: rank or pill with the score on one line, the name on the next, so answers and dividers line up. */
      .results-screen .result-list>.result:not(.is-top) .balance-result-top{align-items:flex-start}
      .results-screen .result-list>.result:not(.is-top) .balance-result-person{display:grid;gap:2px}
      .results-screen .result-list>.result:not(.is-top) .balance-result-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    }`;
