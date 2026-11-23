import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

const page = async () => (await exports.default.fetch("https://prototype.test/")).text();

describe("game instructions and waiting states", () => {
  it("keeps six-game rules available in the lobby without changing start actions", async () => {
    const html = await page();
    expect(html).toContain('게임을 누르면 바로 시작해요. 준비되면 골라주세요.');
    expect(html).toContain('방장이 게임을 고르고 있어요. 시작 전 규칙을 확인해 보세요.');
    expect(html).toContain('<div class="lobby-rules"><span class="lobby-rules-label">규칙</span>');
    expect(html).not.toContain('<summary>게임 규칙 보기</summary>');
    expect(html).toContain("['ACT','BAL','COOK','NAM','PIC','OBJ'].map(function(id)");
    expect(html).toContain('aria-haspopup="dialog" aria-controls="rulesDialog"');
    expect(html).toContain("function bindActions(){\n      bindGameRuleTriggers();");
    expect(html).toContain("if(current&&current.state!=='LOBBY'&&el('rulesDialog').open)closeGameRules()");
    expect(html).toContain("action('start',{gameId:button.getAttribute('data-game')}");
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
    expect(html).toContain("allDone?'곧 판정을 시작해요.':submissionWait(s)");
    expect(html).toContain("allPhotos?'곧 판정을 시작해요.':submissionWait(s)");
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
    expect(html).toContain('판정이 끝나면 결과가 자동으로 공개돼요.');
    expect(html).not.toContain('예상 판정 시간');
  });

  it("keeps action labels and important guidance legible on small screens", async () => {
    const html = await page();
    expect(html).toContain('.play-panel .field-label{font-size:var(--text-sm)');
    expect(html).toContain('.capture-rule-strip{font-size:var(--text-sm);line-height:1.5}');
    expect(html).toContain('.play-panel .balance-option span,.prompt-card .balance-answer-option span{font-size:var(--text-base)');
    expect(html).toContain('더 나은 쪽은?');
    expect(html).toContain('내 선택이 더 나은 이유는?');
    expect(html).toContain('내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요.');
    expect(html).toContain('aria-describedby="answerGuidance"');
    expect(html).not.toContain('두 선택지를 비교해 한 줄로 밀어붙이세요');
  });

  it("makes manual versus automatic capture visible while preserving consent details", async () => {
    const html = await page();
    const capture = html.match(/var captureRules=([^\n]+)/u)![1]!;
    expect(capture).toContain('물건 하나를 직접 찍어요.');
    expect(capture).toContain('카메라를 켜 두면 0초에 자동으로 찍혀요.');
    expect(capture).toContain('사람과 개인정보는 찍지 마세요.');
    expect(capture).toContain('소품 없이 얼굴·손·상반신으로 연기해요.');
    expect(html).toContain('색·모델이 달라도 같은 종류면 겹친 거예요.');
    expect(html).toContain('Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.');
    expect(html).toContain('발표 뒤 같은 방에서 30초 함께 봅니다.');
    expect(html).toContain('성까지 붙여 웃긴 이름을 써 주세요.');
  });
});
