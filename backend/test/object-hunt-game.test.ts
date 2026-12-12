import { env, exports } from "cloudflare:workers";
import { reset, runInDurableObject, runDurableObjectAlarm } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prototypeRoomHandle } from "../src/prototype/orchestrator";

const identity = (displayName: string) => ({ displayName, installId: crypto.randomUUID(), ageConfirmed: true, aiConsentAccepted: true });
async function api(path: string, body?: unknown, token?: string) {
  const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  expect(response.status).toBeLessThan(400);
  return await response.json() as any;
}
const action = (p: any, name: string, body = {}) => api(`/${p.roomCode}/${name}`, body, p.token);
const snapshot = (p: any) => api(`/${p.roomCode}/snapshot`, undefined, p.token);
async function consent(p: any) {
  const { gameId, roundId } = await snapshot(p);
  return action(p, "photo-consent", { accepted: true, gameId, roundId });
}
async function capture(p: any) {
  const room = prototypeRoomHandle(env as Env, p.roomCode);
  await runInDurableObject(room, async (_instance, state) => {
    const now = Date.now() - 1;
    state.storage.sql.exec("UPDATE prototype_game SET deadline_ms = ? WHERE state = 'PREPARING'", now);
    state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", now);
    await state.storage.setAlarm(Date.now() + 1000);
  });
  await runDurableObjectAlarm(room);
  return snapshot(p);
}
async function upload(p: any) {
  return exports.default.fetch(`https://prototype.test/dev/api/rooms/${p.roomCode}/photo`, {
    method: "POST", headers: { Authorization: `Bearer ${p.token}`, "Content-Type": "image/jpeg", "X-Photo-Bytes": "4" },
    body: new Uint8Array([255, 216, 255, 217]),
  });
}
async function reveal(p: any) {
  await vi.waitFor(async () => expect((await snapshot(p)).state).toBe("RESULTS"));
  await runInDurableObject(prototypeRoomHandle(env as Env, p.roomCode), async (_instance, state) => {
    state.storage.sql.exec("UPDATE prototype_game SET judged_at_ms = ?", Date.now() - 20_000);
  });
  return snapshot(p);
}
const photo = (roomOwner: any, reader: any, target = roomOwner.participantId) => exports.default.fetch(
  `https://prototype.test/dev/api/rooms/${roomOwner.roomCode}/photos/${target}`,
  { headers: { Authorization: `Bearer ${reader.token}` } },
);
async function photoKeys(p: any) {
  return runInDurableObject(prototypeRoomHandle(env as Env, p.roomCode), async (_instance, state) =>
    state.storage.sql.exec<{ object_key: string }>("SELECT object_key FROM prototype_photos").toArray().map(r => r.object_key));
}
async function expire(p: any, photos = false) {
  const room = prototypeRoomHandle(env as Env, p.roomCode);
  await runInDurableObject(room, async (_instance, state) => {
    state.storage.sql.exec(photos ? "UPDATE prototype_game SET photo_reveal_deadline_ms = ?" : "UPDATE prototype_game SET deadline_ms = ?", Date.now() - 1);
    state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = ?", Date.now() - 1, photos ? "PROTOTYPE_PHOTO_EXPIRE" : "PROTOTYPE_ROUND_DEADLINE");
    await state.storage.setAlarm(Date.now() + 1000);
  });
  await runDurableObjectAlarm(room);
}

