import { env, exports } from "cloudflare:workers";
import { reset, runInDurableObject, runDurableObjectAlarm } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { judgeSalWithGemini, PROTOTYPE_GEMINI_MODEL } from "../src/prototype/gemini-judge";
import { prototypeRoomHandle } from "../src/prototype/orchestrator";
import { PROTOTYPE_PIC_CARDS } from "../src/prototype/naming-cards";
import { initializeRoomSchema } from "../src/room/schema";
import { handlePrototypeRequest } from "../src/prototype/router";

async function api(path: string, body?: unknown, token?: string) {
  const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms${path}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body ?? {}),
  });
  expect(response.status).toBeLessThan(400);
  return await response.json() as any;
}
const identity = (displayName: string) => ({ displayName, installId: crypto.randomUUID(), ageConfirmed: true, aiConsentAccepted: true });
const action = (player: any, name: string, body?: unknown) => api(`/${player.roomCode}/${name}`, body, player.token);
async function results(player: any) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms/${player.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${player.token}` },
    });
    const snapshot = await response.json() as any;
    if (snapshot.state === "RESULTS") {
      await runInDurableObject(prototypeRoomHandle(env as Env, player.roomCode), async (_instance, state) => {
        state.storage.sql.exec("UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1", Date.now() - 100_000);
      });
      const revealed = await exports.default.fetch(`https://prototype.test/dev/api/rooms/${player.roomCode}/snapshot`, {
        headers: { Authorization: `Bearer ${player.token}` },
      });
      return await revealed.json() as any;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("Naming autojudge did not finish");
}

