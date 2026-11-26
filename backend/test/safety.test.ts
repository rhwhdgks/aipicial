import { env, exports } from "cloudflare:workers";
import { reset, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";

import { prototypeAnswerIsSevere, prototypeNicknameIsBlocked } from "../src/prototype/content-filter";
import { prototypeRoomHandle, prototypeSafetyHandle } from "../src/prototype/orchestrator";

const identity = (displayName: string, installId: string = crypto.randomUUID()) => ({
  displayName,
  installId,
  ageConfirmed: true,
  aiConsentAccepted: true,
});

async function request(path: string, body?: unknown, token?: string) {
  const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: await response.json() as any };
}
async function ok(path: string, body?: unknown, token?: string) {
  const result = await request(path, body, token);
  expect(result.status, JSON.stringify(result.body)).toBeLessThan(400);
  return result.body;
}
const create = (name: string, installId?: string) => ok("", identity(name, installId));
const join = (host: any, name: string, installId?: string) => ok(`/${host.roomCode}/join`, identity(name, installId));
const action = (p: any, name: string, body: unknown = {}) => request(`/${p.roomCode}/${name}`, body, p.token);
const snapshot = (p: any) => ok(`/${p.roomCode}/snapshot`, undefined, p.token);
const room = (p: any) => prototypeRoomHandle(env as Env, p.roomCode);

async function revealed(p: any) {
  await vi.waitFor(async () => expect((await snapshot(p)).state).toBe("RESULTS"), { timeout: 2_000, interval: 20 });
  await runInDurableObject(room(p), async (_instance, state) => {
    state.storage.sql.exec("UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1", Date.now() - 100_000);
  });
  return snapshot(p);
}

describe("nickname and answer filter", () => {
  it("blocks listed nicknames and lets look-alike words through", () => {
    expect(prototypeNicknameIsBlocked("시발놈")).toBe(true);
    expect(prototypeNicknameIsBlocked("시 발 놈")).toBe(true);
    expect(prototypeNicknameIsBlocked("🖕")).toBe(true);
    expect(prototypeNicknameIsBlocked("시발점")).toBe(false);
    expect(prototypeNicknameIsBlocked("만두대장")).toBe(false);
  });

  it("treats only severe words as answers to hide", () => {
    expect(prototypeAnswerIsSevere("씨1발 이건 B지")).toBe(true);
    expect(prototypeAnswerIsSevere("차단하면 끝이라서")).toBe(false);
  });
});