const judgedObject = (p: any, overrides: Record<string, unknown> = {}) => ({
  participantId: p.participantId, objectName: "머그컵", englishName: "mug", objectKind: "컵",
  matchesCondition: true, reason: "조건에 맞는 사물입니다.", safetyFlag: "ALLOW", ...overrides,
});
async function withObjectJudge(host: any, rows: unknown[], run: () => Promise<void>) {
  const room = prototypeRoomHandle(env as Env, host.roomCode);
  let originalEnv: Env | undefined;
  await runInDurableObject(room, async instance => {
    const mutable = instance as unknown as { env: Env };
    originalEnv = mutable.env;
    mutable.env = { ...mutable.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-key" };
  });
  vi.stubGlobal("fetch", async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ scores: rows }) }] } }] }));
  try { await run(); }
  finally {
    await runInDurableObject(room, async instance => { (instance as unknown as { env: Env }).env = originalEnv!; });
    vi.unstubAllGlobals();
  }
}
async function submitObjects(host: any, players: any[]) {
  await action(host, "start", { gameId: "OBJ" });
  // A fixed non-letter condition keeps fixtures independent of random deck picks.
  await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
    state.storage.sql.exec("UPDATE prototype_game SET prompt_id = ?, prompt_text = ?", "OBJ2-24", "하양이 주된 색인 물건");
  });
  await capture(host);
  for (const p of players) {
    await consent(p);
    expect((await upload(p)).status).toBe(200);
  }
}
function expectBinaryResult(row: any) {
  expect(row.total).toBeUndefined();
  expect(row.topicClear).toBeUndefined();
  expect(row.expression).toBeUndefined();
  expect(row.creativeFun).toBeUndefined();
  expect(row.competitionRank).toBeUndefined();
  expect(typeof row.passed).toBe("boolean");
  expect([0, 1]).toContain(row.stars);
}

