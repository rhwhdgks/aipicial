import { env, exports } from "cloudflare:workers";
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { prototypeRoomHandle } from "../src/prototype/orchestrator";

async function personalRoom() {
  const response = await exports.default.fetch("https://prototype.test/dev/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: "삭제검증닉네임", installId: crypto.randomUUID(),
      ageConfirmed: true, aiConsentAccepted: true }),
  });
  expect(response.status).toBe(201);
  const body = await response.json() as { roomCode: string; participantId: string; token: string };
  const room = prototypeRoomHandle(env as Env, body.roomCode);
  await runInDurableObject(room, async (_instance, state) => {
    state.storage.sql.exec(
      "INSERT INTO prototype_answers VALUES (?, ?, ?, ?)",
      "privacy-round", body.participantId, "마지막개인답변", Date.now(),
    );
    state.storage.sql.exec(
      "INSERT INTO prototype_cook_results VALUES (?, ?, ?, 1, 1, 1, ?)",
      "privacy-round", body.participantId, "마지막개인답변", "재료에 대한 개인별 설명",
    );
    state.storage.sql.exec(
      "INSERT INTO prototype_final_standings VALUES (?, ?, 1, 1, 1, 0)",
      body.participantId, "삭제검증닉네임",
    );
  });
  return { ...body, room };
}

async function expireRoom(room: ReturnType<typeof prototypeRoomHandle>) {
  await runInDurableObject(room, async (_instance, state) => {
    state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'ROOM_MAX_AGE'", Date.now() - 1);
    await state.storage.setAlarm(Date.now() + 1000);
  });
  await runDurableObjectAlarm(room);
}

