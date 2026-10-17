import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import fixture from "../../tests/fixtures/room-create-join__initial-stage-not-visible__v1.json";
import type {
  InitializeRoomCommand,
  StageJoinCommand,
} from "../src/room/contracts";
import { isCanonicalRoomCode } from "../src/room/validation";
import { PROTOTYPE_MAX_PLAYERS } from "../src/prototype/contracts";
import { preparedReceiptFields } from "../src/shared/session-receipt-fields";
import { signSessionReceipt } from "../src/shared/receipt-signing";

const TEST_BASE_MS = Date.now() + 60_000;
const TEST_RECEIPT_KEY =
  "vitest-only-session-receipt-key-32-bytes-minimum";

function uniqueRoom() {
  const id = env.ROOM_DO.newUniqueId();
  return env.ROOM_DO.get(id);
}

function initializeCommand(
  suffix: string,
  serverNowMs = TEST_BASE_MS,
): InitializeRoomCommand {
  return {
    roomId: `room-${suffix}`,
    roomCode: "7K3M",
    partyId: `party-${suffix}`,
    serverNowMs,
  };
}

async function joinCommand(input: {
  suffix: string;
  roomId: string;
  clientSeq?: number;
  clientEventId?: string;
  serverNowMs?: number;
  expiresAtMs?: number;
}): Promise<StageJoinCommand> {
  const clientSeq = input.clientSeq ?? 1;
  const command: StageJoinCommand = {
    envelope: {
      clientEventId: input.clientEventId ?? `event-${input.suffix}-${clientSeq}`,
      clientSeq,
      roomId: input.roomId,
      roundId: null,
      expectedPhase: "LOBBY",
      eventType: "JOIN",
    },
    session: {
      sessionRefId: `session-${input.suffix}`,
      refVersion: 1,
      abuseSubjectKey: `subject-${input.suffix}`,
      installKey: `install-${input.suffix}`,
      roomId: input.roomId,
      candidateId: `candidate-${input.suffix}`,
      participantId: `participant-${input.suffix}`,
      connectionAttemptId: `connection-attempt-${input.suffix}`,
      connectionId: `connection-${input.suffix}`,
      sanctionVersion: 3,
      ageGateVersion: 5,
      expiresAtMs: input.expiresAtMs ?? TEST_BASE_MS + 5_000,
      receiptMac: "0".repeat(64),
    },
    capabilities: {
      clientBuildNumber: "10",
      supportedCardSchemaVersions: [1],
    },
    access: {
      ageAccessValid: true,
      baseConsentValid: true,
      aiConsentValid: false,
      photoConsentValid: false,
      serviceAccessValid: true,
    },
    serverNowMs: input.serverNowMs ?? TEST_BASE_MS + 1_000,
  };
  const receiptMac = await signSessionReceipt(
    TEST_RECEIPT_KEY,
    "PREPARED",
    preparedReceiptFields(command.session),
  );
  return {
    ...command,
    session: { ...command.session, receiptMac },
  };
}

