import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import type { StageJoinCommand } from "../src/room/contracts";

const BASE_MS = Date.now() + 120_000;

function handles() {
  return {
    gate: env.ABUSE_GATE_DO.get(env.ABUSE_GATE_DO.newUniqueId()),
    room: env.ROOM_DO.get(env.ROOM_DO.newUniqueId()),
  };
}

function prepareCommand(suffix: string, serverNowMs = BASE_MS) {
  return {
    sessionRefId: `session-${suffix}`,
    abuseSubjectKey: `subject-${suffix}`,
    installKey: `install-${suffix}`,
    roomId: `room-${suffix}`,
    candidateId: `candidate-${suffix}`,
    participantId: `participant-${suffix}`,
    connectionAttemptId: `attempt-${suffix}`,
    connectionId: `connection-${suffix}`,
    serverNowMs,
  } as const;
}

async function prepareVerified(
  gate: ReturnType<typeof handles>["gate"],
  suffix: string,
  serverNowMs = BASE_MS,
) {
  const command = prepareCommand(suffix, serverNowMs);
  await expect(
    gate.commitVerifiedSubjectAccess({
      verificationReceiptId: `verified-${suffix}`,
      abuseSubjectKey: command.abuseSubjectKey,
      installKey: command.installKey,
      sanctionState: "NONE",
      sanctionVersion: 3,
      ageState: "VALID",
      ageGateVersion: 5,
      serverNowMs,
    }),
  ).resolves.toEqual({ status: "COMMITTED" });
  const prepared = await gate.prepareSessionAccess(command);
  expect(prepared.status).toBe("PREPARED");
  if (!("receipt" in prepared)) throw new Error("PREPARE_FAILED");
  return prepared.receipt;
}

function joinCommand(
  receipt: Awaited<ReturnType<typeof prepareVerified>>,
  aiConsentValid = true,
): StageJoinCommand {
  return {
    envelope: {
      clientEventId: `join-${receipt.sessionRefId}`,
      clientSeq: 1,
      roomId: receipt.roomId,
      roundId: null,
      expectedPhase: "LOBBY",
      eventType: "JOIN",
    },
    session: receipt,
    capabilities: {
      clientBuildNumber: "10",
      supportedCardSchemaVersions: [1],
    },
    access: {
      ageAccessValid: true,
      baseConsentValid: true,
      aiConsentValid,
      photoConsentValid: false,
      serviceAccessValid: true,
    },
    serverNowMs: BASE_MS + 500,
  };
}