async function expectPurged(room: ReturnType<typeof prototypeRoomHandle>) {
  await runInDurableObject(room, async (_instance, state) => {
    const tables = state.storage.sql.exec<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'table'
        AND (name LIKE 'prototype_%' OR name IN ('participants', 'session_admissions', 'processed_client_events', 'client_event_heads'))
        AND name NOT IN ('prototype_game', 'prototype_photo_tombstones')`,
    ).toArray();
    for (const { name: table } of tables) {
      expect(state.storage.sql.exec(`SELECT COUNT(*) AS n FROM ${table}`).one().n, table).toBe(0);
    }
    expect(state.storage.sql.exec("SELECT round_id, host_participant_id FROM prototype_game").one())
      .toEqual({ round_id: null, host_participant_id: null });
  });
}

describe("closed room personal data cleanup", () => {
  it("purges the last answers, derived results and admission identities at room expiry", async () => {
    const { room } = await personalRoom();
    await expireRoom(room);
    await expectPurged(room);
    await runInDurableObject(room, async (_instance, state) => {
      expect(await state.storage.getAlarm()).toBeNull();
      expect(state.storage.sql.exec("SELECT room_code FROM room_state").toArray()).toHaveLength(1);
    });
  });

  it("purges on last explicit leave while retaining the closed room code", async () => {
    const { room, roomCode, token } = await personalRoom();
    const response = await exports.default.fetch(`https://prototype.test/dev/api/rooms/${roomCode}/leave`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}",
    });
    expect(response.status).toBe(200);
    await expectPurged(room);
  });

  it("rolls back closure on purge failure so the durable expiry can retry", async () => {
    const { room } = await personalRoom();
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(`CREATE TRIGGER fail_privacy_purge BEFORE DELETE ON prototype_answers
        BEGIN SELECT RAISE(ABORT, 'PURGE_TEST_FAILURE'); END`);
    });
    await expect(expireRoom(room)).rejects.toThrow("PURGE_TEST_FAILURE");
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql.exec("SELECT logical_close_at_ms FROM room_state").one().logical_close_at_ms).toBeNull();
      expect(state.storage.sql.exec("SELECT COUNT(*) AS n FROM due_events WHERE event_kind = 'ROOM_MAX_AGE'").one().n).toBe(1);
      state.storage.sql.exec("DROP TRIGGER fail_privacy_purge");
      await state.storage.setAlarm(Date.now() + 1000);
    });
    await runDurableObjectAlarm(room);
    await expectPurged(room);
  });

  it("recovers an older closed room without an alarm on its next activation", async () => {
    const { room } = await personalRoom();
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec("UPDATE room_state SET logical_close_at_ms = ?, phase = 'CLOSING_DELETE'", Date.now());
      state.storage.sql.exec("DELETE FROM due_events");
      await state.storage.deleteAlarm();
    });
    await evictDurableObject(room);
    await room.getDebugSnapshot();
    await expectPurged(room);
  });

  it.each(["expiry", "legacy activation"])("retains failed deletes and late-writer cleanup across %s and restart", async (closure) => {
    const { room, participantId } = await personalRoom();
    const uploadId = crypto.randomUUID();
    const objectKey = `privacy-test/${uploadId}.jpg`;
    await env.PROTOTYPE_PHOTOS.put(objectKey, new Uint8Array([255, 216, 255, 217]));
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "INSERT INTO prototype_photos(round_id, participant_id, upload_id, object_key, byte_size, state, created_at_ms) VALUES (?, ?, ?, ?, 4, 'CLAIMED', ?)",
        "privacy-round", participantId, uploadId, objectKey, Date.now(),
      );
      if (closure === "legacy activation") {
        state.storage.sql.exec("UPDATE room_state SET logical_close_at_ms = ?, phase = 'CLOSING_DELETE'", Date.now());
        state.storage.sql.exec("DELETE FROM due_events");
        await state.storage.deleteAlarm();
      }
    });
    if (closure === "legacy activation") {
      await evictDurableObject(room);
      await room.getDebugSnapshot();
    }
    await runInDurableObject(room, async (instance, state) => {
      if (closure === "legacy activation") {
        expect(state.storage.sql.exec("SELECT COUNT(*) AS n FROM prototype_photo_tombstones").one().n).toBe(1);
        expect(state.storage.sql.exec("SELECT next_delete_at_ms FROM prototype_photo_tombstones").one().next_delete_at_ms)
          .toBeLessThanOrEqual(Date.now());
      }
      const binding = (instance as unknown as { env: Env }).env.PROTOTYPE_PHOTOS;
      const failure = vi.spyOn(binding, "delete").mockRejectedValue(new Error("R2_TEST_OUTAGE"));
      try {
        state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'ROOM_MAX_AGE'", Date.now() - 1);
        await instance.alarm();
        expect(state.storage.sql.exec("SELECT COUNT(*) AS n FROM prototype_photo_tombstones").one().n).toBe(1);
        expect(await state.storage.getAlarm()).toBeGreaterThan(Date.now());
      } finally { failure.mockRestore(); }
    });
    await expectPurged(room);
    if (closure === "legacy activation") {
      // The recovery alarm may already have deleted the first object before
      // the failure injection. Model the outstanding writer landing again.
      await env.PROTOTYPE_PHOTOS.put(objectKey, new Uint8Array([255, 216, 255, 217]));
    }
    expect(await env.PROTOTYPE_PHOTOS.head(objectKey)).not.toBeNull();
    await evictDurableObject(room);
    await runInDurableObject(room, async (instance, state) => {
      state.storage.sql.exec("UPDATE prototype_photo_tombstones SET next_delete_at_ms = ?", Date.now() - 1);
      await instance.alarm();
      expect(state.storage.sql.exec("SELECT COUNT(*) AS n FROM prototype_photo_tombstones").one().n).toBe(1);
    });
    expect(await env.PROTOTYPE_PHOTOS.head(objectKey)).toBeNull();
    // A PUT that was already running may complete after the first delete.
    await env.PROTOTYPE_PHOTOS.put(objectKey, new Uint8Array([255, 216, 255, 217]));
    await room.finishPrototypePhotoWriter({ uploadId, serverNowMs: Date.now() });
    await runInDurableObject(room, async (instance, state) => {
      const past = Date.now() - 1;
      state.storage.sql.exec("UPDATE prototype_photo_tombstones SET hard_end_ms = ?, retain_until_ms = ?, next_delete_at_ms = ?", past, past, past);
      await instance.alarm();
      expect(state.storage.sql.exec("SELECT COUNT(*) AS n FROM prototype_photo_tombstones").one().n).toBe(0);
      expect(await state.storage.getAlarm()).toBeNull();
    });
    expect(await env.PROTOTYPE_PHOTOS.head(objectKey)).toBeNull();
  });
});
