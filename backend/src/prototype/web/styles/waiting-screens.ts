// Judging and reveal: VS board, topic card, AI orb and the unboxed reveal.

export const waitingScreensStyles = `    /* Waiting screens: round context sits on the card as one centred block; balance options fit one line where possible. */
    .wait-stage{justify-content:flex-start}
    .wait-main{display:grid;gap:var(--space-sm);margin-block:auto}
    .wait-stage>.wait-foot{margin-top:var(--space-lg)}
    /* The result buttons dock only after the reveal ends, so the reveal reserves no room for them. */
    body.results-screen #game:has(.wait-stage){padding-bottom:0}
    .wait-main .judging .micro-label,.wait-main .judging .judging-next{display:none}
    .prompt-card .balance-answer-option,.play-panel .balance-option:not(.balance-answer-option){grid-template-columns:auto minmax(0,1fr);column-gap:var(--space-xs);min-height:0;padding:var(--space-sm)}
    .prompt-card .balance-answer-option .balance-answer-option-head b,.play-panel .balance-option:not(.balance-answer-option)>b{width:auto;height:auto;min-height:0;margin:0;border:0;border-radius:0;background:none;color:var(--game-accent);font-family:var(--font-display);font-size:var(--text-base);font-weight:400}
    .prompt-card .balance-answer-option.selected .balance-answer-option-head b,.play-panel .balance-option.selected>b{background:none;color:var(--color-ink)}
    .prompt-card .balance-answer-option>span,.play-panel .balance-option span{text-wrap:balance}
    /* Waiting screens: the question as a VS board (balance) or a game-colour topic card, the AI orb on it while judging, and an unboxed reveal below. */
    .round-tag{min-width:0;overflow:hidden;color:var(--game-accent,var(--color-ink-2));font-size:var(--text-sm);font-weight:700;text-overflow:ellipsis;white-space:nowrap}
    .round-tag[hidden]{display:none}
    .vs-board{--vs-a:oklch(70% .16 22);--vs-b:oklch(72% .12 238);display:grid;border-radius:22px;overflow:hidden}
    .vs-row{--vs-side:var(--vs-a);display:flex;align-items:center;gap:var(--space-sm);padding:var(--space-md);background:color-mix(in oklab,var(--vs-side) 18%,var(--color-paper-2));transition:opacity var(--dur-micro) var(--ease-out)}
    .vs-row.vs-a{padding-bottom:calc(var(--space-md) + 20px);clip-path:polygon(0 0,100% 0,100% calc(100% - 24px),0 100%)}
    .vs-row.vs-b{--vs-side:var(--vs-b);flex-direction:row-reverse;margin-top:-18px;padding-top:calc(var(--space-md) + 20px);text-align:right;clip-path:polygon(0 24px,100% 0,100% 100%,0 100%)}
    .vs-board.is-judging .vs-row.vs-a{padding-bottom:calc(var(--space-md) + 34px)}
    .vs-board.is-judging .vs-row.vs-b{padding-top:calc(var(--space-md) + 34px)}
    .vs-row b{flex:none;color:var(--vs-side);font-family:var(--font-display);font-size:2rem;font-weight:800;line-height:1}
    .vs-row span{min-width:0;color:var(--color-ink);font-size:.9375rem;font-weight:600;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
    .vs-row.is-dim{opacity:.35}
    .vs-mark{position:relative;z-index:2;height:0;justify-self:center}
    .vs-mark>span{position:absolute;left:50%;top:0;display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--color-paper);color:var(--color-ink);font-family:var(--font-display);font-size:1.2rem;font-weight:800;transform:translate(-50%,calc(-50% - 9px)) rotate(-4deg)}
    .orb-seat{position:absolute;left:50%;display:grid;place-items:center;width:70px;height:70px;border-radius:50%;background:var(--color-paper)}
    .orb-seat>.judge-orb{width:58px;height:58px;margin:0}
    .vs-mark>.orb-seat{top:0;transform:translate(-50%,calc(-50% - 9px))}
    .topic-card>.orb-seat{bottom:0;transform:translate(-50%,50%)}
    .topic-card{position:relative;display:grid;justify-items:center;gap:var(--space-2xs);padding:var(--space-md) var(--space-md) calc(var(--space-md) + 4px);border-radius:22px;background:color-mix(in oklab,var(--game-tone) 16%,var(--color-paper-2));text-align:center}
    .topic-card.is-judging{padding-bottom:calc(var(--space-md) + 30px)}
    .topic-label{color:var(--game-tone);font-size:var(--text-sm);font-weight:700}
    .topic-main{color:var(--color-ink);font-family:var(--font-display);font-size:1.5rem;font-weight:800;line-height:1.25;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
    .topic-main.is-long{font-family:var(--font-body);font-size:1.0625rem;font-weight:700;line-height:1.45}
    .topic-ban{margin-top:var(--space-2xs);padding:3px 12px;border-radius:var(--radius-pill);background:color-mix(in oklab,oklch(62% .2 25) 24%,transparent);color:var(--color-ink);font-size:var(--text-sm);font-weight:600}
    .topic-card .naming-picture-wrap{width:100%}
    .topic-card .naming-picture{max-height:clamp(110px,calc(100svh - 34rem),30svh);margin:0;border-radius:14px}
    .wait-main>.topic-card~.reveal-stage .naming-picture-wrap{display:none}
    .wait-main>.panel.judging{padding:calc(var(--space-md) + 34px) 0 0;border:0;background:none}
    .wait-main>.reveal-stage{padding:var(--space-lg) 0 0;border:0;border-radius:0;background:none}
    .wait-main>.reveal-stage h2{margin-top:var(--space-xs);font-size:1.75rem}
    .wait-main>.reveal-stage .reveal-answer{width:auto;margin-top:var(--space-sm);padding:0 var(--space-sm);border:0;color:var(--color-ink);font-size:1.0625rem;font-weight:700}
    .wait-main>.reveal-stage .feedback{margin-top:var(--space-sm);padding-top:0;border-top:0;text-align:center}
    .wait-main>.reveal-stage .reveal-score{margin-top:var(--space-md);padding:0;border:0;font-family:var(--font-display);font-size:1.25rem;font-weight:800;line-height:1}
    .reveal-score b{font-size:3rem;font-weight:800;letter-spacing:-.02em}
    .reveal-score small{margin-left:2px;color:var(--color-muted);font-family:var(--font-body);font-size:.875rem;font-weight:600}
    /* Paired acting scores share the same three-second beat. */
    .wait-main>.reveal-pair{gap:var(--space-sm);padding-top:var(--space-sm);justify-items:stretch}
    .wait-main>.reveal-pair>div{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:var(--space-xs);min-width:0}
    .wait-main>.reveal-pair>div+div{border-top:var(--rule-hair) solid var(--color-rule-2);padding-top:var(--space-sm)}
    .wait-main>.reveal-pair>div h2{max-width:none;margin:0;font-size:1.25rem;text-align:left}
    .wait-main>.reveal-pair>div .reveal-score{margin:0;color:var(--result-tone)}
    .wait-main>.reveal-pair .reveal-score b{font-size:2rem}
    .wait-main>.reveal-pair>div .feedback{grid-column:1/-1;margin:0;text-align:left;line-height:1.35}
    .wait-main>.vs-board+.reveal-stage .reveal-answer{overflow-wrap:anywhere}
    @media(max-width:40rem){
      .wait-main>.vs-board+.reveal-stage[data-pid]>div{display:grid;grid-template-columns:minmax(0,1fr) auto;width:100%;gap:var(--space-xs);align-items:center}
      .wait-main>.vs-board+.reveal-stage[data-pid]>div>.micro-label{display:none}
      .wait-main>.vs-board+.reveal-stage[data-pid]>div>h2{max-width:none;margin:0;text-align:left;font-size:1.375rem}
      .wait-main>.vs-board+.reveal-stage[data-pid]>div>.reveal-score{grid-area:1/2;margin:0}
      .wait-main>.vs-board+.reveal-stage[data-pid]>div>.reveal-score b{font-size:2rem}
      .wait-main>.vs-board+.reveal-stage[data-pid]>div>.reveal-answer,.wait-main>.vs-board+.reveal-stage[data-pid]>div>.feedback{grid-column:1/-1;text-align:left;margin:0;padding:0;line-height:1.4}
    }
    /* Game card while its round opens: the title stays, the line under it says so, and the other cards step back. */
    .game-card[data-state="loading"] p{color:var(--color-ink)}
    .game-card[data-state="loading"] .game-arrow{visibility:hidden}
    .game-card:not([data-state="loading"]):is(:has(~.game-card[data-state="loading"]),.game-card[data-state="loading"]~*){opacity:.45}
    /* Photo games' 5-second prepare: a live countdown in the game colour, then the same face row as the other rounds. */
    .prepare-panel{display:grid;justify-items:center;gap:var(--space-xs);padding:var(--space-lg) var(--space-md);border:0;background:none;text-align:center}
    .prepare-count{color:var(--game-accent);font-family:var(--font-display);font-size:clamp(5rem,24vw,8rem);font-weight:900;line-height:.9;font-variant-numeric:tabular-nums}
    .prepare-label{margin:0;font-family:var(--font-display);font-size:var(--text-lg);font-weight:800}
    .prepare-panel>.round-status{width:100%;margin-top:var(--space-sm)}
    /* Lobby rules: one row of short game chips that open each game's rules; it scrolls sideways on narrow phones. */
    .lobby-panel>.lobby-rules{order:2;display:flex;align-items:center;gap:var(--space-xs);margin:var(--space-sm) 0 var(--space-xs);border-top:0}
    .lobby-panel>.game-grid{order:3}
    .lobby-panel>.new-room-link{order:4}
    .lobby-rules-label{flex:none;color:var(--color-muted);font-size:var(--text-sm);font-weight:700}
    .lobby-rules .lobby-rule-links{display:flex;flex:1;gap:6px;min-width:0;padding:2px 0;overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 85%,transparent);mask-image:linear-gradient(90deg,#000 85%,transparent)}
    .lobby-rules .lobby-rule-links::-webkit-scrollbar{display:none}
    .lobby-rules .lobby-rule-links .button{flex:none;width:auto;min-height:36px;margin:0;padding:0 12px;border:1.5px solid oklch(55% .09 var(--game-hue,292));border-radius:var(--radius-pill);background:none;color:var(--color-ink);font-size:var(--text-sm);white-space:nowrap}
    /* "새 방 만들기" is the only room action left, so it is a quiet button instead of a fold. */
    .button.ghost.new-room-link{display:block;width:auto;min-height:40px;margin:var(--space-md) auto 0;padding:0 var(--space-md);border:0;background:none;color:var(--color-muted);font-size:var(--text-sm);text-decoration:underline;text-underline-offset:3px}
    /* Short phones (iPhone SE class): tighter waiting screens so judging and reveal fit without scrolling. */
    @media (max-width:40rem) and (max-height:680px){
      .vs-row{padding:var(--space-sm) var(--space-md)}
      .vs-row.vs-a{padding-bottom:calc(var(--space-sm) + 20px)}
      .vs-row.vs-b{padding-top:calc(var(--space-sm) + 20px)}
      .vs-board.is-judging .vs-row.vs-a{padding-bottom:calc(var(--space-sm) + 30px)}
      .vs-board.is-judging .vs-row.vs-b{padding-top:calc(var(--space-sm) + 30px)}
      .vs-row b{font-size:1.625rem}
      .vs-row span{font-size:.875rem}
      .wait-main>.panel.judging{padding-top:calc(var(--space-xs) + 34px)}
      .judging .judging-elapsed{margin-top:var(--space-xs)}
      .wait-main>.reveal-stage{padding-top:var(--space-xs)}
      .wait-main>.reveal-stage h2{font-size:1.5rem}
      .wait-main>.reveal-stage .reveal-score{margin-top:var(--space-sm)}
      .reveal-score b{font-size:2.5rem}
      .reveal-count{font-size:clamp(5rem,24vw,8rem)}
      .wait-stage>.wait-foot{margin-top:0}
      .wait-chip{min-height:34px}
      .topic-card{padding:var(--space-sm) var(--space-sm) calc(var(--space-sm) + 4px)}
    }
    /* Narrow short phones (iPhone SE): the last few pixels so judging, reveal and capture fill exactly one screen. */
    @media (max-width:380px) and (max-height:680px){
      .app:has(.wait-stage),body.capture-screen .app{padding-bottom:max(var(--space-md),env(safe-area-inset-bottom))}
      .wait-stage{gap:var(--space-xs)}
      .wait-foot,.wait-people{gap:4px}
      .wait-chip{min-height:30px;padding-block:1px}
      .wait-chip .avatar{width:24px;height:24px}
    }`;