describe("RoomDurableObject room creation and staged JOIN", () => {
  it("accepts four-character room codes only", () => {
    expect(isCanonicalRoomCode("7K3M")).toBe(true);
    expect(isCanonicalRoomCode("7K3M9Q")).toBe(false);
    expect(isCanonicalRoomCode("7K3I")).toBe(false);
    expect(isCanonicalRoomCode("7K3")).toBe(false);
  });

  it("matches the frozen initial-stage fixture without making the participant visible", async () => {
    const room = uniqueRoom();
    const initialize = fixture.events[0] as {
      roomId: string;
      roomCode: string;
      partyId: string;
      serverNowMs: number;
    };
    const join = fixture.events[1] as unknown as StageJoinCommand;
    const fixtureOffsetMs = TEST_BASE_MS - initialize.serverNowMs;
    const shiftedInitialize = {
      ...initialize,
      serverNowMs: initialize.serverNowMs + fixtureOffsetMs,
    };
    const unsignedShiftedJoin: StageJoinCommand = {
      ...join,
      session: {
        ...join.session,
        abuseSubjectKey: "subject-fixture-001",
        installKey: "install-fixture-001",
        roomId: initialize.roomId,
        connectionId: "connection-fixture-001",
        expiresAtMs: join.session.expiresAtMs + fixtureOffsetMs,
        receiptMac: "0".repeat(64),
      },
      serverNowMs: join.serverNowMs + fixtureOffsetMs,
    };

    const shiftedJoin: StageJoinCommand = {
      ...unsignedShiftedJoin,
      session: {
        ...unsignedShiftedJoin.session,
        receiptMac: await signSessionReceipt(
          TEST_RECEIPT_KEY,
          "PREPARED",
          preparedReceiptFields(unsignedShiftedJoin.session),
        ),
      },
    };

    const created = await room.initializeRoom(shiftedInitialize);
    const staged = await room.stageJoin(shiftedJoin);
    const snapshot = await room.getDebugSnapshot();

    expect(created).toEqual({
      status: "CREATED",
      roomId: initialize.roomId,
      phase: "LOBBY",
      roomVersion: 1,
      serverSeq: 1,
      roomMaxAgeAtMs: fixture.expectedState.roomMaxAgeAtMs + fixtureOffsetMs,
    });
    expect(staged).toMatchObject({
      status: fixture.expectedResult.joinStatus,
      visible: fixture.expectedResult.visible,
      roomVersion: fixture.expectedState.roomVersion,
      serverSeq: fixture.expectedState.serverSeq,
    });
    expect(snapshot.room).toMatchObject({
      phase: fixture.expectedState.phase,
      roomVersion: fixture.expectedState.roomVersion,
      serverSeq: fixture.expectedState.serverSeq,
      nextSeatOrdinal: fixture.expectedState.nextSeatOrdinal,
    });
    expect(snapshot.participants).toEqual([
      expect.objectContaining({
        participantId: shiftedJoin.session.participantId,
        visibilityState: fixture.expectedState.participantVisibilityState,
        seatOrdinal: fixture.expectedState.participantSeatOrdinal,
        joinOrder: fixture.expectedState.participantJoinOrder,
        membership: null,
        presence: null,
      }),
    ]);
    expect(snapshot.dueEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventKind: "ROOM_MAX_AGE",
          dueAtMs: fixture.expectedState.roomMaxAgeAtMs + fixtureOffsetMs,
        }),
        expect.objectContaining({
          eventKind: "SESSION_ACCESS_STAGE_EXPIRE",
          dueAtMs:
            fixture.expectedState.sessionStageExpiresAtMs + fixtureOffsetMs,
        }),
      ]),
    );
  });

  it("replays an exact committed client event without another mutation", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("replay");
    const join = await joinCommand({ suffix: "replay", roomId: init.roomId });

    await room.initializeRoom(init);
    const first = await room.stageJoin(join);
    const replay = await room.stageJoin(join);
    const snapshot = await room.getDebugSnapshot();

    expect(replay).toEqual(first);
    expect(snapshot.room).toMatchObject({ roomVersion: 2, serverSeq: 2 });
    expect(snapshot.participants).toHaveLength(1);
  });

  it("rejects a stale sequence without changing canonical state", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("stale");
    const first = await joinCommand({
      suffix: "stale",
      roomId: init.roomId,
      clientSeq: 2,
    });

    await room.initializeRoom(init);
    await room.stageJoin(first);
    const stale = await room.stageJoin({
      ...first,
      envelope: {
        ...first.envelope,
        clientEventId: "different-event-at-old-sequence",
        clientSeq: 1,
      },
    });
    const snapshot = await room.getDebugSnapshot();

    expect(stale).toEqual({ status: "STALE_EVENT" });
    expect(snapshot.room).toMatchObject({ roomVersion: 2, serverSeq: 2 });
    expect(snapshot.participants).toHaveLength(1);
  });

  it("expires a pending stage at the exact half-open lease boundary before a new event", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("lease");
    const first = await joinCommand({ suffix: "lease-a", roomId: init.roomId });
    const second = await joinCommand({
      suffix: "lease-b",
      roomId: init.roomId,
      serverNowMs: first.session.expiresAtMs,
      expiresAtMs: first.session.expiresAtMs + 5_000,
    });

    await room.initializeRoom(init);
    await room.stageJoin(first);
    const secondResult = await room.stageJoin(second);
    const snapshot = await room.getDebugSnapshot();

    expect(secondResult).toMatchObject({ status: "STAGED" });
    expect(snapshot.room).toMatchObject({ roomVersion: 4, serverSeq: 4 });
    expect(snapshot.participants).toEqual([
      expect.objectContaining({
        participantId: first.session.participantId,
        visibilityState: "NEVER_VISIBLE_EXPIRED",
        seatOrdinal: null,
      }),
      expect.objectContaining({
        participantId: second.session.participantId,
        visibilityState: "PENDING_ABUSE_FINALIZE",
        seatOrdinal: null,
      }),
    ]);
  });

  it("closes a room at the exact six-hour boundary before accepting JOIN", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("max-age", TEST_BASE_MS + 10_000);
    const closeAt = init.serverNowMs + 6 * 60 * 60 * 1_000;

    await room.initializeRoom(init);
    const result = await room.stageJoin(
      await joinCommand({
        suffix: "max-age",
        roomId: init.roomId,
        serverNowMs: closeAt,
        expiresAtMs: closeAt + 5_000,
      }),
    );
    const snapshot = await room.getDebugSnapshot();

    expect(result).toEqual({ status: "ROOM_CLOSED" });
    expect(snapshot.room).toMatchObject({
      phase: "CLOSING_DELETE",
      logicalCloseAtMs: closeAt,
      closeReason: "MAX_AGE",
      roomVersion: 2,
      serverSeq: 2,
    });
    expect(snapshot.participants).toHaveLength(0);
  });

  it("counts all access-valid staged participants toward the eight-seat cap", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("capacity");
    await room.initializeRoom(init);

    expect(PROTOTYPE_MAX_PLAYERS).toBe(8);
    for (let index = 1; index <= PROTOTYPE_MAX_PLAYERS; index += 1) {
      await expect(
        room.stageJoin(
          await joinCommand({
            suffix: `capacity-${index}`,
            roomId: init.roomId,
          }),
        ),
      ).resolves.toMatchObject({ status: "STAGED" });
    }
    await expect(
      room.stageJoin(
        await joinCommand({ suffix: `capacity-${PROTOTYPE_MAX_PLAYERS + 1}`, roomId: init.roomId }),
      ),
    ).resolves.toEqual({ status: "ROOM_FULL" });

    const snapshot = await room.getDebugSnapshot();
    expect(snapshot.participants).toHaveLength(PROTOTYPE_MAX_PLAYERS);
    expect(snapshot.room).toMatchObject({ roomVersion: PROTOTYPE_MAX_PLAYERS + 1, serverSeq: PROTOTYPE_MAX_PLAYERS + 1 });
  });

  it("preserves an existing over-cap roster while refusing new admissions", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("legacy-capacity");
    await room.initializeRoom(init);
    for (let index = 1; index <= PROTOTYPE_MAX_PLAYERS; index++) {
      await room.stageJoin(await joinCommand({ suffix: `legacy-${index}`, roomId: init.roomId }));
    }
    // Simulate a ninth participant stored before the admission-limit change.
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(`INSERT INTO participants SELECT
        'legacy-ninth', 'legacy-ninth-candidate', visibility_state, membership,
        presence, 9, 9, ready, score_spectator_locked, age_access_valid,
        age_gate_version, base_consent_valid, ai_consent_valid, photo_consent_valid,
        service_access_valid, sanction_version, client_build_number,
        supported_card_schema_versions_json, 'legacy-ninth-session', session_ref_version,
        'legacy-ninth-attempt', session_lease_expires_at_ms, created_at_ms,
        visible_at_ms, prototype_socket_generation FROM participants LIMIT 1`);
    });
    await room.initializeRoom(init);
    expect((await room.getDebugSnapshot()).participants).toHaveLength(9);
    await expect(room.stageJoin(await joinCommand({ suffix: "legacy-new", roomId: init.roomId })))
      .resolves.toEqual({ status: "ROOM_FULL" });
    await expect(room.stageJoin(await joinCommand({ suffix: "legacy-1", roomId: init.roomId })))
      .resolves.toMatchObject({ status: "STAGED" });
    expect((await room.getDebugSnapshot()).participants).toHaveLength(9);
  });

  it("keeps initialization idempotent and rejects conflicting identity", async () => {
    const room = uniqueRoom();
    const init = initializeCommand("initialize");

    const created = await room.initializeRoom(init);
    const replay = await room.initializeRoom({ ...init, serverNowMs: 9_999_999 });
    const conflict = await room.initializeRoom({
      ...init,
      roomId: "different-room",
    });

    expect(created.status).toBe("CREATED");
    expect(replay).toMatchObject({
      status: "ALREADY_INITIALIZED",
      roomVersion: 1,
      serverSeq: 1,
      roomMaxAgeAtMs: init.serverNowMs + 6 * 60 * 60 * 1_000,
    });
    expect(conflict).toEqual({ status: "INITIALIZATION_CONFLICT" });
  });
});
