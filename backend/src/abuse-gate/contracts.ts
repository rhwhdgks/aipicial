import type {
  CommittedMatchReceipt,
  FinalizedSessionAccessReceipt,
  PreparedSessionAccessReceipt,
  SessionActiveReceipt,
} from "../room/contracts";

export interface CommitVerifiedSubjectAccessCommand {
  readonly verificationReceiptId: string;
  readonly abuseSubjectKey: string;
  readonly installKey: string;
  readonly sanctionState: "NONE";
  readonly sanctionVersion: number;
  readonly ageState: "VALID";
  readonly ageGateVersion: number;
  readonly serverNowMs: number;
}

export type CommitVerifiedSubjectAccessResult =
  | { readonly status: "COMMITTED" | "ALREADY_COMMITTED" }
  | { readonly status: "INVALID_COMMAND" | "ACCESS_STATE_CONFLICT" };

export interface PrepareSessionAccessCommand {
  readonly sessionRefId: string;
  readonly abuseSubjectKey: string;
  readonly installKey: string;
  readonly roomId: string;
  readonly candidateId: string;
  readonly participantId: string;
  readonly connectionAttemptId: string;
  readonly connectionId: string;
  readonly serverNowMs: number;
}

export type PrepareSessionAccessResult =
  | {
      readonly status: "PREPARED" | "ALREADY_PREPARED";
      readonly receipt: PreparedSessionAccessReceipt;
    }
  | {
      readonly status:
        | "INVALID_COMMAND"
        | "ACCESS_UNKNOWN"
        | "ACCESS_NOT_ELIGIBLE"
        | "ATTEMPT_CONFLICT"
        | "ATTEMPT_TERMINAL";
    };

export interface FinalizeSessionAccessCommand {
  readonly receipt: PreparedSessionAccessReceipt;
  readonly serverNowMs: number;
}

export type FinalizeSessionAccessResult =
  | {
      readonly status: "FINALIZED" | "ALREADY_FINALIZED";
      readonly receipt: FinalizedSessionAccessReceipt;
    }
  | {
      readonly status:
        | "INVALID_RECEIPT"
        | "REF_NOT_FOUND"
        | "ACCESS_UNKNOWN_HOLD"
        | "ACCESS_FENCED"
        | "REF_TERMINAL";
    };

export interface RecordRoomCommittedCommand {
  readonly receipt: CommittedMatchReceipt;
  readonly serverNowMs: number;
}

export type RecordRoomCommittedResult =
  | { readonly status: "RECORDED" | "ALREADY_RECORDED" }
  | {
      readonly status:
        | "INVALID_RECEIPT"
        | "REF_NOT_FOUND"
        | "REF_NOT_FINALIZED"
        | "REF_TERMINAL";
    };

export interface ActivateSessionCommand {
  readonly receipt: CommittedMatchReceipt;
  readonly serverNowMs: number;
}

export type ActivateSessionResult =
  | {
      readonly status: "ACTIVE" | "ALREADY_ACTIVE";
      readonly receipt: SessionActiveReceipt;
    }
  | {
      readonly status:
        | "INVALID_RECEIPT"
        | "REF_NOT_FOUND"
        | "REF_NOT_ROOM_COMMITTED"
        | "ACCESS_UNKNOWN_HOLD"
        | "ACCESS_FENCED"
        | "REF_TERMINAL";
    };

export interface DebugAbuseGateSnapshot {
  readonly subjects: readonly {
    readonly abuseSubjectKey: string;
    readonly sanctionState: string;
    readonly sanctionVersion: number;
    readonly ageState: string;
    readonly ageGateVersion: number;
  }[];
  readonly sessionRefs: readonly {
    readonly sessionRefId: string;
    readonly state: string;
    readonly participantId: string;
    readonly roomId: string;
    readonly expiresAtMs: number;
    readonly roomCommitVersion: number | null;
    readonly activatedAtMs: number | null;
  }[];
  readonly outbox: readonly {
    readonly outboxId: string;
    readonly kind: string;
    readonly sessionRefId: string;
  }[];
}