describe("OBJ photo game integration", () => {
  afterEach(async () => { vi.unstubAllGlobals(); vi.restoreAllMocks(); await reset(); });
  it.each([1, 2])("runs with %i players, gates consent, scores and reveals private photos", async (count) => {
    const host = await api("", identity("사물방장"));
    const players = [host];
    if (count === 2) players.push(await api(`/${host.roomCode}/join`, identity("사물둘째")));
    const start = await action(host, "start", { gameId: "OBJ" });
    expect(start).toMatchObject({ state: "PREPARING", gameId: "OBJ", requiredSubmissionCount: count });
    const s = await capture(host);
    expect(s.state).toBe("CAPTURING");
    expect(s.deadlineMs - s.serverNowMs).toBeGreaterThan(43_000);
    expect(s.photoUploadDeadlineMs).toBe(s.deadlineMs);
    expect(await (await upload(host)).json()).toMatchObject({ error: "PHOTO_CONSENT_REQUIRED" });
    for (const p of players) {
      await consent(p);
      expect((await upload(p)).status).toBe(200);
    }
    const result = await reveal(host);
    expect(result.roundOutcome).toBe("SCORED");
    expect(result.results).toHaveLength(count);
    for (const row of result.results) {
      expect(row.gameId).toBe("OBJ");
      expectBinaryResult(row);
      expect(row.photoAvailable).toBe(true);
      if (count === 1) expect(row.stars).toBe(0);
    }
    if (count === 2) expect(result.results.every((r: any) => r.stars === (r.passed ? 1 : 0))).toBe(true);
    const act = await action(host, "start", { gameId: "ACT" });
    expect(act.myPhotoConsentAccepted).toBe(false);
    const actCapture = await capture(host);
    expect(actCapture.deadlineMs - actCapture.serverNowMs).toBeLessThanOrEqual(20_000);
    expect(actCapture.photoUploadDeadlineMs - actCapture.deadlineMs).toBe(3_000);
    await consent(host);
    expect((await upload(host)).status).toBe(200);
    if (count > 1) await expire(host);
    await reveal(host);
    await action(host, "lobby");
    // Agreeing to OBJ earlier in this room still counts when OBJ comes back.
    const objAgain = await action(host, "start", { gameId: "OBJ" });
    expect(objAgain.myPhotoConsentAccepted).toBe(true);
    expect(objAgain.myPhotoConsentGames).toEqual(["ACT", "OBJ"]);
    await capture(host);
    expect((await upload(host)).status).toBe(200);
  });

  it("requires a deliberate camera choice for this game and round", async () => {
    const host = await api("", identity("사전동의"));
    const request = async (body: Record<string, unknown>) => exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photo-consent`,
      { method: "POST", headers: { Authorization: `Bearer ${host.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body) },
    );
    expect((await request({ accepted: true, gameId: "OBJ", roundId: "prototype-round-1" })).status).toBe(400);
    const started = await action(host, "start", { gameId: "OBJ" });
    expect(started).toMatchObject({ state: "PREPARING", myPhotoConsentAccepted: false, myPhotoConsentGames: [] });
    const { roundId } = await capture(host);
    expect((await request({ accepted: true, gameId: "OBJ" })).status).toBe(400);
    expect((await request({ accepted: true, gameId: "ACT", roundId })).status).toBe(400);
    expect((await request({ accepted: true, roundId })).status).toBe(400);
    expect(await (await upload(host)).json()).toEqual({ error: "PHOTO_CONSENT_REQUIRED" });
    expect((await consent(host)).myPhotoConsentGames).toEqual(["OBJ"]);
    expect((await upload(host)).status).toBe(200);
  });

  it("denies photos before announcement and to outsiders, then deletes at expiry", async () => {
    const host = await api("", identity("비공개사물"));
    const outsider = await api("", identity("다른방사람"));
    await action(host, "start", { gameId: "OBJ" }); await capture(host);
    await consent(host);
    expect((await upload(host)).status).toBe(200);
    expect((await photo(host, host)).status).toBe(404);
    const result = await reveal(host);
    expect(result.resultRevealComplete).toBe(true);
    const readable = await photo(host, host);
    expect(readable.status).toBe(200);
    expect(readable.headers.get("Cache-Control")).toContain("no-store");
    expect((await photo(host, outsider)).status).not.toBe(200);
    const keys = await photoKeys(host);
    expect(keys).toHaveLength(1);
    expect(await env.PROTOTYPE_PHOTOS.head(keys[0]!)).not.toBeNull();
    await expire(host, true);
    expect((await photo(host, host)).status).toBe(404);
    expect((await snapshot(host)).photoRevealDeadlineMs).toBeNull();
    for (const key of keys) expect(await env.PROTOTYPE_PHOTOS.head(key)).toBeNull();
  });

  it("scores one submitted photo in a multiplayer round and gives missing players zero", async () => {
    const host = await api("", identity("한장사물"));
    const missing = await api(`/${host.roomCode}/join`, identity("미제출사물"));
    await action(host, "start", { gameId: "OBJ" }); await capture(host);
    await consent(host);
    expect((await upload(host)).status).toBe(200);
    await expire(host);
    const result = await reveal(host);
    expect(result.roundOutcome).toBe("SCORED");
    expectBinaryResult(result.results.find((r: any) => r.participantId === host.participantId));
    expect(result.results.find((r: any) => r.participantId === missing.participantId)).toMatchObject({ stars: 0, submitted: false, passed: false });
  });

  it("rejects every cup alias duplicate and awards only a unique matching object one point", async () => {
    const host = await api("", identity("컵"));
    const mug = await api(`/${host.roomCode}/join`, identity("머그컵"));
    const unique = await api(`/${host.roomCode}/join`, identity("숟가락"));
    await withObjectJudge(host, [judgedObject(host, { objectName: "유리컵", englishName: "glass", objectKind: "컵" }),
      judgedObject(mug, { objectKind: "머그컵" }),
      judgedObject(unique, { objectName: "숟가락", englishName: "spoon", objectKind: "숟가락" })], async () => {
      await submitObjects(host, [host, mug, unique]);
      const result = await reveal(host);
      for (const row of result.results) expectBinaryResult(row);
      for (const p of [host, mug]) expect(result.results.find((r: any) => r.participantId === p.participantId))
        .toMatchObject({ matchesCondition: true, duplicateCount: 2, passed: false, stars: 0 });
      expect(result.results.find((r: any) => r.participantId === unique.participantId))
        .toMatchObject({ matchesCondition: true, duplicateCount: 1, passed: true, stars: 1 });
      expect(result.standings.find((r: any) => r.participantId === unique.participantId).totalStars).toBe(1);
    });
  });

  it("counts a safe condition-mismatching object as a duplicate and never invents a winner", async () => {
    const host = await api("", identity("조건일치컵"));
    const mismatch = await api(`/${host.roomCode}/join`, identity("조건불일치컵"));
    await withObjectJudge(host, [judgedObject(host), judgedObject(mismatch, { objectName: "유리컵", englishName: "glass", matchesCondition: false })], async () => {
      await submitObjects(host, [host, mismatch]);
      const result = await reveal(host);
      expect(result.roundOutcome).toBe("SCORED");
      for (const row of result.results) {
        expectBinaryResult(row);
        expect(row).toMatchObject({ duplicateCount: 2, passed: false, stars: 0 });
      }
      expect(result.standings.every((r: any) => r.totalStars === 0)).toBe(true);
    });
  });

  it("passes a unique solo object without adding cumulative points", async () => {
    const host = await api("", identity("혼자사물"));
    await withObjectJudge(host, [judgedObject(host)], async () => {
      await submitObjects(host, [host]);
      const result = await reveal(host);
      expect(result.results[0]).toMatchObject({ passed: true, matchesCondition: true, duplicateCount: 1, stars: 0 });
      expectBinaryResult(result.results[0]);
      expect(result.standings.every((r: any) => r.totalStars === 0)).toBe(true);
    });
  });

  it("rejects missing object-condition schema instead of accepting old numeric scores", async () => {
    const host = await api("", identity("구형응답"));
    await withObjectJudge(host, [{ participantId: host.participantId, topicClear: 40, expression: 35, creativeFun: 25, observation: "컵", feedback: "좋아요", safetyFlag: "ALLOW" }], async () => {
      await submitObjects(host, [host]);
      const result = await reveal(host);
      expect(result.roundOutcome).toBe("VOID_PHOTO_AI_FAILURE");
      expect(result.photoRevealDeadlineMs).toBeNull();
      expect(result.results.every((r: any) => r.stars === 0 && !r.photoAvailable && !r.passed)).toBe(true);
    });
  });

  it("does not expose identified objects or duplicate metadata before result announcement", async () => {
    const host = await api("", identity("발표대기"));
    await withObjectJudge(host, [judgedObject(host)], async () => {
      await submitObjects(host, [host]);
      await vi.waitFor(async () => expect((await snapshot(host)).state).toBe("RESULTS"));
      await runInDurableObject(prototypeRoomHandle(env as Env, host.roomCode), async (_instance, state) => {
        state.storage.sql.exec("UPDATE prototype_game SET judged_at_ms = ?", Date.now() + 60_000);
      });
      const hidden = await snapshot(host);
      expect(hidden.results).toEqual([]);
      expect(hidden.resultRevealComplete).toBe(false);
      expect((await photo(host, host)).status).toBe(404);
      expect((await reveal(host)).results[0]).toMatchObject({ objectName: "머그컵", duplicateCount: 1, passed: true });
    });
  });

  it.each(["invalid", "safety", "all-blocked"])("fails closed and deletes originals for %s AI output", async (kind) => {
    const host = await api("", identity("실패사물"));
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let originalEnv: Env | undefined;
    await runInDurableObject(room, async (instance) => {
      const mutable = instance as unknown as { env: Env };
      originalEnv = mutable.env;
      mutable.env = { ...mutable.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-key" };
    });
    vi.stubGlobal("fetch", async () => kind === "invalid" ? Response.json({ candidates: [] }) : kind === "safety" ? Response.json({ promptFeedback: { blockReason: "SAFETY" } }) : Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ scores: [judgedObject(host, { safetyFlag: "BLOCK", matchesCondition: false })] }) }] } }] }));
    try {
      await action(host, "start", { gameId: "OBJ" }); await capture(host);
      await consent(host);
      expect((await upload(host)).status).toBe(200);
      const keys = await photoKeys(host);
      const result = await reveal(host);
      expect(result.roundOutcome).toBe(kind === "invalid" ? "VOID_PHOTO_AI_FAILURE" : "VOID_PHOTO_SAFETY_BLOCK");
      expect(result.photoRevealDeadlineMs).toBeNull();
      expect(result.results.every((r: any) => r.stars === 0 && !r.photoAvailable)).toBe(true);
      expect((await photo(host, host)).status).toBe(404);
      for (const key of keys) expect(await env.PROTOTYPE_PHOTOS.head(key)).toBeNull();
    } finally {
      await runInDurableObject(room, async instance => { (instance as unknown as { env: Env }).env = originalEnv!; });
      vi.unstubAllGlobals();
    }
  });
});
