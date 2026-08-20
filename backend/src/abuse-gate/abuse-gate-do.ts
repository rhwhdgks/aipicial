import { DurableObject } from "cloudflare:workers";

import type {
  CommittedMatchReceipt,
  FinalizedSessionAccessReceipt,
  PreparedSessionAccessReceipt,
  SessionActiveReceipt,
} from "../room/contracts";
import { stableDueEventIdHex } from "../room/stable-due-event-id";
import {
  activeReceiptFields,
  committedMatchFields,
  finalizedReceiptFields,
  preparedReceiptFields,
} from "../shared/session-receipt-fields";
import {
  signSessionReceipt,
  verifySessionReceipt,
} from "../shared/receipt-signing";
import { serviceNotReady } from "../shared/http";
import type {
  ActivateSessionCommand,
  ActivateSessionResult,
  CommitVerifiedSubjectAccessCommand,
  CommitVerifiedSubjectAccessResult,
  DebugAbuseGateSnapshot,
  FinalizeSessionAccessCommand,
  FinalizeSessionAccessResult,
  PrepareSessionAccessCommand,
  PrepareSessionAccessResult,
  RecordRoomCommittedCommand,
  RecordRoomCommittedResult,
} from "./contracts";
import { initializeAbuseGateSchema } from "./schema";

const SESSION_LEASE_MS = 5_000;
const SESSION_LEASE_PRIORITY = 10;
const NONTERMINAL = new Set([
  "PENDING",
  "FINALIZED_PENDING_ROOM_COMMIT",
  "ROOM_COMMITTED_PENDING_GATE_ACTIVE",
]);

interface SubjectRow extends Record<string, SqlStorageValue> {
  abuse_subject_key: string;
  install_key: string;
  sanction_state: string;
  sanction_version: number;
  age_state: string;
  age_gate_version: number;
}

