import type { PrototypeSnapshot } from "./contracts";
import { issuePrototypeToken, prototypeOpaqueKey } from "./auth";
import { prototypeNicknameIsBlocked } from "./content-filter";
import {
  isPrototypeRoomCode,
  PROTOTYPE_ROOM_CODE_ALPHABET,
  PROTOTYPE_ROOM_CODE_LENGTH,
} from "./room-code";

const ROOM_MAX_AGE_MS = 6 * 60 * 60 * 1_000;

export interface PrototypeJoinResponse {
  readonly roomCode: string;
  readonly participantId: string;
  readonly token: string;
  readonly snapshot: PrototypeSnapshot;
}

function randomCode(): string {
  const size = PROTOTYPE_ROOM_CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let code = "";
  while (code.length < PROTOTYPE_ROOM_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(PROTOTYPE_ROOM_CODE_LENGTH))) {
      if (byte >= limit) continue;
      code += PROTOTYPE_ROOM_CODE_ALPHABET[byte % size];
      if (code.length === PROTOTYPE_ROOM_CODE_LENGTH) break;
    }
  }
  return code;
}

function prototypeDisplayNameIsValid(value: string): boolean {
  const displayName = value.normalize("NFC").trim();
  const graphemeCount = [
    ...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(displayName),
  ].length;
  return displayName.length > 0 && graphemeCount <= 12 &&
    !/[\u0000-\u001f\u007f\r\n]/u.test(displayName);
}

export function normalizePrototypeCode(value: string): string | null {
  const code = value.trim().toUpperCase();
  return isPrototypeRoomCode(code) ? code : null;
}

function roomHandle(env: Env, code: string) {
  // A location hint is only best-effort and still placed Korean playtests in
  // Hong Kong, where the unpaid Gemini Developer API rejected requests with
  // FAILED_PRECONDITION. The US jurisdiction is an actual placement boundary.
  const namespace = env.PROTOTYPE_ROOM_JURISDICTION === "us"
    ? env.ROOM_DO.jurisdiction("us")
    : env.ROOM_DO;
  return namespace.get(namespace.idFromName(`prototype-room:${code}`));
}

export async function createPrototypeRoom(
  env: Env,
  displayName: string,
  installId: string,
): Promise<PrototypeJoinResponse> {
  if (!prototypeDisplayNameIsValid(displayName)) {
    throw new Error("INVALID_DISPLAY_NAME");
  }
  if (prototypeNicknameIsBlocked(displayName)) throw new Error("NAME_NOT_ALLOWED");
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roomCode = randomCode();
    const roomId = `prototype-room:${roomCode}`;
    const created = await roomHandle(env, roomCode).initializeRoom({
      roomId,
      roomCode,
      partyId: crypto.randomUUID(),
      serverNowMs: Date.now(),
    });
    if (created.status === "CREATED") {
      return completePrototypeJoin({
        env,
        roomCode,
        roomId,
        roomCreatedAtMs: created.roomMaxAgeAtMs - ROOM_MAX_AGE_MS,
        displayName,
        installId,
      });
    }
  }
  throw new Error("PROTOTYPE_ROOM_CODE_EXHAUSTED");
}

export async function joinPrototypeRoom(
  env: Env,
  rawCode: string,
  displayName: string,
  installId: string,
): Promise<PrototypeJoinResponse> {
  if (!prototypeDisplayNameIsValid(displayName)) {
    throw new Error("INVALID_DISPLAY_NAME");
  }
  if (prototypeNicknameIsBlocked(displayName)) throw new Error("NAME_NOT_ALLOWED");
  const roomCode = normalizePrototypeCode(rawCode);
  if (roomCode === null) throw new Error("ROOM_NOT_FOUND");
  const roomId = `prototype-room:${roomCode}`;
  const room = roomHandle(env, roomCode);
  const roomSnapshot = await room.getDebugSnapshot();
  if (roomSnapshot.room?.roomId !== roomId || roomSnapshot.room.logicalCloseAtMs !== null) {
    throw new Error("ROOM_NOT_FOUND");
  }

  return completePrototypeJoin({
    env,
    roomCode,
    roomId,
    roomCreatedAtMs: roomSnapshot.room.roomCreatedAtMs,
    displayName,
    installId,
  });
}