describe("report, block, remove and photo delete", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    await reset();
  });

  it("refuses a blocked nickname when creating or joining", async () => {
    const refused = await request("", identity("시발놈"));
    expect(refused).toMatchObject({ status: 400, body: { error: "NAME_NOT_ALLOWED" } });
    const host = await create("방장");
    expect(await request(`/${host.roomCode}/join`, identity("개새끼"))).toMatchObject({
      status: 400,
      body: { error: "NAME_NOT_ALLOWED" },
    });
  });

  it("lets only the host remove a player, who then cannot come back", async () => {
    const host = await create("방장");
    const guestInstall = crypto.randomUUID();
    const guest = await join(host, "손님", guestInstall);
    const third = await join(host, "셋째");

    expect(await action(third, "kick", { targetParticipantId: guest.participantId })).toMatchObject({
      status: 400,
      body: { error: "NOT_HOST" },
    });
    const kicked = await action(host, "kick", { targetParticipantId: guest.participantId });
    expect(kicked.status).toBe(200);
    expect(kicked.body.participants.find((p: any) => p.participantId === guest.participantId)).toBeUndefined();

    expect((await request(`/${guest.roomCode}/snapshot`, undefined, guest.token)).status).toBeGreaterThanOrEqual(400);
    expect(await request(`/${host.roomCode}/join`, identity("손님", guestInstall))).toMatchObject({
      status: 400,
      body: { error: "ROOM_UNAVAILABLE" },
    });
    // Someone else can still join.
    await join(host, "넷째");
  });

  it("hides a blocked player for the blocker and keeps them out of the blocker's rooms", async () => {
    const hostInstall = crypto.randomUUID();
    const guestInstall = crypto.randomUUID();
    const host = await create("방장", hostInstall);
    const guest = await join(host, "손님", guestInstall);

    const blocked = await action(host, "block", { targetParticipantId: guest.participantId });
    expect(blocked.status).toBe(200);
    expect(blocked.body.hiddenParticipantIds).toEqual([guest.participantId]);
    expect((await snapshot(guest)).hiddenParticipantIds).toEqual([]);
    expect(await action(host, "block", { targetParticipantId: host.participantId })).toMatchObject({
      status: 400,
      body: { error: "INVALID_TARGET" },
    });

    await action(host, "end");
    const nextRoom = await create("방장", hostInstall);
    expect(await request(`/${nextRoom.roomCode}/join`, identity("손님", guestInstall))).toMatchObject({
      status: 400,
      body: { error: "ROOM_UNAVAILABLE" },
    });
    await join(nextRoom, "다른손님");

    // The block is kept when the blocker joins someone else's room.
    const otherHost = await create("다른방장");
    const guestThere = await join(otherHost, "손님", guestInstall);
    const hostThere = await join(otherHost, "방장", hostInstall);
    expect((await snapshot(hostThere)).hiddenParticipantIds).toEqual([guestThere.participantId]);
  });

  it("keeps the reported answer for review and limits reports per hour", async () => {
    const host = await create("방장");
    const guest = await join(host, "손님");
    await action(host, "start", { gameId: "COOK" });
    await action(host, "answer", { answer: "김치" });
    await action(guest, "answer", { answer: "치즈" });
    await revealed(host);

    expect(await action(host, "report", { targetParticipantId: guest.participantId, reason: "NOPE" })).toMatchObject({
      status: 400,
    });
    const reported = await action(host, "report", { targetParticipantId: guest.participantId, reason: "ABUSE" });
    expect(reported).toMatchObject({ status: 200, body: { reported: true } });
    await runInDurableObject(prototypeSafetyHandle(env as Env), async (_instance, state) => {
      const rows = state.storage.sql
        .exec<{ reason: string; target_name: string; content_text: string | null; game_id: string; status: string }>(
          "SELECT reason, target_name, content_text, game_id, status FROM prototype_reports",
        )
        .toArray();
      expect(rows).toEqual([{ reason: "ABUSE", target_name: "손님", content_text: "치즈", game_id: "COOK", status: "OPEN" }]);
    });

    for (let index = 1; index < 10; index += 1) {
      expect((await action(host, "report", { targetParticipantId: guest.participantId, reason: "OTHER" })).status).toBe(200);
    }
    expect(await action(host, "report", { targetParticipantId: guest.participantId, reason: "OTHER" })).toMatchObject({
      status: 429,
      body: { error: "REPORT_LIMIT" },
    });
  });

  it("hides an answer with a severe word, and its AI line, from everyone", async () => {
    const host = await create("방장");
    const guest = await join(host, "손님");
    await action(host, "start", { gameId: "COOK" });
    await action(host, "answer", { answer: "김치" });
    await action(guest, "answer", { answer: "씨발" });
    const result = await revealed(guest);
    const mine = result.results.find((row: any) => row.participantId === guest.participantId);
    const theirs = result.results.find((row: any) => row.participantId === host.participantId);
    expect(mine).toMatchObject({ hidden: true, ingredient: "", reason: "" });
    expect(theirs.hidden).toBeUndefined();
    expect(theirs.ingredient).toBe("김치");
    expect(JSON.stringify(result)).not.toContain("씨발");
  });

  it("hides an answer the AI judge flags as inappropriate", async () => {
    const host = await create("방장");
    const guest = await join(host, "손님");
    await action(host, "start", { gameId: "PIC" });
    await runInDurableObject(room(host), async (instance) => {
      const target = instance as unknown as { env: Env };
      target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key" };
    });
    vi.stubGlobal("fetch", async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ scores: [
      { participantId: host.participantId, goalFlip: 30, wit: 25, surpriseFit: 15, concise: 5, feedback: "예상 밖이에요.", inappropriate: false },
      { participantId: guest.participantId, goalFlip: 10, wit: 10, surpriseFit: 10, concise: 2, feedback: "선을 넘었어요.", inappropriate: true },
    ] }) }] } }] }));
    await action(host, "answer", { answer: "남극 회식" });
    await action(guest, "answer", { answer: "옆자리 누구 저격" });
    const result = await revealed(host);
    expect(result.results.find((row: any) => row.participantId === guest.participantId))
      .toMatchObject({ hidden: true, answer: "", feedback: "" });
    expect(result.results.find((row: any) => row.participantId === host.participantId))
      .toMatchObject({ answer: "남극 회식", feedback: "예상 밖이에요." });
  });

  it("deletes my photo for everyone right away", async () => {
    const host = await create("방장");
    await action(host, "start", { gameId: "OBJ" });
    await runInDurableObject(room(host), async (_instance, state) => {
      const now = Date.now() - 1;
      state.storage.sql.exec("UPDATE prototype_game SET deadline_ms = ? WHERE state = 'PREPARING'", now);
      state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", now);
      await state.storage.setAlarm(Date.now() + 1000);
    });
    await runDurableObjectAlarm(room(host));
    await action(host, "photo-consent", { accepted: true });
    const upload = await exports.default.fetch(`https://prototype.test/dev/api/rooms/${host.roomCode}/photo`, {
      method: "POST",
      headers: { Authorization: `Bearer ${host.token}`, "Content-Type": "image/jpeg", "X-Photo-Bytes": "4" },
      body: new Uint8Array([255, 216, 255, 217]),
    });
    expect(upload.status).toBe(200);
    const before = await revealed(host);
    expect(before.results[0].photoAvailable).toBe(true);

    const deleted = await action(host, "photo-delete");
    expect(deleted.status).toBe(200);
    expect(deleted.body.results[0].photoAvailable).toBe(false);
    const photo = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${host.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(photo.status).toBeGreaterThanOrEqual(400);
    expect((await env.PROTOTYPE_PHOTOS.list()).objects).toHaveLength(0);
  });
});
