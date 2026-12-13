import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

const page = async () => (await exports.default.fetch("https://prototype.test/")).text();

describe("game instructions and waiting states", () => {
  it("keeps the poster font for headings, questions and scores while controls inherit system text", async () => {
    const html = await page();
    expect(html).toMatch(/--font-body:[^;]*"Apple SD Gothic Neo"[^;]*sans-serif;/u);
    expect(html).toContain('--font-display:"AI Display",var(--font-body)');
    expect(html).toMatch(/\bbody\{[^}]*font-family:var\(--font-body\)/u);
    expect(html).toContain("button,input,textarea{font:inherit}");
    expect(html).toMatch(/\.hero\{[^}]*font-family:var\(--font-display\)/u);
    expect(html).toMatch(/\.prompt\{[^}]*font-family:var\(--font-display\)/u);
    expect(html).toMatch(/\.balance-result-score strong\{[^}]*font-family:var\(--font-display\)/u);
    expect(html).not.toMatch(/\.(?:feedback|answer|sample-line|button|round-label)\{[^}]*font-family:var\(--font-display\)/u);
  });

  it("keeps the photo check visible and linked to the short send button", async () => {
    const html = await page();
    const review = html.slice(html.indexOf("function photoReviewMarkup()"),html.indexOf("function cameraMirrored()"));
    const markup = new Function("app", review + ";return photoReviewMarkup()")({photoPreviewUrl:"blob:example"}) as string;
    expect(markup).toContain('id="photoReviewNote">얼굴과 개인정보가 없는지 확인해 주세요.</p>');
    expect(markup).toMatch(/id="sendReviewedPhoto"[^>]*aria-describedby="photoReviewNote">사진 보내기<\/button>/u);
    expect(markup).toContain('id="retakePhoto"');
  });

  it("keeps the invite with the room code and persistent controls in normal scroll flow", async () => {
    const html = await page();
    expect(html).toMatch(/class="room-code-wrap">[^]*?id="roomCode"[^]*?id="share"[^>]*>초대<\/button>\s*<\/div>/u);
    expect(html).not.toContain("body.room-lobby::after");
    expect(html).not.toContain("el('game').prepend(actions)");
    const pinned = [...html.matchAll(/([^{}]+)\{[^{}]*position:\s*(?:fixed|sticky)\b/gu)].map(m => m[1]!.trim());
    // Only transient overlays and the keyboard viewport may float over content.
    expect(pinned.map(selector => selector.split(/\s+/u).at(-1)).sort()).toEqual([
      "#game>.prompt-card", ".answer-composer", ".rules-sheet", ".sheet-backdrop", ".toast",
    ]);
  });

  it("shows a start cue only on playable host tiles, with a reason on disabled buttons", async () => {
    const html = await page();
    const body = html.match(/function lobbyGameCard\([^)]*\)\{([\s\S]*?)\n    \}/u)![1]!;
    const card = new Function('esc','gameTitle','gameDescription',
      `return function(id,host,activeCount,s){${body}}`)(String,String,String) as
      (id:string, host:boolean, count:number, state:{ minimumPlayers:number; photoGamesPaused?: boolean }) => string;
    const state = { minimumPlayers: 1 };
    const active = card('NAM', true, 1, state);
    expect(active).toContain('data-game="NAM"');
    expect(active).toContain('▶</span> 시작');
    expect(card('NAM', false, 2, state)).not.toMatch(/data-game=|시작/u);
    for (const id of ['ACT','OBJ']) {
      const paused = card(id, true, 3, { ...state, photoGamesPaused: true });
      expect(paused).toContain('disabled');
      expect(paused).toContain('점검 중');
      expect(paused).not.toContain('시작');
    }
    for (const [id,minimum] of [['WHO',3],['FIND',2]] as const) {
      const disabled = card(id,true,minimum - 1,state);
      expect(disabled).toContain('disabled');
      expect(disabled).toContain(minimum+'명부터');
      expect(disabled).not.toContain('시작');
      expect(card(id,true,minimum,state)).toContain('시작');
      expect(card(id,false,minimum - 1,state)).not.toContain('명부터');
    }
  });

  it("puts live counts next to faces, excluding participants who sit out", async () => {
    const html = await page();
    const people = html.slice(html.indexOf("function initial(name)"),html.indexOf("function finalStandings(s)"));
    const snapshot = {
      state:'ANSWERING',
      requiredSubmissionCount:5,
      participants: Array.from({length:6},(_,i)=>({
        displayName:'가나다라마바'[i], roundEligible:i<5, submitted:i<3||i===5, seatOrdinal:i+1
      })),
    };
    const status = new Function('app','esc','isPhotoGame',
      `${people};return roundStatus('제출',submittedCount(),app.snapshot.requiredSubmissionCount,'자동 판정','입력 중')`
    )({snapshot},String,()=>false) as string;
    expect(status).toContain('<span class="round-count" role="status">3/5 제출</span>');
    expect(status.match(/<li class="done">/gu)).toHaveLength(3);
    expect(status).not.toContain('>바</li>');
    expect(html).not.toContain('.round-status>:not(.round-faces){display:none}');
  });

  it("rebinds new lobby rule buttons after a render without starting a game", async () => {
    const html = await page();
    const body = html.match(/function bindGameRuleTriggers\(\)\{([^\n]+)\}/u)![1]!;
    const show = vi.fn();
    let buttons = [{dataset:{ruleGame:'ACT'},onclick:undefined as undefined | (() => void)}];
    const bind = new Function('document','showGameRules',body);
    const document = {querySelectorAll:vi.fn(() => buttons)};
    bind(document,show);
    buttons[0]!.onclick!();
    expect(show).toHaveBeenLastCalledWith('ACT',buttons[0]);
    buttons = [{dataset:{ruleGame:'PIC'},onclick:undefined}];
    bind(document,show);
    buttons[0]!.onclick!();
    expect(show).toHaveBeenLastCalledWith('PIC',buttons[0]);
    expect(show).toHaveBeenCalledTimes(2);
  });

  it("explains what each submitted player is waiting for", async () => {
    const html = await page();
    const objectBody = html.match(/function submissionObject\(s\)\{([^}]+)\}/u)![1]!;
    const waitBody = html.match(/function submissionWait\(s\)\{([^}]+)\}/u)![1]!;
    const object = new Function('s','isPhotoGame',objectBody);
    const wait = new Function('s','submissionObject',waitBody);
    for (const [gameId, noun] of [['ACT','사진을'],['OBJ','사진을'],['BAL','답변을'],['COOK','재료를'],['NAM','이름을'],['PIC','제목을']]) {
      const s = {gameId};
      const submissionObject = (value: {gameId: string | undefined}) => object(value,(snapshot: typeof value) => ['ACT','OBJ'].includes(snapshot.gameId ?? ''));
      expect(wait(s,submissionObject)).toBe(`다른 사람의 ${noun} 기다리고 있어요.`);
    }
    expect(html).toContain("submissionObject(s).slice(0,-1)+' 제출 완료");
  });

  it("shows real remaining counts and the next phase without fake progress", async () => {
    const html = await page();
    const body = html.match(/function roundStatus\([^)]*\)\{([\s\S]*?)\n    \}/u)![1]!;
    const app = {snapshot:{state:'ANSWERING'}};
    const status = new Function('app','people',`return function(label,done,total,completeLabel,pendingLabel){${body}}`)(app,() => '') as (label:string,done:number,total:number,complete:string,pending:string) => string;
    expect(status('제출',2,3,'자동 판정','입력 중')).toContain('남은 1명');
    expect(status('제출',2,3,'자동 판정','입력 중')).toContain('모두 제출하거나 시간이 끝나면 자동으로 판정해요.');
    expect(status('제출',3,3,'자동 판정','입력 중')).toContain('자동 판정</span>');
    expect(status('제출',0,0,'자동 판정','입력 중')).not.toContain('자동 판정</span>');
    expect(status('제출',4,3,'자동 판정','입력 중')).toContain('width:100%');
    app.snapshot.state = 'CHOOSING';
    expect(status('선택',1,3,'변론 준비','선택 중')).toContain('모두 고르거나 시간이 끝나면 이유를 적어요.');
    app.snapshot.state = 'CAPTURING';
    const expired = status('촬영',2,3,'접수 마감','접수 마감');
    expect(expired).toContain('접수된 사진으로 판정을 준비해요.');
    expect(expired).not.toContain('남은 1명');
  });

});