describe("three-authority session admission saga", () => {
  it("reaches VISIBLE only after the exact persisted ACTIVE receipt", async () => {
    const { gate, room } = handles();
    const prepared = await prepareVerified(gate, "happy");

    await expect(
      room.initializeRoom({
        roomId: prepared.roomId,
        roomCode: "8M4N6R",
        partyId: "party-happy",
        serverNowMs: BASE_MS,
      }),
    ).resolves.toMatchObject({ status: "CREATED" });
    await expect(room.stageJoin(joinCommand(prepared))).resolves.toMatchObject({
      status: "STAGED",
      visible: false,
    });

    const finalized = await gate.finalizeSessionAccess({
      receipt: prepared,
      serverNowMs: BASE_MS + 1_000,
    });
    expect(finalized.status).toBe("FINALIZED");
    if (!("receipt" in finalized)) throw new Error("FINALIZE_FAILED");

    const committed = await room.commitStagedJoin({
      receipt: finalized.receipt,
      serverNowMs: BASE_MS + 1_500,
    });
    expect(committed.status).toBe("COMMITTED_MATCH");
    if (!("receipt" in committed)) throw new Error("ROOM_COMMIT_FAILED");

    await expect(
      gate.recordRoomCommitted({
        receipt: committed.receipt,
        serverNowMs: BASE_MS + 2_000,
      }),
    ).resolves.toEqual({ status: "RECORDED" });

    const active = await gate.activateSessionRefIfCurrent({
      receipt: committed.receipt,
      serverNowMs: BASE_MS + 2_500,
    });
    expect(active.status).toBe("ACTIVE");
    if (!("receipt" in active)) throw new Error("ACTIVATION_FAILED");

    const visible = await room.makeStagedJoinVisible({
      receipt: active.receipt,
      serverNowMs: BASE_MS + 3_000,
    });
    expect(visible).toEqual({
      status: "VISIBLE",
      participantId: prepared.participantId,
      seatOrdinal: 1,
      joinOrder: 1,
      membership: "ACTIVE",
      presence: "CONNECTED",
      roomVersion: 4,
      serverSeq: 4,
    });

    const roomSnapshot = await room.getDebugSnapshot();
    const gateSnapshot = await gate.getDebugSnapshot();
    expect(roomSnapshot.room).toMatchObject({
      nextSeatOrdinal: 2,
      roomConnectionEpoch: 1,
    });
    expect(roomSnapshot.participants).toEqual([
      expect.objectContaining({
        visibilityState: "VISIBLE",
        seatOrdinal: 1,
        membership: "ACTIVE",
        presence: "CONNECTED",
        connectionEpoch: 1,
        activeConnectionId: prepared.connectionId,
      }),
    ]);
    expect(gateSnapshot.sessionRefs).toEqual([
      expect.objectContaining({
        state: "ACTIVE",
        roomCommitVersion: 3,
      }),
    ]);
  });

  it("converges after every response is replayed without a second effect", async () => {
    const { gate, room } = handles();
    const prepared = await prepareVerified(gate, "replay");
    await room.initializeRoom({
      roomId: prepared.roomId,
      roomCode: "9N5P7S",
      partyId: "party-replay",
      serverNowMs: BASE_MS,
    });
    await room.stageJoin(joinCommand(prepared));

    const finalized = await gate.finalizeSessionAccess({
      receipt: prepared,
      serverNowMs: BASE_MS + 1_000,
    });
    if (!("receipt" in finalized)) throw new Error("FINALIZE_FAILED");
    const finalizedReplay = await gate.finalizeSessionAccess({
      receipt: prepared,
      serverNowMs: BASE_MS + 1_100,
    });
    expect(finalizedReplay).toEqual({
      status: "ALREADY_FINALIZED",
      receipt: finalized.receipt,
    });

    const committed = await room.commitStagedJoin({
      receipt: finalized.receipt,
      serverNowMs: BASE_MS + 1_500,
    });
    if (!("receipt" in committed)) throw new Error("COMMIT_FAILED");
    const committedReplay = await room.commitStagedJoin({
      receipt: finalized.receipt,
      serverNowMs: BASE_MS + 1_900,
    });
    expect(committedReplay).toEqual(committed);

    await gate.recordRoomCommitted({
      receipt: committed.receipt,
      serverNowMs: BASE_MS + 2_000,
    });
    await expect(
      gate.recordRoomCommitted({
        receipt: committed.receipt,
        serverNowMs: BASE_MS + 2_100,
      }),
    ).resolves.toEqual({ status: "ALREADY_RECORDED" });

    const active = await gate.activateSessionRefIfCurrent({
      receipt: committed.receipt,
      serverNowMs: BASE_MS + 2_500,
    });
    if (!("receipt" in active)) throw new Error("ACTIVATE_FAILED");
    await expect(
      gate.activateSessionRefIfCurrent({
        receipt: committed.receipt,
        serverNowMs: BASE_MS + 2_700,
      }),
    ).resolves.toEqual({
      status: "ALREADY_ACTIVE",
      receipt: active.receipt,
    });

    const visible = await room.makeStagedJoinVisible({
      receipt: active.receipt,
      serverNowMs: BASE_MS + 3_000,
    });
    await expect(
      room.makeStagedJoinVisible({
        receipt: active.receipt,
        serverNowMs: BASE_MS + 3_200,
      }),
    ).resolves.toEqual(visible);
    expect((await room.getDebugSnapshot()).room).toMatchObject({
      roomVersion: 4,
      serverSeq: 4,
      nextSeatOrdinal: 2,
    });
  });

  it("cancels only a still-PENDING ref at the exact five-second boundary", async () => {
    const { gate } = handles();
    const prepared = await prepareVerified(gate, "pending-expiry");

    await expect(
      gate.finalizeSessionAccess({
        receipt: prepared,
        serverNowMs: prepared.expiresAtMs,
      }),
    ).resolves.toEqual({ status: "REF_TERMINAL" });
    expect((await gate.getDebugSnapshot()).sessionRefs).toEqual([
      expect.objectContaining({ state: "CANCEL_PENDING" }),
    ]);
  });

  it("does not time-cancel a ref finalized and room-committed before lease expiry", async () => {
    const { gate, room } = handles();
    const prepared = await prepareVerified(gate, "late-active");
    await room.initializeRoom({
      roomId: prepared.roomId,
      roomCode: "6R2T8V",
      partyId: "party-late-active",
      serverNowMs: BASE_MS,
    });
    await room.stageJoin(joinCommand(prepared));

    const finalized = await gate.finalizeSessionAccess({
      receipt: prepared,
      serverNowMs: BASE_MS + 1_000,
    });
    if (!("receipt" in finalized)) throw new Error("FINALIZE_FAILED");
    const committed = await room.commitStagedJoin({
      receipt: finalized.receipt,
      serverNowMs: BASE_MS + 2_000,
    });
    if (!("receipt" in committed)) throw new Error("COMMIT_FAILED");
    await gate.recordRoomCommitted({
      receipt: committed.receipt,
      serverNowMs: BASE_MS + 2_500,
    });

    const active = await gate.activateSessionRefIfCurrent({
      receipt: committed.receipt,
      serverNowMs: prepared.expiresAtMs + 1,
    });
    expect(active.status).toBe("ACTIVE");
    if (!("receipt" in active)) throw new Error("ACTIVATE_FAILED");
    await expect(
      room.makeStagedJoinVisible({
        receipt: active.receipt,
        serverNowMs: prepared.expiresAtMs + 2,
      }),
    ).resolves.toMatchObject({ status: "VISIBLE" });
  });

  it("rejects tampered cross-authority receipts without state mutation", async () => {
    const { gate, room } = handles();
    const prepared = await prepareVerified(gate, "tamper");
    await room.initializeRoom({
      roomId: prepared.roomId,
      roomCode: "5S2V8X",
      partyId: "party-tamper",
      serverNowMs: BASE_MS,
    });
    await room.stageJoin(joinCommand(prepared));
    const finalized = await gate.finalizeSessionAccess({
      receipt: prepared,
      serverNowMs: BASE_MS + 1_000,
    });
    if (!("receipt" in finalized)) throw new Error("FINALIZE_FAILED");

    await expect(
      room.commitStagedJoin({
        receipt: {
          ...finalized.receipt,
          participantId: "attacker-controlled-participant",
        },
        serverNowMs: BASE_MS + 1_500,
      }),
    ).resolves.toEqual({ status: "INVALID_RECEIPT" });
    expect((await room.getDebugSnapshot()).participants[0]).toMatchObject({
      visibilityState: "PENDING_ABUSE_FINALIZE",
      seatOrdinal: null,
    });
  });

  it("fails closed when the subject access authority is unknown", async () => {
    const { gate } = handles();
    await expect(
      gate.prepareSessionAccess(prepareCommand("unknown")),
    ).resolves.toEqual({ status: "ACCESS_UNKNOWN" });
    expect((await gate.getDebugSnapshot()).sessionRefs).toHaveLength(0);
  });
});
