import { env, exports } from "cloudflare:workers";
import { reset, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prototypeRoomHandle } from "../src/prototype/orchestrator";
import { pickFindTitleDirection, prepareGuessWithGemini } from "../src/prototype/gemini-judge";
import { PROTOTYPE_PIC_CARDS } from "../src/prototype/naming-cards";
import { guessView, type GuessRound } from "../src/prototype/guess-game";
import type { PrototypeSnapshot } from "../src/prototype/contracts";

interface Player { participantId: string; roomCode: string; token: string; }
const identity = (displayName: string) => ({
  displayName, installId: crypto.randomUUID(), ageConfirmed: true, aiConsentAccepted: true,
});
async function api(path: string, body?: unknown, token?: string, error?: string) {
  const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const result = await response.json() as any;
  if (error) {
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(result.error).toBe(error);
  } else expect(response.status, JSON.stringify(result)).toBeLessThan(400);
  return result;
}
const create = (): Promise<Player> => api("", identity("만두대장"));
const join = (host: Player, name: string): Promise<Player> => api(`/${host.roomCode}/join`, identity(name));
const snapshot = (p: Player): Promise<PrototypeSnapshot> => api(`/${p.roomCode}/snapshot`, undefined, p.token);
const action = (p: Player, name: string, body: unknown, error?: string): Promise<PrototypeSnapshot> =>
  api(`/${p.roomCode}/${name}`, body, p.token, error);
const room = (p: Player) => prototypeRoomHandle(env as Env, p.roomCode);
const titles = ["오늘 맞지?", "택시 내렸어", "도착지 바꿀까"];
async function cast(p: Player, s: PrototypeSnapshot, optionId: string, error?: string) {
  return action(p, "vote", { turn: s.guess!.turn, roundId: s.roundId, optionId }, error);
}
async function links(voter: Player, players: Player[], miss = false) {
  const answers = (await snapshot(voter)).guess!.answers!;
  const ids = answers.map(a => players[titles.indexOf(a.text)]!.participantId);
  if (miss) ids.push(ids.shift()!);
  return Object.fromEntries(answers.map((a, i) => [a.id, ids[i]!]));
}
function match(p: Player, s: PrototypeSnapshot, matches: Record<string, string>, error?: string) {
  return action(p, "vote", { roundId: s.roundId, turn: s.guess!.turn, matches }, error);
}
async function advance(host: Player) {
  await runInDurableObject(room(host), async (_instance, state) => {
    const deadline = Date.now() - 1;
    state.storage.sql.exec("UPDATE prototype_game SET deadline_ms = ?", deadline);
    state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", deadline);
    await state.storage.setAlarm(Date.now() + 10000);
  });
  await runDurableObjectAlarm(room(host));
  return snapshot(host);
}
async function ready(players: Player[], expected = "VOTING") {
  for (const [index, p] of players.entries()) await action(p, "answer", { answer: titles[index] });
  await vi.waitFor(async () => expect((await snapshot(players[0]!)).state).toBe(expected), {timeout: 3000, interval: 25});
  return snapshot(players[0]!);
}
async function mockProvider(host: Player, title: string, unsafe = false) {
  await runInDurableObject(room(host), async instance => {
    const target = instance as unknown as { env: Env };
    target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-provider" };
  });
  const provider = vi.fn(async (_url: string, init: RequestInit) => {
    const data = JSON.parse(JSON.parse(String(init.body)).contents[0].parts[0].text);
    const lines = data.answers.map((_: string, i: number) => ({
      inappropriate: unsafe && i === 0, ...(title ? { feedback: "" } : {}),
    }));
    return Response.json({ candidates: [{finishReason: "STOP", content: {parts: [{text: JSON.stringify({lines, title})}]}}] });
  });
  vi.stubGlobal("fetch", provider);
  return provider;
}
const group = async (): Promise<[Player, Player, Player]> => {
  const host = await create();
  return [host, await join(host, "둥근달"), await join(host, "초승달")];
};

