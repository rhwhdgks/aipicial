import { describe, expect, it, vi } from "vitest";
import { guessView, type GuessRound } from "../src/prototype/guess-game";
import { guessScript } from "../src/prototype/web/client/guess";
import { resultsAndRevealScript } from "../src/prototype/web/client/results-and-reveal";
import { rulesSheetScript } from "../src/prototype/web/client/rules-sheet";
import { pageData } from "../src/prototype/web/page-data";

const players = [
  { id: "a", text: "민수" },
  { id: "b", text: "가은" },
  { id: "c", text: "키위" },
];
const round: GuessRound = {
  gameId: "WHO", players, votes: [{}],
  entries: players.map(({ id, text }) => ({
    id: "entry-" + id, participantId: id, displayName: text, answer: "<b>반가워</b>" + id, feedback: "<한마디>" + id
  })),
};
const find: GuessRound = {
  ...round, gameId: "FIND",
  entries: [...round.entries, { id: "entry-d", participantId: null, displayName: "Gemini", answer: "비 오는 날", feedback: "" }],
};

function view(game: GuessRound, viewer: string, state: string) {
  return {
    gameId: game.gameId, state, prompt: "나를 맞혀봐", roundId: "round", roundNumber: 3,
    roundOutcome: "SCORED", pictureUrl: "/dev/assets/naming/PIC02.webp",
    participants: players.map(p => ({ participantId: p.id, connected: true, left: false })),
    meParticipantId: viewer, guess: guessView(game, viewer, state), deadlineMs: 2000,
    results: [],
  };
}
type State = ReturnType<typeof view>;
type Ui = {
  guessAnswerPrompt(s: State): string;
  guessVotePanel(s: State): string;
  guessResults(s: State): string;
  canReplayGuess(s: State): boolean;
  guessDuration(s: State): number;
  bindGuessVote(): void;
  setWhoPair(draft: {picks: number[]; active: number}, index: number, person: number): void;
};
const data = pageData();
const helpers = rulesSheetScript(data).split("    function showGameRules")[0];
const buildUI = new Function("app", "document", "serverNow", "action",
  helpers + resultsAndRevealScript(data) + guessScript +
  "return { guessAnswerPrompt, guessVotePanel, guessResults, canReplayGuess, guessDuration, bindGuessVote, setWhoPair }"
) as (app: { snapshot?: State }, document?: unknown, now?: () => number, action?: unknown) => Ui;

