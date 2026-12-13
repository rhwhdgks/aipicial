import { exports } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { PROTOTYPE_MAX_PLAYERS, PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES } from "../src/prototype/contracts";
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
  it("judges a full eight-player room in one request", () => {
    expect(PROTOTYPE_MAX_PLAYERS).toBe(8);
    expect(PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST).toBe(PROTOTYPE_MAX_PLAYERS);
    expect(prototypeActGeminiRequestCount(PROTOTYPE_MAX_PLAYERS)).toBe(1);
    expect(prototypeActGeminiRequestCount(PROTOTYPE_MAX_PLAYERS + 1)).toBe(0);
  });
  it("initializes rule controls before opening a sheet", async () => {
    const html = await page();
    const script = html.match(/<script>([\s\S]*)<\/script>/u)![1]!;
    const bootstrap = script.split('var PHOTO_EXPIRY_EARLY_MS=')[0]!;
    const button = { dataset: { ruleGame: 'ACT' }, onclick: undefined as undefined | (() => void), isConnected: true, focus: vi.fn() };
    const dialog = { dataset: {}, showModal: vi.fn(), close: vi.fn(), addEventListener: vi.fn() };
    const nodes: Record<string, Record<string, unknown>> = {
      rulesDialog: dialog, rulesTitle: {}, rulesSteps: {}, closeRules: { focus: vi.fn() },
    };
    const documentStub = {
      getElementById: (id: string) => nodes[id],
      querySelectorAll: () => [button],
      body: { classList: { add: vi.fn(), remove: vi.fn() } },
    };
    expect(() => new Function('document', bootstrap)(documentStub)).not.toThrow();
    expect(nodes.closeRules!.onclick).toEqual(expect.any(Function));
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
  it("leads with the naming question and shows both a hit and a miss on each slide", async () => {
    const html = await page();
    const samples = html.match(/<article class="sample-round[^>]*>[\s\S]*?<\/article>/gu)!;
    expect(samples).toHaveLength(3);
    expect(samples[0]).toContain('is-active" data-game-tone="NAM"');
    expect(samples[0]).toContain('성은 ‘박’. 붙여 읽으면 웃긴 이름은?');
    expect(samples[0]).toMatch(/만두대장.*박치기.*91점.*새벽라면.*박민수.*9점/u);
    expect(samples[1]).toContain('A 전 애인에게');
    expect(samples[1]).toContain('B 내가 보낸');
    for (const sample of samples) {
      expect(sample).toContain('class="sample-prompt"');
      expect(sample.match(/class="sample-row"/gu)).toHaveLength(2);
      expect(sample.match(/class="sample-line"/gu)).toHaveLength(2);
    }
    expect(html).not.toMatch(/#landing \.sample-(?:prompt|row:not\(:first-child\))[^{]*\{display:none/u);
  });

  it("uses authoritative timings and answer limits in all eight three-step rules", async () => {
    const all = await rules();
    expect(Object.keys(all).sort()).toEqual(["ACT", "BAL", "COOK", "FIND", "NAM", "OBJ", "PIC", "WHO"]);
    const markup = (await page()).split('<script>')[0]!;
    expect([...markup.matchAll(/data-rule-game="([A-Z]+)"/gu)].map((match) => match[1])).toEqual(Object.keys(all));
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
    expect(JSON.stringify(all)).not.toMatch(/5·3·2점|1점이에요|0점이에요/);
    expect(all.BAL!.steps[2]).toContain('동점은 공동 순위');
    expect(all.COOK!.steps[1]).toContain(`${timing.PROTOTYPE_COOK_ANSWER_DURATION_MS / 1000}초`);
    expect(all.NAM!.steps[1]).toContain(`${timing.PROTOTYPE_NAM_ANSWER_DURATION_MS / 1000}초`);
    expect(all.NAM!.steps[1]).toContain(`${timing.PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}자`);
    expect(all.PIC!.steps[1]).toContain(`${timing.PROTOTYPE_PIC_ANSWER_DURATION_MS / 1000}초`);
    expect(all.PIC!.steps[1]).toContain(`${timing.PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES}자`);
    expect(all.OBJ!.steps[1]).toContain(`${timing.PROTOTYPE_OBJ_CAPTURE_DURATION_MS / 1000}초`);
    expect(all.OBJ!.steps[2]).toContain('겹친 사람 모두 탈락');
    expect(all.OBJ!.steps.join(' ').match(/머그컵과 텀블러도 둘 다 컵이라 겹쳐요\./gu)).toHaveLength(1);
    expect(all.WHO!.steps[0]).toContain(`${timing.GUESS_ANSWER_MS / 1000}초`);
    expect(all.WHO!.steps[1]).toContain(`${timing.WHO_VOTE_MS / 1000}초`);
    expect(all.FIND!.steps[0]).toContain(`${timing.GUESS_ANSWER_MS / 1000}초`);
    expect(all.FIND!.steps[1]).toContain(`${timing.FIND_VOTE_MS / 1000}초`);
    expect(all.FIND!.steps[2]).toContain("받은 표마다 1점");
    expect(JSON.stringify(all.COOK)).not.toMatch(/ABSURD|FORCED|무조건|억까|억빠|60%|20%/);
  });
});
