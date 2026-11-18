import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { PROTOTYPE_MAX_PLAYERS, PROTOTYPE_MAX_JUDGE_PLAYERS, PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES } from "../src/prototype/contracts";
import { PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST, prototypeActGeminiRequestCount } from "../src/prototype/gemini-judge";
import * as timing from "../src/prototype/game-config";

async function page() {
  return await (await exports.default.fetch('https://prototype.test/')).text();
}
async function rules() {
  const html = await page();
  const match = html.match(/var GAME_RULES=(\{[^\n]+\}),lastRulesTrigger/);
  expect(match).not.toBeNull();
  return JSON.parse(match![1]!) as Record<string, {title: string; steps: string[]}>;
}

describe("landing rules and eight-player admission", () => {
  it("keeps legacy judging capacity without raising the new admission limit", () => {
    expect(PROTOTYPE_MAX_PLAYERS).toBe(8);
    expect(PROTOTYPE_MAX_JUDGE_PLAYERS).toBe(12);
    expect(PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST).toBe(PROTOTYPE_MAX_JUDGE_PLAYERS);
    expect(prototypeActGeminiRequestCount(PROTOTYPE_MAX_PLAYERS)).toBe(1);
    expect(prototypeActGeminiRequestCount(PROTOTYPE_MAX_JUDGE_PLAYERS)).toBe(1);
    expect(prototypeActGeminiRequestCount(PROTOTYPE_MAX_JUDGE_PLAYERS + 1)).toBe(0);
  });
  it("renders six real rule buttons and a named native dialog", async () => {
    const html = await page();
    expect((html.match(/data-rule-game="(?:ACT|BAL|COOK|NAM|PIC|OBJ)"/g) ?? [])).toHaveLength(6);
    for (const game of ["ACT", "BAL", "COOK", "NAM", "PIC", "OBJ"]) {
      expect(html).toContain(`data-rule-game="${game}" aria-haspopup="dialog" aria-controls="rulesDialog"`);
    }
    expect(html).toContain('<dialog id="rulesDialog"');
    expect(html).toContain('aria-labelledby="rulesTitle"');
    expect(html).not.toContain('rulesNeed');
    expect(html).not.toContain('rules-need');
    expect(html).not.toContain('카메라 필요');
    expect(html).not.toContain('한 문장으로 변론하기');
    expect(html).toContain(".showModal()");
    expect(html).toContain("lastRulesTrigger.focus({preventScroll:true})");
    expect(html).toContain("if(event.target!==this)return");
    expect(html).not.toContain('방마다 최대');
    expect(html).not.toContain('눌러서 규칙 보기');
  });
  it("initializes rule controls before opening a sheet", async () => {
    const html = await page();
    const script = html.match(/<script>([\s\S]*)<\/script>/u)![1]!;
    const bootstrap = script.split('var PHOTO_EXPIRY_EARLY_MS=')[0]!;
    const button = { dataset: { ruleGame: 'ACT' }, onclick: undefined as undefined | (() => void), isConnected: true, focus: vi.fn() };
    const dialog = { dataset: {}, showModal: vi.fn(), close: vi.fn(), addEventListener: vi.fn() };
    const nodes: Record<string, Record<string, unknown>> = {
      rulesDialog: dialog, rulesTitle: {}, rulesSteps: {}, closeRules: { focus: vi.fn() }, browseGames: {},
    };
    const documentStub = {
      getElementById: (id: string) => nodes[id],
      querySelectorAll: () => [button],
      body: { classList: { add: vi.fn(), remove: vi.fn() } },
    };
    expect(() => new Function('document', bootstrap)(documentStub)).not.toThrow();
    expect(nodes.closeRules!.onclick).toEqual(expect.any(Function));
    expect(nodes.browseGames!.onclick).toEqual(expect.any(Function));
    button.onclick!();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(nodes.rulesTitle!.textContent).toBe('AI 연기대결');
    expect((nodes.rulesSteps!.innerHTML as string).match(/<li>/g)).toHaveLength(3);
    expect(documentStub.body.classList.add).toHaveBeenCalledWith('rules-open');
    const keydown = dialog.addEventListener.mock.calls.find(([name]) => name === 'keydown')![1]!;
    const tabEvent = { key: 'Tab', preventDefault: vi.fn() };
    keydown(tabEvent);
    expect(tabEvent.preventDefault).toHaveBeenCalledOnce();
    expect(nodes.closeRules!.focus).toHaveBeenCalledOnce();
    (nodes.closeRules!.onclick as () => void)();
    expect(dialog.close).toHaveBeenCalledOnce();
    expect(documentStub.body.classList.remove).toHaveBeenCalledWith('rules-open');
    expect(button.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
  it("uses authoritative timings and answer limits in all six three-step rules", async () => {
    const all = await rules();
    expect(Object.keys(all).sort()).toEqual(["ACT", "BAL", "COOK", "NAM", "OBJ", "PIC"]);
    for (const rule of Object.values(all)) {
      expect(Object.keys(rule).sort()).toEqual(['steps', 'title']);
      expect(rule.steps).toHaveLength(3);
    }
    expect(all.ACT!.steps[0]).toContain(`${timing.PROTOTYPE_ACT_PREPARE_DURATION_MS / 1000}초`);
    expect(all.ACT!.steps[1]).toContain(`${timing.PROTOTYPE_ACT_CAPTURE_DURATION_MS / 1000}초`);
    expect(all.ACT!.steps[2]).toContain(`${timing.PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS / 1000}초`);
    expect(all.ACT!.steps[2]).toContain('동안만 볼 수 있어요');
    expect(all.ACT!.steps[2]).not.toMatch(/삭제(?:돼|해)요/);
    expect(all.BAL!.steps[0]).toContain(`${timing.PROTOTYPE_BAL_CHOICE_DURATION_MS / 1000}초`);
    expect(all.BAL!.steps[1]).toContain(`${timing.PROTOTYPE_BAL_ANSWER_DURATION_MS / 1000}초`);
    expect(all.BAL!.steps[1]).toContain(`${PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES}자`);
    expect(all.BAL!.steps[2]).toContain('개인 순위');
    expect(all.BAL!.steps[2]).toContain('5·3·2점');
    expect(all.BAL!.steps[2]).toContain('동점은 공동 순위');
    expect(all.COOK!.steps[1]).toContain(`${timing.PROTOTYPE_COOK_ANSWER_DURATION_MS / 1000}초`);
    expect(all.NAM!.steps[1]).toContain(`${timing.PROTOTYPE_NAM_ANSWER_DURATION_MS / 1000}초`);
    expect(all.NAM!.steps[1]).toContain(`${timing.PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}자`);
    expect(all.PIC!.steps[1]).toContain(`${timing.PROTOTYPE_PIC_ANSWER_DURATION_MS / 1000}초`);
    expect(all.PIC!.steps[1]).toContain(`${timing.PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES}자`);
    expect(all.OBJ!.steps[1]).toContain(`${timing.PROTOTYPE_OBJ_CAPTURE_DURATION_MS / 1000}초`);
    expect(all.OBJ!.steps[2]).toContain('겹친 사람 모두 0점');
    expect(JSON.stringify(all.COOK)).not.toMatch(/ABSURD|FORCED|무조건|억까|억빠|60%|20%/);
  });
  it("makes navigation and the empty code field understandable without changing consent", async () => {
    const html = await page();
    expect(html).toContain('<button type="button" id="browseGames"');
    expect(html).toContain("target.scrollIntoView(");
    expect(html).toContain('placeholder="숫자 4자리"');
    expect(html).toContain('#landing #joinCode:placeholder-shown{font-family:var(--font-body);letter-spacing:normal;');
    expect(html).toContain('<span>만 19세 이상이며, 답변·사진의 Gemini 전송·판정에 동의해요.</span>');
    expect(html).toContain('Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.');
    expect(html).toContain('각자 폰으로 답하면, AI가 한 줄 평과 함께 순위를 매겨요.');
    expect(html).toContain("ROOM_FULL:'이 방은 이미 8명으로 가득 찼어요.'");
  });
});