describe("anonymous voting client", () => {
  const client = buildUI({});

  it("matches in one board and shows only mistakes and counts at reveal, without rankings", () => {
    const game: GuessRound = { ...round, matches: {} };
    const ballot = view(game, "a", "VOTING");
    const html = client.guessVotePanel(ballot);
    expect(html.match(/class="who-answer"/gu)).toHaveLength(2);
    expect(html).toContain("&lt;b&gt;반가워&lt;/b&gt;b");
    expect(html).not.toMatch(/민수|한마디|정답|data-pid|data-guess-vote|<b>반가워/u);
    expect(html).toContain('id="whoSubmit" disabled');
    expect(client.guessVotePanel(view(game, "d", "VOTING"))).not.toContain('id="whoSubmit"');
    game.matches!.a = { "entry-b":"b", "entry-c":"c" };
    expect(client.guessVotePanel(view(game, "a", "VOTING"))).toContain("선택 완료");
    game.matches!.b = { "entry-a":"c", "entry-c":"a" };
    game.matches!.c = { "entry-a":"b", "entry-b":"a" };
    const first = client.guessVotePanel(view(game, "a", "PLAYING"));
    expect(first.match(/0개 맞힘/gu)).toHaveLength(2);
    expect(first).not.toContain("2개 맞힘");
    const results = client.guessResults(view(game, "a", "RESULTS"));
    expect(results.indexOf("0개 맞힘")).toBeLessThan(results.indexOf("2개 맞힘"));
    expect(results).toContain("의 선택은");
    expect(results).not.toMatch(/[0-9]위<|한마디|<b>반가워|AI/u);
    expect(results.match(/data-pid=/gu)).toHaveLength(3);
    expect(client.guessDuration(ballot)).toBe(45_000);
  });

  it("auto-connects only the last pair and swaps previously linked names", () => {
    const draft = { picks: [-1,-1,-1], active: 0 };
    client.setWhoPair(draft,0,2);
    expect(draft).toEqual({ picks: [2,-1,-1], active: 1 });
    client.setWhoPair(draft,1,2);
    expect(draft.picks).toEqual([-1,2,-1]);
    client.setWhoPair(draft,2,0);
    expect(draft).toEqual({ picks: [1,2,0], active: -1 });
    client.setWhoPair(draft,1,1);
    expect(draft.picks).toEqual([2,1,0]);
    const pair = {picks:[-1,-1],active:0};
    client.setWhoPair(pair,0,1);
    expect(pair.picks).toEqual([1,0]);
  });

  it("keeps legacy WHO authors and feedback hidden until the timed reveal", () => {
    const s = view(round, "b", "VOTING");
    const html = client.guessVotePanel(s);
    expect(html).toContain("이거 누가 씀?");
    expect(html).toContain("&lt;b&gt;반가워&lt;/b&gt;");
    expect(html).not.toMatch(/data-pid|한마디|정답|작성자는|<b>반가워/u);
    expect(html.match(/data-guess-vote=/gu)).toHaveLength(2);
    expect(html).not.toContain('data-guess-vote="b"');
    const own = client.guessVotePanel(view(round, "a", "VOTING"));
    expect(own).toContain("내가 쓴 답이에요");
    expect(own).not.toContain("data-guess-vote");
    expect(client.guessVotePanel(view(round, "spectator", "VOTING"))).not.toContain("data-guess-vote");
    const voted = { ...round, votes: [{ b: "a", c: "a" }] };
    expect(client.guessVotePanel(view(voted, "b", "VOTING"))).not.toContain("data-guess-vote");
    const reveal = client.guessVotePanel(view(voted, "b", "PLAYING"));
    expect(reveal).toContain("작성자는 민수!");
    expect(reveal).toContain("정답! +1점");
    expect(reveal).toContain("2표");
    expect(reveal).toContain("&lt;한마디&gt;a");
    expect(reveal).not.toContain("data-guess-vote");
    expect(client.guessDuration(s)).toBe(12_000);
    expect(client.guessDuration(view(round,"b","PLAYING"))).toBe(5_000);
  });

  it("uses the same FIND image, prevents self-voting and splits the final two scoring reasons", () => {
    const s = view(find, "b", "VOTING");
    const votes = client.guessVotePanel(s);
    const prompt = client.guessAnswerPrompt(view(find, "b", "ANSWERING"));
    expect(prompt).toContain(s.pictureUrl);
    expect(prompt).toContain("한 명 속일 때마다 1점");
    expect(votes).toContain(s.pictureUrl);
    expect(votes).toContain("내 제목");
    expect(votes).not.toMatch(/Gemini|민수|가은|키위|data-pid|data-guess-vote="entry-b"/u);
    expect(votes.match(/data-guess-vote=/gu)).toHaveLength(3);
    expect(client.guessDuration(s)).toBe(20_000);
    const result = view({ ...find, votes: [{ a:"entry-b", b:"entry-d", c:"entry-b" }] }, "b", "RESULTS");
    const html = client.guessResults(result);
    expect(html).toContain("AI가 쓴 제목 · 1표");
    expect(html).toContain("AI 정답 +1 · 2명 속임 +2");
    expect(html).toContain("AI 못 맞힘 · 속인 사람 없음");
    expect(html).toContain("3점");
    expect(html.match(/>2위</gu)).toHaveLength(2);
    expect(html.match(/data-pid=/gu)).toHaveLength(3);
    expect(html).not.toMatch(/data-pid="null"|<한마디>/u);
    expect(client.guessResults({ ...result, roundOutcome: "VOID_MIN_VOTES" })).not.toContain("data-pid");
    expect(client.guessResults({ ...result, roundOutcome: "VOID_TEXT_AI_FAILURE" })).toContain("AI가 답을 준비하지 못했어요");
  });

  it("locks a pending vote to the snapshot and sends only its opaque option, turn and round", async () => {
    const app = { snapshot: view(find, "b", "VOTING") };
    const button = { onclick: async () => {}, getAttribute: () => "entry-c", disabled: false };
    const action = vi.fn(async () => {app.snapshot = { ...app.snapshot, guess: { ...app.snapshot.guess, canVote: false } }});
    const ui = buildUI(app, { querySelectorAll: () => [button] }, () => 1000, action);
    ui.bindGuessVote();
    await Promise.all([button.onclick(), button.onclick()]);
    expect(action).toHaveBeenCalledOnce();
    expect(action).toHaveBeenCalledWith("vote", { roundId:"round", turn:1, optionId:"entry-c" }, null, "");
    expect(button.disabled).toBe(true);
  });

  it("uses connected players for rematches", () => {
    const who = view({ ...round, votes: [{ b:"a", c:"a" }, { a:"b" }, { a:"c" }] }, "b", "RESULTS");
    const results = client.guessResults(who);
    expect(results).toContain("정답 2회 · 이 답을 맞힌 사람 2명");
    expect(results.match(/>2위</gu)).toHaveLength(2);
    expect(client.canReplayGuess(who)).toBe(true);
    who.participants[2]!.connected = false;
    expect(client.canReplayGuess(who)).toBe(false);
    expect(client.canReplayGuess({ ...who, gameId:"FIND" })).toBe(true);
    who.participants[0]!.left = true;
    expect(client.canReplayGuess({ ...who, gameId:"FIND" })).toBe(false);
  });
});