describe("absurd naming contest", () => {
  afterEach(async () => { vi.unstubAllGlobals(); await reset(); });

  it.each([{ gameId: "NAM", limit: 12 }, { gameId: "PIC", limit: 40 }])(
    "$gameId accepts $limit graphemes and rejects one more",
    async ({ gameId, limit }) => {
      const host = await api("", identity("글자검수"));
      const started = await action(host, "start", { gameId });
      const surname = gameId === "NAM" ? started.prompt.match(/‘([^’]+)’/u)![1] : "";
      const answer = surname + "가".repeat(limit - [...surname].length);
      const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms/${host.roomCode}/answer`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${host.token}` },
        body: JSON.stringify({ answer: answer + "나" }),
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "INVALID_ANSWER" });
      await action(host, "answer", { answer: answer.normalize("NFD") });
      await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
        expect(state.storage.sql.exec<{ answer_text: string }>("SELECT answer_text FROM prototype_answers WHERE participant_id = ?", host.participantId)
          .toArray()[0]?.answer_text).toBe(answer);
      });
    },
  );

  it.each([
    { gameId: "NAM", duration: 30_000 },
    { gameId: "PIC", duration: 40_000 },
    { gameId: "COOK", duration: 20_000 },
  ])("gives $gameId its own $duration ms input deadline", async ({ gameId, duration }) => {
    const host = await api("", identity("시간검수"));
    await action(host, "start", { gameId });
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
      const game = state.storage.sql.exec<{ started_at_ms: number; deadline_ms: number }>(
        "SELECT started_at_ms, deadline_ms FROM prototype_game WHERE singleton_id = 1",
      ).toArray()[0]!;
      expect(game.deadline_ms - game.started_at_ms).toBe(duration);
    });
  });

  it("serves a nonempty WebP through the development asset route and gates it in production", async () => {
    const request = new Request("https://prototype.test/dev/assets/naming/PIC02.webp");
    const response = await exports.default.fetch(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("image/webp");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(100);
    expect(await handlePrototypeRequest(request, { ...env, ENVIRONMENT_MODE: "disabled" } as Env)).toBeNull();
  });

  it("does not send answers or commit scores when a pending quota returns after room closure", async () => {
    const host = await api("", identity("늦은한도"));
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let release!: (value: boolean) => void;
    let entered = false;
    const quota = new Promise<boolean>((resolve) => { release = resolve; });
    await runInDurableObject(room, async (instance) => {
      const target = instance as unknown as { env: Env; reservePrototypeAiCalls: () => Promise<boolean> };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key" };
      target.reservePrototypeAiCalls = async () => { entered = true; return quota; };
    });
    const provider = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", provider);
    try {
      await action(host, "start", { gameId: "PIC" });
      await action(host, "answer", { answer: "나만 퇴근 못했네" });
      for (let attempt = 0; !entered && attempt < 30; attempt++) await new Promise((resolve) => setTimeout(resolve, 10));
      expect(entered).toBe(true);
      await runInDurableObject(room, async (instance, state) => {
        state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'ROOM_MAX_AGE'", Date.now() - 1);
        const target = instance as unknown as { advanceOverdueWithinTransaction: (now: number) => void };
        state.storage.transactionSync(() => target.advanceOverdueWithinTransaction(Date.now()));
      });
      release(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(provider).not.toHaveBeenCalled();
      await runInDurableObject(room, async (_instance, state) => {
        expect(state.storage.sql.exec("SELECT * FROM prototype_results").toArray()).toHaveLength(0);
        expect(state.storage.sql.exec("SELECT * FROM prototype_scores").toArray()).toHaveLength(0);
      });
    } finally { release(false); }
  });

  it("ranks a full twelve-player picture round and replays surname mode", async () => {
    const host = await api("", identity("참가자0"));
    const players = [host];
    for (let index = 1; index < 12; index++) players.push(await api(`/${host.roomCode}/join`, identity(`참가자${index}`)));
    await action(host, "start", { gameId: "PIC" });
    for (let index = 0; index < players.length; index++) await action(players[index], "answer", { answer: `남극 ${index}팀은 회식 중` });
    const first = await results(host);
    expect(first.results).toHaveLength(12);
    expect(new Set(first.results.map((row: any) => row.participantId)).size).toBe(12);
    expect(first.results.every((row: any) => row.gameId === "PIC" && row.competitionRank >= 1 && row.stars >= 1)).toBe(true);
    await action(host, "lobby");
    const second = await action(host, "start", { gameId: "NAM" });
    expect(second).toMatchObject({ state: "ANSWERING", gameId: "NAM", pictureUrl: null });
    expect(second.roundId).not.toBe(first.roundId);
  });

  it.each(["hedged", "quota-denied", "lease-changed"])("PIC guards and accounts for the second request: %s", async (scenario) => {
    const host = await api("", identity("재호출검수"));
    await action(host, "start", { gameId: "PIC" });
    let calls = 0;
    let releaseFirst!: () => void;
    const response = () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ scores: [{
      participantId: host.participantId, goalFlip: 30, wit: 25, surpriseFit: 15, concise: 5, feedback: "예상 밖의 퇴근이에요.",
    }] }) }] } }] });
    vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
      calls += 1;
      if (calls === 2) return response();
      return new Promise<Response>((resolve, reject) => {
        releaseFirst = () => resolve(response());
        init.signal?.addEventListener("abort", () => reject(new Error("cancelled")), { once: true });
      });
    });
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (instance, state) => {
      let reservations = 0;
      const target = instance as unknown as { env: Env; reservePrototypeAiCalls: () => Promise<boolean> };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key" };
      target.reservePrototypeAiCalls = async () => {
        reservations += 1;
        if (reservations === 2 && scenario !== "hedged") {
          if (scenario === "lease-changed") state.storage.sql.exec("UPDATE prototype_game SET deadline_ms = ?", Date.now() - 1);
          releaseFirst();
          return scenario === "lease-changed";
        }
        return true;
      };
      state.storage.sql.exec(`INSERT INTO prototype_answers(round_id, participant_id, answer_text, submitted_at_ms)
        SELECT round_id, ?, '퇴근은 물속으로', ? FROM prototype_game`, host.participantId, Date.now());
      const start = Date.now();
      const pending = instance.judgePrototypeRound({ participantId: host.participantId, serverNowMs: start });
      const lease = state.storage.sql.exec<{ deadline_ms: number }>("SELECT deadline_ms FROM prototype_game").toArray()[0]!;
      expect(lease.deadline_ms - start).toBe(25_000);
      const result = await pending;
      expect(reservations).toBe(2);
      expect(calls).toBe(scenario === "hedged" ? 2 : 1);
      expect(result.status).toBe(scenario === "lease-changed" ? "INVALID_STATE" : "OK");
      expect(state.storage.sql.exec("SELECT * FROM prototype_results").toArray()).toHaveLength(scenario === "lease-changed" ? 0 : 1);
    });
  }, 15_000);

  it("voids an unanswered naming round at its deadline", async () => {
    const host = await api("", identity("무응답"));
    const started = await action(host, "start", { gameId: "NAM" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const result = await room.judgePrototypeRound({ participantId: host.participantId, serverNowMs: started.deadlineMs + 1 });
    expect(result).toMatchObject({ status: "OK", snapshot: { state: "RESULTS", roundOutcome: "VOID_MIN_ARGUMENTS", results: [] } });
  });

  it("migrates existing recent-card history without losing old game cards", async () => {
    const host = await api("", identity("이관"));
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
      const sql = state.storage.sql;
      sql.exec("DROP TABLE prototype_recent_cards");
      sql.exec(`CREATE TABLE prototype_recent_cards(game_id TEXT NOT NULL CHECK(game_id IN ('SAL','ACT','LIAR','BAL','COOK')),
        card_id TEXT NOT NULL, served_round_number INTEGER NOT NULL, PRIMARY KEY(game_id, card_id), UNIQUE(game_id, served_round_number)) STRICT`);
      sql.exec("INSERT INTO prototype_recent_cards VALUES ('SAL', 'SAL01', 1)");
      sql.exec("UPDATE schema_meta SET schema_version = 16");
      initializeRoomSchema(sql);
      sql.exec("INSERT INTO prototype_recent_cards VALUES ('NAM', 'NAM01', 2), ('PIC', 'PIC01', 3)");
      expect(sql.exec("SELECT * FROM prototype_recent_cards").toArray()).toHaveLength(3);
      expect(sql.exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta").toArray()[0]?.schema_version).toBe(19);
    });
  });

  it("records the whole round's scores when RESULTS is reached before the reveal shows any row", async () => {
    const host = await api("", identity("집계0"));
    const players = [host];
    for (let index = 1; index < 3; index++) players.push(await api(`/${host.roomCode}/join`, identity(`집계${index}`)));
    const metrics: AnalyticsEngineDataPoint[] = [];
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (instance) => {
      const target = instance as unknown as { env: Env; writeAnalyticsDataPoint: (point: AnalyticsEngineDataPoint) => void };
      // writePrototypeMetric returns early without a binding, which is how this went unnoticed.
      target.env = { ...target.env, PLAYTEST_METRICS: { writeDataPoint() {} } as unknown as AnalyticsEngineDataset };
      target.writeAnalyticsDataPoint = point => metrics.push(point);
    });
    await action(host, "start", { gameId: "PIC" });
    for (const [index, player] of players.entries()) await action(player, "answer", { answer: `남극 ${index}팀은 회식 중` });
    const revealed = await results(host);
    const completed = metrics.find(point => point.blobs?.[1] === "ROUND_COMPLETED");
    expect(completed).toBeDefined();
    const totals = revealed.results.map((row: any) => row.total as number);
    const [, , , , , average, , minimum, maximum, count] = completed!.doubles!;
    expect(count).toBe(3);
    expect(average).toBeCloseTo(totals.reduce((sum: number, total: number) => sum + total, 0) / totals.length);
    expect(minimum).toBe(Math.min(...totals));
    expect(maximum).toBe(Math.max(...totals));
    expect(average).toBeGreaterThan(0);
    for (const answer of ["남극 0팀은 회식 중", "남극 1팀은 회식 중", "남극 2팀은 회식 중"]) {
      expect(JSON.stringify(completed)).not.toContain(answer);
    }
    for (const player of players) expect(JSON.stringify(completed)).not.toContain(player.participantId);
  });

  it("ends a real-AI naming round without invented scores when provider configuration is missing", async () => {
    const host = await api("", identity("실패"));
    const metrics: AnalyticsEngineDataPoint[] = [];
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (instance) => {
      const target = instance as unknown as { env: Env; writeAnalyticsDataPoint: (point: AnalyticsEngineDataPoint) => void };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: undefined };
      target.writeAnalyticsDataPoint = point => metrics.push(point);
    });
    await action(host, "start", { gameId: "PIC" });
    await action(host, "answer", { answer: "퇴근은 남극으로" });
    expect(await results(host)).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_NAMING_AI_FAILURE", results: [] });
    const failure = metrics.find(point => point.blobs?.[1] === "NAMING_JUDGE_FAILURE");
    expect(failure?.blobs).toEqual(["v1", "NAMING_JUDGE_FAILURE", "PIC", expect.stringMatching(/^PIC\d+$/), "NAMING_CONFIG_MISSING"]);
    expect(failure?.doubles).toEqual([1, 0, 0]);
    expect(JSON.stringify(failure)).not.toContain("퇴근은 남극으로");
    expect(JSON.stringify(failure)).not.toContain(host.participantId);
  });

  it("expires a persisted naming judge lease after worker interruption", async () => {
    const host = await api("", identity("복구"));
    await action(host, "start", { gameId: "NAM" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const deadline = Date.now() - 1;
      state.storage.sql.exec("UPDATE prototype_game SET state = 'JUDGING', deadline_ms = ?", deadline);
      state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", deadline);
      await state.storage.setAlarm(Date.now() + 1000);
    });
    await runDurableObjectAlarm(room);
    expect(await results(host)).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_NAMING_AI_FAILURE", results: [] });
  });

  it("voids the round when its AI quota is zero", async () => {
    const host = await api("", identity("한도"));
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (instance) => {
      const target = instance as unknown as { env: Env };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key", PROTOTYPE_MAX_AI_CALLS_PER_DAY: "0" };
    });
    await action(host, "start", { gameId: "NAM" });
    await action(host, "answer", { answer: "이름이 품절" });
    expect(await results(host)).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_NAMING_AI_FAILURE", results: [] });
  });

  for (const gameId of ["NAM", "PIC"] as const) {
    it(`${gameId} shares the card, admits a late player, hides answers, and scores the correct game`, async () => {
      const host = await api("", identity("방장"));
      const started = await action(host, "start", { gameId });
      expect(started).toMatchObject({ gameId, state: "ANSWERING" });
      if (gameId === "NAM") expect(started.prompt).toContain("성까지 포함한 전체 이름");
      expect(gameId === "PIC" ? PROTOTYPE_PIC_CARDS.some((card) => card.imageUrl === started.pictureUrl) : started.pictureUrl === null).toBe(true);
      const guest = await api(`/${host.roomCode}/join`, identity("손님"));
      expect(guest.snapshot.meRoundEligible).toBe(true);
      expect(guest.snapshot.prompt).toBe(started.prompt);
      expect(guest.snapshot.pictureUrl).toBe(started.pictureUrl);
      const surname = started.prompt.match(/‘([^’]+)’/u)?.[1] ?? "";
      const fullAnswer = gameId === "NAM" ? surname + "음대로" : "월급은 물고기로 주세요";
      const submitted = await action(host, "answer", { answer: fullAnswer });
      expect(JSON.stringify(submitted)).not.toContain(fullAnswer);
      await action(guest, "answer", { answer: "퇴근 도장 대신 물갈퀴" });
      const result = await results(host);
      expect(result.state).toBe("RESULTS");
      expect(result.results).toHaveLength(2);
      for (const row of result.results) {
        expect(row.gameId).toBe(gameId);
        expect(row.stars).toBeGreaterThan(0);
      }
      const hostRow = result.results.find((row: any) => row.participantId === host.participantId);
      expect(hostRow.answer).toBe(fullAnswer);
      await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
        expect(state.storage.sql.exec<{ answer_text: string }>("SELECT answer_text FROM prototype_answers WHERE participant_id = ?", host.participantId)
          .toArray()[0]?.answer_text).toBe(fullAnswer);
      });
      await action(host, "lobby");
      expect((await action(host, "start", { gameId })).prompt).not.toBeNull();
    });

    it(`${gameId} solo practice does not inflate cumulative stars`, async () => {
      const host = await api("", identity("혼자"));
      await action(host, "start", { gameId });
      await action(host, "answer", { answer: "이름만 출근했습니다" });
      const result = await results(host);
      expect(result.results[0]).toMatchObject({ gameId, stars: 0 });
    });

    it(`${gameId} sends the absurdity rubric and returns validated provider scores`, async () => {
      let sent: any;
      const result = await judgeSalWithGemini({
        apiKey: "test-only-provider-key", model: PROTOTYPE_GEMINI_MODEL, gameId,
        prompt: "이름을 붙여 주세요", sceneDescription: gameId === "PIC" ? "펭귄 세 마리가 회의실 책상에 앉아 있다" : undefined,
        candidates: [{ participantId: "p1", answer: "남극 지점 회식 취소" }],
        fetcher: (async (_url: unknown, init: RequestInit) => {
          sent = JSON.parse(String(init.body));
          return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ scores: [{
            participantId: "p1", goalFlip: 35, wit: 28, surpriseFit: 18, concise: 5, feedback: "뜻밖의 회의가 떠올라요.",
          }] }) }] } }] });
        }) as typeof fetch,
      });
      expect(sent.systemInstruction.parts[0].text).toContain("absurd naming contest");
      expect(sent.systemInstruction.parts[0].text).toContain(gameId === "PIC" ? "visual clue" : "surname-plus-name");
      expect(sent.systemInstruction.parts[0].text).toContain("aiming for at most 60 characters including spaces");
      expect(sent.systemInstruction.parts[0].text).toContain("This is a prose target only");
      const instruction = sent.systemInstruction.parts[0].text as string;
      expect(instruction.match(/채점은 이미 끝났다/gu)).toHaveLength(1);
      expect(instruction).toContain("반박하기 힘든 마지막 한마디만 남긴다");
      expect(instruction).toContain("없는 사실이나 결점을 만들지 않는다");
      expect(instruction).toContain("농담의 뒷이야기를 이어 쓰지 않는다");
      expect(instruction).toContain("잘한 답은 인정하고");
      expect(instruction).toContain("겨냥하는 것은 참가자가 아니라 제출물이다");
      expect(instruction).toContain("짧고 태연한 단정형 한국어");
      expect(instruction).toMatch(/never change criterion scores, (?:surname rules|visual grounding) or safety handling/u);
      if (gameId === "NAM") {
        // The winning pattern is a real phrase that starts with the surname, so the rubric must not penalise it.
        expect(instruction).toContain("A real Korean word or phrase that happens to begin with the surname is the normal way to play, not a weakness");
        expect(instruction).toContain("성까지 읽었을 때 생기는 말맛·뜻·엉뚱함");
        expect(instruction).toContain("없는 인물의 사연을 만들지 않는다");
      }
      expect(sent.systemInstruction.parts[0].text).toMatch(/exactly one (?:playful )?Korean feedback sentence/u);
      expect(instruction).not.toContain("short playful remark into that same sentence");
      expect(instruction).not.toContain("제목을 기다렸는데 사물 인식 결과가 왔네요");
      expect(sent.generationConfig.responseJsonSchema.properties.scores.items.properties).toMatchObject({
        goalFlip: { minimum: 0, maximum: 40 }, wit: { minimum: 0, maximum: 35 },
        surpriseFit: { minimum: 0, maximum: 20 }, concise: { minimum: 0, maximum: 5 },
        feedback: { type: "string" },
      });
      expect(sent.generationConfig.responseJsonSchema.properties.scores.items.properties.feedback.maxLength).toBeUndefined();
      const scoreProperties = sent.generationConfig.responseJsonSchema.properties.scores.items.properties;
      expect(Object.keys(scoreProperties)).toEqual([
        "participantId", ...(gameId === "PIC" ? ["meaning"] : []), "goalFlip", "wit", "surpriseFit", "concise", "feedback",
      ]);
      expect(scoreProperties.feedback.description).toContain("예능 심판이 내리는 마지막 한 방");
      expect(scoreProperties.feedback.description).toContain("바로 앞에서 매긴 점수의 핵심 이유");
      expect(scoreProperties.feedback.description).toContain("고득점이면 먹힌 부분에 태연하게 항복하고, 저득점이면 실제 허점을 찌르며");
      expect(scoreProperties.feedback.description).toContain("중간 점수면 먹힌 부분과 아쉬운 지점을 한 문장에 함께 짚는다");
      // Without numeric bands both games collapsed to two poles; see the 2026-09-15 ledger entry.
      expect(instruction).toContain("Most submissions that contain a real joke belong here");
      expect(instruction).toContain("never decide a win or lose verdict first and fill in scores to match it");
      expect(instruction).toContain("Answers of different quality must receive different totals");
      expect(instruction).not.toContain("Only a few answers in a game should reach this");
      expect(scoreProperties.feedback.description).toContain("높은 점수를 주고 딴지를 걸거나 낮은 점수를 주고 칭찬하지 않는다");
      if (gameId === "PIC") {
        expect(instruction).toContain("그림의 실제 단서와 제목이 만나는 지점");
        expect(instruction).toContain("그림 밖의 사실을 만들지 않는다");
        expect(instruction).toContain("다른 제출물의 농담을 빌려오지 않는다");
        expect(sent.contents[0].parts[0].text).toContain("펭귄 세 마리");
        const rubric = sent.systemInstruction.parts[0].text;
        expect(rubric).toContain("same 100-point rubric");
        expect(rubric).toContain("Equally strong or equivalent jokes may tie");
        expect(rubric).toContain("random unrelated nonsense");
        expect(rubric).toContain("제출 내용의 구체적인 말을 잡아");
        expect(rubric).not.toContain("The sample demonstrates voice only");
        expect(rubric).toContain("The server, not you, calculates totals, ties, ranks, and stars");
        expect(sent.generationConfig.responseJsonSchema.properties.scores.items.properties).toMatchObject({
          goalFlip: { minimum: 0, maximum: 40 }, wit: { minimum: 0, maximum: 35 },
          surpriseFit: { minimum: 0, maximum: 20 }, concise: { minimum: 0, maximum: 5 },
        });
      }
      expect(result[0]).toMatchObject({ participantId: "p1", goalFlip: 35 });
    });
  }

  it.each([
    { totals: [95, 85, 75, 65], ranks: [1, 2, 3, 4], stars: [5, 3, 2, 1] },
    { totals: [95, 95, 75, 65], ranks: [1, 1, 3, 4], stars: [5, 5, 2, 1] },
  ])("PIC uses server-calculated totals, competition ties and existing stars: $ranks", async ({ totals, ranks, stars }) => {
    const host = await api("", identity("그림방장"));
    const players = [host];
    for (let index = 1; index < totals.length; index++) players.push(await api(`/${host.roomCode}/join`, identity(`그림손님${index}`)));
    await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (instance) => {
      const target = instance as unknown as { env: Env; reservePrototypeAiCalls: () => Promise<boolean> };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key" };
      target.reservePrototypeAiCalls = async () => true;
    });
    const provider = vi.fn(async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({
      scores: players.map((player, index) => ({ participantId: player.participantId,
        goalFlip: totals[index]! - 60, wit: 35, surpriseFit: 20, concise: 5, feedback: "그림 속 상황을 재치 있게 뒤집었어요.",
      })).reverse(),
    }) }] } }] }));
    vi.stubGlobal("fetch", provider);
    await action(host, "start", { gameId: "PIC" });
    for (let index = 0; index < players.length; index++) await action(players[index], "answer", { answer: `그림 속 ${index}번째 퇴근 신청` });
    const snapshot = await results(host);
    expect(provider).toHaveBeenCalledOnce();
    expect(snapshot.results).toHaveLength(players.length);
    for (let index = 0; index < players.length; index++) {
      expect(snapshot.results.find((row: any) => row.participantId === players[index].participantId)).toMatchObject({
        gameId: "PIC", total: totals[index], competitionRank: ranks[index], stars: stars[index],
      });
      expect(snapshot.standings.find((row: any) => row.participantId === players[index].participantId).totalStars).toBe(stars[index]);
    }
  });
});