interface SessionRow extends Record<string, SqlStorageValue> {
  session_ref_id: string;
  ref_version: number;
  abuse_subject_key: string;
  install_key: string;
  room_id: string;
  candidate_id: string;
  participant_id: string;
  connection_attempt_id: string;
  connection_id: string;
  sanction_version: number;
  age_gate_version: number;
  state: string;
  expires_at_ms: number;
  finalized_at_ms: number | null;
  room_commit_version: number | null;
  room_committed_at_ms: number | null;
  committed_match_receipt_mac: string | null;
  activated_at_ms: number | null;
  active_receipt_mac: string | null;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isUint(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isTime(value: unknown): value is number {
  return isUint(value);
}

function preparedBase(row: SessionRow): Omit<PreparedSessionAccessReceipt, "receiptMac"> {
  return {
    sessionRefId: row.session_ref_id,
    refVersion: row.ref_version,
    abuseSubjectKey: row.abuse_subject_key,
    installKey: row.install_key,
    roomId: row.room_id,
    candidateId: row.candidate_id,
    participantId: row.participant_id,
    connectionAttemptId: row.connection_attempt_id,
    connectionId: row.connection_id,
    sanctionVersion: row.sanction_version,
    ageGateVersion: row.age_gate_version,
    expiresAtMs: row.expires_at_ms,
  };
}

export class AbuseGateDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      initializeAbuseGateSchema(ctx.storage.sql);
      await this.rescheduleAlarm();
    });
  }

  /**
   * Persistence boundary for an already verified age declaration. The caller
   * must verify the platform proof before invoking this internal RPC.
   */
  async commitVerifiedSubjectAccess(
    command: CommitVerifiedSubjectAccessCommand,
  ): Promise<CommitVerifiedSubjectAccessResult> {
    if (
      !isId(command.verificationReceiptId) ||
      !isId(command.abuseSubjectKey) ||
      !isId(command.installKey) ||
      command.sanctionState !== "NONE" ||
      !isUint(command.sanctionVersion) ||
      command.ageState !== "VALID" ||
      !isUint(command.ageGateVersion) ||
      !isTime(command.serverNowMs)
    ) {
      return { status: "INVALID_COMMAND" };
    }

    return this.ctx.storage.transactionSync(() => {
      const existing = this.readSubject(command.abuseSubjectKey);
      if (existing !== null) {
        if (
          existing.install_key === command.installKey &&
          existing.sanction_state === command.sanctionState &&
          existing.sanction_version === command.sanctionVersion &&
          existing.age_state === command.ageState &&
          existing.age_gate_version === command.ageGateVersion
        ) {
          return { status: "ALREADY_COMMITTED" } as const;
        }
        return { status: "ACCESS_STATE_CONFLICT" } as const;
      }
      this.ctx.storage.sql.exec(
        `INSERT INTO subject_access(
          abuse_subject_key, install_key, verification_receipt_id,
          sanction_state, sanction_version, age_state, age_gate_version,
          committed_at_ms
        ) VALUES (?, ?, ?, 'NONE', ?, 'VALID', ?, ?)`,
        command.abuseSubjectKey,
        command.installKey,
        command.verificationReceiptId,
        command.sanctionVersion,
        command.ageGateVersion,
        command.serverNowMs,
      );
      return { status: "COMMITTED" } as const;
    });
  }

  /**
   * Playtest admission shortcut. It preserves the exact subject-commit then
   * session-prepare order while avoiding a second cross-region RPC.
   */
  async commitAndPreparePrototypeSessionAccess(input: {
    readonly access: CommitVerifiedSubjectAccessCommand;
    readonly session: PrepareSessionAccessCommand;
  }): Promise<CommitVerifiedSubjectAccessResult | PrepareSessionAccessResult> {
    const access = await this.commitVerifiedSubjectAccess(input.access);
    if (access.status !== "COMMITTED" && access.status !== "ALREADY_COMMITTED") {
      return access;
    }
    return this.prepareSessionAccess(input.session);
  }

  async prepareSessionAccess(
    command: PrepareSessionAccessCommand,
  ): Promise<PrepareSessionAccessResult> {
    if (
      !isId(command.sessionRefId) ||
      !isId(command.abuseSubjectKey) ||
      !isId(command.installKey) ||
      !isId(command.roomId) ||
      !isId(command.candidateId) ||
      !isId(command.participantId) ||
      !isId(command.connectionAttemptId) ||
      !isId(command.connectionId) ||
      !isTime(command.serverNowMs)
    ) {
      return { status: "INVALID_COMMAND" };
    }

    const transactionResult = this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(command.serverNowMs);
      const subject = this.readSubject(command.abuseSubjectKey);
      if (subject === null || subject.install_key !== command.installKey) {
        return { status: "ACCESS_UNKNOWN" } as const;
      }
      if (subject.sanction_state !== "NONE" || subject.age_state !== "VALID") {
        return { status: "ACCESS_NOT_ELIGIBLE" } as const;
      }

      const existing = this.ctx.storage.sql
        .exec<SessionRow>(
          `SELECT * FROM session_refs
            WHERE connection_attempt_id = ? OR session_ref_id = ?`,
          command.connectionAttemptId,
          command.sessionRefId,
        )
        .toArray()[0];
      if (existing !== undefined) {
        const exact =
          existing.session_ref_id === command.sessionRefId &&
          existing.abuse_subject_key === command.abuseSubjectKey &&
          existing.install_key === command.installKey &&
          existing.room_id === command.roomId &&
          existing.candidate_id === command.candidateId &&
          existing.participant_id === command.participantId &&
          existing.connection_attempt_id === command.connectionAttemptId &&
          existing.connection_id === command.connectionId;
        if (!exact) return { status: "ATTEMPT_CONFLICT" } as const;
        if (!NONTERMINAL.has(existing.state) && existing.state !== "ACTIVE") {
          return { status: "ATTEMPT_TERMINAL" } as const;
        }
        return {
          status: "ALREADY_PREPARED",
          base: preparedBase(existing),
        } as const;
      }

      const expiresAtMs = command.serverNowMs + SESSION_LEASE_MS;
      this.ctx.storage.sql.exec(
        `INSERT INTO session_refs(
          session_ref_id, ref_version, abuse_subject_key, install_key, room_id,
          candidate_id, participant_id, connection_attempt_id, connection_id,
          sanction_version, age_gate_version, state, created_at_ms, expires_at_ms
        ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
        command.sessionRefId,
        command.abuseSubjectKey,
        command.installKey,
        command.roomId,
        command.candidateId,
        command.participantId,
        command.connectionAttemptId,
        command.connectionId,
        subject.sanction_version,
        subject.age_gate_version,
        command.serverNowMs,
        expiresAtMs,
      );
      const dueId = stableDueEventIdHex([
        "SESSION_ACCESS_LEASE_EXPIRE",
        "SESSION_REF",
        command.sessionRefId,
        "1",
        "0",
        "0",
      ]);
      this.ctx.storage.sql.exec(
        `INSERT INTO due_events(
          stable_due_event_id, event_kind, scope_id, generation,
          due_at_ms, abuse_priority
        ) VALUES (?, 'SESSION_ACCESS_LEASE_EXPIRE', ?, 1, ?, ?)`,
        dueId,
        command.sessionRefId,
        expiresAtMs,
        SESSION_LEASE_PRIORITY,
      );
      return {
        status: "PREPARED",
        base: {
          sessionRefId: command.sessionRefId,
          refVersion: 1,
          abuseSubjectKey: command.abuseSubjectKey,
          installKey: command.installKey,
          roomId: command.roomId,
          candidateId: command.candidateId,
          participantId: command.participantId,
          connectionAttemptId: command.connectionAttemptId,
          connectionId: command.connectionId,
          sanctionVersion: subject.sanction_version,
          ageGateVersion: subject.age_gate_version,
          expiresAtMs,
        },
      } as const;
    });

    await this.rescheduleAlarm();
    if (
      !("base" in transactionResult) ||
      transactionResult.base === undefined
    ) {
      return transactionResult;
    }
    const base = transactionResult.base;
    const receiptMac = await signSessionReceipt(
      this.env.SESSION_RECEIPT_HMAC_KEY,
      "PREPARED",
      preparedReceiptFields(base),
    );
    return {
      status: transactionResult.status,
      receipt: { ...base, receiptMac },
    };
  }

  async finalizeSessionAccess(
    command: FinalizeSessionAccessCommand,
  ): Promise<FinalizeSessionAccessResult> {
    if (
      !isTime(command.serverNowMs) ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "PREPARED",
        preparedReceiptFields(command.receipt),
        command.receipt.receiptMac,
      ))
    ) {
      return { status: "INVALID_RECEIPT" };
    }

    const result = this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(command.serverNowMs);
      const row = this.readSession(command.receipt.sessionRefId);
      if (row === null || !this.matchesPrepared(row, command.receipt)) {
        return { status: "REF_NOT_FOUND" } as const;
      }
      if (
        row.state === "FINALIZED_PENDING_ROOM_COMMIT" ||
        row.state === "ROOM_COMMITTED_PENDING_GATE_ACTIVE" ||
        row.state === "ACTIVE"
      ) {
        if (row.finalized_at_ms === null) throw new Error("FINALIZED_AT_MISSING");
        return {
          status: "ALREADY_FINALIZED",
          base: { ...preparedBase(row), finalizedAtMs: row.finalized_at_ms },
        } as const;
      }
      if (row.state !== "PENDING") return { status: "REF_TERMINAL" } as const;

      const access = this.readSubject(row.abuse_subject_key);
      if (access === null || access.install_key !== row.install_key) {
        return { status: "ACCESS_UNKNOWN_HOLD" } as const;
      }
      if (!this.isExactCurrentAccess(row, access)) {
        this.fenceSession(row, command.serverNowMs);
        return { status: "ACCESS_FENCED" } as const;
      }

      this.ctx.storage.sql.exec(
        `UPDATE session_refs
            SET state = 'FINALIZED_PENDING_ROOM_COMMIT', finalized_at_ms = ?
          WHERE session_ref_id = ? AND state = 'PENDING'`,
        command.serverNowMs,
        row.session_ref_id,
      );
      this.insertOutbox("FINALIZE_ROOM", row, command.serverNowMs);
      return {
        status: "FINALIZED",
        base: { ...preparedBase(row), finalizedAtMs: command.serverNowMs },
      } as const;
    });

    await this.rescheduleAlarm();
    if (!("base" in result) || result.base === undefined) return result;
    const base = result.base;
    const receiptMac = await signSessionReceipt(
      this.env.SESSION_RECEIPT_HMAC_KEY,
      "FINALIZED",
      finalizedReceiptFields(base),
    );
    return { status: result.status, receipt: { ...base, receiptMac } };
  }

  async recordRoomCommitted(
    command: RecordRoomCommittedCommand,
  ): Promise<RecordRoomCommittedResult> {
    if (
      !isTime(command.serverNowMs) ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "COMMITTED_MATCH",
        committedMatchFields(command.receipt),
        command.receipt.receiptMac,
      ))
    ) {
      return { status: "INVALID_RECEIPT" };
    }
    return this.ctx.storage.transactionSync(() => {
      const row = this.readSession(command.receipt.sessionRefId);
      if (row === null || !this.matchesCommitted(row, command.receipt)) {
        return { status: "REF_NOT_FOUND" } as const;
      }
      if (
        row.state === "ROOM_COMMITTED_PENDING_GATE_ACTIVE" ||
        row.state === "ACTIVE"
      ) {
        return row.room_commit_version === command.receipt.roomCommitVersion &&
          row.committed_match_receipt_mac === command.receipt.receiptMac
          ? ({ status: "ALREADY_RECORDED" } as const)
          : ({ status: "INVALID_RECEIPT" } as const);
      }
      if (!NONTERMINAL.has(row.state)) {
        return { status: "REF_TERMINAL" } as const;
      }
      if (row.state !== "FINALIZED_PENDING_ROOM_COMMIT") {
        return { status: "REF_NOT_FINALIZED" } as const;
      }
      this.ctx.storage.sql.exec(
        `UPDATE session_refs
            SET state = 'ROOM_COMMITTED_PENDING_GATE_ACTIVE',
                room_commit_version = ?, room_committed_at_ms = ?,
                committed_match_receipt_mac = ?
          WHERE session_ref_id = ?`,
        command.receipt.roomCommitVersion,
        command.receipt.committedAtMs,
        command.receipt.receiptMac,
        row.session_ref_id,
      );
      return { status: "RECORDED" } as const;
    });
  }

  /**
   * Playtest admission shortcut. Room-commit recording remains the mandatory
   * predecessor of activation; only the network boundary is collapsed.
   */
  async recordAndActivatePrototypeSessionAccess(
    command: ActivateSessionCommand,
  ): Promise<RecordRoomCommittedResult | ActivateSessionResult> {
    const recorded = await this.recordRoomCommitted(command);
    if (recorded.status !== "RECORDED" && recorded.status !== "ALREADY_RECORDED") {
      return recorded;
    }
    return this.activateSessionRefIfCurrent(command);
  }

  async activateSessionRefIfCurrent(
    command: ActivateSessionCommand,
  ): Promise<ActivateSessionResult> {
    if (
      !isTime(command.serverNowMs) ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "COMMITTED_MATCH",
        committedMatchFields(command.receipt),
        command.receipt.receiptMac,
      ))
    ) {
      return { status: "INVALID_RECEIPT" };
    }

    const firstActiveBase = {
      ...command.receipt,
      activatedAtMs: command.serverNowMs,
    };
    const firstActiveReceiptMac = await signSessionReceipt(
      this.env.SESSION_RECEIPT_HMAC_KEY,
      "ACTIVE",
      activeReceiptFields(firstActiveBase),
    );

    const result = this.ctx.storage.transactionSync(() => {
      const row = this.readSession(command.receipt.sessionRefId);
      if (row === null || !this.matchesCommitted(row, command.receipt)) {
        return { status: "REF_NOT_FOUND" } as const;
      }
      if (row.state === "ACTIVE") {
        if (row.activated_at_ms === null || row.active_receipt_mac === null) {
          throw new Error("ACTIVE_RECEIPT_STATE_MISSING");
        }
        return {
          status: "ALREADY_ACTIVE",
          base: { ...command.receipt, activatedAtMs: row.activated_at_ms },
          receiptMac: row.active_receipt_mac,
        } as const;
      }
      if (!NONTERMINAL.has(row.state)) {
        return { status: "REF_TERMINAL" } as const;
      }
      if (
        row.state !== "ROOM_COMMITTED_PENDING_GATE_ACTIVE" ||
        row.room_commit_version !== command.receipt.roomCommitVersion ||
        row.committed_match_receipt_mac !== command.receipt.receiptMac
      ) {
        return { status: "REF_NOT_ROOM_COMMITTED" } as const;
      }

      const access = this.readSubject(row.abuse_subject_key);
      if (access === null || access.install_key !== row.install_key) {
        return { status: "ACCESS_UNKNOWN_HOLD" } as const;
      }
      if (!this.isExactCurrentAccess(row, access)) {
        this.fenceSession(row, command.serverNowMs);
        return { status: "ACCESS_FENCED" } as const;
      }

      this.ctx.storage.sql.exec(
        `UPDATE session_refs
            SET state = 'ACTIVE', activated_at_ms = ?, active_receipt_mac = ?
          WHERE session_ref_id = ?`,
        command.serverNowMs,
        firstActiveReceiptMac,
        row.session_ref_id,
      );
      this.insertOutbox("ACTIVATE_ROOM", row, command.serverNowMs);
      return {
        status: "ACTIVE",
        base: firstActiveBase,
        receiptMac: firstActiveReceiptMac,
      } as const;
    });

    if (!("base" in result) || result.base === undefined) return result;
    return {
      status: result.status,
      receipt: { ...result.base, receiptMac: result.receiptMac },
    };
  }

  async getDebugSnapshot(): Promise<DebugAbuseGateSnapshot> {
    const subjects = this.ctx.storage.sql
      .exec<{
        abuse_subject_key: string;
        sanction_state: string;
        sanction_version: number;
        age_state: string;
        age_gate_version: number;
      }>(`SELECT abuse_subject_key, sanction_state, sanction_version,
                 age_state, age_gate_version
            FROM subject_access ORDER BY abuse_subject_key`)
      .toArray();
    const refs = this.ctx.storage.sql
      .exec<{
        session_ref_id: string;
        state: string;
        participant_id: string;
        room_id: string;
        expires_at_ms: number;
        room_commit_version: number | null;
        activated_at_ms: number | null;
      }>(`SELECT session_ref_id, state, participant_id, room_id, expires_at_ms,
                 room_commit_version, activated_at_ms
            FROM session_refs ORDER BY created_at_ms, session_ref_id`)
      .toArray();
    const outbox = this.ctx.storage.sql
      .exec<{ outbox_id: string; kind: string; session_ref_id: string }>(
        `SELECT outbox_id, kind, session_ref_id
           FROM session_outbox WHERE delivered_at_ms IS NULL
          ORDER BY created_at_ms, outbox_id`,
      )
      .toArray();
    return {
      subjects: subjects.map((row) => ({
        abuseSubjectKey: row.abuse_subject_key,
        sanctionState: row.sanction_state,
        sanctionVersion: row.sanction_version,
        ageState: row.age_state,
        ageGateVersion: row.age_gate_version,
      })),
      sessionRefs: refs.map((row) => ({
        sessionRefId: row.session_ref_id,
        state: row.state,
        participantId: row.participant_id,
        roomId: row.room_id,
        expiresAtMs: row.expires_at_ms,
        roomCommitVersion: row.room_commit_version,
        activatedAtMs: row.activated_at_ms,
      })),
      outbox: outbox.map((row) => ({
        outboxId: row.outbox_id,
        kind: row.kind,
        sessionRefId: row.session_ref_id,
      })),
    };
  }

  async alarm(): Promise<void> {
    this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(Date.now());
    });
    await this.rescheduleAlarm();
  }

  async fetch(_request: Request): Promise<Response> {
    return serviceNotReady();
  }

  private readSubject(abuseSubjectKey: string): SubjectRow | null {
    return (
      this.ctx.storage.sql
        .exec<SubjectRow>(
          "SELECT * FROM subject_access WHERE abuse_subject_key = ?",
          abuseSubjectKey,
        )
        .toArray()[0] ?? null
    );
  }

  private readSession(sessionRefId: string): SessionRow | null {
    return (
      this.ctx.storage.sql
        .exec<SessionRow>(
          "SELECT * FROM session_refs WHERE session_ref_id = ?",
          sessionRefId,
        )
        .toArray()[0] ?? null
    );
  }

  private matchesPrepared(
    row: SessionRow,
    receipt: PreparedSessionAccessReceipt,
  ): boolean {
    const base = preparedBase(row);
    return (
      base.refVersion === receipt.refVersion &&
      preparedReceiptFields(base).every(
        (field, index) => field === preparedReceiptFields(receipt)[index],
      )
    );
  }

  private matchesCommitted(
    row: SessionRow,
    receipt: CommittedMatchReceipt,
  ): boolean {
    return (
      row.ref_version === receipt.refVersion &&
      row.room_id === receipt.roomId &&
      row.participant_id === receipt.participantId &&
      row.connection_attempt_id === receipt.connectionAttemptId &&
      row.sanction_version === receipt.sanctionVersion &&
      row.age_gate_version === receipt.ageGateVersion
    );
  }

  private isExactCurrentAccess(row: SessionRow, access: SubjectRow): boolean {
    return (
      access.sanction_state === "NONE" &&
      access.age_state === "VALID" &&
      access.sanction_version === row.sanction_version &&
      access.age_gate_version === row.age_gate_version
    );
  }

  private fenceSession(row: SessionRow, now: number): void {
    this.ctx.storage.sql.exec(
      `UPDATE session_refs SET state = 'NEVER_VISIBLE_ACCESS_FENCED'
        WHERE session_ref_id = ? AND state != 'ACTIVE'`,
      row.session_ref_id,
    );
    this.insertOutbox("REVOKE_ROOM", row, now);
  }

  private insertOutbox(kind: string, row: SessionRow, now: number): void {
    const outboxId = `${kind}:${row.session_ref_id}:${row.ref_version}`;
    this.ctx.storage.sql.exec(
      `INSERT OR IGNORE INTO session_outbox(
        outbox_id, kind, session_ref_id, ref_version, created_at_ms
      ) VALUES (?, ?, ?, ?, ?)`,
      outboxId,
      kind,
      row.session_ref_id,
      row.ref_version,
      now,
    );
  }

  private advanceOverdueWithinTransaction(now: number): void {
    const due = this.ctx.storage.sql
      .exec<{
        stable_due_event_id: string;
        event_kind: string;
        scope_id: string;
        generation: number;
        due_at_ms: number;
        abuse_priority: number;
      }>(`SELECT stable_due_event_id, event_kind, scope_id, generation,
                 due_at_ms, abuse_priority
            FROM due_events WHERE due_at_ms <= ?
           ORDER BY due_at_ms, abuse_priority, stable_due_event_id`, now)
      .toArray();

    for (const event of due) {
      if (
        event.event_kind !== "SESSION_ACCESS_LEASE_EXPIRE" ||
        event.abuse_priority !== SESSION_LEASE_PRIORITY
      ) {
        throw new Error("UNKNOWN_OR_MISPRIORITIZED_ABUSE_DUE_EVENT");
      }
      const row = this.readSession(event.scope_id);
      if (
        row !== null &&
        row.ref_version === event.generation &&
        row.expires_at_ms === event.due_at_ms &&
        row.state === "PENDING"
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE session_refs SET state = 'CANCEL_PENDING'
            WHERE session_ref_id = ? AND state = 'PENDING'`,
          row.session_ref_id,
        );
        this.insertOutbox("CANCEL_ROOM", row, event.due_at_ms);
      }
      this.ctx.storage.sql.exec(
        "DELETE FROM due_events WHERE stable_due_event_id = ?",
        event.stable_due_event_id,
      );
    }
  }

  private async rescheduleAlarm(): Promise<void> {
    const next = this.ctx.storage.sql
      .exec<{ due_at_ms: number }>(
        `SELECT due_at_ms FROM due_events
          ORDER BY due_at_ms, abuse_priority, stable_due_event_id LIMIT 1`,
      )
      .toArray()[0];
    if (next === undefined) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(next.due_at_ms);
  }
}