async function completePrototypeJoin(input: {
  readonly env: Env;
  readonly roomCode: string;
  readonly roomId: string;
  readonly roomCreatedAtMs: number;
  readonly displayName: string;
  readonly installId: string;
}): Promise<PrototypeJoinResponse> {
  const { env, roomCode, roomId, roomCreatedAtMs, displayName, installId } = input;
  const room = roomHandle(env, roomCode);

  const now = Date.now();
  const [abuseSubjectKey, installKey] = await Promise.all([
    prototypeOpaqueKey(env.SESSION_RECEIPT_HMAC_KEY, "SUBJECT", installId),
    prototypeOpaqueKey(env.SESSION_RECEIPT_HMAC_KEY, "INSTALL", installId),
  ]);
  // Suspended installs stay out of every room; removed or host-blocked ones out of this one.
  const safety = prototypeSafetyHandle(env);
  const context = await room.getPrototypeAdmissionContext(installKey);
  if (context.kicked) throw new Error("ROOM_UNAVAILABLE");
  const [admission, blockedInstallKeys] = await Promise.all([
    safety.checkPrototypeAdmission({
      installKey,
      hostInstallKey: context.hostInstallKey,
      serverNowMs: now,
    }),
    safety.prototypeBlockedInstallKeys(installKey),
  ]);
  if (admission.sanctioned) throw new Error("ACCESS_SUSPENDED");
  if (admission.blockedByHost) throw new Error("ROOM_UNAVAILABLE");
  const withViewerBlocks = async (
    participantId: string,
    snapshot: PrototypeSnapshot,
  ): Promise<PrototypeSnapshot> => {
    if (blockedInstallKeys.length === 0) return snapshot;
    await room.setPrototypeViewerBlocks({ participantId, blockedInstallKeys });
    return (await room.getPrototypeSnapshot(participantId)) ?? snapshot;
  };

  const resumed = await room.resumePrototypeParticipantByInstall({
    installKey,
    displayName,
    serverNowMs: now,
  });
  if (resumed.status === "OK") {
    const token = await issuePrototypeToken(env.SESSION_RECEIPT_HMAC_KEY, {
      version: 1,
      roomCode,
      roomId,
      participantId: resumed.participantId,
      expiresAtMs: Math.min(now + ROOM_MAX_AGE_MS, roomCreatedAtMs + ROOM_MAX_AGE_MS),
    });
    return {
      roomCode,
      participantId: resumed.participantId,
      token,
      snapshot: await withViewerBlocks(resumed.participantId, resumed.snapshot),
    };
  }
  if (resumed.status !== "NOT_FOUND") throw new Error(resumed.status);
  const gate = env.ABUSE_GATE_DO.get(
    env.ABUSE_GATE_DO.idFromName("prototype-development"),
  );
  const participantId = crypto.randomUUID();
  const prepared = await gate.commitAndPreparePrototypeSessionAccess({
    access: {
      verificationReceiptId: `prototype:${abuseSubjectKey}`,
      abuseSubjectKey,
      installKey,
      sanctionState: "NONE",
      sanctionVersion: 1,
      ageState: "VALID",
      ageGateVersion: 1,
      serverNowMs: now,
    },
    session: {
      sessionRefId: crypto.randomUUID(),
      abuseSubjectKey,
      installKey,
      roomId,
      candidateId: crypto.randomUUID(),
      participantId,
      connectionAttemptId: crypto.randomUUID(),
      connectionId: crypto.randomUUID(),
      serverNowMs: now,
    },
  });
  if (!("receipt" in prepared)) throw new Error("ACCESS_NOT_ELIGIBLE");

  const staged = await room.stageJoin({
    envelope: {
      clientEventId: crypto.randomUUID(),
      clientSeq: 1,
      roomId,
      roundId: null,
      expectedPhase: "LOBBY",
      eventType: "JOIN",
    },
    session: prepared.receipt,
    capabilities: {
      clientBuildNumber: "1",
      supportedCardSchemaVersions: [1],
    },
    access: {
      ageAccessValid: true,
      baseConsentValid: true,
      aiConsentValid: true,
      photoConsentValid: false,
      serviceAccessValid: true,
    },
    serverNowMs: Date.now(),
  });
  if (staged.status !== "STAGED") throw new Error(staged.status);

  const finalized = await gate.finalizeSessionAccess({
    receipt: prepared.receipt,
    serverNowMs: Date.now(),
  });
  if (!("receipt" in finalized)) throw new Error(finalized.status);
  const committed = await room.commitStagedJoin({
    receipt: finalized.receipt,
    serverNowMs: Date.now(),
  });
  if (!("receipt" in committed)) throw new Error(committed.status);
  const active = await gate.recordAndActivatePrototypeSessionAccess({
    receipt: committed.receipt,
    serverNowMs: Date.now(),
  });
  if (!("receipt" in active)) throw new Error(active.status);
  const visible = await room.makePrototypeJoinVisibleAndSnapshot({
    receipt: active.receipt,
    serverNowMs: Date.now(),
    displayName,
  });
  if (!("snapshot" in visible)) {
    throw new Error(
      visible.status === "INVALID" || visible.status === "PROTOTYPE_IDENTITY_INVALID"
        ? "INVALID_DISPLAY_NAME"
        : visible.status,
    );
  }
  const token = await issuePrototypeToken(env.SESSION_RECEIPT_HMAC_KEY, {
    version: 1,
    roomCode,
    roomId,
    participantId,
    expiresAtMs: Math.min(now + ROOM_MAX_AGE_MS, roomCreatedAtMs + ROOM_MAX_AGE_MS),
  });
  return {
    roomCode,
    participantId,
    token,
    snapshot: await withViewerBlocks(participantId, visible.snapshot),
  };
}

export function prototypeRoomHandle(env: Env, roomCode: string) {
  return roomHandle(env, roomCode);
}

/** The single store for reports, blocks and suspensions, kept in the rooms' jurisdiction. */
export function prototypeSafetyHandle(env: Env) {
  const namespace = env.PROTOTYPE_ROOM_JURISDICTION === "us"
    ? env.EVIDENCE_COORDINATOR_DO.jurisdiction("us")
    : env.EVIDENCE_COORDINATOR_DO;
  return namespace.get(namespace.idFromName("prototype-safety"));
}
