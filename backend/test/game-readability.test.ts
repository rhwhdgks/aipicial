import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

const page = async () => (await exports.default.fetch("https://prototype.test/")).text();

describe("game instructions and waiting states", () => {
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
