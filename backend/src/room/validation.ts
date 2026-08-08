import type {
  ClientEventEnvelope,
  InitializeRoomCommand,
  ParticipantCapabilities,
  PreparedSessionAccessReceipt,
  StageJoinCommand,
} from "./contracts";

const CROCKFORD_BASE32 = /^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{6}$/;
const UINT64_MAX = 18_446_744_073_709_551_615n;

function isOpaqueId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isTimestamp(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isUintVersion(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

export function isCanonicalRoomCode(value: unknown): value is string {
  return typeof value === "string" && CROCKFORD_BASE32.test(value);
}

export function isInitializeRoomCommand(
  value: InitializeRoomCommand,
): boolean {
  return (
    isOpaqueId(value.roomId) &&
    isCanonicalRoomCode(value.roomCode) &&
    isOpaqueId(value.partyId) &&
    isTimestamp(value.serverNowMs)
  );
}

export function isClientEventEnvelope(
  value: ClientEventEnvelope,
): boolean {
  return (
    isOpaqueId(value.clientEventId) &&
    Number.isSafeInteger(value.clientSeq) &&
    value.clientSeq > 0 &&
    isOpaqueId(value.roomId) &&
    value.roundId === null &&
    value.expectedPhase === "LOBBY" &&
    value.eventType === "JOIN"
  );
}

export function isPreparedSessionReceipt(
  value: PreparedSessionAccessReceipt,
): boolean {
  return (
    isOpaqueId(value.sessionRefId) &&
    isUintVersion(value.refVersion) &&
    isOpaqueId(value.abuseSubjectKey) &&
    isOpaqueId(value.installKey) &&
    isOpaqueId(value.roomId) &&
    isOpaqueId(value.candidateId) &&
    isOpaqueId(value.participantId) &&
    isOpaqueId(value.connectionAttemptId) &&
    isOpaqueId(value.connectionId) &&
    isUintVersion(value.sanctionVersion) &&
    isUintVersion(value.ageGateVersion) &&
    isTimestamp(value.expiresAtMs) &&
    /^[0-9a-f]{64}$/.test(value.receiptMac)
  );
}

export function canonicalizeCapabilities(
  value: ParticipantCapabilities,
): ParticipantCapabilities | null {
  if (!/^(0|[1-9][0-9]*)$/.test(value.clientBuildNumber)) {
    return null;
  }

  const build = BigInt(value.clientBuildNumber);
  if (build > UINT64_MAX) {
    return null;
  }

  if (
    !Array.isArray(value.supportedCardSchemaVersions) ||
    value.supportedCardSchemaVersions.some(
      (version) => !Number.isSafeInteger(version) || version < 0,
    )
  ) {
    return null;
  }

  const versions = [...new Set(value.supportedCardSchemaVersions)].sort(
    (left, right) => left - right,
  );
  if (versions.length !== value.supportedCardSchemaVersions.length) {
    return null;
  }
  if (
    versions.some(
      (version, index) => version !== value.supportedCardSchemaVersions[index],
    )
  ) {
    return null;
  }

  return {
    clientBuildNumber: value.clientBuildNumber,
    supportedCardSchemaVersions: versions,
  };
}

export function isStageJoinCommand(value: StageJoinCommand): boolean {
  return (
    isClientEventEnvelope(value.envelope) &&
    isPreparedSessionReceipt(value.session) &&
    canonicalizeCapabilities(value.capabilities) !== null &&
    typeof value.access.ageAccessValid === "boolean" &&
    typeof value.access.baseConsentValid === "boolean" &&
    typeof value.access.aiConsentValid === "boolean" &&
    typeof value.access.photoConsentValid === "boolean" &&
    typeof value.access.serviceAccessValid === "boolean" &&
    isTimestamp(value.serverNowMs)
  );
}