describe("anonymous guess games", () => {
  afterEach(async () => { vi.unstubAllGlobals(); await reset(); });

  it("draws from five distinct FIND directions and keeps one direction through a Gemini retry", async () => {
    const directions = Array.from({ length: 5 }, (_, i) => pickFindTitleDirection(() => i));
    expect(new Set(directions).size).toBe(5);
    expect(pickFindTitleDirection(() => 5)).toBe(directions[0]);

    const requests: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      requests.push(String(init.body));
      if (requests.length === 1) return new Response(null, { status: 503 });
      const lines = titles.map(() => ({ inappropriate: false, feedback: "" }));
      const text = JSON.stringify({ lines, title: "마이크 둘 다 퇴근함" });
      return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });
    });
    await prepareGuessWithGemini({
      gameId: "FIND", apiKey: "test-only", prompt: "소파에 마이크 두 개가 놓여 있다.", answers: titles,
      deadlineMs: Date.now() + 10_000, beforeHedge: async () => true,
    });
    expect(requests).toHaveLength(2);
    expect(requests[1]).toBe(requests[0]);
    const instruction = JSON.parse(requests[0]!).systemInstruction.parts[0].text;
    expect(directions.filter(direction => instruction.includes(direction))).toHaveLength(1);
  });

  it("shows missed authors in player order only at the end, without publishing picks", () => {
    const players = ["종한","민수","지우","가은","서연","바다","윤호","나리"]
      .map((text,i) => ({ id: "p"+i, text }));
    const game: GuessRound = {
      gameId:"WHO", players, votes:[{}],
      entries: players.map(({id,text}) => ({
        id:"e"+id, participantId:id, displayName:text, answer:"같은 답", feedback:"",
      })).reverse(),
      matches: { p0: { ep1:"p2", ep2:"p1", ep3:"p5", ep4:"p3", ep5:"p4", ep6:"p6", ep7:"p7" } },
    };
    const voter = (state: string) => guessView(game, "p1", state).results.find(row => row.participantId === "p0");
    expect(voter("VOTING")).toBeUndefined();
    expect(voter("PLAYING")).toBeUndefined();
    game.revealGroup = 1;
    for (const state of ["PLAYING", "RESULTS"]) {
      expect(voter(state)).toEqual({
        participantId:"p0", displayName:"종한", answer:"같은 답", feedback:"",
        stars:2, submitted:true, votes:0, correct:false,
        ...(state === "RESULTS" ? { missedAuthors:["민수","지우","가은","서연","바다"] } : {}),
      });
      const visible = guessView(game, "p0", state);
      expect(visible.myMatches).toBeUndefined();
      expect(visible.results.filter(row => !row.submitted).every(row => !row.missedAuthors)).toBe(true);
      expect(JSON.stringify(visible)).not.toMatch(/mistakenBy|mixups|ep[1-7]/u);
    }
  });

  it("WHO accepts one complete private matching and reveals ties together in ascending order", async () => {
    const players = await group();
    const [host, a, b] = players;
    const provider = await mockProvider(host, "");
    const started = await action(host, "start", { gameId: "WHO" });
    expect(started).toMatchObject({ state: "ANSWERING", minimumValidAnswers: 3 });
    const late = await join(host, "구경꾼");
    expect((await snapshot(late)).meRoundEligible).toBe(false);
    await action(late, "answer", {answer: "몰래"}, "NOT_VISIBLE");
    await action(host, "answer", {answer: "가".repeat(41)}, "INVALID_ANSWER");
    await action(host, "answer", {answer: "씨1발 이건 B지"}, "INVALID_ANSWER");
    const first = await ready(players);
    const request = JSON.parse(String(provider.mock.calls[0]![1].body));
    expect(request.systemInstruction.parts[0].text).toContain("Moderation only");
    expect(request.generationConfig.responseJsonSchema.properties.lines.items.required).toEqual(["inappropriate"]);
    const g = first.guess!;
    expect(g).toMatchObject({ canVote: true, matchCount: 0, feedback: null, authorId: null, results: [] });
    expect(g.answers?.map(x => x.text).sort()).toEqual(titles.slice(1).sort());
    expect(g.answers?.every(x => Object.keys(x).sort().join(",") === "id,text")).toBe(true);
    expect(g.options.map(x => x.id)).toEqual([a.participantId, b.participantId]);
    expect((await snapshot(late)).guess).toMatchObject({ canVote: false, answers: [], options: [] });
    const hostPicks = await links(host, players);
    const [x,y] = Object.keys(hostPicks);
    await match(late, first, hostPicks, "INVALID_VOTE");
    await cast(host, first, a.participantId, "INVALID_VOTE");
    await match(host, first, { [x!]: a.participantId }, "INVALID_VOTE");
    await match(host, first, { ...hostPicks, [x!]: host.participantId }, "INVALID_VOTE");
    await match(host, first, { ...hostPicks, [x!]: hostPicks[y!]! }, "INVALID_VOTE");
    await match(host, first, { unknown: a.participantId, [y!]: b.participantId }, "INVALID_VOTE");
    await action(host, "vote", { roundId: first.roundId, turn: 2, matches: hostPicks }, "STALE_TURN");
    await action(host, "vote", { roundId: first.roundId, turn: 1, matches: [] }, "INVALID_REQUEST");
    await action(host, "vote", { roundId: first.roundId, turn: 1, matches: hostPicks, optionId: "x" }, "INVALID_REQUEST");
    await match(host, first, hostPicks);
    expect((await snapshot(host)).guess).toMatchObject({ myMatches: hostPicks, canVote: false, matchCount: 1 });
    await match(host, first, hostPicks, "ALREADY_SUBMITTED");
    const next = (await snapshot(a)).guess!;
    expect(next.myMatches).toBeUndefined();
    expect(next.results).toEqual([]);
    expect(next.matchCount).toBe(1);
    await match(a, first, await links(a, players, true));
    const reveal = await match(b, first, await links(b, players, true));
    expect(reveal.state).toBe("PLAYING");
    expect(reveal.guess).toMatchObject({ turn: 1, turnCount: 2, answers: [], options: [], canVote: false });
    expect(reveal.guess?.results.map(r => r.stars)).toEqual([0,0]);
    expect(reveal.guess?.results.every(r => !r.feedback)).toBe(true);
    expect(JSON.stringify(reveal.guess)).not.toContain(titles[0]);
    expect(reveal.participants.every(p => p.totalStars === 0)).toBe(true);
    await match(b, first, hostPicks, "INVALID_STATE");
    const last = await advance(host);
    expect(last.guess!.results).toHaveLength(1);
    expect(last.guess!.results[0]).toMatchObject({
      participantId: host.participantId, stars: 2, answer: titles[0], feedback: "", votes: 0, submitted: true,
    });
    expect(last.participants.every(p => p.totalStars === 0)).toBe(true);
    const final = await advance(host);
    expect(final).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    expect(final.guess?.results.map(row => row.stars)).toEqual([2,0,0]);
    expect(final.guess?.results[0]?.missedAuthors).toEqual([]);
    expect((await snapshot(host)).participants.map(p => p.totalStars)).toEqual([2,0,0,0]);
    expect((await action(host, "start", {gameId:"WHO"})).guess).toBeUndefined();
    await match(host, first, hostPicks, "INVALID_STATE");
  });

  it("WHO finishes an all-tied group in one reveal and rejects ballots from a previous round", async () => {
    const players = await group();
    const [host] = players;
    await action(host, "start", {gameId:"WHO"});
    const first = await ready(players);
    const old = await links(host, players);
    for (const p of players) await match(p, first, await links(p, players));
    expect((await snapshot(host)).guess?.results.map(r => r.stars)).toEqual([2,2,2]);
    const final = await advance(host);
    expect(final.state).toBe("RESULTS");
    expect(final.participants.map(p => p.totalStars)).toEqual([2,2,2]);
    await action(host, "start", {gameId:"WHO"});
    const again = await ready(players);
    await match(host, first, old, "INVALID_STATE");
    await match(host, again, old, "INVALID_VOTE");
    expect((await advance(host)).roundOutcome).toBe("VOID_MIN_VOTES");
    expect((await snapshot(host)).participants.map(p => p.totalStars)).toEqual([2,2,2]);
  });

  it("FIND keeps authors hidden and credits each fooled voter plus a correct AI pick", async () => {
    const players = await group();
    const [host,a,b] = players;
    const title = "떡볶이를 기다리는 중";
    const provider = await mockProvider(host, title);
    const started = await action(host, "start", {gameId: "FIND"});
    expect(started.pictureUrl).toBeTruthy();
    const view = await ready(players);
    expect(provider).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(provider.mock.calls[0]![1].body));
    const request = JSON.parse(body.contents[0].parts[0].text);
    expect(request).toEqual({prompt: PROTOTYPE_PIC_CARDS.find(c => c.imageUrl === started.pictureUrl)?.sceneDescription, answers:titles});
    const direction = body.systemInstruction.parts[0].text.match(/이번 판 시점: (.+)/u)?.[1];
    expect(direction).toBeTruthy();
    expect(JSON.stringify(view)).not.toContain(direction);
    const g = view.guess!;
    const report = () => room(host).collectPrototypeReportEvidence({
      participantId: host.participantId, targetParticipantId: a.participantId,
    });
    expect(await report()).toMatchObject({status:"OK", contentText:null, feedbackText:null});
    expect(g.options).toHaveLength(4);
    expect(g.options.every(o => o.votes === null)).toBe(true);
    expect(g.results).toEqual([]);
    expect(g.options.filter(o => o.mine).map(o => o.text)).toEqual([titles[0]]);
    const ai = g.options.find(o => o.text === title)!;
    const mine = g.options.find(o => o.mine)!;
    expect(Object.keys(ai).sort()).toEqual(["id","mine","text","votes"]);
    await cast(host, view, mine.id, "INVALID_VOTE");
    await cast(a, view, mine.id);
    await cast(b, view, mine.id);
    const final = await cast(host, view, ai.id);
    expect(final.state).toBe("RESULTS");
    expect(final.guess?.results[0]).toMatchObject({ participantId:null, answer:title, votes:1, stars:0 });
    expect(final.guess?.results[1]).toMatchObject({ participantId:host.participantId, stars:3, votes:2, correct:true });
    expect(final.participants.map(p => p.totalStars)).toEqual([3,0,0]);
    expect(await report()).toMatchObject({status:"OK", contentText:titles[1], feedbackText:null});
    await action(host, "lobby", {});
    expect((await snapshot(host)).guess).toBeUndefined();
  });

  it("FIND credits multiple votes even on a miss and carries the total into a rematch", async () => {
    const players = await group();
    const [host, a, b] = players;
    await action(host, "start", { gameId: "FIND" });
    const view = await ready(players);
    const mine = view.guess!.options.find(o => o.mine)!;
    const other = view.guess!.options.find(o => o.text === titles[1])!;
    await cast(a, view, mine.id);
    await cast(a, view, mine.id, "ALREADY_SUBMITTED");
    await cast(b, view, mine.id);
    const first = await cast(host, view, other.id);
    expect(first.guess?.results.slice(1)).toMatchObject([
      { participantId:host.participantId, votes:2, correct:false, stars:2 },
      { participantId:a.participantId, votes:1, correct:false, stars:1 },
      { participantId:b.participantId, votes:0, correct:false, stars:0 },
    ]);
    await action(host, "start", { gameId: "FIND" });
    const next = await ready(players);
    const ai = next.guess!.options.find(o => !titles.includes(o.text))!;
    for (const player of players) await cast(player, next, ai.id);
    const final = await snapshot(host);
    expect(final.guess?.results.map(row => row.stars)).toEqual([0,1,1,1]);
    expect(final.participants.map(p => p.totalStars)).toEqual([3,2,1]);
  });

  it("voids an indistinguishable generated title without exposing or awarding it", async () => {
    const players = await group();
    await mockProvider(players[0], titles[1]!);
    await action(players[0], "start", {gameId:"FIND"});
    const final = await ready(players, "RESULTS");
    expect(final.roundOutcome).toBe("VOID_TEXT_AI_FAILURE");
    expect(final.guess).toBeUndefined();
    expect(final.participants.every(p => p.totalStars === 0)).toBe(true);
  });

  it("never displays moderated answers, even when they leave too few players", async () => {
    const players = await group();
    const provider = await mockProvider(players[0], "", true);
    await action(players[0], "start", {gameId:"WHO"});
    const final = await ready(players, "RESULTS");
    expect(final.roundOutcome).toBe("VOID_MIN_VOTES");
    expect(String(provider.mock.calls[0]![1].body)).not.toContain("이번 판 시점");
    expect(final.guess).toBeUndefined();
    expect(JSON.stringify(final)).not.toContain(titles[0]);
  });

  it("revokes votes when a player leaves and clears the private ballot", async () => {
    const players = await group();
    const [host,guest] = players;
    await action(host, "start", { gameId:"WHO" });
    const voted = await ready(players);
    await match(host, voted, await links(host, players));
    await action(guest, "leave", {});
    const ended = await snapshot(host);
    expect(ended).toMatchObject({state:"RESULTS", roundOutcome:"VOID_MIN_VOTES"});
    expect(ended.guess).toBeUndefined();
    expect(ended.participants.every(p => p.totalStars === 0)).toBe(true);
    await cast(host, voted, guest.participantId, "INVALID_STATE");
    await runInDurableObject(room(host), async (_instance, state) => {
      expect(state.storage.sql.exec("SELECT * FROM prototype_guess_round").toArray()).toEqual([]);
    });
  });

  it("WHO times out with only confirmed ballots and distinguishes missing votes from misses", async () => {
    const players = await group();
    const [host] = players;
    await action(host, "start", {gameId:"WHO"});
    const first = await ready(players);
    await match(host, first, await links(host, players));
    const missing = await advance(host);
    expect(missing.guess?.results.map(r => r.submitted)).toEqual([false,false]);
    const winner = await advance(host);
    expect(winner.guess?.results[0]).toMatchObject({stars:2, submitted:true});
    const final = await advance(host);
    expect(final.roundOutcome).toBe("SCORED");
    expect(final.participants.map(p => p.totalStars)).toEqual([2,0,0]);
  });

  it("enforces minimums, times out without votes and accepts a fresh round", async () => {
    const host = await create();
    await action(host, "start", {gameId:"FIND"}, "MIN_PLAYERS");
    const guest = await join(host, "막내");
    await action(host, "start", {gameId:"WHO"}, "MIN_PLAYERS");
    await action(host, "start", {gameId:"FIND"});
    await action(host, "answer", {answer:"지각"});
    expect((await advance(host)).roundOutcome).toBe("VOID_MIN_VOTES");
    await action(host, "start", {gameId:"FIND"});
    await ready([host,guest]);
    expect((await advance(host)).roundOutcome).toBe("VOID_MIN_VOTES");
    expect((await action(host, "start", {gameId:"NAM"})).state).toBe("ANSWERING");
  });
});
