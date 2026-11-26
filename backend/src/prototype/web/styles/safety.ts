// Report and block: the ⋯ button, the bottom sheet, hidden answers, the seat menu,
// "내 사진 지우기" and the landing footer.

export const safetyStyles = `    .more-button{display:inline-grid;place-items:center;width:36px;height:36px;margin:-6px -6px -6px auto;padding:0;border:0;border-radius:50%;background:none;color:var(--color-muted);cursor:pointer}
    .more-button:hover{background:var(--color-paper-3);color:var(--color-ink)}
    .more-button:focus-visible,.seat-menu:focus-visible,.sheet-action:focus-visible,.report-reason:focus-within{outline:var(--rule-fine) solid var(--color-focus);outline-offset:2px}
    .results-screen .result-top:not(.balance-result-top)>.more-button{order:9}
    .answer.hidden-answer{color:var(--color-muted);font-size:var(--text-sm);font-weight:600}
    .result.is-hidden .result-stars,.result.is-hidden .score{opacity:.6}
    .lobby-panel .seat .seat-menu{display:grid;justify-items:center;align-content:start;gap:var(--space-3xs);width:100%;min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:center;cursor:pointer}
    .button.ghost.photo-delete{display:block;margin:var(--space-xs) auto 0;border:0;background:none;color:var(--color-muted);font-size:var(--text-sm);text-decoration:underline;text-underline-offset:3px}
    .sheet-backdrop{position:fixed;inset:0;z-index:calc(var(--z-toast) - 1);display:flex;align-items:flex-end;justify-content:center;background:color-mix(in oklab,var(--color-paper) 80%,transparent)}
    .sheet-backdrop[hidden]{display:none}
    .sheet{display:grid;gap:var(--space-xs);width:min(530px,100%);max-height:90dvh;padding:var(--space-xs) var(--space-md) calc(var(--space-md) + env(safe-area-inset-bottom,0px));border-radius:20px 20px 0 0;background:var(--color-paper-2);overflow-y:auto;overscroll-behavior:contain;animation:rules-enter var(--dur-short) var(--ease-out)}
    .sheet:focus{outline:none}
    .sheet-grabber{justify-self:center;width:36px;height:4px;margin-bottom:var(--space-xs);border-radius:2px;background:var(--color-rule-2)}
    #safetySheetBody{display:grid;gap:var(--space-xs)}
    .sheet-title{margin:0 0 var(--space-2xs);font-family:var(--font-display);font-size:var(--text-md);font-weight:800;overflow-wrap:anywhere}
    .sheet-action{min-height:52px;padding:0 var(--space-md);border:0;border-radius:14px;background:var(--color-raised);color:var(--color-ink);font:inherit;font-size:var(--text-base);font-weight:700;text-align:left;cursor:pointer}
    .sheet-action.is-danger{color:var(--color-accent-text)}
    .button.ghost.sheet-cancel{width:100%;min-height:48px;margin-top:var(--space-2xs);border:0;background:none;color:var(--color-muted);font-size:var(--text-base)}
    .report-form{display:grid;gap:var(--space-xs)}
    .report-reason{display:flex;align-items:center;gap:var(--space-sm);min-height:52px;padding:0 var(--space-md);border-radius:14px;background:var(--color-raised);font-size:var(--text-base);cursor:pointer}
    .report-reason input{width:20px;height:20px;margin:0;accent-color:var(--color-accent)}
    .report-reason:has(input:checked){box-shadow:inset 0 0 0 1.5px var(--color-ink)}
    .report-note{margin:var(--space-2xs) 0;color:var(--color-muted);font-size:var(--text-sm)}
    html:has(.sheet-backdrop:not([hidden])){overflow-y:hidden}
    .entry-consent a{color:inherit;text-decoration:underline;text-underline-offset:2px}
    #landing .landing-footer{grid-row:-1 / span 1;grid-column:1 / -1}
    .landing-footer{display:grid;gap:var(--space-2xs);justify-items:center;margin:var(--space-xl) 0 var(--space-md);color:var(--color-muted);font-size:var(--text-xs);text-align:center}
    .landing-footer a{color:inherit;text-underline-offset:2px}
    @media (prefers-reduced-motion:reduce){.sheet{animation:none}}
`;
