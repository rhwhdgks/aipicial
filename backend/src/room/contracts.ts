export const ROOM_MAX_AGE_MS = 6 * 60 * 60 * 1_000;
export const SESSION_STAGE_PRIORITY = 52;
export const ROOM_MAX_AGE_PRIORITY = 0;

export type RoomPhase =
  | "LOBBY"
  | "GAME_SELECT"
  | "INSTRUCTIONS"
  | "FINAL"
  | "CLOSING_DELETE"
  | "CLOSED";

export interface ClientEventEnvelope {
  readonly clientEventId: string;
  readonly clientSeq: number;
  readonly roomId: string;
  readonly roundId: string | null;
  readonly expectedPhase: RoomPhase;
  readonly eventType: "JOIN";
}

export interface InitializeRoomCommand {
  readonly roomId: string;
  readonly roomCode: string;
  readonly partyId: string;
  readonly serverNowMs: number;
}

export interface PreparedSessionAccessReceipt {
  readonly sessionRefId: string;
  readonly refVersion: number;
  readonly abuseSubjectKey: string;
  readonly installKey: string;
  readonly roomId: string;
  readonly candidateId: string;
  readonly participantId: string;
  readonly connectionAttemptId: string;
  readonly connectionId: string;
  readonly sanctionVersion: number;
  readonly ageGateVersion: number;
  readonly expiresAtMs: number;
  readonly receiptMac: string;
}

export interface FinalizedSessionAccessReceipt
  extends PreparedSessionAccessReceipt {
  readonly finalizedAtMs: number;
  readonly receiptMac: string;
}

export interface CommittedMatchReceipt {
  readonly sessionRefId: string;
  readonly refVersion: number;
  readonly roomId: string;
  readonly participantId: string;
  readonly connectionAttemptId: string;
  readonly roomCommitVersion: number;
  readonly sanctionVersion: number;
  readonly ageGateVersion: number;
  readonly committedAtMs: number;
  readonly receiptMac: string;
}

export interface SessionActiveReceipt extends CommittedMatchReceipt {
  readonly activatedAtMs: number;
  readonly receiptMac: string;
}

export interface ParticipantCapabilities {
  readonly clientBuildNumber: string;
  readonly supportedCardSchemaVersions: readonly number[];
}

export interface StageJoinCommand {
  readonly envelope: ClientEventEnvelope;
  readonly session: PreparedSessionAccessReceipt;
  readonly capabilities: ParticipantCapabilities;
  readonly access: {
    readonly ageAccessValid: boolean;
    readonly baseConsentValid: boolean;
    readonly aiConsentValid: boolean;
    readonly photoConsentValid: boolean;
    readonly serviceAccessValid: boolean;
  };
  readonly serverNowMs: number;
}

export type InitializeRoomResult =
  | {
      readonly status: "CREATED" | "ALREADY_INITIALIZED";
      readonly roomId: string;
      readonly phase: "LOBBY";
      readonly roomVersion: number;
      readonly serverSeq: number;
      readonly roomMaxAgeAtMs: number;
    }
  | { readonly status: "INVALID_COMMAND" | "INITIALIZATION_CONFLICT" };

export type StageJoinResult =
  | {
      readonly status: "STAGED";
      readonly participantId: string;
      readonly visibilityState: "PENDING_ABUSE_FINALIZE";
      readonly roomVersion: number;
      readonly serverSeq: number;
      readonly visible: false;
    }
  | {
      readonly status:
        | "STALE_EVENT"
        | "ROOM_NOT_INITIALIZED"
        | "ROOM_CLOSED"
        | "ROOM_FULL"
        | "SESSION_LEASE_EXPIRED"
        | "ACCESS_NOT_ELIGIBLE"
        | "PHASE_MISMATCH"
        | "INVALID_COMMAND";
    };


export type CommitStagedJoinResult =
  | {
      readonly status: "COMMITTED_MATCH";
      readonly receipt: CommittedMatchReceipt;
      readonly visible: false;
    }
  | {
      readonly status:
        | "INVALID_RECEIPT"
        | "ROOM_NOT_INITIALIZED"
        | "ROOM_CLOSED"
        | "ACCESS_NOT_ELIGIBLE"
        | "STAGE_NOT_FOUND"
        | "STAGE_TERMINAL";
    };

export type MakeJoinVisibleResult =
  | {
      readonly status: "VISIBLE";
      readonly participantId: string;
      readonly seatOrdinal: number;
      readonly joinOrder: number;
      readonly membership: "ACTIVE" | "OBSERVER";
      readonly presence: "CONNECTED";
      readonly roomVersion: number;
      readonly serverSeq: number;
    }
  | {
      readonly status:
        | "INVALID_RECEIPT"
        | "PROTOTYPE_IDENTITY_INVALID"
        | "ROOM_NOT_INITIALIZED"
        | "ROOM_CLOSED"
        | "ACCESS_NOT_ELIGIBLE"
        | "STAGE_NOT_FOUND"
        | "STAGE_TERMINAL";
    };

export interface DebugRoomSnapshot {
  readonly room: null | {
    readonly roomId: string;
    readonly roomCode: string;
    readonly partyId: string;
    readonly phase: RoomPhase;
    readonly roomVersion: number;
    readonly serverSeq: number;
    readonly roomCreatedAtMs: number;
    readonly logicalCloseAtMs: number | null;
    readonly closeReason: string | null;
    readonly nextSeatOrdinal: number;
    readonly hostParticipantId: string | null;
    readonly roomConnectionEpoch: number;
  };
  readonly participants: readonly {
    readonly participantId: string;
    readonly candidateId: string;
    readonly visibilityState: string;
    readonly seatOrdinal: number | null;
    readonly joinOrder: number | null;
    readonly membership: string | null;
    readonly presence: string | null;
    readonly connectionEpoch: number;
    readonly activeConnectionId: string | null;
  }[];
  readonly dueEvents: readonly {
    readonly eventKind: string;
    readonly dueAtMs: number;
    readonly canonicalPriority: number;
    readonly scopeId: string;
  }[];
}
