import { DurableObject } from "cloudflare:workers";
import { PROTOTYPE_NAM_CARDS, PROTOTYPE_PIC_CARDS } from "../prototype/naming-cards";

import { serviceNotReady } from "../shared/http";
import {
  PROTOTYPE_ACT_CARDS,
  PROTOTYPE_BAL_CARDS,
  PROTOTYPE_LIAR_CARDS,
  PROTOTYPE_RECENT_CARD_LIMIT,
  PROTOTYPE_SAL_CARDS,
  selectPrototypeActCard,
  selectPrototypeBalanceCard,
  selectPrototypeCard,
} from "../prototype/cards";
import {
  PROTOTYPE_COOK_CARDS,
  selectPrototypeCookCard,
} from "../prototype/cook-cards";
import {
  prototypeCookFallbackJudgment,
  matchesPrototypeCookForbiddenIngredient,
  normalizePrototypeCookIngredient,
  selectPrototypeCookCriterion,
  type PrototypeCookJudgment,
  type PrototypeCookCriterion,
} from "../prototype/cook-rules";
import { normalizePrototypeAnswer } from "../prototype/answer-normalization";
import {
  judgeActPhotosWithGemini,
  prototypeActGeminiRequestCount,
  PROTOTYPE_GEMINI_MODEL,
  PrototypeGeminiError,
  judgeActPhotoWithGemini,
  judgeBalanceWithGemini,
  judgeLiarGuessWithGemini,
  judgeSalWithGemini,
  judgeCookWithGemini,
  prototypeActFeedback,
  prototypeBalanceFeedback,
  type PrototypeActJudgeScore,
  type PrototypeBalancePersonalScore,
  type PrototypeJudgeScore,
  type PrototypeCookJudgeStyle,
} from "../prototype/gemini-judge";
import {
  PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES,
  PROTOTYPE_MAX_PLAYERS,
} from "../prototype/contracts";
import type {
  PrototypeActionResult,
  PrototypeBalanceSide,
  PrototypeGameId,
  PrototypeResultView,
  PrototypeRoundOutcome,
  PrototypeSnapshot,
  PrototypeStandingView,
  PrototypeRhythmFailureReason,
  PrototypeRhythmView,
} from "../prototype/contracts";
import {
  RHYTHM_CLIENT_CONFIG,
  advanceRhythmDifficulty,
  rhythmPattern,
  rhythmTransitionLeadInBeats,
  type RhythmFruit,
} from "../prototype/rhythm-engine";
import {
  PROTOTYPE_RESULT_REVEAL_DELAY_MS,
  projectPrototypeResultsForReveal,
  prototypeResultRevealStepMs,
  prototypeRoundUsesSequentialReveal,
} from "../prototype/result-reveal";
import {
  prototypeActGeminiAttemptTimingDataPoint,
  prototypeActPhotoFailureDataPoint,
  prototypeActJudgeTimingDataPoint,
  prototypeConnectionDataPoint,
  type PrototypeActPhotoFailureKind,
  type PrototypeConnectionMetricEvent,
} from "../prototype/metrics";
import type {
  CommittedMatchReceipt,
  CommitStagedJoinResult,
  DebugRoomSnapshot,
  FinalizedSessionAccessReceipt,
  InitializeRoomCommand,
  InitializeRoomResult,
  MakeJoinVisibleResult,
  RoomPhase,
  SessionActiveReceipt,
  StageJoinCommand,
  StageJoinResult,
} from "./contracts";
import {
  ROOM_MAX_AGE_MS,
  ROOM_MAX_AGE_PRIORITY,
  SESSION_STAGE_PRIORITY,
} from "./contracts";
import { initializeRoomSchema } from "./schema";
import { stableDueEventIdHex } from "./stable-due-event-id";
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
import {
  canonicalizeCapabilities,
  isInitializeRoomCommand,
  isStageJoinCommand,
} from "./validation";

function classifyPrototypeActGeminiFailure(
  error: unknown,
): PrototypeActPhotoFailureKind {
  const failureCode = error instanceof PrototypeGeminiError ? error.code : null;
  return failureCode === "GEMINI_SAFETY_BLOCK"
    ? "SAFETY_BLOCK"
    : failureCode === "GEMINI_RATE_LIMITED"
      ? "GEMINI_RATE_LIMIT"
      : failureCode === "GEMINI_TIMEOUT" ||
          failureCode === "GEMINI_NETWORK_OR_TIMEOUT"
        ? "GEMINI_NETWORK"
        : failureCode?.includes("CONFIG")
          ? "GEMINI_CONFIG"
          : failureCode?.startsWith("GEMINI_ACT_") ||
              failureCode?.startsWith("GEMINI_RESPONSE_") ||
              failureCode?.includes("SCHEMA")
            ? "GEMINI_RESPONSE"
            : "GEMINI_PROVIDER";
}

interface RoomRow extends Record<string, SqlStorageValue> {
  room_id: string;
  room_code: string;
  party_id: string;
  score_epoch: number;
  room_created_at_ms: number;
  room_version: number;
  server_seq: number;
  phase: string;
  next_seat_ordinal: number;
  logical_close_at_ms: number | null;
  close_reason: string | null;
  room_connection_epoch: number;
}

const PROTOTYPE_ROUND_DEADLINE_PRIORITY = 50;
const PROTOTYPE_ACT_JUDGE_DEADLINE_PRIORITY = 50;
const PROTOTYPE_BAL_JUDGE_DEADLINE_PRIORITY = 50;
const PROTOTYPE_COOK_JUDGE_DEADLINE_PRIORITY = 50;
const PROTOTYPE_PHOTO_EXPIRE_PRIORITY = 51;
const PROTOTYPE_PHOTO_TOMBSTONE_DELETE_PRIORITY = 51;
const PROTOTYPE_HOST_TRANSFER_PRIORITY = 49;
const PROTOTYPE_HOST_RECONNECT_GRACE_MS = 30_000;
const PROTOTYPE_MIN_VALID_ANSWERS = 1;
const PROTOTYPE_BAL_MIN_VALID_CHOICES = 3;
const PROTOTYPE_BAL_CHOICE_DURATION_MS = 20_000;
const PROTOTYPE_ANSWER_DURATION_MS = 30_000;
const PROTOTYPE_BAL_ANSWER_DURATION_MS = 60_000;
const PROTOTYPE_COOK_ANSWER_DURATION_MS = 20_000;
const PROTOTYPE_NAM_ANSWER_DURATION_MS = 30_000;
const PROTOTYPE_PIC_ANSWER_DURATION_MS = 40_000;
const PROTOTYPE_ACT_PREPARE_DURATION_MS = 5_000;
const PROTOTYPE_ACT_CAPTURE_DURATION_MS = 20_000;
const PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS = 3_000;
const PROTOTYPE_LIAR_CAPTURE_DURATION_MS = 45_000;
const PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS = 30_000;
const PROTOTYPE_LIAR_REVEAL_DURATION_MS = 15_000;
const PROTOTYPE_ACT_MIN_VALID_PHOTOS = 1;
// Leave five seconds after the provider budget for the durable result commit.
const PROTOTYPE_ACT_JUDGE_TIMEOUT_MS = 55_000;

function normalizePrototypeDisplayName(value: string): string | null {
  const displayName = value.normalize("NFC").trim();
  const graphemes = [
    ...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(displayName),
  ];
  return displayName.length > 0 && graphemes.length <= 12 &&
      !/[\u0000-\u001f\u007f\r\n]/u.test(displayName)
    ? displayName
    : null;
}

export function prototypeAiRoundQuotaKey(roomId: string, roundId: string): string {
  return `AI:round:${roomId}:${roundId}`;
}

// The provider hedges finish within about 12s for BAL and 10s for COOK. Keep
// the 15s Room lease so quota RPCs and the durable result commit have headroom.
const PROTOTYPE_BAL_VERDICT_JUDGE_TIMEOUT_MS = 15_000;
const PROTOTYPE_COOK_JUDGE_TIMEOUT_MS = 15_000;
const PROTOTYPE_LIAR_DISCUSSION_DURATION_MS = 30_000;
const PROTOTYPE_LIAR_VOTE_DURATION_MS = 10_000;
const PROTOTYPE_LIAR_RUNOFF_DURATION_MS = 5_000;
const PROTOTYPE_LIAR_GUESS_DURATION_MS = 10_000;
const PROTOTYPE_PHOTO_MAX_BYTES = 512_000;
const PROTOTYPE_PHOTO_UPLOAD_GRACE_MS = 5_000;
const PROTOTYPE_PHOTO_TOMBSTONE_RETRY_MS = 5_000;
const PROTOTYPE_PHOTO_TOMBSTONE_RETENTION_MS = 5 * 60_000;
const PROTOTYPE_PHOTO_UNCERTAIN_WRITER_RETRY_MS = 30_000;
const PROTOTYPE_RHYTHM_DEADLINE_PRIORITY = 48;
const PROTOTYPE_RHYTHM_RECONNECT_PRIORITY = 47;
const PROTOTYPE_RHYTHM_RECONNECT_GRACE_MS = 10_000;
const PROTOTYPE_RHYTHM_COUNT_IN_BEATS = 4;
const PROTOTYPE_RHYTHM_CLIENT_CLOCK_LIMIT_MS = 2_000;
// The tap is judged against its client-captured server-clock timestamp. Keep the
// missing-input alarm open briefly so a valid remote tap can reach the DO first.
const PROTOTYPE_RHYTHM_INPUT_TRANSIT_GRACE_MS = 750;

interface DueEventRow extends Record<string, SqlStorageValue> {
  stable_due_event_id: string;
  event_kind: string;
  scope_id: string;
  generation: number;
  due_at_ms: number;
  canonical_priority: number;
  ordinal: number;
}

function prototypeHash(value: string): number {
  let hash = 0x811c9dc5;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function prototypeScore(answer: string): {
  goalFlip: number;
  wit: number;
  surpriseFit: number;
  concise: number;
  total: number;
  feedback: string;
} {
  const hash = prototypeHash(answer);
  const goalFlip = 20 + (hash % 21);
  const wit = 15 + ((hash >>> 5) % 21);
  const surpriseFit = 8 + ((hash >>> 10) % 13);
  const length = [...answer].length;
  const concise = length <= 24 ? 5 : length <= 32 ? 4 : 3;
  const total = goalFlip + wit + surpriseFit + concise;
  const weighted = [
    { value: goalFlip / 40, feedback: "상황을 뒤집는 힘이 돋보였어요." },
    { value: wit / 35, feedback: "재치 있는 한 줄이 돋보였어요." },
    { value: surpriseFit / 20, feedback: "의외인데도 맥락이 잘 이어졌어요." },
    { value: concise / 5, feedback: "짧고 선명하게 살렸어요." },
  ];
  weighted.sort((left, right) => right.value - left.value);
  return {
    goalFlip,
    wit,
    surpriseFit,
    concise,
    total,
    feedback: weighted[0]!.feedback,
  };
}

function prototypeActScore(seed: string, participantId: string): PrototypeActJudgeScore {
  const hash = prototypeHash(`${seed}:${participantId}`);
  const topicClear = 18 + (hash % 27);
  const expression = 9 + ((hash >>> 6) % 20);
  const creativeFun = 1 + ((hash >>> 12) % 7);
  return {
    participantId,
    topicClear,
    expression,
    creativeFun,
    feedback: prototypeActFeedback({
      topicClear,
      expression,
      creativeFun,
      variantKey: `${seed}:${participantId}`,
    }),
    safetyFlag: "ALLOW",
  };
}

function prototypeBalanceScore(argument: string): PrototypeBalancePersonalScore & {
  readonly total: number;
} {
  const hash = prototypeHash(argument);
  const persuasive = 14 + (hash % 21);
  const hardToRebut = 8 + ((hash >>> 5) % 17);
  const novelAngle = 2 + ((hash >>> 10) % 13);
  const length = [...argument].length;
  const concisePoint = length <= 30 ? 7 : length <= 45 ? 5 : 3;
  const total = persuasive + hardToRebut + novelAngle + concisePoint;
  return {
    participantId: "",
    persuasive,
    hardToRebut,
    novelAngle,
    concisePoint,
    total,
    feedback: prototypeBalanceFeedback({
      persuasive,
      hardToRebut,
      novelAngle,
      concisePoint,
    }),
  };
}

interface PrototypeRhythmRow extends Record<string, SqlStorageValue> {
  round_id: string;
  phase: "PLAYING" | "PAUSED" | "RESULT";
  turn_id: string;
  turn_number: number;
  current_participant_id: string;
  level: number;
  direction: "UP" | "DOWN";
  bpm: number;
  turn_start_at_ms: number;
  expected_pattern_index: number | null;
  layout_json: string;
  completed_turns: number;
  failed_participant_id: string | null;
  failure_reason: PrototypeRhythmFailureReason | null;
  reconnect_participant_id: string | null;
  reconnect_deadline_ms: number | null;
  paused_at_ms: number | null;
}

function prototypeRhythmNextRequiredIndex(
  pattern: readonly (RhythmFruit | null)[],
  afterIndex: number,
): number | null {
  for (let index = afterIndex + 1; index < pattern.length; index += 1) {
    if (pattern[index] !== null) return index;
  }
  return null;
}

function prototypeRhythmLayout(): readonly RhythmFruit[] {
  const result = RHYTHM_CLIENT_CONFIG.fruits.map((fruit) => fruit.id);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const random = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const swapIndex = random % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

const ACTIVE_STAGED_VISIBILITY_STATES = [
  "PENDING_ABUSE_FINALIZE",
  "ROOM_COMMITTED_PENDING_GATE_ACTIVE",
  "VISIBLE",
] as const;

export class RoomDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Cloudflare answers heartbeat frames without waking this hibernating DO.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("PING", "PONG"));
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.transactionSync(() => initializeRoomSchema(ctx.storage.sql));
      // Older closed rooms may have no alarm. Arm recovery before touching
      // their retained data so a failed purge is not silently abandoned.
      if (this.env.ENVIRONMENT_MODE === "development" && this.readRoom()?.logical_close_at_ms != null) {
        await ctx.storage.setAlarm(Date.now());
        ctx.storage.transactionSync(() => this.purgeClosedPrototypeRoomWithinTransaction(Date.now()));
      }
      await this.rescheduleAlarm();
    });
  }

  /** Internal RPC only. Public HTTP admission remains fail-closed. */
  async initializeRoom(
    command: InitializeRoomCommand,
  ): Promise<InitializeRoomResult> {
    if (!isInitializeRoomCommand(command)) {
      return { status: "INVALID_COMMAND" };
    }

    const result = this.ctx.storage.transactionSync(() => {
      const existing = this.readRoom();
      if (existing !== null) {
        if (
          existing.room_id !== command.roomId ||
          existing.room_code !== command.roomCode ||
          existing.party_id !== command.partyId
        ) {
          return { status: "INITIALIZATION_CONFLICT" } as const;
        }

        return {
          status: "ALREADY_INITIALIZED",
          roomId: existing.room_id,
          phase: "LOBBY",
          roomVersion: existing.room_version,
          serverSeq: existing.server_seq,
          roomMaxAgeAtMs: existing.room_created_at_ms + ROOM_MAX_AGE_MS,
        } as const;
      }

      const roomMaxAgeAtMs = command.serverNowMs + ROOM_MAX_AGE_MS;
      this.ctx.storage.sql.exec(
        `INSERT INTO room_state(
          singleton_id, room_id, room_code, party_id, score_epoch,
          room_created_at_ms, room_version, server_seq,
          judge_input_version, host_action_guard_version,
          phase, phase_entered_at_ms, deadline_ms,
          next_seat_ordinal, room_connection_epoch,
          empty_since_ms, logical_close_at_ms, close_reason
        ) VALUES (1, ?, ?, ?, 1, ?, 1, 1, 0, 0, 'LOBBY', ?, NULL, 1, 0,
          NULL, NULL, NULL)`,
        command.roomId,
        command.roomCode,
        command.partyId,
        command.serverNowMs,
        command.serverNowMs,
      );

      this.insertDueEvent({
        eventKind: "ROOM_MAX_AGE",
        scopeType: "ROOM",
        scopeId: command.roomId,
        generation: 0,
        creationServerSeq: 1,
        ordinal: 0,
        dueAtMs: roomMaxAgeAtMs,
        canonicalPriority: ROOM_MAX_AGE_PRIORITY,
        payload: {},
      });

      return {
        status: "CREATED",
        roomId: command.roomId,
        phase: "LOBBY",
        roomVersion: 1,
        serverSeq: 1,
        roomMaxAgeAtMs,
      } as const;
    });

    await this.rescheduleAlarm();
    return result;
  }

  /**
   * Commits only the room-side PENDING stage. It intentionally creates no
   * seat, credential, membership, presence, snapshot, or broadcast effect.
   */
  async stageJoin(command: StageJoinCommand): Promise<StageJoinResult> {
    if (!isStageJoinCommand(command)) {
      return { status: "INVALID_COMMAND" };
    }

    if (
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "PREPARED",
        preparedReceiptFields(command.session),
        command.session.receiptMac,
      ))
    ) {
      return { status: "INVALID_COMMAND" };
    }

    const capabilities = canonicalizeCapabilities(command.capabilities);
    if (capabilities === null) {
      return { status: "INVALID_COMMAND" };
    }

    const result = this.ctx.storage.transactionSync((): StageJoinResult => {
      this.advanceOverdueWithinTransaction(command.serverNowMs);

      const room = this.readRoom();
      if (room === null) {
        return { status: "ROOM_NOT_INITIALIZED" };
      }
      if (
        room.logical_close_at_ms !== null ||
        room.phase === "CLOSING_DELETE" ||
        room.phase === "CLOSED" ||
        (this.env.ENVIRONMENT_MODE === "development" &&
          this.prototypeGame().state === "FINAL_RESULTS")
      ) {
        return { status: "ROOM_CLOSED" };
      }

      const actorKey = `candidate:${command.session.candidateId}`;
      const replay = this.ctx.storage.sql
        .exec<{ client_seq: number; response_json: string }>(
          `SELECT client_seq, response_json
             FROM processed_client_events
            WHERE actor_key = ? AND client_event_id = ?`,
          actorKey,
          command.envelope.clientEventId,
        )
        .toArray()[0];
      if (replay !== undefined) {
        if (replay.client_seq !== command.envelope.clientSeq) {
          return { status: "STALE_EVENT" };
        }
        return JSON.parse(replay.response_json) as StageJoinResult;
      }

      const head = this.ctx.storage.sql
        .exec<{ last_client_seq: number }>(
          "SELECT last_client_seq FROM client_event_heads WHERE actor_key = ?",
          actorKey,
        )
        .toArray()[0];
      if (
        head !== undefined &&
        command.envelope.clientSeq <= head.last_client_seq
      ) {
        return { status: "STALE_EVENT" };
      }

      if (command.envelope.roomId !== room.room_id) {
        return { status: "INVALID_COMMAND" };
      }
      if (command.envelope.expectedPhase !== room.phase) {
        return { status: "PHASE_MISMATCH" };
      }
      if (command.serverNowMs >= command.session.expiresAtMs) {
        return { status: "SESSION_LEASE_EXPIRED" };
      }
      if (
        !command.access.ageAccessValid ||
        !command.access.baseConsentValid ||
        !command.access.serviceAccessValid
      ) {
        return { status: "ACCESS_NOT_ELIGIBLE" };
      }

      const stagedCount = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count
             FROM participants
            WHERE visibility_state IN (?, ?, ?)
              AND age_access_valid = 1
              AND base_consent_valid = 1
              AND service_access_valid = 1
              AND (membership IS NULL OR membership NOT IN ('LEFT', 'KICKED'))`,
          ...ACTIVE_STAGED_VISIBILITY_STATES,
        )
        .toArray()[0]?.count;
      if (stagedCount === undefined) {
        throw new Error("ROOM_STAGE_COUNT_UNAVAILABLE");
      }
      if (stagedCount >= PROTOTYPE_MAX_PLAYERS) {
        return { status: "ROOM_FULL" };
      }

      const identityConflict = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count
             FROM participants
            WHERE participant_id = ? OR candidate_id = ?
               OR session_ref_id = ? OR connection_attempt_id = ?`,
          command.session.participantId,
          command.session.candidateId,
          command.session.sessionRefId,
          command.session.connectionAttemptId,
        )
        .toArray()[0]?.count;
      if (identityConflict === undefined || identityConflict > 0) {
        return { status: "INVALID_COMMAND" };
      }

      const roomVersion = room.room_version + 1;
      const serverSeq = room.server_seq + 1;
      this.ctx.storage.sql.exec(
        `UPDATE room_state
            SET room_version = ?, server_seq = ?
          WHERE singleton_id = 1`,
        roomVersion,
        serverSeq,
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO participants(
          participant_id, candidate_id, visibility_state, membership, presence,
          seat_ordinal, join_order, ready, score_spectator_locked,
          age_access_valid, age_gate_version, base_consent_valid,
          ai_consent_valid, photo_consent_valid, service_access_valid,
          sanction_version, client_build_number,
          supported_card_schema_versions_json, session_ref_id,
          session_ref_version, connection_attempt_id,
          session_lease_expires_at_ms, created_at_ms, visible_at_ms
        ) VALUES (?, ?, 'PENDING_ABUSE_FINALIZE', NULL, NULL, NULL, NULL, 0,
          0,
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        command.session.participantId,
        command.session.candidateId,
        Number(command.access.ageAccessValid),
        command.session.ageGateVersion,
        Number(command.access.baseConsentValid),
        Number(command.access.aiConsentValid),
        Number(command.access.photoConsentValid),
        Number(command.access.serviceAccessValid),
        command.session.sanctionVersion,
        capabilities.clientBuildNumber,
        JSON.stringify(capabilities.supportedCardSchemaVersions),
        command.session.sessionRefId,
        command.session.refVersion,
        command.session.connectionAttemptId,
        command.session.expiresAtMs,
        command.serverNowMs,
      );

      this.ctx.storage.sql.exec(
        `INSERT INTO session_admissions(
          participant_id, abuse_subject_key, install_key, connection_id
        ) VALUES (?, ?, ?, ?)`,
        command.session.participantId,
        command.session.abuseSubjectKey,
        command.session.installKey,
        command.session.connectionId,
      );

      this.insertDueEvent({
        eventKind: "SESSION_ACCESS_STAGE_EXPIRE",
        scopeType: "PARTICIPANT",
        scopeId: command.session.participantId,
        generation: command.session.refVersion,
        creationServerSeq: serverSeq,
        ordinal: 0,
        dueAtMs: command.session.expiresAtMs,
        canonicalPriority: SESSION_STAGE_PRIORITY,
        payload: { sessionRefId: command.session.sessionRefId },
      });

      const response: StageJoinResult = {
        status: "STAGED",
        participantId: command.session.participantId,
        visibilityState: "PENDING_ABUSE_FINALIZE",
        roomVersion,
        serverSeq,
        visible: false,
      };
      this.ctx.storage.sql.exec(
        `INSERT INTO processed_client_events(
          actor_key, client_seq, client_event_id, event_type,
          response_json, committed_at_ms
        ) VALUES (?, ?, ?, 'JOIN', ?, ?)`,
        actorKey,
        command.envelope.clientSeq,
        command.envelope.clientEventId,
        JSON.stringify(response),
        command.serverNowMs,
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO client_event_heads(actor_key, last_client_seq)
         VALUES (?, ?)
         ON CONFLICT(actor_key) DO UPDATE SET last_client_seq = excluded.last_client_seq`,
        actorKey,
        command.envelope.clientSeq,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM processed_client_events
          WHERE actor_key = ? AND client_seq NOT IN (
            SELECT client_seq FROM processed_client_events
             WHERE actor_key = ? ORDER BY client_seq DESC LIMIT 256
          )`,
        actorKey,
        actorKey,
      );

      return response;
    });

    await this.rescheduleAlarm();
    return result;
  }


  async commitStagedJoin(input: {
    receipt: FinalizedSessionAccessReceipt;
    serverNowMs: number;
  }): Promise<CommitStagedJoinResult> {
    if (
      !Number.isSafeInteger(input.serverNowMs) ||
      input.serverNowMs < 0 ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "FINALIZED",
        finalizedReceiptFields(input.receipt),
        input.receipt.receiptMac,
      ))
    ) {
      return { status: "INVALID_RECEIPT" };
    }

    const result = this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(input.serverNowMs);
      const room = this.readRoom();
      if (room === null) return { status: "ROOM_NOT_INITIALIZED" } as const;
      if (
        room.logical_close_at_ms !== null ||
        room.phase === "CLOSING_DELETE" ||
        room.phase === "CLOSED" ||
        (this.env.ENVIRONMENT_MODE === "development" &&
          this.prototypeGame().state === "FINAL_RESULTS")
      ) {
        return { status: "ROOM_CLOSED" } as const;
      }

      const participant = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          visibility_state: string;
          age_access_valid: number;
          age_gate_version: number;
          base_consent_valid: number;
          service_access_valid: number;
          sanction_version: number;
          session_ref_id: string;
          session_ref_version: number;
          connection_attempt_id: string;
        }>(
          `SELECT participant_id, visibility_state, age_access_valid,
                  age_gate_version, base_consent_valid, service_access_valid,
                  sanction_version, session_ref_id, session_ref_version,
                  connection_attempt_id
             FROM participants WHERE participant_id = ?`,
          input.receipt.participantId,
        )
        .toArray()[0];
      const admission = this.ctx.storage.sql
        .exec<{
          abuse_subject_key: string;
          install_key: string;
          connection_id: string;
          room_commit_version: number | null;
          committed_at_ms: number | null;
        }>(
          `SELECT abuse_subject_key, install_key, connection_id,
                  room_commit_version, committed_at_ms
             FROM session_admissions WHERE participant_id = ?`,
          input.receipt.participantId,
        )
        .toArray()[0];
      if (participant === undefined || admission === undefined) {
        return { status: "STAGE_NOT_FOUND" } as const;
      }
      const exact =
        input.receipt.roomId === room.room_id &&
        input.receipt.sessionRefId === participant.session_ref_id &&
        input.receipt.refVersion === participant.session_ref_version &&
        input.receipt.participantId === participant.participant_id &&
        input.receipt.connectionAttemptId ===
          participant.connection_attempt_id &&
        input.receipt.abuseSubjectKey === admission.abuse_subject_key &&
        input.receipt.installKey === admission.install_key &&
        input.receipt.connectionId === admission.connection_id;
      if (!exact) return { status: "INVALID_RECEIPT" } as const;

      if (
        participant.visibility_state ===
          "ROOM_COMMITTED_PENDING_GATE_ACTIVE" ||
        participant.visibility_state === "VISIBLE"
      ) {
        if (
          admission.room_commit_version === null ||
          admission.committed_at_ms === null
        ) {
          throw new Error("ROOM_COMMIT_RECEIPT_STATE_MISSING");
        }
        return {
          status: "COMMITTED_MATCH",
          base: {
            sessionRefId: participant.session_ref_id,
            refVersion: participant.session_ref_version,
            roomId: room.room_id,
            participantId: participant.participant_id,
            connectionAttemptId: participant.connection_attempt_id,
            roomCommitVersion: admission.room_commit_version,
            sanctionVersion: participant.sanction_version,
            ageGateVersion: participant.age_gate_version,
            committedAtMs: admission.committed_at_ms,
          },
        } as const;
      }
      if (participant.visibility_state !== "PENDING_ABUSE_FINALIZE") {
        return { status: "STAGE_TERMINAL" } as const;
      }
      if (
        participant.age_access_valid !== 1 ||
        participant.base_consent_valid !== 1 ||
        participant.service_access_valid !== 1 ||
        participant.sanction_version !== input.receipt.sanctionVersion ||
        participant.age_gate_version !== input.receipt.ageGateVersion
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE participants
              SET visibility_state = 'NEVER_VISIBLE_ACCESS_FENCED'
            WHERE participant_id = ?`,
          participant.participant_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE room_state
              SET room_version = room_version + 1,
                  server_seq = server_seq + 1
            WHERE singleton_id = 1`,
        );
        return { status: "ACCESS_NOT_ELIGIBLE" } as const;
      }

      const roomCommitVersion = room.room_version + 1;
      this.ctx.storage.sql.exec(
        `UPDATE participants
            SET visibility_state = 'ROOM_COMMITTED_PENDING_GATE_ACTIVE'
          WHERE participant_id = ?`,
        participant.participant_id,
      );
      this.ctx.storage.sql.exec(
        `UPDATE session_admissions
            SET finalized_at_ms = ?, room_commit_version = ?, committed_at_ms = ?
          WHERE participant_id = ?`,
        input.receipt.finalizedAtMs,
        roomCommitVersion,
        input.serverNowMs,
        participant.participant_id,
      );
      this.ctx.storage.sql.exec(
        `UPDATE room_state
            SET room_version = ?, server_seq = server_seq + 1
          WHERE singleton_id = 1`,
        roomCommitVersion,
      );
      return {
        status: "COMMITTED_MATCH",
        base: {
          sessionRefId: participant.session_ref_id,
          refVersion: participant.session_ref_version,
          roomId: room.room_id,
          participantId: participant.participant_id,
          connectionAttemptId: participant.connection_attempt_id,
          roomCommitVersion,
          sanctionVersion: participant.sanction_version,
          ageGateVersion: participant.age_gate_version,
          committedAtMs: input.serverNowMs,
        },
      } as const;
    });

    if (!("base" in result) || result.base === undefined) return result;
    const base = result.base;
    const receiptMac = await signSessionReceipt(
      this.env.SESSION_RECEIPT_HMAC_KEY,
      "COMMITTED_MATCH",
      committedMatchFields(base),
    );
    return {
      status: "COMMITTED_MATCH",
      receipt: { ...base, receiptMac },
      visible: false,
    };
  }

  async makeStagedJoinVisible(input: {
    receipt: SessionActiveReceipt;
    serverNowMs: number;
    prototypeDisplayName?: string;
  }): Promise<MakeJoinVisibleResult> {
    if (
      !Number.isSafeInteger(input.serverNowMs) ||
      input.serverNowMs < 0 ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "ACTIVE",
        activeReceiptFields(input.receipt),
        input.receipt.receiptMac,
      ))
    ) {
      return { status: "INVALID_RECEIPT" };
    }

    const result = this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(input.serverNowMs);
      const room = this.readRoom();
      if (room === null) return { status: "ROOM_NOT_INITIALIZED" } as const;
      if (
        room.logical_close_at_ms !== null ||
        room.phase === "CLOSING_DELETE" ||
        room.phase === "CLOSED" ||
        (this.env.ENVIRONMENT_MODE === "development" &&
          this.prototypeGame().state === "FINAL_RESULTS")
      ) {
        return { status: "ROOM_CLOSED" } as const;
      }

      const participant = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          visibility_state: string;
          membership: string | null;
          presence: string | null;
          seat_ordinal: number | null;
          join_order: number | null;
          age_access_valid: number;
          age_gate_version: number;
          base_consent_valid: number;
          ai_consent_valid: number;
          service_access_valid: number;
          sanction_version: number;
          session_ref_id: string;
          session_ref_version: number;
          connection_attempt_id: string;
        }>("SELECT * FROM participants WHERE participant_id = ?", input.receipt.participantId)
        .toArray()[0];
      const admission = this.ctx.storage.sql
        .exec<{
          room_commit_version: number | null;
          connection_id: string;
          active_receipt_mac: string | null;
        }>(
          `SELECT room_commit_version, connection_id, active_receipt_mac
             FROM session_admissions WHERE participant_id = ?`,
          input.receipt.participantId,
        )
        .toArray()[0];
      if (participant === undefined || admission === undefined) {
        return { status: "STAGE_NOT_FOUND" } as const;
      }
      const exact =
        input.receipt.roomId === room.room_id &&
        input.receipt.sessionRefId === participant.session_ref_id &&
        input.receipt.refVersion === participant.session_ref_version &&
        input.receipt.connectionAttemptId ===
          participant.connection_attempt_id &&
        input.receipt.roomCommitVersion === admission.room_commit_version &&
        input.receipt.sanctionVersion === participant.sanction_version &&
        input.receipt.ageGateVersion === participant.age_gate_version;
      if (!exact) return { status: "INVALID_RECEIPT" } as const;

      if (participant.visibility_state === "VISIBLE") {
        if (
          admission.active_receipt_mac !== input.receipt.receiptMac ||
          participant.seat_ordinal === null ||
          participant.join_order === null ||
          participant.membership === null
        ) {
          return { status: "INVALID_RECEIPT" } as const;
        }
        return {
          status: "VISIBLE",
          participantId: participant.participant_id,
          seatOrdinal: participant.seat_ordinal,
          joinOrder: participant.join_order,
          membership: participant.membership as "ACTIVE" | "OBSERVER",
          presence: "CONNECTED",
          roomVersion: room.room_version,
          serverSeq: room.server_seq,
        } as const;
      }
      if (
        participant.visibility_state !==
        "ROOM_COMMITTED_PENDING_GATE_ACTIVE"
      ) {
        return { status: "STAGE_TERMINAL" } as const;
      }
      if (
        participant.age_access_valid !== 1 ||
        participant.base_consent_valid !== 1 ||
        participant.service_access_valid !== 1
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE participants
              SET visibility_state = 'NEVER_VISIBLE_ACCESS_FENCED'
            WHERE participant_id = ?`,
          participant.participant_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE room_state
              SET room_version = room_version + 1,
                  server_seq = server_seq + 1
            WHERE singleton_id = 1`,
        );
        return { status: "ACCESS_NOT_ELIGIBLE" } as const;
      }

      const prototypeDisplayName = input.prototypeDisplayName === undefined
        ? undefined
        : normalizePrototypeDisplayName(input.prototypeDisplayName);
      if (input.prototypeDisplayName !== undefined) {
        const duplicate = prototypeDisplayName === null
          ? 1
          : this.ctx.storage.sql
            .exec<{ count: number }>(
              `SELECT COUNT(*) AS count
                 FROM session_admissions a
                 JOIN participants p ON p.participant_id = a.participant_id
                WHERE a.prototype_display_name = ? AND a.participant_id != ?
                  AND p.visibility_state = 'VISIBLE'
                  AND p.membership NOT IN ('LEFT', 'KICKED')`,
              prototypeDisplayName,
              participant.participant_id,
            )
            .toArray()[0]?.count ?? 1;
        if (duplicate !== 0) {
          this.ctx.storage.sql.exec(
            `UPDATE participants
                SET visibility_state = 'NEVER_VISIBLE_IDENTITY_INVALID'
              WHERE participant_id = ?`,
            participant.participant_id,
          );
          this.ctx.storage.sql.exec(
            `DELETE FROM due_events
              WHERE event_kind = 'SESSION_ACCESS_STAGE_EXPIRE'
                AND scope_id = ? AND generation = ?`,
            participant.participant_id,
            participant.session_ref_version,
          );
          this.ctx.storage.sql.exec(
            `UPDATE room_state
                SET room_version = room_version + 1,
                    server_seq = server_seq + 1
              WHERE singleton_id = 1`,
          );
          return { status: "PROTOTYPE_IDENTITY_INVALID" } as const;
        }
      }

      const seatOrdinal = room.next_seat_ordinal;
      const joinOrder =
        (this.ctx.storage.sql
          .exec<{ maximum: number | null }>(
            "SELECT MAX(join_order) AS maximum FROM participants",
          )
          .toArray()[0]?.maximum ?? 0) + 1;
      const isPrototypeJoin =
        this.env.ENVIRONMENT_MODE === "development" && prototypeDisplayName !== undefined;
      const membership =
        participant.ai_consent_valid === 1 && (room.phase === "LOBBY" || isPrototypeJoin)
          ? "ACTIVE"
          : "OBSERVER";
      const connectedCount =
        this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM participants
              WHERE visibility_state = 'VISIBLE' AND presence = 'CONNECTED'`,
          )
          .toArray()[0]?.count ?? 0;
      const roomVersion = room.room_version + 1;
      const serverSeq = room.server_seq + 1;

      this.ctx.storage.sql.exec(
        `UPDATE participants
            SET visibility_state = 'VISIBLE', membership = ?,
                presence = 'CONNECTED', seat_ordinal = ?, join_order = ?,
                ready = 0, visible_at_ms = ?
          WHERE participant_id = ?`,
        membership,
        seatOrdinal,
        joinOrder,
        input.serverNowMs,
        participant.participant_id,
      );
      this.ctx.storage.sql.exec(
        `UPDATE session_admissions
            SET active_receipt_mac = ?, activated_at_ms = ?,
                prototype_display_name = COALESCE(?, prototype_display_name)
          WHERE participant_id = ?`,
        input.receipt.receiptMac,
        input.receipt.activatedAtMs,
        prototypeDisplayName ?? null,
        participant.participant_id,
      );
      if (prototypeDisplayName !== undefined) {
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO prototype_scores(participant_id, total_stars)
           VALUES (?, 0)`,
          participant.participant_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET host_participant_id = COALESCE(
                host_participant_id,
                (SELECT p.participant_id FROM participants p
                  WHERE p.visibility_state = 'VISIBLE'
                    AND p.membership = 'ACTIVE'
                  ORDER BY p.join_order ASC LIMIT 1)
              )
            WHERE singleton_id = 1`,
        );
        if (membership === "ACTIVE") {
          this.admitPrototypeJoinToOpenRoundWithinTransaction({
            participantId: participant.participant_id,
            seatOrdinal,
            serverNowMs: input.serverNowMs,
          });
        }
      }
      this.ctx.storage.sql.exec(
        `UPDATE room_state
            SET room_version = ?, server_seq = ?, next_seat_ordinal = ?,
                room_connection_epoch = room_connection_epoch + ?
          WHERE singleton_id = 1`,
        roomVersion,
        serverSeq,
        seatOrdinal + 1,
        connectedCount === 0 ? 1 : 0,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'SESSION_ACCESS_STAGE_EXPIRE'
            AND scope_id = ? AND generation = ?`,
        participant.participant_id,
        participant.session_ref_version,
      );

      return {
        status: "VISIBLE",
        participantId: participant.participant_id,
        seatOrdinal,
        joinOrder,
        membership,
        presence: "CONNECTED",
        roomVersion,
        serverSeq,
      } as const;
    });

    await this.rescheduleAlarm();
    return result;
  }

  private admitPrototypeJoinToOpenRoundWithinTransaction(input: {
    participantId: string;
    seatOrdinal: number;
    serverNowMs: number;
  }): void {
    const game = this.prototypeGame();
    if (
      game.round_id === null ||
      game.deadline_ms === null ||
      input.serverNowMs >= game.deadline_ms
    ) {
      return;
    }
    const acceptsCurrentInput =
      game.game_id === "ACT" && (game.state === "PREPARING" || game.state === "CAPTURING") ||
      game.game_id === "BAL" && (game.state === "CHOOSING" || game.state === "ANSWERING") ||
      (game.game_id === "COOK" || game.game_id === "NAM" || game.game_id === "PIC") && game.state === "ANSWERING";
    if (!acceptsCurrentInput) return;
    this.ctx.storage.sql.exec(
      `INSERT OR IGNORE INTO prototype_round_roster(
        round_id, participant_id, seat_ordinal
      ) VALUES (?, ?, ?)`,
      game.round_id,
      input.participantId,
      input.seatOrdinal,
    );
  }

  async attachPrototypeIdentity(input: {
    participantId: string;
    displayName: string;
  }): Promise<{ status: "OK" | "INVALID" | "NOT_VISIBLE" }> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID" };
    }
    const displayName = normalizePrototypeDisplayName(input.displayName);
    if (displayName === null) {
      return { status: "INVALID" };
    }

    const status = this.ctx.storage.transactionSync(() => {
      const visible = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM participants
            WHERE participant_id = ? AND visibility_state = 'VISIBLE'`,
          input.participantId,
        )
        .toArray()[0]?.count;
      if (visible !== 1) return "NOT_VISIBLE" as const;
      const duplicate = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count
             FROM session_admissions a
             JOIN participants p ON p.participant_id = a.participant_id
            WHERE a.prototype_display_name = ? AND a.participant_id != ?
              AND p.visibility_state = 'VISIBLE'
              AND p.membership NOT IN ('LEFT', 'KICKED')`,
          displayName,
          input.participantId,
        )
        .toArray()[0]?.count;
      if (duplicate !== 0) return "INVALID" as const;
      this.ctx.storage.sql.exec(
        `UPDATE session_admissions SET prototype_display_name = ?
          WHERE participant_id = ?`,
        displayName,
        input.participantId,
      );
      this.ctx.storage.sql.exec(
        `INSERT OR IGNORE INTO prototype_scores(participant_id, total_stars)
         VALUES (?, 0)`,
        input.participantId,
      );
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET host_participant_id = COALESCE(
              host_participant_id,
              (SELECT p.participant_id FROM participants p
                WHERE p.visibility_state = 'VISIBLE'
                  AND p.membership = 'ACTIVE'
                ORDER BY p.join_order ASC LIMIT 1)
            )
          WHERE singleton_id = 1`,
      );
      this.ctx.storage.sql.exec(
        `UPDATE room_state
            SET room_version = room_version + 1,
                server_seq = server_seq + 1
          WHERE singleton_id = 1`,
      );
      return "OK" as const;
    });
    if (status === "OK") await this.broadcastPrototypeSnapshot();
    return { status };
  }

  async getPrototypeSnapshot(
    participantId: string,
  ): Promise<PrototypeSnapshot | null> {
    if (this.env.ENVIRONMENT_MODE !== "development") return null;
    return this.prototypeSnapshot(participantId);
  }

  /**
   * Playtest-only final admission projection. ACTIVE receipt verification,
   * visibility, identity uniqueness, broadcast, and the caller snapshot keep
   * their original order while sharing one cross-region RPC.
   */
  async makePrototypeJoinVisibleAndSnapshot(input: {
    readonly receipt: SessionActiveReceipt;
    readonly serverNowMs: number;
    readonly displayName: string;
  }): Promise<
    | { readonly status: "OK"; readonly snapshot: PrototypeSnapshot }
    | { readonly status: string }
  > {
    const visible = await this.makeStagedJoinVisible({
      receipt: input.receipt,
      serverNowMs: input.serverNowMs,
      prototypeDisplayName: input.displayName,
    });
    if (visible.status !== "VISIBLE") return { status: visible.status };
    const snapshot = this.prototypeSnapshot(input.receipt.participantId);
    if (snapshot === null) return { status: "SNAPSHOT_UNAVAILABLE" };
    await this.broadcastPrototypeSnapshot();
    return { status: "OK", snapshot };
  }

  async resumePrototypeParticipantByInstall(input: {
    installKey: string;
    displayName: string;
    serverNowMs: number;
  }): Promise<
    | { status: "OK"; participantId: string; snapshot: PrototypeSnapshot }
    | { status: "NOT_FOUND" | "INVALID_DISPLAY_NAME" | "ROOM_CLOSED" }
  > {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "NOT_FOUND" };
    const displayName = normalizePrototypeDisplayName(input.displayName);
    if (displayName === null) return { status: "INVALID_DISPLAY_NAME" };

    const participantId = this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(input.serverNowMs);
      const room = this.readRoom();
      if (
        room === null || room.logical_close_at_ms !== null ||
        room.phase === "CLOSING_DELETE" || room.phase === "CLOSED" ||
        this.prototypeGame().state === "FINAL_RESULTS"
      ) {
        return "ROOM_CLOSED" as const;
      }
      const existing = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          membership: string;
          display_name: string | null;
        }>(
          `SELECT p.participant_id, p.membership,
                  a.prototype_display_name AS display_name
             FROM session_admissions a
             JOIN participants p ON p.participant_id = a.participant_id
            WHERE a.install_key = ? AND p.visibility_state = 'VISIBLE'
              AND p.membership IN ('ACTIVE', 'OBSERVER', 'LEFT')
            ORDER BY CASE WHEN a.prototype_display_name = ? THEN 0 ELSE 1 END,
                     CASE p.membership
                       WHEN 'ACTIVE' THEN 0 WHEN 'OBSERVER' THEN 1 ELSE 2 END,
                     p.join_order DESC
            LIMIT 1`,
          input.installKey,
          displayName,
        )
        .toArray()[0];
      if (existing === undefined) return null;

      const duplicateName = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count
             FROM session_admissions a
             JOIN participants p ON p.participant_id = a.participant_id
            WHERE a.prototype_display_name = ? AND a.participant_id != ?
              AND a.install_key != ?
              AND p.visibility_state = 'VISIBLE'
              AND p.membership NOT IN ('LEFT', 'KICKED')`,
          displayName,
          existing.participant_id,
          input.installKey,
        )
        .toArray()[0]?.count ?? 1;
      if (duplicateName !== 0) return "INVALID_DISPLAY_NAME" as const;

      this.ctx.storage.sql.exec(
        `UPDATE participants
            SET membership = 'ACTIVE', presence = 'CONNECTED', ready = 0
          WHERE participant_id = ?`,
        existing.participant_id,
      );
      this.ctx.storage.sql.exec(
        `UPDATE session_admissions SET prototype_display_name = ?
          WHERE participant_id = ?`,
        displayName,
        existing.participant_id,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        existing.participant_id,
      );
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET host_participant_id = COALESCE(
              host_participant_id,
              (SELECT p.participant_id FROM participants p
                WHERE p.visibility_state = 'VISIBLE'
                  AND p.membership = 'ACTIVE'
                ORDER BY p.join_order ASC LIMIT 1)
            )
          WHERE singleton_id = 1`,
      );
      this.bumpPrototypeVersion();
      return existing.participant_id;
    });

    if (participantId === null) return { status: "NOT_FOUND" };
    if (participantId === "ROOM_CLOSED") return { status: "ROOM_CLOSED" };
    if (participantId === "INVALID_DISPLAY_NAME") {
      return { status: "INVALID_DISPLAY_NAME" };
    }
    const snapshot = this.prototypeSnapshot(participantId, input.serverNowMs);
    if (snapshot === null) return { status: "NOT_FOUND" };
    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    return { status: "OK", participantId, snapshot };
  }

  async setPrototypeRhythmReady(input: {
    participantId: string;
    ready: boolean;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID_STATE" };
    }
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      if (this.prototypeActor(input.participantId) === null) {
        return { status: "NOT_VISIBLE" };
      }
      const game = this.prototypeGame();
      if (game.state !== "LOBBY") return { status: "INVALID_STATE" };
      this.ctx.storage.sql.exec(
        "UPDATE participants SET ready = ? WHERE participant_id = ?",
        input.ready ? 1 : 0,
        input.participantId,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") await this.broadcastPrototypeSnapshot();
    return result;
  }

  private terminalizePendingPrototypeTextInputForLeave(input: {
    participantId: string;
    serverNowMs: number;
  }): void {
    const game = this.prototypeGame();
    if (game.round_id === null) return;
    const rostered = this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_round_roster
          WHERE round_id = ? AND participant_id = ?`,
        game.round_id,
        input.participantId,
      )
      .toArray()[0]?.count ?? 0;
    if (rostered !== 1) return;
    if (game.game_id === "BAL" && (game.state === "CHOOSING" || game.state === "ANSWERING")) {
      if (game.state === "CHOOSING" || game.state === "ANSWERING") {
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO prototype_input_terminals(
            round_id, participant_id, input_kind, terminal_reason, terminal_at_ms
          ) VALUES (?, ?, 'BAL_CHOICE', 'LEFT', ?)`,
          game.round_id,
          input.participantId,
          input.serverNowMs,
        );
      }
      this.ctx.storage.sql.exec(
        `INSERT OR IGNORE INTO prototype_input_terminals(
          round_id, participant_id, input_kind, terminal_reason, terminal_at_ms
        ) VALUES (?, ?, 'BAL_ARGUMENT', 'LEFT', ?)`,
        game.round_id,
        input.participantId,
        input.serverNowMs,
      );

      if (game.state === "CHOOSING" && this.prototypeBalancePendingChoiceCount(game.round_id) === 0) {
        const choiceCount = this.prototypeBalanceChoiceCount(game.round_id);
        const eligibleChoiceCount = choiceCount +
          this.prototypeBalancePendingChoiceCount(game.round_id);
        const minimumValidChoices = Math.min(
          PROTOTYPE_BAL_MIN_VALID_CHOICES,
          eligibleChoiceCount,
        );
        if (choiceCount < 1 || choiceCount < minimumValidChoices) {
          this.ctx.storage.sql.exec(
            `UPDATE prototype_game
                SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                    round_outcome = 'VOID_MIN_CHOICES',
                    judge_mode = 'DETERMINISTIC_MOCK', judge_model = NULL
              WHERE singleton_id = 1 AND round_id = ? AND state = 'CHOOSING'`,
            input.serverNowMs,
            game.round_id,
          );
          this.ctx.storage.sql.exec(
            `DELETE FROM due_events
              WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
            game.round_id,
          );
        } else {
          this.enterPrototypeBalanceAnsweringWithinTransaction({
            roundId: game.round_id,
            roundNumber: game.round_number,
            serverNowMs: input.serverNowMs,
            judgeMode: "DETERMINISTIC_MOCK",
          });
          if (this.prototypeBalancePendingArgumentCount(game.round_id) === 0) {
            this.armPrototypeImmediateRoundDeadline(
              game.round_id,
              game.round_number,
              input.serverNowMs,
            );
          }
        }
      } else if (
        game.state === "ANSWERING" &&
        this.prototypeBalancePendingArgumentCount(game.round_id) === 0
      ) {
        this.armPrototypeImmediateRoundDeadline(
          game.round_id,
          game.round_number,
          input.serverNowMs,
        );
      }
      return;
    }

    if (game.game_id === "COOK" && game.state === "ANSWERING") {
      this.ctx.storage.sql.exec(
        `INSERT OR IGNORE INTO prototype_input_terminals(
          round_id, participant_id, input_kind, terminal_reason, terminal_at_ms
        ) VALUES (?, ?, 'COOK_INGREDIENT', 'LEFT', ?)`,
        game.round_id,
        input.participantId,
        input.serverNowMs,
      );
      if (this.prototypeCookPendingIngredientCount(game.round_id) === 0) {
        this.armPrototypeImmediateRoundDeadline(
          game.round_id,
          game.round_number,
          input.serverNowMs,
        );
      }
    }
  }

  async leavePrototypeRoom(input: {
    participantId: string;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    const serverNowMs = Date.now();
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const participant = this.ctx.storage.sql
        .exec<{ membership: string | null }>(
          `SELECT membership FROM participants
            WHERE participant_id = ? AND visibility_state = 'VISIBLE'`,
          input.participantId,
        )
        .toArray()[0];
      if (participant === undefined) return { status: "NOT_VISIBLE" };
      if (participant.membership === "LEFT") return { status: "LEFT" };
      if (participant.membership !== "ACTIVE") return { status: "NOT_VISIBLE" };

      const game = this.prototypeGame();
      const activePhotoClaims = this.ctx.storage.sql
        .exec<{
          upload_id: string;
          object_key: string;
          attempt_count: number;
          created_at_ms: number;
        }>(
          `SELECT upload_id, object_key, attempt_count, created_at_ms FROM prototype_photos
            WHERE participant_id = ? AND state = 'CLAIMED'`,
          input.participantId,
        )
        .toArray();
      for (const photo of activePhotoClaims) {
        this.schedulePrototypePhotoTombstoneDelete({
          uploadId: photo.upload_id,
          objectKey: photo.object_key,
          attemptCount: photo.attempt_count,
          createdAtMs: photo.created_at_ms,
          serverNowMs,
        });
      }
      this.terminalizePendingPrototypeTextInputForLeave({
        participantId: input.participantId,
        serverNowMs,
      });
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photos SET state = 'DELETE_PENDING'
          WHERE participant_id = ? AND state IN ('CLAIMED', 'STORED')`,
        input.participantId,
      );
      this.ctx.storage.sql.exec(
        `UPDATE participants
            SET membership = 'LEFT', presence = 'OFFLINE_EXPIRED', ready = 0
          WHERE participant_id = ? AND membership = 'ACTIVE'`,
        input.participantId,
      );
      const remainingActiveCount = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM participants
            WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'`,
        )
        .toArray()[0]?.count ?? 0;
      if (remainingActiveCount === 0) {
        this.ctx.storage.sql.exec(
          `UPDATE room_state
              SET logical_close_at_ms = COALESCE(logical_close_at_ms, ?),
                  close_reason = COALESCE(close_reason, 'EMPTY_AFTER_EXPLICIT_LEAVE'),
                  phase = CASE WHEN logical_close_at_ms IS NULL
                               THEN 'CLOSING_DELETE' ELSE phase END,
                  phase_entered_at_ms = CASE WHEN logical_close_at_ms IS NULL
                                             THEN ? ELSE phase_entered_at_ms END,
                  empty_since_ms = COALESCE(empty_since_ms, ?)
            WHERE singleton_id = 1`,
          serverNowMs,
          serverNowMs,
          serverNowMs,
        );
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind NOT IN ('PROTOTYPE_PHOTO_TOMBSTONE_DELETE',
                                     'SESSION_ACCESS_STAGE_EXPIRE')`,
        );
      }
      if (game.state === "FINAL_RESULTS") {
        this.ctx.storage.sql.exec(
          "UPDATE prototype_final_standings SET left = 1 WHERE participant_id = ?",
          input.participantId,
        );
      }
      const rhythm = this.prototypeRhythmGame();
      if (
        game.game_id === "RHY" && game.state === "PLAYING" && rhythm !== null &&
        rhythm.phase !== "RESULT" &&
        this.prototypeRhythmRoster(rhythm.round_id).includes(input.participantId)
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_rhythm_game
              SET reconnect_participant_id = ?, reconnect_deadline_ms = ?, paused_at_ms = ?
            WHERE round_id = ?`,
          input.participantId,
          serverNowMs,
          serverNowMs,
          rhythm.round_id,
        );
        this.voidPrototypeRhythmForDisconnect(
          this.prototypeRhythmGame()!,
          serverNowMs,
        );
      }
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        input.participantId,
      );
      if (game.host_participant_id === input.participantId) {
        const nextHost = this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM participants
              WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
                AND age_access_valid = 1 AND base_consent_valid = 1
                AND service_access_valid = 1
              ORDER BY join_order ASC LIMIT 1`,
          )
          .toArray()[0]?.participant_id ?? null;
        this.ctx.storage.sql.exec(
          "UPDATE prototype_game SET host_participant_id = ? WHERE singleton_id = 1",
          nextHost,
        );
      }
      this.purgeClosedPrototypeRoomWithinTransaction(serverNowMs);
      this.bumpPrototypeVersion();
      return { status: "LEFT" };
    });
    if (result.status === "LEFT") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
      for (const socket of this.ctx.getWebSockets()) {
        const attachment = socket.deserializeAttachment() as
          | { participantId?: string }
          | null;
        if (attachment?.participantId === input.participantId) {
          socket.close(1000, "left room");
        }
      }
    }
    return result;
  }

  async startPrototypeRound(input: {
    participantId: string;
    serverNowMs: number;
    gameId?: PrototypeGameId;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID_STATE" };
    }
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId) return { status: "NOT_HOST" };
      if (this.prototypeSequentialRevealPending(input.participantId, input.serverNowMs)) {
        return { status: "INVALID_STATE" };
      }
      if (game.state !== "LOBBY" && game.state !== "RESULTS") {
        return { status: "INVALID_STATE" };
      }
      const roster = this.ctx.storage.sql
        .exec<{ participant_id: string; seat_ordinal: number }>(
          `SELECT participant_id, seat_ordinal FROM participants
            WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
              AND presence = 'CONNECTED'
            ORDER BY seat_ordinal`,
        )
        .toArray();
      const gameId = input.gameId ?? game.game_id ?? "SAL";
      if (
        gameId !== "SAL" && gameId !== "ACT" && gameId !== "LIAR" &&
        gameId !== "BAL" && gameId !== "COOK" && gameId !== "RHY" && gameId !== "NAM" && gameId !== "PIC"
      ) {
        return { status: "INVALID_GAME" };
      }
      if (roster.length < 1) return { status: "MIN_PLAYERS" };
      if (
        gameId === "RHY" && game.state === "LOBBY" &&
        this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM participants
              WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
                AND presence = 'CONNECTED' AND ready = 0`,
          )
          .toArray()[0]?.count !== 0
      ) {
        return { status: "NOT_READY" };
      }
      const scoringRoom = this.readRoom();
      const scoreEpoch = scoringRoom?.score_epoch ?? 1;
      const scoringRosterCount = this.ctx.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_scoring_roster WHERE score_epoch = ?",
          scoreEpoch,
        )
        .toArray()[0]?.count ?? 0;
      if (scoringRosterCount > 0) {
        // Round start extends the cumulative roster after the request is fully
        // valid. Open-input mid-round joins are added to the round roster by
        // makeStagedJoinVisible and are locked here or with that round's award.
        this.ctx.storage.sql.exec(
          `INSERT OR IGNORE INTO prototype_scoring_roster(
            score_epoch, participant_id, seat_ordinal
          )
          SELECT ?, participant_id, seat_ordinal FROM participants
           WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
             AND presence = 'CONNECTED'`,
          scoreEpoch,
        );
      }
      const roundNumber = game.round_number + 1;
      const roundId = `prototype-round-${roundNumber}`;
      const recentCardHistory = gameId === "RHY"
        ? []
        : this.prototypeRecentCardHistory(gameId);
      const recentCardIds = new Set(recentCardHistory);
      const salCard = gameId === "SAL"
        ? selectPrototypeCard(PROTOTYPE_SAL_CARDS, recentCardIds)
        : null;
      const namingCard = gameId === "NAM"
        ? selectPrototypeCard(PROTOTYPE_NAM_CARDS, recentCardIds)
        : gameId === "PIC" ? selectPrototypeCard(PROTOTYPE_PIC_CARDS, recentCardIds) : null;
      const actCard = gameId === "ACT"
        ? selectPrototypeActCard(
            PROTOTYPE_ACT_CARDS,
            recentCardIds,
            recentCardHistory,
          )
        : null;
      const liarCard = gameId === "LIAR"
        ? selectPrototypeCard(PROTOTYPE_LIAR_CARDS, recentCardIds)
        : null;
      const balanceCard = gameId === "BAL"
        ? selectPrototypeBalanceCard(
            PROTOTYPE_BAL_CARDS,
            recentCardIds,
            recentCardHistory,
          )
        : null;
      const cookCard = gameId === "COOK"
        ? selectPrototypeCookCard(PROTOTYPE_COOK_CARDS, recentCardIds)
        : null;
      const selectedCardId = salCard?.id ?? actCard?.id ?? liarCard?.id ?? balanceCard?.id ??
        cookCard?.id ?? namingCard?.id;
      if (gameId !== "RHY" && selectedCardId === undefined) {
        throw new Error("PROTOTYPE_CARD_SELECTION_FAILED");
      }
      const rhythmTurnStartAtMs = gameId === "RHY"
        ? input.serverNowMs +
          PROTOTYPE_RHYTHM_COUNT_IN_BEATS * (60_000 / RHYTHM_CLIENT_CONFIG.baseBpm)
        : null;
      const rhythmFirstRequiredIndex = gameId === "RHY"
        ? prototypeRhythmNextRequiredIndex(rhythmPattern(1), -1)
        : null;
      const deadlineMs = gameId === "RHY"
        ? rhythmTurnStartAtMs! +
          rhythmFirstRequiredIndex! * (60_000 / RHYTHM_CLIENT_CONFIG.baseBpm) +
          RHYTHM_CLIENT_CONFIG.judgmentWindowMs +
          PROTOTYPE_RHYTHM_INPUT_TRANSIT_GRACE_MS
        : input.serverNowMs + (
          gameId === "BAL"
          ? PROTOTYPE_BAL_CHOICE_DURATION_MS
          : gameId === "COOK"
            ? PROTOTYPE_COOK_ANSWER_DURATION_MS
          : gameId === "NAM"
            ? PROTOTYPE_NAM_ANSWER_DURATION_MS
          : gameId === "PIC"
            ? PROTOTYPE_PIC_ANSWER_DURATION_MS
          : gameId === "ACT"
            ? PROTOTYPE_ACT_PREPARE_DURATION_MS
          : gameId === "LIAR"
            ? PROTOTYPE_LIAR_CAPTURE_DURATION_MS
            : PROTOTYPE_ANSWER_DURATION_MS
        );
      const requestedJudgeMode = this.prototypeRequestedJudgeMode();
      const previousRhythmLayoutJson = gameId === "RHY"
        ? this.prototypeRhythmGame()?.layout_json ?? null
        : null;
      this.ctx.storage.sql.exec("DELETE FROM prototype_round_roster");
      this.ctx.storage.sql.exec("DELETE FROM prototype_answers");
      this.ctx.storage.sql.exec("DELETE FROM prototype_input_terminals");
      this.ctx.storage.sql.exec("DELETE FROM prototype_results");
      this.ctx.storage.sql.exec("DELETE FROM prototype_balance_choices");
      this.ctx.storage.sql.exec("DELETE FROM prototype_balance_results");
      this.ctx.storage.sql.exec("DELETE FROM prototype_cook_rounds");
      this.ctx.storage.sql.exec("DELETE FROM prototype_cook_results");
      this.ctx.storage.sql.exec("DELETE FROM prototype_act_results");
      this.ctx.storage.sql.exec("DELETE FROM prototype_liar_roles");
      this.ctx.storage.sql.exec("DELETE FROM prototype_liar_votes");
      this.ctx.storage.sql.exec("DELETE FROM prototype_liar_guess");
      this.ctx.storage.sql.exec("DELETE FROM prototype_liar_results");
      this.ctx.storage.sql.exec("DELETE FROM prototype_rhythm_inputs");
      this.ctx.storage.sql.exec("DELETE FROM prototype_rhythm_game");
      this.ctx.storage.sql.exec(
        "UPDATE prototype_photos SET state = 'DELETE_PENDING' WHERE state = 'STORED'",
      );
      this.ctx.storage.sql.exec(
        "DELETE FROM due_events WHERE event_kind = 'PROTOTYPE_PHOTO_EXPIRE'",
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind IN ('PROTOTYPE_RHYTHM_BEAT_DEADLINE',
                               'PROTOTYPE_RHYTHM_RECONNECT')`,
      );
      if (gameId !== "RHY") {
        this.recordPrototypeCard(gameId, selectedCardId!, roundNumber * 2);
      }
      for (const participant of roster) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_round_roster(
            round_id, participant_id, seat_ordinal
          ) VALUES (?, ?, ?)`,
          roundId,
          participant.participant_id,
          participant.seat_ordinal,
        );
      }
      if (liarCard !== null) {
        const randomValues = new Uint32Array(2);
        crypto.getRandomValues(randomValues);
        const liarParticipantId = roster[randomValues[0]! % roster.length]!.participant_id;
        const majorityIsA = (randomValues[1]! & 1) === 0;
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_liar_roles(
            round_id, liar_participant_id, majority_job, minority_job
          ) VALUES (?, ?, ?, ?)`,
          roundId,
          liarParticipantId,
          majorityIsA ? liarCard.jobA : liarCard.jobB,
          majorityIsA ? liarCard.jobB : liarCard.jobA,
        );
      }
      if (gameId === "RHY") {
        const turnId = crypto.randomUUID();
        const layout = [...prototypeRhythmLayout()];
        if (JSON.stringify(layout) === previousRhythmLayoutJson) {
          [layout[0], layout[1]] = [layout[1]!, layout[0]!];
        }
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_rhythm_game(
            round_id, phase, turn_id, turn_number, current_participant_id,
            level, direction, bpm, turn_start_at_ms, expected_pattern_index,
            layout_json, completed_turns
          ) VALUES (?, 'PLAYING', ?, 1, ?, 1, 'UP', ?, ?, ?, ?, 0)`,
          roundId,
          turnId,
          roster[0]!.participant_id,
          RHYTHM_CLIENT_CONFIG.baseBpm,
          rhythmTurnStartAtMs,
          rhythmFirstRequiredIndex,
          JSON.stringify(layout),
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_RHYTHM_BEAT_DEADLINE",
          scopeType: "PROTOTYPE_RHYTHM_TURN",
          scopeId: turnId,
          generation: 1,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: rhythmFirstRequiredIndex!,
          dueAtMs: deadlineMs,
          canonicalPriority: PROTOTYPE_RHYTHM_DEADLINE_PRIORITY,
          payload: { roundId, expectedPatternIndex: rhythmFirstRequiredIndex },
        });
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = ?, round_number = ?, round_id = ?, game_id = ?,
                prompt_id = ?, prompt_text = ?, started_at_ms = ?,
                deadline_ms = ?, judged_at_ms = NULL,
                option_a = ?, option_b = ?, round_outcome = NULL,
                judge_mode = ?, judge_model = ?, photo_reveal_deadline_ms = NULL,
                card_skip_used = 0, metrics_result_emitted = 0
          WHERE singleton_id = 1`,
        gameId === "RHY"
          ? "PLAYING"
          : gameId === "BAL"
          ? "CHOOSING"
          : gameId === "ACT"
            ? "PREPARING"
          : gameId === "LIAR"
            ? "CAPTURING"
            : "ANSWERING",
        roundNumber,
        roundId,
        gameId,
        salCard?.id ?? actCard?.id ?? liarCard?.id ?? balanceCard?.id ?? cookCard?.id ?? namingCard?.id ?? null,
        salCard?.prompt ?? actCard?.prompt ?? liarCard?.location ?? cookCard?.foodName ?? namingCard?.prompt ?? null,
        input.serverNowMs,
        deadlineMs,
        balanceCard?.optionA ?? liarCard?.jobA ?? null,
        balanceCard?.optionB ?? liarCard?.jobB ?? null,
        gameId === "RHY" ? "DETERMINISTIC_MOCK" : requestedJudgeMode,
        gameId === "RHY"
          ? null
          : requestedJudgeMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
      );
      const room = this.readRoom();
      if (gameId !== "RHY") {
        this.insertDueEvent({
          eventKind: "PROTOTYPE_ROUND_DEADLINE",
          scopeType: "PROTOTYPE_ROUND",
          scopeId: roundId,
          generation: roundNumber,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: 0,
          dueAtMs: deadlineMs,
          canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
          payload: { roundId },
        });
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      this.writePrototypeMetric("ROUND_STARTED", result.snapshot);
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async skipPrototypeCard(input: {
    participantId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID_STATE" };
    }
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId) return { status: "NOT_HOST" };
      if (
        game.round_id === null || game.deadline_ms === null ||
        input.serverNowMs >= game.deadline_ms || game.card_skip_used === 1 ||
        !((game.game_id === "ACT" && game.state === "PREPARING") ||
          (game.game_id === "BAL" && game.state === "CHOOSING"))
      ) {
        return { status: "CARD_SKIP_UNAVAILABLE" };
      }
      const inputCount = game.game_id === "ACT"
        ? this.ctx.storage.sql
            .exec<{ count: number }>(
              "SELECT COUNT(*) AS count FROM prototype_photos WHERE round_id = ?",
              game.round_id,
            )
            .toArray()[0]?.count ?? 0
        : this.prototypeBalanceChoiceCount(game.round_id);
      if (inputCount !== 0) return { status: "CARD_SKIP_UNAVAILABLE" };

      const recentHistory = this.prototypeRecentCardHistory(game.game_id);
      const recentIds = new Set(recentHistory);
      const actCard = game.game_id === "ACT"
        ? selectPrototypeActCard(
            PROTOTYPE_ACT_CARDS,
            recentIds,
            recentHistory,
          )
        : null;
      const balanceCard = game.game_id === "BAL"
        ? selectPrototypeBalanceCard(
            PROTOTYPE_BAL_CARDS,
            recentIds,
            recentHistory,
          )
        : null;
      const selectedCardId = actCard?.id ?? balanceCard?.id;
      if (selectedCardId === undefined) throw new Error("PROTOTYPE_CARD_SELECTION_FAILED");
      const deadlineMs = input.serverNowMs + (
        game.game_id === "BAL"
          ? PROTOTYPE_BAL_CHOICE_DURATION_MS
          : PROTOTYPE_ACT_PREPARE_DURATION_MS
      );
      this.recordPrototypeCard(game.game_id, selectedCardId, game.round_number * 2 + 1);
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET prompt_id = ?, prompt_text = ?, option_a = ?, option_b = ?,
                started_at_ms = ?, deadline_ms = ?, card_skip_used = 1
          WHERE singleton_id = 1`,
        selectedCardId,
        actCard?.prompt ?? null,
        balanceCard?.optionA ?? null,
        balanceCard?.optionB ?? null,
        input.serverNowMs,
        deadlineMs,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
        game.round_id,
      );
      const room = this.readRoom();
      this.insertDueEvent({
        eventKind: "PROTOTYPE_ROUND_DEADLINE",
        scopeType: "PROTOTYPE_ROUND",
        scopeId: game.round_id,
        generation: game.round_number,
        creationServerSeq: room?.server_seq ?? 0,
        ordinal: 0,
        dueAtMs: deadlineMs,
        canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
        payload: { roundId: game.round_id },
      });
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      this.writePrototypeMetric("CARD_SKIPPED", result.snapshot);
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async submitPrototypeRhythmTap(input: {
    participantId: string;
    turnId: string;
    fruit: RhythmFruit;
    sequenceNo: number;
    inputAtMs: number;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    if (
      this.env.ENVIRONMENT_MODE !== "development" ||
      !RHYTHM_CLIENT_CONFIG.fruits.some((fruit) => fruit.id === input.fruit) ||
      !Number.isSafeInteger(input.sequenceNo) || input.sequenceNo < 1 ||
      !Number.isSafeInteger(input.inputAtMs) || input.inputAtMs < 0 ||
      Math.abs(input.serverNowMs - input.inputAtMs) >
        PROTOTYPE_RHYTHM_CLIENT_CLOCK_LIMIT_MS
    ) {
      return { status: "INVALID_RHYTHM_INPUT" };
    }

    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      if (this.prototypeActor(input.participantId) === null) {
        return { status: "NOT_VISIBLE" };
      }
      const replay = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          fruit_id: string;
          input_at_ms: number;
        }>(
          `SELECT participant_id, fruit_id, input_at_ms
             FROM prototype_rhythm_inputs
            WHERE turn_id = ? AND sequence_no = ?`,
          input.turnId,
          input.sequenceNo,
        )
        .toArray()[0];
      if (replay !== undefined) {
        return replay.participant_id === input.participantId &&
            replay.fruit_id === input.fruit && replay.input_at_ms === input.inputAtMs
          ? { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! }
          : { status: "INVALID_RHYTHM_INPUT" };
      }
      const game = this.prototypeGame();
      const rhythm = this.prototypeRhythmGame();
      if (
        game.game_id !== "RHY" || game.state !== "PLAYING" || rhythm === null ||
        rhythm.phase !== "PLAYING"
      ) {
        return { status: "INVALID_STATE" };
      }
      if (rhythm.turn_id !== input.turnId) return { status: "STALE_TURN" };
      if (rhythm.current_participant_id !== input.participantId) {
        return { status: "NOT_YOUR_TURN" };
      }

      const pattern = rhythmPattern(rhythm.level);
      const duration = 60_000 / rhythm.bpm;
      let beatIndex = Math.round((input.inputAtMs - rhythm.turn_start_at_ms) / duration);
      if (beatIndex < 0 || beatIndex >= pattern.length) {
        this.finishPrototypeRhythmFailure(
          rhythm,
          input.participantId,
          "EARLY_OR_LATE",
          input.serverNowMs,
        );
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }

      let usedRestGrace = false;
      if (pattern[beatIndex] === null) {
        const rescued = [beatIndex - 1, beatIndex + 1]
          .filter((candidate) => {
            if (
              candidate < 0 || candidate >= pattern.length ||
              pattern[candidate] !== input.fruit ||
              candidate !== rhythm.expected_pattern_index
            ) {
              return false;
            }
            const distance = Math.abs(
              input.inputAtMs - (rhythm.turn_start_at_ms + candidate * duration),
            );
            return distance <= duration / 2 + RHYTHM_CLIENT_CONFIG.restBoundaryGraceMs;
          })
          .sort((left, right) =>
            Math.abs(input.inputAtMs - (rhythm.turn_start_at_ms + left * duration)) -
            Math.abs(input.inputAtMs - (rhythm.turn_start_at_ms + right * duration))
          );
        if (rescued[0] !== undefined) {
          beatIndex = rescued[0];
          usedRestGrace = true;
        }
      }

      const delta = input.inputAtMs - (rhythm.turn_start_at_ms + beatIndex * duration);
      const allowedWindow = usedRestGrace
        ? Math.max(
          RHYTHM_CLIENT_CONFIG.judgmentWindowMs,
          duration / 2 + RHYTHM_CLIENT_CONFIG.restBoundaryGraceMs,
        )
        : RHYTHM_CLIENT_CONFIG.judgmentWindowMs;
      let failure: PrototypeRhythmFailureReason | null = null;
      if (Math.abs(delta) > allowedWindow) failure = "EARLY_OR_LATE";
      else if (pattern[beatIndex] === null) failure = "REST_INPUT";
      else if (beatIndex !== rhythm.expected_pattern_index) {
        const previousHit = this.ctx.storage.sql
          .exec<{ input_at_ms: number }>(
            `SELECT input_at_ms FROM prototype_rhythm_inputs
              WHERE turn_id = ? AND beat_index = ? AND outcome = 'HIT'
              ORDER BY sequence_no DESC LIMIT 1`,
            rhythm.turn_id,
            beatIndex,
          )
          .toArray()[0];
        if (
          previousHit !== undefined &&
          input.inputAtMs - previousHit.input_at_ms <= RHYTHM_CLIENT_CONFIG.debounceMs
        ) {
          this.ctx.storage.sql.exec(
            `INSERT INTO prototype_rhythm_inputs(
              turn_id, sequence_no, participant_id, fruit_id, input_at_ms,
              beat_index, outcome
            ) VALUES (?, ?, ?, ?, ?, ?, 'IGNORED_DUPLICATE')`,
            input.turnId,
            input.sequenceNo,
            input.participantId,
            input.fruit,
            input.inputAtMs,
            beatIndex,
          );
          return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
        }
        failure = "EXTRA_INPUT";
      } else if (pattern[beatIndex] !== input.fruit) failure = "WRONG_FRUIT";

      if (failure !== null) {
        this.finishPrototypeRhythmFailure(
          rhythm,
          input.participantId,
          failure,
          input.serverNowMs,
        );
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }

      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_rhythm_inputs(
          turn_id, sequence_no, participant_id, fruit_id, input_at_ms,
          beat_index, outcome
        ) VALUES (?, ?, ?, ?, ?, ?, 'HIT')`,
        input.turnId,
        input.sequenceNo,
        input.participantId,
        input.fruit,
        input.inputAtMs,
        beatIndex,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_RHYTHM_BEAT_DEADLINE' AND scope_id = ?`,
        rhythm.turn_id,
      );
      const nextRequiredIndex = prototypeRhythmNextRequiredIndex(pattern, beatIndex);
      if (nextRequiredIndex === null) {
        this.advancePrototypeRhythmTurn(rhythm, input.serverNowMs);
      } else {
        const deadlineMs = this.prototypeRhythmDeadlineMs(
          rhythm.turn_start_at_ms,
          rhythm.bpm,
          pattern,
          nextRequiredIndex,
        );
        this.ctx.storage.sql.exec(
          `UPDATE prototype_rhythm_game SET expected_pattern_index = ?
            WHERE round_id = ?`,
          nextRequiredIndex,
          rhythm.round_id,
        );
        this.ctx.storage.sql.exec(
          "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
          deadlineMs,
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_RHYTHM_BEAT_DEADLINE",
          scopeType: "PROTOTYPE_RHYTHM_TURN",
          scopeId: rhythm.turn_id,
          generation: rhythm.turn_number,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: nextRequiredIndex,
          dueAtMs: deadlineMs,
          canonicalPriority: PROTOTYPE_RHYTHM_DEADLINE_PRIORITY,
          payload: { roundId: rhythm.round_id, expectedPatternIndex: nextRequiredIndex },
        });
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async acceptPrototypePhotoConsent(input: {
    participantId: string;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (
        game.state !== "CAPTURING" ||
        (game.game_id !== "ACT" && game.game_id !== "LIAR") ||
        game.round_id === null
      ) {
        return { status: "INVALID_STATE" };
      }
      const rostered = this.ctx.storage.sql
        .exec<{ participant_id: string }>(
          `SELECT participant_id FROM prototype_round_roster
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0];
      if (rostered === undefined) return { status: "INVALID_STATE" };
      this.ctx.storage.sql.exec(
        "UPDATE participants SET photo_consent_valid = 1 WHERE participant_id = ?",
        input.participantId,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async claimPrototypePhotoUpload(input: {
    participantId: string;
    byteSize: number;
    serverNowMs: number;
  }): Promise<
    | { status: "OK"; uploadId: string; objectKey: string; writeDeadlineMs: number }
    | { status: Exclude<PrototypeActionResult["status"], "OK" | "LEFT"> }
  > {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    const result = this.ctx.storage.transactionSync(() => {
      if (!Number.isInteger(input.byteSize) || input.byteSize < 4 || input.byteSize > PROTOTYPE_PHOTO_MAX_BYTES) {
        return { status: "INVALID_PHOTO" as const };
      }
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" as const };
      const game = this.prototypeGame();
      if (
        game.state !== "CAPTURING" ||
        (game.game_id !== "ACT" && game.game_id !== "LIAR") ||
        game.round_id === null
      ) {
        return { status: "INVALID_STATE" as const };
      }
      if (input.serverNowMs >= (game.deadline_ms ?? 0)) {
        return { status: "DEADLINE_EXPIRED" as const };
      }
      const rostered = this.ctx.storage.sql
        .exec<{ participant_id: string }>(
          `SELECT participant_id FROM prototype_round_roster
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0];
      if (rostered === undefined) return { status: "INVALID_STATE" as const };
      const consent = this.ctx.storage.sql
        .exec<{ photo_consent_valid: number }>(
          "SELECT photo_consent_valid FROM participants WHERE participant_id = ?",
          input.participantId,
        )
        .toArray()[0]?.photo_consent_valid ?? 0;
      if (consent !== 1) return { status: "PHOTO_CONSENT_REQUIRED" as const };
      const existing = this.ctx.storage.sql
        .exec<{ state: string; attempt_count: number }>(
          `SELECT state, attempt_count FROM prototype_photos
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0];
      if (existing?.state === "CLAIMED" || existing?.state === "STORED") {
        return { status: "ALREADY_SUBMITTED" as const };
      }
      if (existing?.state === "DELETE_PENDING") {
        return { status: "PHOTO_RETRY_PENDING" as const };
      }
      if (existing?.state === "DELETED" && existing.attempt_count >= 2) {
        return { status: "PHOTO_ATTEMPTS_EXHAUSTED" as const };
      }
      const room = this.readRoom();
      if (room === null) return { status: "INVALID_STATE" as const };
      const uploadId = crypto.randomUUID();
      const objectKey = `prototype/${room.room_id}/${game.round_id}/${input.participantId}/${uploadId}.jpg`;
      if (existing?.state === "DELETED") {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos
              SET upload_id = ?, object_key = ?, byte_size = ?, state = 'CLAIMED',
                  attempt_count = attempt_count + 1, created_at_ms = ?,
                  body_started_at_ms = NULL, stored_at_ms = NULL, deleted_at_ms = NULL
            WHERE round_id = ? AND participant_id = ? AND state = 'DELETED'`,
          uploadId,
          objectKey,
          input.byteSize,
          input.serverNowMs,
          game.round_id,
          input.participantId,
        );
      } else {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_photos(
            round_id, participant_id, upload_id, object_key, byte_size,
            state, attempt_count, created_at_ms
          ) VALUES (?, ?, ?, ?, ?, 'CLAIMED', 1, ?)`,
          game.round_id,
          input.participantId,
          uploadId,
          objectKey,
          input.byteSize,
          input.serverNowMs,
        );
      }
      const usesActUploadOnlyGrace = game.game_id === "ACT" && game.started_at_ms !== null &&
        (game.deadline_ms ?? 0) >= game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS +
          PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
      const writeDeadlineMs = Math.min(
        input.serverNowMs + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
        usesActUploadOnlyGrace
          ? game.deadline_ms ?? input.serverNowMs
          : Number.POSITIVE_INFINITY,
      );
      this.schedulePrototypePhotoTombstoneDelete({
        uploadId,
        objectKey,
        attemptCount: existing?.state === "DELETED" ? existing.attempt_count + 1 : 1,
        createdAtMs: input.serverNowMs,
        serverNowMs: input.serverNowMs,
        hardEndMs: writeDeadlineMs,
      });
      return {
        status: "OK" as const,
        uploadId,
        objectKey,
        writeDeadlineMs,
      };
    });
    if (result.status === "OK") await this.rescheduleAlarm();
    return result;
  }

  async beginPrototypePhotoBody(input: {
    uploadId: string;
    serverNowMs: number;
  }): Promise<{ status: "OK"; writeDeadlineMs: number } | { status: "DEADLINE_EXPIRED" | "INVALID_STATE" }> {
    const result = this.ctx.storage.transactionSync(() => {
      const photo = this.ctx.storage.sql
        .exec<{
          state: string;
          round_id: string;
          created_at_ms: number;
          body_started_at_ms: number | null;
        }>(
          `SELECT state, round_id, created_at_ms, body_started_at_ms FROM prototype_photos
            WHERE upload_id = ?`,
          input.uploadId,
        )
        .toArray()[0];
      if (photo === undefined || photo.state !== "CLAIMED" || photo.body_started_at_ms !== null) {
        return { status: "INVALID_STATE" as const };
      }
      const game = this.prototypeGame();
      const usesActUploadOnlyGrace = game.game_id === "ACT" && game.started_at_ms !== null &&
        (game.deadline_ms ?? 0) >= game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS +
          PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
      const writeDeadlineMs = Math.min(
        photo.created_at_ms + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
        usesActUploadOnlyGrace && game.state === "CAPTURING" && game.round_id === photo.round_id
          ? game.deadline_ms ?? 0
          : Number.POSITIVE_INFINITY,
      );
      if (input.serverNowMs >= writeDeadlineMs) {
        this.ctx.storage.sql.exec(
          "UPDATE prototype_photos SET state = 'DELETE_PENDING' WHERE upload_id = ?",
          input.uploadId,
        );
        return { status: "DEADLINE_EXPIRED" as const };
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photos SET body_started_at_ms = ?
          WHERE upload_id = ? AND state = 'CLAIMED' AND body_started_at_ms IS NULL`,
        input.serverNowMs,
        input.uploadId,
      );
      return { status: "OK" as const, writeDeadlineMs };
    });
    if (result.status !== "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
    }
    return result;
  }

  /**
   * Records that the only R2 writer for this upload has settled. If a Worker
   * dies before this receipt, the tombstone stays armed through room max-age
   * instead of assuming that a late PUT is impossible.
   */
  async finishPrototypePhotoWriter(input: {
    uploadId: string;
    serverNowMs: number;
  }): Promise<void> {
    if (!Number.isSafeInteger(input.serverNowMs) || input.serverNowMs < 0) return;
    this.ctx.storage.sql.exec(
      `UPDATE prototype_photo_tombstones
          SET writer_finished_at_ms = COALESCE(writer_finished_at_ms, ?)
        WHERE upload_id = ?`,
      input.serverNowMs,
      input.uploadId,
    );
    await this.rescheduleAlarm();
  }

  async finalizePrototypePhotoUpload(input: {
    participantId: string;
    uploadId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if ((game.game_id !== "ACT" && game.game_id !== "LIAR") || game.round_id === null) {
        return { status: "INVALID_STATE" };
      }
      const photo = this.ctx.storage.sql
        .exec<{
          state: string;
          object_key: string;
            attempt_count: number;
            created_at_ms: number;
            body_started_at_ms: number | null;
          }>(
          `SELECT state, object_key, attempt_count, created_at_ms, body_started_at_ms
             FROM prototype_photos
            WHERE round_id = ? AND participant_id = ? AND upload_id = ?`,
          game.round_id,
          input.participantId,
          input.uploadId,
        )
        .toArray()[0];
      if (
        photo === undefined || photo.state !== "CLAIMED" ||
        photo.body_started_at_ms === null
      ) {
        return { status: "INVALID_STATE" };
      }
      const usesActUploadOnlyGrace = game.game_id === "ACT" && game.started_at_ms !== null &&
        (game.deadline_ms ?? 0) >= game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS +
          PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
      const finalizeDeadlineMs = usesActUploadOnlyGrace
        ? Math.min(
            game.deadline_ms ?? 0,
            photo.created_at_ms + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
          )
        : Math.min(
            (game.deadline_ms ?? 0) + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
            photo.created_at_ms + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
          );
      if (game.state !== "CAPTURING" || input.serverNowMs >= finalizeDeadlineMs) {
        this.schedulePrototypePhotoTombstoneDelete({
          uploadId: input.uploadId,
          objectKey: photo.object_key,
          attemptCount: photo.attempt_count,
          createdAtMs: photo.created_at_ms,
          serverNowMs: input.serverNowMs,
          hardEndMs: finalizeDeadlineMs,
        });
        this.ctx.storage.sql.exec(
          "UPDATE prototype_photos SET state = 'DELETE_PENDING' WHERE upload_id = ?",
          input.uploadId,
        );
        return { status: "DEADLINE_EXPIRED" };
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photos
            SET state = 'STORED', stored_at_ms = ?
          WHERE upload_id = ? AND state = 'CLAIMED'`,
        input.serverNowMs,
        input.uploadId,
      );
      this.ctx.storage.sql.exec(
        "DELETE FROM prototype_photo_tombstones WHERE upload_id = ?",
        input.uploadId,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        input.uploadId,
      );
      if (
        game.game_id === "ACT" &&
        this.prototypeStoredActPhotoCount(game.round_id) === this.prototypeRosterCount(game.round_id)
      ) {
        this.armPrototypeImmediateRoundDeadline(
          game.round_id,
          game.round_number,
          input.serverNowMs,
        );
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    } else if (result.status === "DEADLINE_EXPIRED") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
    }
    return result;
  }

  private deferPrototypePhotoDeadlineForActiveClaims(input: {
    roundId: string;
    roundNumber: number;
    deadlineMs: number;
    serverNowMs: number;
  }): boolean {
    const activeClaims = this.ctx.storage.sql
      .exec<{ created_at_ms: number }>(
        `SELECT created_at_ms FROM prototype_photos
          WHERE round_id = ? AND state = 'CLAIMED'`,
        input.roundId,
      )
      .toArray();
    let graceDeadlineMs = 0;
    for (const claim of activeClaims) {
      const claimHardEndMs = Math.min(
        input.deadlineMs + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
        claim.created_at_ms + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS,
      );
      if (input.serverNowMs < claimHardEndMs) {
        graceDeadlineMs = Math.max(graceDeadlineMs, claimHardEndMs);
      }
    }
    if (graceDeadlineMs === 0) return false;

    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
      input.roundId,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_ROUND_DEADLINE",
      scopeType: "PROTOTYPE_ROUND",
      scopeId: input.roundId,
      generation: input.roundNumber,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: 0,
      dueAtMs: graceDeadlineMs,
      canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
      payload: { roundId: input.roundId, phase: "CAPTURING_UPLOAD_GRACE" },
    });
    return true;
  }

  private schedulePrototypePhotoTombstoneDelete(input: {
    uploadId: string;
    objectKey: string;
    attemptCount: number;
    createdAtMs: number;
    serverNowMs: number;
    hardEndMs?: number;
  }): void {
    const hardEndMs = input.hardEndMs ?? input.createdAtMs + PROTOTYPE_PHOTO_UPLOAD_GRACE_MS;
    const retainUntilMs = hardEndMs + PROTOTYPE_PHOTO_TOMBSTONE_RETENTION_MS;
    const nextDeleteAtMs = Math.max(input.serverNowMs, hardEndMs);
    this.ctx.storage.sql.exec(
      `INSERT INTO prototype_photo_tombstones(
        upload_id, object_key, attempt_count, hard_end_ms,
        retain_until_ms, next_delete_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(upload_id) DO UPDATE SET
        object_key = excluded.object_key,
        attempt_count = excluded.attempt_count,
        hard_end_ms = excluded.hard_end_ms,
        retain_until_ms = excluded.retain_until_ms,
        next_delete_at_ms = MIN(prototype_photo_tombstones.next_delete_at_ms,
                                excluded.next_delete_at_ms)`,
      input.uploadId,
      input.objectKey,
      input.attemptCount,
      hardEndMs,
      retainUntilMs,
      nextDeleteAtMs,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
      input.uploadId,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_PHOTO_TOMBSTONE_DELETE",
      scopeType: "PROTOTYPE_PHOTO_UPLOAD",
      scopeId: input.uploadId,
      generation: input.attemptCount,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: 0,
      dueAtMs: nextDeleteAtMs,
      canonicalPriority: PROTOTYPE_PHOTO_TOMBSTONE_DELETE_PRIORITY,
      payload: { uploadId: input.uploadId, phase: "UPLOAD_HARD_END_DELETE" },
    });
  }

  async abortPrototypePhotoUpload(uploadId: string): Promise<void> {
    this.ctx.storage.transactionSync(() => {
      const photo = this.ctx.storage.sql
        .exec<{ object_key: string; attempt_count: number; created_at_ms: number }>(
          `SELECT object_key, attempt_count, created_at_ms FROM prototype_photos
            WHERE upload_id = ?`,
          uploadId,
        )
        .toArray()[0];
      if (photo !== undefined) {
        this.schedulePrototypePhotoTombstoneDelete({
          uploadId,
          objectKey: photo.object_key,
          attemptCount: photo.attempt_count,
          createdAtMs: photo.created_at_ms,
          serverNowMs: Date.now(),
        });
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photos
            SET state = 'DELETE_PENDING', deleted_at_ms = NULL
          WHERE upload_id = ? AND state IN ('CLAIMED', 'STORED', 'DELETE_PENDING', 'DELETED')`,
        uploadId,
      );
    });
    await this.deletePendingPrototypePhotos();
    await this.rescheduleAlarm();
  }

  async getPrototypePhotoObjectKey(input: {
    requesterParticipantId: string;
    targetParticipantId: string;
    serverNowMs: number;
  }): Promise<{ status: "OK"; objectKey: string } | { status: "NOT_FOUND" }> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "NOT_FOUND" };
    const actor = this.prototypeActor(input.requesterParticipantId);
    if (actor === null) return { status: "NOT_FOUND" };
    const game = this.prototypeGame();
    if (game.round_id === null) {
      return { status: "NOT_FOUND" };
    }
    let photo: { object_key: string } | undefined;
    if (
      game.game_id === "ACT" &&
      game.state === "RESULTS" &&
      game.photo_reveal_deadline_ms !== null &&
      input.serverNowMs < game.photo_reveal_deadline_ms
    ) {
      const visibleSnapshot = this.prototypeSnapshot(
        input.requesterParticipantId,
        input.serverNowMs,
      );
      if (
        visibleSnapshot === null ||
        !visibleSnapshot.results.some((result) =>
          result.gameId === "ACT" &&
          result.participantId === input.targetParticipantId &&
          result.photoAvailable
        )
      ) {
        return { status: "NOT_FOUND" };
      }
      const requesterRostered = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_round_roster
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.requesterParticipantId,
        )
        .toArray()[0]?.count ?? 0;
      if (requesterRostered !== 1) return { status: "NOT_FOUND" };
      photo = this.ctx.storage.sql
        .exec<{ object_key: string }>(
          `SELECT p.object_key FROM prototype_photos p
            JOIN prototype_act_results r
              ON r.round_id = p.round_id AND r.participant_id = p.participant_id
           WHERE p.round_id = ? AND p.participant_id = ?
             AND p.state = 'STORED' AND r.excluded = 0`,
          game.round_id,
          input.targetParticipantId,
        )
        .toArray()[0];
    } else if (
      game.game_id === "LIAR" &&
      (["DISCUSSING", "VOTING", "RUNOFF", "GUESSING"].includes(game.state) ||
        (game.state === "RESULTS" &&
          game.photo_reveal_deadline_ms !== null &&
          input.serverNowMs < game.photo_reveal_deadline_ms))
    ) {
      photo = this.ctx.storage.sql
        .exec<{ object_key: string }>(
          `SELECT object_key FROM prototype_photos
            WHERE round_id = ? AND participant_id = ? AND state = 'STORED'`,
          game.round_id,
          input.targetParticipantId,
        )
        .toArray()[0];
    }
    return photo === undefined
      ? { status: "NOT_FOUND" }
      : { status: "OK", objectKey: photo.object_key };
  }

  async returnPrototypeToLobby(input: {
    participantId: string;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId) return { status: "NOT_HOST" };
      if (this.prototypeSequentialRevealPending(input.participantId)) {
        return { status: "INVALID_STATE" };
      }
      if (game.state !== "RESULTS") return { status: "INVALID_STATE" };
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'LOBBY', deadline_ms = NULL, judged_at_ms = NULL,
                round_outcome = NULL, photo_reveal_deadline_ms = NULL
          WHERE singleton_id = 1`,
      );
      this.ctx.storage.sql.exec(
        "UPDATE prototype_photos SET state = 'DELETE_PENDING' WHERE state = 'STORED'",
      );
      this.ctx.storage.sql.exec(
        "DELETE FROM due_events WHERE event_kind = 'PROTOTYPE_PHOTO_EXPIRE'",
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async endPrototypeParty(input: {
    participantId: string;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId) return { status: "NOT_HOST" };
      if (game.state === "FINAL_RESULTS") {
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }
      if (this.prototypeSequentialRevealPending(input.participantId)) {
        return { status: "INVALID_STATE" };
      }
      if (game.state !== "LOBBY" && game.state !== "RESULTS") {
        return { status: "INVALID_STATE" };
      }

      const scores = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          display_name: string | null;
          seat_ordinal: number;
          total_stars: number | null;
          membership: string;
        }>(
          `SELECT p.participant_id, a.prototype_display_name AS display_name,
                  p.seat_ordinal, s.total_stars, p.membership
             FROM prototype_scoring_roster sr
             JOIN participants p ON p.participant_id = sr.participant_id
             JOIN session_admissions a ON a.participant_id = p.participant_id
             LEFT JOIN prototype_scores s ON s.participant_id = p.participant_id
            WHERE sr.score_epoch = ? AND p.visibility_state = 'VISIBLE'
              AND p.membership IN ('ACTIVE', 'LEFT')
            ORDER BY COALESCE(s.total_stars, 0) DESC, p.seat_ordinal ASC`,
          this.readRoom()?.score_epoch ?? 1,
        )
        .toArray();
      this.ctx.storage.sql.exec("DELETE FROM prototype_final_standings");
      let previousTotal: number | null = null;
      let previousRank = 0;
      for (let index = 0; index < scores.length; index += 1) {
        const score = scores[index]!;
        const totalStars = score.total_stars ?? 0;
        const competitionRank = totalStars === previousTotal ? previousRank : index + 1;
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_final_standings(
            participant_id, display_name, seat_ordinal, total_stars,
            competition_rank, left
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          score.participant_id,
          score.display_name ?? `참가자 ${score.seat_ordinal}`,
          score.seat_ordinal,
          totalStars,
          competitionRank,
          score.membership === "LEFT" ? 1 : 0,
        );
        previousTotal = totalStars;
        previousRank = competitionRank;
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'FINAL_RESULTS', deadline_ms = NULL,
                photo_reveal_deadline_ms = NULL
          WHERE singleton_id = 1`,
      );
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photos SET state = 'DELETE_PENDING'
          WHERE state IN ('CLAIMED', 'STORED')`,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE', 'PROTOTYPE_PHOTO_EXPIRE')`,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async submitPrototypeBalanceChoice(input: {
    participantId: string;
    side: PrototypeBalanceSide;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") return { status: "INVALID_STATE" };
    if (input.side !== "A" && input.side !== "B") return { status: "INVALID_CHOICE" };
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (
        (game.state !== "CHOOSING" && game.state !== "ANSWERING") ||
        game.game_id !== "BAL" ||
        game.round_id === null
      ) {
        return { status: "INVALID_STATE" };
      }
      if (input.serverNowMs >= (game.deadline_ms ?? 0)) return { status: "DEADLINE_EXPIRED" };
      const inRoster = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_round_roster
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0]?.count ?? 0;
      if (inRoster !== 1) return { status: "INVALID_STATE" };
      if (game.state === "ANSWERING") {
        const joinedDuringAnswering = this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM participants
              WHERE participant_id = ? AND visible_at_ms >= ?`,
            input.participantId,
            game.started_at_ms ?? Number.MAX_SAFE_INTEGER,
          )
          .toArray()[0]?.count ?? 0;
        if (joinedDuringAnswering !== 1) return { status: "INVALID_STATE" };
      }
      if (this.prototypeInputIsTerminal(game.round_id, input.participantId, "BAL_CHOICE")) {
        return { status: "INVALID_STATE" };
      }
      const already = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_balance_choices
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0]?.count ?? 0;
      if (already !== 0) return { status: "ALREADY_SUBMITTED" };
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_balance_choices(
          round_id, participant_id, side, selected_at_ms
        ) VALUES (?, ?, ?, ?)`,
        game.round_id,
        input.participantId,
        input.side,
        input.serverNowMs,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status !== "OK") return result;
    await this.broadcastPrototypeSnapshot();
    const game = this.prototypeGame();
    if (game.state === "CHOOSING" && game.round_id !== null) {
      if (this.prototypeBalancePendingChoiceCount(game.round_id) === 0) {
        return this.advancePrototypeBalanceChoices(input.participantId, input.serverNowMs);
      }
    }
    return result;
  }

  private enterPrototypeBalanceAnsweringWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    serverNowMs: number;
    judgeMode: "DETERMINISTIC_MOCK" | "DETERMINISTIC_MOCK_FALLBACK";
  }): void {
    const deadlineMs = input.serverNowMs + PROTOTYPE_BAL_ANSWER_DURATION_MS;
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                             'PROTOTYPE_BAL_JUDGE_DEADLINE')
          AND scope_id = ?`,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'ANSWERING', prompt_text = ?, started_at_ms = ?, deadline_ms = ?,
              judge_mode = ?, judge_model = NULL
        WHERE singleton_id = 1 AND round_id = ?`,
      null,
      input.serverNowMs,
      deadlineMs,
      input.judgeMode,
      input.roundId,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_ROUND_DEADLINE",
      scopeType: "PROTOTYPE_ROUND",
      scopeId: input.roundId,
      generation: input.roundNumber,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: 1,
      dueAtMs: deadlineMs,
      canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
      payload: {
        roundId: input.roundId,
        phase: "ANSWERING",
        mode: "OPINION_SCORING",
      },
    });
  }

  /** Converts an in-flight legacy opponent-generation event into the current opinion flow. */
  private recoverPrototypeBalanceOpponentWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    serverNowMs: number;
  }): void {
    this.enterPrototypeBalanceAnsweringWithinTransaction({
      roundId: input.roundId,
      roundNumber: input.roundNumber,
      serverNowMs: input.serverNowMs,
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
    });
  }

  private finishPrototypeBalanceFallbackVerdictWithinTransaction(input: {
    roundId: string;
    serverNowMs: number;
  }): void {
    type StoredChoice = {
      participant_id: string;
      side: PrototypeBalanceSide;
      seat_ordinal: number;
    };
    type StoredArgument = StoredChoice & { answer_text: string };
    const game = this.prototypeGame();
    const choices = this.ctx.storage.sql
      .exec<StoredChoice>(
        `SELECT c.participant_id, c.side, r.seat_ordinal
           FROM prototype_balance_choices c
           JOIN prototype_round_roster r
             ON r.round_id = c.round_id AND r.participant_id = c.participant_id
          WHERE c.round_id = ? ORDER BY r.seat_ordinal`,
        input.roundId,
      )
      .toArray();
    const argumentsForRound = this.ctx.storage.sql
      .exec<StoredArgument>(
        `SELECT a.participant_id, a.answer_text, c.side, r.seat_ordinal
           FROM prototype_answers a
           JOIN prototype_balance_choices c
             ON c.round_id = a.round_id AND c.participant_id = a.participant_id
           JOIN prototype_round_roster r
             ON r.round_id = a.round_id AND r.participant_id = a.participant_id
          WHERE a.round_id = ? ORDER BY r.seat_ordinal`,
        input.roundId,
      )
      .toArray();
    this.ctx.storage.sql.exec(
      "DELETE FROM prototype_balance_results WHERE round_id = ?",
      input.roundId,
    );
    if (argumentsForRound.length < PROTOTYPE_MIN_VALID_ANSWERS) {
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                round_outcome = 'VOID_MIN_ARGUMENTS',
                judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL
          WHERE singleton_id = 1 AND round_id = ?`,
        input.serverNowMs,
        input.roundId,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                               'PROTOTYPE_BAL_JUDGE_DEADLINE')
            AND scope_id = ?`,
        input.roundId,
      );
      return;
    }

    const choiceSides = [...new Set(choices.map((choice) => choice.side))];
    const unanimousSide = choiceSides.length === 1 ? choiceSides[0]! : null;
    const scored = argumentsForRound.map((argument) => {
      const score = prototypeBalanceScore(argument.answer_text);
      return { ...argument, ...score, participant_id: argument.participant_id };
    });
    const opinionMax = Math.max(...scored.map((row) => row.total));
    const sideMax = (side: PrototypeBalanceSide) => Math.max(
      ...scored.filter((row) => row.side === side).map((row) => row.total),
    );
    const maxA = unanimousSide === null ? sideMax("A") : null;
    const maxB = unanimousSide === null ? sideMax("B") : null;
    const sideAverageHundredths = (side: PrototypeBalanceSide): number => {
      const sum = scored
        .filter((row) => row.side === side)
        .reduce((total, row) => total + row.total, 0);
      const count = choices.filter((choice) => choice.side === side).length;
      return Math.round((sum * 100) / count);
    };
    const averageA = unanimousSide === null ? sideAverageHundredths("A") : null;
    const averageB = unanimousSide === null ? sideAverageHundredths("B") : null;
    const outcome: PrototypeRoundOutcome = unanimousSide !== null
      ? "BAL_UNANIMOUS"
      : averageA === averageB
        ? "BAL_TIE"
        : averageA! > averageB! ? "BAL_A_WINS" : "BAL_B_WINS";
    const winningSide: PrototypeBalanceSide | null = outcome === "BAL_A_WINS"
      ? "A"
      : outcome === "BAL_B_WINS" ? "B" : null;
    const soloPractice = choices.length === 1;
    if (!soloPractice) this.lockPrototypeScoringRoster(input.roundId);
    for (const entry of scored) {
      const isRepresentative = unanimousSide !== null
        ? entry.total === opinionMax
        : entry.total === (entry.side === "A" ? maxA : maxB);
      const stars = soloPractice
        ? 0
        : unanimousSide !== null
          ? isRepresentative ? 5 : 1
          : winningSide === null
            ? isRepresentative ? 3 : 1
            : entry.side === winningSide
              ? isRepresentative ? 5 : 2
              : isRepresentative ? 3 : 1;
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_balance_results(
          round_id, participant_id, side, persuasive, hard_to_rebut,
          novel_angle, concise_point, total, is_representative, stars, feedback
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        input.roundId,
        entry.participant_id,
        entry.side,
        entry.persuasive,
        entry.hardToRebut,
        entry.novelAngle,
        entry.concisePoint,
        entry.total,
        isRepresentative ? 1 : 0,
        stars,
        entry.feedback,
      );
      if (!soloPractice) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_scores(participant_id, total_stars)
           VALUES (?, ?)
           ON CONFLICT(participant_id) DO UPDATE
             SET total_stars = total_stars + excluded.total_stars`,
          entry.participant_id,
          stars,
        );
      }
    }
    const submittedIds = new Set(scored.map((entry) => entry.participant_id));
    for (const missing of choices) {
      if (submittedIds.has(missing.participant_id)) continue;
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_balance_results(
          round_id, participant_id, side, persuasive, hard_to_rebut,
          novel_angle, concise_point, total, is_representative, stars, feedback
        ) VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0, ?)`,
        input.roundId,
        missing.participant_id,
        missing.side,
        "변론 미제출로 이번 판은 0점이에요.",
      );
    }
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = ?, judge_mode = 'DETERMINISTIC_MOCK_FALLBACK',
              judge_model = NULL
        WHERE singleton_id = 1 AND round_id = ?`,
      input.serverNowMs,
      outcome,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                             'PROTOTYPE_BAL_JUDGE_DEADLINE')
          AND scope_id = ?`,
      input.roundId,
    );
  }

  private advancePrototypeBalanceDeadlineWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    serverNowMs: number;
  }): boolean {
    const game = this.prototypeGame();
    if (
      game.game_id !== "BAL" ||
      game.round_id !== input.roundId ||
      game.round_number !== input.roundNumber ||
      (game.state !== "CHOOSING" && game.state !== "ANSWERING") ||
      game.deadline_ms === null ||
      input.serverNowMs < game.deadline_ms
    ) {
      return false;
    }
    if (game.state === "ANSWERING") {
      this.finishPrototypeBalanceFallbackVerdictWithinTransaction({
        roundId: input.roundId,
        serverNowMs: input.serverNowMs,
      });
      return true;
    }

    const choices = this.ctx.storage.sql
      .exec<{ side: PrototypeBalanceSide }>(
        `SELECT c.side FROM prototype_balance_choices c
          JOIN prototype_round_roster r
            ON r.round_id = c.round_id AND r.participant_id = c.participant_id
         WHERE c.round_id = ? ORDER BY r.seat_ordinal`,
        input.roundId,
      )
      .toArray();
    const minimumValidChoices = Math.min(
      PROTOTYPE_BAL_MIN_VALID_CHOICES,
      choices.length + this.prototypeBalancePendingChoiceCount(input.roundId),
    );
    if (choices.length < 1 || choices.length < minimumValidChoices) {
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                round_outcome = 'VOID_MIN_CHOICES',
                judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL
          WHERE singleton_id = 1 AND round_id = ?`,
        input.serverNowMs,
        input.roundId,
      );
      return true;
    }
    this.enterPrototypeBalanceAnsweringWithinTransaction({
      roundId: input.roundId,
      roundNumber: input.roundNumber,
      serverNowMs: input.serverNowMs,
      judgeMode: "DETERMINISTIC_MOCK",
    });
    return true;
  }

  private async advancePrototypeBalanceChoices(
    participantId: string,
    serverNowMs: number,
    systemAuthority = false,
  ): Promise<PrototypeActionResult> {
    const prepared = this.ctx.storage.transactionSync(
      (): { readonly terminal: PrototypeActionResult } => {
        const actor = this.prototypeActor(participantId);
        if (actor === null && !systemAuthority) {
          return { terminal: { status: "NOT_VISIBLE" } };
        }
        const game = this.prototypeGame();
        if (game.state !== "CHOOSING" || game.game_id !== "BAL" || game.round_id === null) {
          return { terminal: { status: "INVALID_STATE" } };
        }
        const choices = this.ctx.storage.sql
          .exec<{ participant_id: string; side: PrototypeBalanceSide }>(
            `SELECT c.participant_id, c.side
               FROM prototype_balance_choices c
               JOIN prototype_round_roster r
                 ON r.round_id = c.round_id AND r.participant_id = c.participant_id
              WHERE c.round_id = ? ORDER BY r.seat_ordinal`,
            game.round_id,
          )
          .toArray();
        if (
          this.prototypeBalancePendingChoiceCount(game.round_id) > 0 &&
          serverNowMs < (game.deadline_ms ?? 0)
        ) {
          return { terminal: { status: "WAITING_FOR_ANSWERS" } };
        }
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
          game.round_id,
        );
        const eligibleChoiceCount = choices.length +
          this.prototypeBalancePendingChoiceCount(game.round_id);
        const minimumValidChoices = Math.min(
          PROTOTYPE_BAL_MIN_VALID_CHOICES,
          eligibleChoiceCount,
        );
        if (choices.length < 1 || choices.length < minimumValidChoices) {
          this.ctx.storage.sql.exec(
            `UPDATE prototype_game
                SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                    round_outcome = 'VOID_MIN_CHOICES',
                    judge_mode = 'DETERMINISTIC_MOCK', judge_model = NULL
              WHERE singleton_id = 1`,
            serverNowMs,
          );
          this.bumpPrototypeVersion();
          return {
            terminal: {
              status: "OK",
              snapshot: this.prototypeSnapshot(participantId)!,
            },
          };
        }
        this.enterPrototypeBalanceAnsweringWithinTransaction({
          roundId: game.round_id,
          roundNumber: game.round_number,
          serverNowMs,
          judgeMode: "DETERMINISTIC_MOCK",
        });
        this.bumpPrototypeVersion();
        return {
          terminal: {
            status: "OK",
            snapshot: this.prototypeSnapshot(participantId)!,
          },
        };
      },
    );
    if (prepared.terminal.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return prepared.terminal;
  }

  async submitPrototypeAnswer(input: {
    participantId: string;
    answer: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID_STATE" };
    }
    const gameBeforeValidation = this.prototypeGame();
    const maximumLength = gameBeforeValidation.game_id === "BAL"
      ? PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES
      : gameBeforeValidation.game_id === "COOK" ? 30
        : gameBeforeValidation.game_id === "NAM" ? 12 : 40;
    const answer = gameBeforeValidation.game_id === "COOK"
      ? normalizePrototypeCookIngredient(input.answer)
      : normalizePrototypeAnswer(input.answer, maximumLength);
    if (answer === null) {
      return { status: "INVALID_ANSWER" };
    }

    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.state !== "ANSWERING" || game.round_id === null) {
        return { status: "INVALID_STATE" };
      }
      if (game.deadline_ms === null || input.serverNowMs >= game.deadline_ms) {
        return { status: "DEADLINE_EXPIRED" };
      }
      const rostered = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_round_roster
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0]?.count;
      if (rostered !== 1) return { status: "NOT_VISIBLE" };
      if (game.game_id === "BAL") {
        if (this.prototypeInputIsTerminal(game.round_id, input.participantId, "BAL_ARGUMENT")) {
          return { status: "INVALID_STATE" };
        }
        const hasChoice = this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM prototype_balance_choices
              WHERE round_id = ? AND participant_id = ?`,
            game.round_id,
            input.participantId,
          )
          .toArray()[0]?.count ?? 0;
        if (hasChoice !== 1) return { status: "INVALID_STATE" };
      } else if (
        game.game_id === "COOK" &&
        this.prototypeInputIsTerminal(game.round_id, input.participantId, "COOK_INGREDIENT")
      ) {
        return { status: "INVALID_STATE" };
      }
      const existing = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_answers
            WHERE round_id = ? AND participant_id = ?`,
          game.round_id,
          input.participantId,
        )
        .toArray()[0]?.count;
      if (existing !== 0) return { status: "ALREADY_SUBMITTED" };
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_answers(
          round_id, participant_id, answer_text, submitted_at_ms
        ) VALUES (?, ?, ?, ?)`,
        game.round_id,
        input.participantId,
        answer,
        input.serverNowMs,
      );
      if (
        game.game_id === "BAL" &&
        this.prototypeBalancePendingArgumentCount(game.round_id) === 0
      ) {
        this.armPrototypeImmediateRoundDeadline(
          game.round_id,
          game.round_number,
          input.serverNowMs,
        );
      }
      if (
        game.game_id === "COOK" &&
        this.prototypeCookPendingIngredientCount(game.round_id) === 0
      ) {
        this.armPrototypeImmediateRoundDeadline(
          game.round_id,
          game.round_number,
          input.serverNowMs,
        );
      }
      if ((game.game_id === "NAM" || game.game_id === "PIC") &&
          this.prototypeAnswerCount(game.round_id) === this.ctx.storage.sql
            .exec<{ count: number }>("SELECT COUNT(*) AS count FROM prototype_round_roster WHERE round_id = ?", game.round_id)
            .toArray()[0]?.count) {
        this.armPrototypeImmediateRoundDeadline(game.round_id, game.round_number, input.serverNowMs);
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async judgePrototypeRound(input: {
    participantId: string;
    serverNowMs: number;
    systemAuthority?: boolean;
  }): Promise<PrototypeActionResult> {
    if (this.env.ENVIRONMENT_MODE !== "development") {
      return { status: "INVALID_STATE" };
    }
    const currentGame = this.prototypeGame();
    if (currentGame.game_id === "ACT") {
      return this.observePrototypeJudge(
        this.judgePrototypeActRound(input),
        input.serverNowMs,
      );
    }
    if (currentGame.game_id === "LIAR") {
      return this.judgePrototypeLiarRound(input);
    }
    if (currentGame.game_id === "BAL") {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null && input.systemAuthority !== true) return { status: "NOT_VISIBLE" };
      if (
        input.systemAuthority !== true &&
        currentGame.host_participant_id !== input.participantId
      ) {
        return { status: "NOT_HOST" };
      }
      if (currentGame.state === "CHOOSING") {
        return this.advancePrototypeBalanceChoices(
          input.participantId,
          input.serverNowMs,
          input.systemAuthority === true,
        );
      }
      return this.observePrototypeJudge(
        this.judgePrototypeBalanceRound(input, input.systemAuthority === true),
        input.serverNowMs,
      );
    }
    if (currentGame.game_id === "COOK") {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null && input.systemAuthority !== true) return { status: "NOT_VISIBLE" };
      if (
        input.systemAuthority !== true &&
        currentGame.host_participant_id !== input.participantId
      ) {
        return { status: "NOT_HOST" };
      }
      return this.observePrototypeJudge(
        this.judgePrototypeCookRound(input, input.systemAuthority === true),
        input.serverNowMs,
      );
    }
    type PreparedJudge = {
      readonly roundId: string;
      readonly gameId: "SAL" | "NAM" | "PIC";
      readonly rosterCount: number;
      readonly sceneDescription?: string;
      readonly prompt: string;
      readonly requestedMode: "DETERMINISTIC_MOCK" | "GEMINI_PENDING";
      readonly answers: ReadonlyArray<{
        readonly participant_id: string;
        readonly answer_text: string;
        readonly seat_ordinal: number;
      }>;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): PrototypeActionResult | PreparedJudge => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId &&
          !(input.systemAuthority === true && game.host_participant_id === null &&
            (game.game_id === "NAM" || game.game_id === "PIC"))) return { status: "NOT_HOST" };
      if (game.state !== "ANSWERING" || (game.game_id !== "SAL" && game.game_id !== "NAM" && game.game_id !== "PIC") || game.round_id === null) {
        return { status: "INVALID_STATE" };
      }
      const rosterCount = this.ctx.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_round_roster WHERE round_id = ?",
          game.round_id,
        )
        .toArray()[0]?.count ?? 0;
      const answers = this.ctx.storage.sql
        .exec<{ participant_id: string; answer_text: string; seat_ordinal: number }>(
          `SELECT a.participant_id, a.answer_text, r.seat_ordinal
             FROM prototype_answers a
             JOIN prototype_round_roster r
               ON r.round_id = a.round_id AND r.participant_id = a.participant_id
            WHERE a.round_id = ? ORDER BY r.seat_ordinal`,
          game.round_id,
        )
        .toArray();
      if (answers.length < rosterCount && input.serverNowMs < (game.deadline_ms ?? 0)) {
        return { status: "WAITING_FOR_ANSWERS" };
      }
      if (answers.length < PROTOTYPE_MIN_VALID_ANSWERS) {
        if (game.game_id === "NAM" || game.game_id === "PIC") {
          this.ctx.storage.sql.exec(`UPDATE prototype_game SET state = 'RESULTS', deadline_ms = NULL,
            judged_at_ms = ?, round_outcome = 'VOID_MIN_ARGUMENTS' WHERE singleton_id = 1`, input.serverNowMs);
          this.bumpPrototypeVersion();
          return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
        }
        return { status: "MIN_VALID_ANSWERS" };
      }
      const requestedMode = this.prototypeRequestedJudgeMode();
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', judge_mode = ?, judge_model = ?
          WHERE singleton_id = 1 AND state = 'ANSWERING' AND round_id = ?`,
        requestedMode,
        requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
        game.round_id,
      );
      if (game.game_id === "NAM" || game.game_id === "PIC") {
        const judgeDeadline = input.serverNowMs + 15_000;
        this.ctx.storage.sql.exec("UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1", judgeDeadline);
        this.ctx.storage.sql.exec("DELETE FROM due_events WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?", game.round_id);
        this.insertDueEvent({ eventKind: "PROTOTYPE_ROUND_DEADLINE", scopeType: "PROTOTYPE_ROUND",
          scopeId: game.round_id, generation: game.round_number, creationServerSeq: this.readRoom()?.server_seq ?? 0,
          ordinal: 2, dueAtMs: judgeDeadline, canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
          payload: { roundId: game.round_id } });
      }
      this.bumpPrototypeVersion();
      return {
        roundId: game.round_id,
        gameId: game.game_id,
        rosterCount,
        sceneDescription: game.game_id === "PIC"
          ? PROTOTYPE_PIC_CARDS.find((card) => card.id === game.prompt_id)?.sceneDescription
          : undefined,
        prompt: game.prompt_text ?? "",
        requestedMode,
        answers,
      };
    });
    if ("status" in prepared) {
      if (prepared.status === "OK") { await this.rescheduleAlarm(); await this.broadcastPrototypeSnapshot(); }
      return prepared;
    }

    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    const failNamingJudge = async (): Promise<PrototypeActionResult> => {
      const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
        const live = this.prototypeGame();
        if (live.round_id !== prepared.roundId || live.state !== "JUDGING") return { status: "INVALID_STATE" };
        this.ctx.storage.sql.exec(`UPDATE prototype_game SET state = 'RESULTS', deadline_ms = NULL,
          judged_at_ms = ?, round_outcome = 'VOID_NAMING_AI_FAILURE',
          judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL WHERE singleton_id = 1`, Date.now());
        this.ctx.storage.sql.exec("DELETE FROM due_events WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?", prepared.roundId);
        this.bumpPrototypeVersion();
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      });
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
      return result;
    };
    let finalJudgeMode:
      | "DETERMINISTIC_MOCK"
      | "GEMINI_3_5_FLASH_LITE"
      | "DETERMINISTIC_MOCK_FALLBACK" = "DETERMINISTIC_MOCK";
    let judgedScores: readonly PrototypeJudgeScore[];
    if (
      prepared.requestedMode === "GEMINI_PENDING" &&
      this.env.GEMINI_API_KEY !== undefined &&
      this.env.PROTOTYPE_GEMINI_MODEL === PROTOTYPE_GEMINI_MODEL
    ) {
      try {
        if (prepared.gameId !== "SAL") {
          if (!(await this.reservePrototypeAiCalls(prepared.roundId, 1))) {
            throw new Error("NAMING_QUOTA_EXHAUSTED");
          }
          const live = this.prototypeGame();
          if (live.state !== "JUDGING" || live.round_id !== prepared.roundId ||
              Date.now() >= (live.deadline_ms ?? 0) ||
              this.readRoom()?.logical_close_at_ms != null) return { status: "INVALID_STATE" };
        }
        judgedScores = await judgeSalWithGemini({
          apiKey: this.env.GEMINI_API_KEY,
          model: PROTOTYPE_GEMINI_MODEL,
          prompt: prepared.prompt,
          gameId: prepared.gameId,
          sceneDescription: prepared.sceneDescription,
          timeoutMs: prepared.gameId === "SAL" ? undefined
            : Math.max(1, Math.min(9_000, (this.prototypeGame().deadline_ms ?? 0) - Date.now())),
          candidates: prepared.answers.map((entry) => ({
            participantId: entry.participant_id,
            answer: entry.answer_text,
          })),
        });
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      } catch {
        if (prepared.gameId !== "SAL") return failNamingJudge();
        judgedScores = prepared.answers.map((entry) => ({
          participantId: entry.participant_id,
          ...prototypeScore(entry.answer_text),
        }));
        finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
      }
    } else {
      if (prepared.gameId !== "SAL" && prepared.requestedMode === "GEMINI_PENDING") return failNamingJudge();
      judgedScores = prepared.answers.map((entry) => ({
        participantId: entry.participant_id,
        ...prototypeScore(entry.answer_text),
      }));
      finalJudgeMode =
        prepared.requestedMode === "GEMINI_PENDING"
          ? "DETERMINISTIC_MOCK_FALLBACK"
          : "DETERMINISTIC_MOCK";
    }

    const scoreByParticipant = new Map(
      judgedScores.map((score) => [score.participantId, score] as const),
    );
    const scored = prepared.answers
      .map((entry) => {
        const score = scoreByParticipant.get(entry.participant_id);
        if (score === undefined) throw new Error("PROTOTYPE_JUDGE_SCORE_MISSING");
        return {
          ...entry,
          ...score,
          total: score.goalFlip + score.wit + score.surpriseFit + score.concise,
        };
      })
      .sort((left, right) => right.total - left.total || left.seat_ordinal - right.seat_ordinal);
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const current = this.prototypeGame();
      if (current.state !== "JUDGING" || current.round_id !== prepared.roundId ||
          (prepared.gameId !== "SAL" && Date.now() >= (current.deadline_ms ?? 0))) {
        return { status: "INVALID_STATE" };
      }
      this.lockPrototypeScoringRoster(prepared.roundId);
      let previousTotal: number | null = null;
      let previousRank = 0;
      for (let index = 0; index < scored.length; index += 1) {
        const entry = scored[index]!;
        const competitionRank = entry.total === previousTotal ? previousRank : index + 1;
        const stars = prepared.gameId !== "SAL" && prepared.rosterCount === 1 ? 0
          : competitionRank === 1 ? 5 : competitionRank === 2 ? 3 : competitionRank === 3 ? 2 : 1;
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_results(
            round_id, participant_id, goal_flip, wit, surprise_fit, concise,
            total, competition_rank, stars, feedback
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          prepared.roundId,
          entry.participant_id,
          entry.goalFlip,
          entry.wit,
          entry.surpriseFit,
          entry.concise,
          entry.total,
          competitionRank,
          stars,
          entry.feedback,
        );
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_scores(participant_id, total_stars)
           VALUES (?, ?)
           ON CONFLICT(participant_id) DO UPDATE
             SET total_stars = total_stars + excluded.total_stars`,
          entry.participant_id,
          stars,
        );
        previousTotal = entry.total;
        previousRank = competitionRank;
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'RESULTS', judged_at_ms = ?, deadline_ms = NULL,
                round_outcome = 'SCORED', judge_mode = ?, judge_model = ?
          WHERE singleton_id = 1`,
        Date.now(),
        finalJudgeMode,
        finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
        prepared.roundId,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  private expirePrototypeActJudgeWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    deadlineMs: number;
    serverNowMs: number;
  }): boolean {
    const game = this.prototypeGame();
    if (
      game.state !== "JUDGING" ||
      game.game_id !== "ACT" ||
      game.round_id !== input.roundId ||
      game.round_number !== input.roundNumber ||
      game.deadline_ms !== input.deadlineMs ||
      input.serverNowMs < input.deadlineMs
    ) {
      return false;
    }
    return this.failPrototypeActJudgeWithinTransaction(input);
  }

  private failPrototypeActJudgeWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    deadlineMs: number;
    serverNowMs: number;
  }): boolean {
    const game = this.prototypeGame();
    if (
      game.state !== "JUDGING" ||
      game.game_id !== "ACT" ||
      game.round_id !== input.roundId ||
      game.round_number !== input.roundNumber ||
      game.deadline_ms !== input.deadlineMs
    ) {
      return false;
    }
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = 'VOID_PHOTO_AI_FAILURE',
              judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL,
              photo_reveal_deadline_ms = NULL
        WHERE singleton_id = 1 AND state = 'JUDGING' AND round_id = ?`,
      input.serverNowMs,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM prototype_act_results WHERE round_id = ?",
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_photos SET state = 'DELETE_PENDING'
        WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_ACT_JUDGE_DEADLINE' AND scope_id = ?`,
      input.roundId,
    );
    return true;
  }

  private prototypeActPhotoLeaseIsEligible(
    roundId: string,
    photos: ReadonlyArray<{
      readonly participant_id: string;
      readonly object_key: string;
      readonly upload_id: string;
    }>,
  ): boolean {
    const current = this.ctx.storage.sql
      .exec<{
        participant_id: string;
        object_key: string;
        upload_id: string;
      }>(
        `SELECT p.participant_id, p.object_key, p.upload_id
           FROM prototype_photos p
           JOIN prototype_round_roster r
             ON r.round_id = p.round_id AND r.participant_id = p.participant_id
           JOIN participants member ON member.participant_id = p.participant_id
          WHERE p.round_id = ? AND p.state = 'STORED'
            AND member.visibility_state = 'VISIBLE'
            AND member.membership = 'ACTIVE'
          ORDER BY r.seat_ordinal`,
        roundId,
      )
      .toArray();
    if (current.length !== photos.length) return false;
    const expectedByParticipant = new Map(
      photos.map((photo) => [photo.participant_id, photo] as const),
    );
    return current.every((photo) => {
      const expected = expectedByParticipant.get(photo.participant_id);
      return expected !== undefined &&
        expected.upload_id === photo.upload_id &&
        expected.object_key === photo.object_key;
    });
  }

  private prototypeActTransmissionStatusWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    judgeDeadlineMs: number;
    serverNowMs: number;
    photos: ReadonlyArray<{
      readonly participant_id: string;
      readonly object_key: string;
      readonly upload_id: string;
    }>;
  }): "ACTIVE" | "INVALID" | "EXPIRED" | "PHOTO_LEASE_CHANGED" {
    const game = this.prototypeGame();
    if (
      game.state !== "JUDGING" ||
      game.game_id !== "ACT" ||
      game.round_id !== input.roundId ||
      game.round_number !== input.roundNumber ||
      game.deadline_ms !== input.judgeDeadlineMs
    ) {
      return "INVALID";
    }
    if (input.serverNowMs >= input.judgeDeadlineMs) return "EXPIRED";
    if (!this.prototypeActPhotoLeaseIsEligible(input.roundId, input.photos)) {
      return "PHOTO_LEASE_CHANGED";
    }
    return "ACTIVE";
  }

  private gatePrototypeActTransmissionWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    judgeDeadlineMs: number;
    serverNowMs: number;
    photos: ReadonlyArray<{
      readonly participant_id: string;
      readonly object_key: string;
      readonly upload_id: string;
    }>;
  }): "ACTIVE" | "INVALID" | "EXPIRED" | "PHOTO_LEASE_CHANGED" {
    const status = this.prototypeActTransmissionStatusWithinTransaction(input);
    if (status === "INVALID") return status;
    if (status === "EXPIRED") {
      this.expirePrototypeActJudgeWithinTransaction({
        roundId: input.roundId,
        roundNumber: input.roundNumber,
        deadlineMs: input.judgeDeadlineMs,
        serverNowMs: input.serverNowMs,
      });
      this.bumpPrototypeVersion();
      return "EXPIRED";
    }
    if (status === "PHOTO_LEASE_CHANGED") {
      this.failPrototypeActJudgeWithinTransaction({
        roundId: input.roundId,
        roundNumber: input.roundNumber,
        deadlineMs: input.judgeDeadlineMs,
        serverNowMs: input.serverNowMs,
      });
      this.bumpPrototypeVersion();
      return "PHOTO_LEASE_CHANGED";
    }
    return "ACTIVE";
  }

  private async judgePrototypeActRound(input: {
    participantId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    type PreparedAct = {
      readonly roundId: string;
      readonly roundNumber: number;
      readonly rosterCount: number;
      readonly cardId: string;
      readonly prompt: string;
      readonly judgeDeadlineMs: number;
      readonly requestedMode: "DETERMINISTIC_MOCK" | "GEMINI_PENDING";
      readonly photos: ReadonlyArray<{
        readonly participant_id: string;
        readonly seat_ordinal: number;
        readonly object_key: string;
        readonly upload_id: string;
      }>;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): { readonly terminal: PrototypeActionResult } | PreparedAct => {
        const actor = this.prototypeActor(input.participantId);
        if (actor === null) return { terminal: { status: "NOT_VISIBLE" } };
        const game = this.prototypeGame();
        if (game.host_participant_id !== input.participantId) {
          return { terminal: { status: "NOT_HOST" } };
        }
        if (game.state !== "CAPTURING" || game.game_id !== "ACT" || game.round_id === null) {
          return { terminal: { status: "INVALID_STATE" } };
        }
        const deadlineMs = game.deadline_ms ?? 0;
        const usesUploadOnlyGrace = game.started_at_ms !== null &&
          deadlineMs >= game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS +
            PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
        if (
          !usesUploadOnlyGrace && input.serverNowMs >= deadlineMs &&
          this.deferPrototypePhotoDeadlineForActiveClaims({
            roundId: game.round_id,
            roundNumber: game.round_number,
            deadlineMs,
            serverNowMs: input.serverNowMs,
          })
        ) {
          return { terminal: { status: "WAITING_FOR_ANSWERS" } };
        }
        const rosterCount = this.prototypeRosterCount(game.round_id);
        const photos = this.ctx.storage.sql
          .exec<{
            participant_id: string;
            seat_ordinal: number;
            object_key: string;
            upload_id: string;
          }>(
            `SELECT p.participant_id, r.seat_ordinal, p.object_key, p.upload_id
               FROM prototype_photos p
               JOIN prototype_round_roster r
                 ON r.round_id = p.round_id AND r.participant_id = p.participant_id
               JOIN participants member ON member.participant_id = p.participant_id
              WHERE p.round_id = ? AND p.state = 'STORED'
                AND member.visibility_state = 'VISIBLE'
                AND member.membership = 'ACTIVE'
              ORDER BY r.seat_ordinal`,
            game.round_id,
          )
          .toArray();
        if (photos.length < rosterCount && input.serverNowMs < (game.deadline_ms ?? 0)) {
          return { terminal: { status: "WAITING_FOR_ANSWERS" } };
        }
        const minimumValidPhotos = Math.min(PROTOTYPE_ACT_MIN_VALID_PHOTOS, rosterCount);
        if (photos.length < minimumValidPhotos) {
          this.ctx.storage.sql.exec(
            `UPDATE prototype_game
                SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                    round_outcome = 'VOID_MIN_PHOTOS',
                    judge_mode = 'DETERMINISTIC_MOCK', judge_model = NULL,
                    photo_reveal_deadline_ms = NULL
              WHERE singleton_id = 1`,
            input.serverNowMs,
          );
          this.ctx.storage.sql.exec(
            `UPDATE prototype_photos SET state = 'DELETE_PENDING'
              WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
            game.round_id,
          );
          this.ctx.storage.sql.exec(
            `DELETE FROM due_events
              WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
            game.round_id,
          );
          this.bumpPrototypeVersion();
          return {
            terminal: {
              status: "OK",
              snapshot: this.prototypeSnapshot(input.participantId)!,
            },
          };
        }
        const requestedMode = this.prototypeRequestedJudgeMode();
        const judgeDeadlineMs = input.serverNowMs + PROTOTYPE_ACT_JUDGE_TIMEOUT_MS;
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET state = 'JUDGING', deadline_ms = ?, judge_mode = ?, judge_model = ?
            WHERE singleton_id = 1 AND state = 'CAPTURING' AND round_id = ?`,
          judgeDeadlineMs,
          requestedMode,
          requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
          game.round_id,
        );
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
          game.round_id,
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_ACT_JUDGE_DEADLINE",
          scopeType: "PROTOTYPE_ROUND",
          scopeId: game.round_id,
          generation: game.round_number,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: 1,
          dueAtMs: judgeDeadlineMs,
          canonicalPriority: PROTOTYPE_ACT_JUDGE_DEADLINE_PRIORITY,
          payload: { roundId: game.round_id, phase: "ACT_JUDGING" },
        });
        this.bumpPrototypeVersion();
        return {
          roundId: game.round_id,
          roundNumber: game.round_number,
          rosterCount,
          cardId: game.prompt_id ?? "UNKNOWN",
          prompt: game.prompt_text ?? "",
          judgeDeadlineMs,
          requestedMode,
          photos,
        };
      },
    );
    if ("terminal" in prepared) {
      if (prepared.terminal.status === "OK") {
        await this.deletePendingPrototypePhotos();
        await this.rescheduleAlarm();
        await this.broadcastPrototypeSnapshot();
      } else if (prepared.terminal.status === "WAITING_FOR_ANSWERS") {
        await this.rescheduleAlarm();
      }
      return prepared.terminal;
    }

    const judgePipelineStartedAtMs = Date.now();
    // Arm the durable judge deadline before any provider I/O. If this request
    // is interrupted while awaiting Gemini, the alarm owns terminal cleanup.
    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    const photoBytes = new Map<string, Uint8Array>();
    const photoFailures = new Map<string, PrototypeActPhotoFailureKind>();
    const r2ReadStartedAtMs = Date.now();
    await Promise.all(prepared.photos.map(async (photo) => {
      try {
        const object = await this.env.PROTOTYPE_PHOTOS.get(photo.object_key);
        if (object === null) throw new Error("PROTOTYPE_PHOTO_MISSING");
        const bytes = new Uint8Array(await object.arrayBuffer());
        if (bytes.length < 4 || bytes.length > PROTOTYPE_PHOTO_MAX_BYTES) {
          throw new Error("PROTOTYPE_PHOTO_SIZE_INVALID");
        }
        photoBytes.set(photo.participant_id, bytes);
      } catch (error) {
        photoFailures.set(
          photo.participant_id,
          error instanceof Error && error.message === "PROTOTYPE_PHOTO_MISSING"
            ? "R2_MISSING"
            : error instanceof Error && error.message === "PROTOTYPE_PHOTO_SIZE_INVALID"
              ? "R2_INVALID"
              : "R2_READ",
        );
      }
    }));
    const r2ReadMs = Date.now() - r2ReadStartedAtMs;
    const readablePhotos = prepared.photos.filter((photo) =>
      photoBytes.has(photo.participant_id)
    );
    const requestedAiCallCount = prepared.requestedMode === "GEMINI_PENDING"
      ? prototypeActGeminiRequestCount(readablePhotos.length)
      : 0;
    const aiReservationStartedAtMs = Date.now();
    const aiLimitReached = prepared.requestedMode === "GEMINI_PENDING" &&
      requestedAiCallCount > 0 &&
      !(await this.reservePrototypeAiCalls(prepared.roundId, requestedAiCallCount));
    let aiReservationMs = Date.now() - aiReservationStartedAtMs;
    if (aiLimitReached) {
      for (const photo of readablePhotos) {
        photoFailures.set(photo.participant_id, "AI_LIMIT");
      }
    }

    // R2 reads can consume a meaningful portion of the judge budget. Recheck
    // the exact judge lease only after every photo is local, immediately before
    // any private bytes could be transmitted to Gemini.
    const transmissionGateNowMs = Date.now();
    const transmissionGate = this.ctx.storage.transactionSync(() =>
      this.gatePrototypeActTransmissionWithinTransaction({
        roundId: prepared.roundId,
        roundNumber: prepared.roundNumber,
        judgeDeadlineMs: prepared.judgeDeadlineMs,
        serverNowMs: transmissionGateNowMs,
        photos: prepared.photos,
      })
    );
    if (transmissionGate !== "ACTIVE") {
      if (transmissionGate !== "INVALID") {
        await this.deletePendingPrototypePhotos();
        await this.rescheduleAlarm();
        await this.broadcastPrototypeSnapshot();
        return {
          status: "OK",
          snapshot: this.prototypeSnapshot(input.participantId)!,
        };
      }
      return { status: "INVALID_STATE" };
    }

    const scores: PrototypeActJudgeScore[] = [];
    const geminiRequestMs: number[] = [];
    let geminiWallMs: number | null = null;
    let finalJudgeMode:
      | "DETERMINISTIC_MOCK"
      | "GEMINI_3_5_FLASH_LITE"
      | "DETERMINISTIC_MOCK_FALLBACK" = aiLimitReached
        ? "DETERMINISTIC_MOCK_FALLBACK"
        : "DETERMINISTIC_MOCK";
    if (!aiLimitReached && prepared.requestedMode === "GEMINI_PENDING") {
      if (
        this.env.GEMINI_API_KEY === undefined ||
        this.env.PROTOTYPE_GEMINI_MODEL !== PROTOTYPE_GEMINI_MODEL
      ) {
        for (const photo of readablePhotos) {
          photoFailures.set(photo.participant_id, "GEMINI_CONFIG");
        }
        finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
      } else if (readablePhotos.length > 0) {
        const geminiWallStartedAtMs = Date.now();
        try {
          const judgedScores = await judgeActPhotosWithGemini({
            apiKey: this.env.GEMINI_API_KEY,
            model: PROTOTYPE_GEMINI_MODEL,
            prompt: prepared.prompt,
            photos: readablePhotos.map((photo) => ({
              participantId: photo.participant_id,
              jpeg: photoBytes.get(photo.participant_id)!,
              fallbackVariantKey: `${prepared.roundId}:${photo.participant_id}`,
            })),
            onAttemptTiming: (timing) => {
              this.writeAnalyticsDataPoint(prototypeActGeminiAttemptTimingDataPoint(timing));
              geminiRequestMs.push(timing.attemptTotalMs);
            },
            beforeHedge: async () => {
              const statusBeforeReservation = this.ctx.storage.transactionSync(() =>
                this.prototypeActTransmissionStatusWithinTransaction({
                  roundId: prepared.roundId,
                  roundNumber: prepared.roundNumber,
                  judgeDeadlineMs: prepared.judgeDeadlineMs,
                  serverNowMs: Date.now(),
                  photos: prepared.photos,
                })
              );
              if (statusBeforeReservation !== "ACTIVE") return false;
              // Quota is deliberately reserved before any second private-photo
              // transmission. A first attempt that completes during this short
              // cross-DO reservation can conservatively consume one unused
              // quota unit, but an uncounted provider request is never sent.
              const hedgeReservationStartedAtMs = Date.now();
              const reserved = await this.reservePrototypeAiCalls(prepared.roundId, 1);
              aiReservationMs += Date.now() - hedgeReservationStartedAtMs;
              if (!reserved) return false;
              const statusAfterReservation = this.ctx.storage.transactionSync(() =>
                this.prototypeActTransmissionStatusWithinTransaction({
                  roundId: prepared.roundId,
                  roundNumber: prepared.roundNumber,
                  judgeDeadlineMs: prepared.judgeDeadlineMs,
                  serverNowMs: Date.now(),
                  photos: prepared.photos,
                })
              );
              return statusAfterReservation === "ACTIVE";
            },
          });
          for (const score of judgedScores) {
            if (score.safetyFlag === "BLOCK") {
              photoFailures.set(score.participantId, "SAFETY_BLOCK");
            } else {
              scores.push(score);
            }
          }
        } catch (error) {
          const failureKind = classifyPrototypeActGeminiFailure(error);
          for (const photo of readablePhotos) {
            photoFailures.set(photo.participant_id, failureKind);
          }
          console.warn("prototype_act_judge_failed", {
            code: error instanceof PrototypeGeminiError ? error.code : "UNKNOWN",
            photoCount: readablePhotos.length,
            providerHttpStatus: error instanceof PrototypeGeminiError
              ? error.providerHttpStatus
              : null,
            providerErrorStatus: error instanceof PrototypeGeminiError
              ? error.providerErrorStatus
              : null,
          });
        } finally {
          geminiWallMs = Date.now() - geminiWallStartedAtMs;
        }
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      } else {
        // Preserve the requested mode in diagnostics even when every R2 read
        // failed before any private bytes could be transmitted.
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      }
    } else if (!aiLimitReached) {
      for (const photo of readablePhotos) {
        scores.push(prototypeActScore(photo.upload_id, photo.participant_id));
      }
    }

    const safeScores = scores
      .map((score) => ({
        ...score,
        seatOrdinal: prepared.photos.find(
          (photo) => photo.participant_id === score.participantId,
        )!.seat_ordinal,
        total: score.topicClear + score.expression + score.creativeFun,
      }))
      .sort((left, right) => right.total - left.total || left.seatOrdinal - right.seatOrdinal);
    const photoPipelineFailed = [...photoFailures.values()].some((kind) =>
      kind !== "SAFETY_BLOCK"
    );
    const allPhotoFailuresAreSafetyBlocks = photoFailures.size > 0 &&
      [...photoFailures.values()].every((kind) => kind === "SAFETY_BLOCK");
    const shouldVoid = safeScores.length === 0;
    if (finalJudgeMode === "GEMINI_3_5_FLASH_LITE" && safeScores.length > 0) {
      console.info("prototype_act_score_distribution", {
        cardId: prepared.cardId,
        scores: safeScores.map((score) => ({
          topicClear: score.topicClear,
          expression: score.expression,
          creativeFun: score.creativeFun,
          total: score.total,
        })),
      });
    }
    const soloPractice = prepared.rosterCount === 1;
    const resultCommitStartedAtMs = Date.now();
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const game = this.prototypeGame();
      if (
        game.state !== "JUDGING" ||
        game.game_id !== "ACT" ||
        game.round_id !== prepared.roundId ||
        game.round_number !== prepared.roundNumber ||
        game.deadline_ms !== prepared.judgeDeadlineMs
      ) {
        return { status: "INVALID_STATE" };
      }
      const commitNowMs = Date.now();
      if (commitNowMs >= prepared.judgeDeadlineMs) {
        this.expirePrototypeActJudgeWithinTransaction({
          roundId: prepared.roundId,
          roundNumber: prepared.roundNumber,
          deadlineMs: prepared.judgeDeadlineMs,
          serverNowMs: commitNowMs,
        });
        this.bumpPrototypeVersion();
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }
      if (!this.prototypeActPhotoLeaseIsEligible(prepared.roundId, prepared.photos)) {
        this.failPrototypeActJudgeWithinTransaction({
          roundId: prepared.roundId,
          roundNumber: prepared.roundNumber,
          deadlineMs: prepared.judgeDeadlineMs,
          serverNowMs: commitNowMs,
        });
        this.bumpPrototypeVersion();
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }
      if (shouldVoid) {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                  round_outcome = ?, judge_mode = ?, judge_model = ?,
                  photo_reveal_deadline_ms = NULL
            WHERE singleton_id = 1`,
          Date.now(),
          photoPipelineFailed
            ? aiLimitReached ? "VOID_AI_LIMIT_REACHED" : "VOID_PHOTO_AI_FAILURE"
            : allPhotoFailuresAreSafetyBlocks
              ? "VOID_PHOTO_SAFETY_BLOCK"
              : "VOID_MIN_PHOTOS",
          finalJudgeMode,
          finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
        );
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos SET state = 'DELETE_PENDING'
            WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
          prepared.roundId,
        );
      } else {
        if (!soloPractice) this.lockPrototypeScoringRoster(prepared.roundId);
        let previousTotal: number | null = null;
        let previousRank = 0;
        for (let index = 0; index < safeScores.length; index += 1) {
          const score = safeScores[index]!;
          const competitionRank = score.total === previousTotal ? previousRank : index + 1;
          const stars = soloPractice
            ? 0
            : competitionRank === 1
              ? 5
              : competitionRank === 2 ? 3 : competitionRank === 3 ? 2 : 1;
          this.ctx.storage.sql.exec(
            `INSERT INTO prototype_act_results(
              round_id, participant_id, topic_clear, expression, creative_fun,
              total, competition_rank, stars, feedback, submitted, result_reason, excluded
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SCORED', 0)`,
            prepared.roundId,
            score.participantId,
            score.topicClear,
            score.expression,
            score.creativeFun,
            score.total,
            competitionRank,
            stars,
            score.feedback,
          );
          if (!soloPractice) {
            this.ctx.storage.sql.exec(
              `INSERT INTO prototype_scores(participant_id, total_stars)
               VALUES (?, ?)
               ON CONFLICT(participant_id) DO UPDATE
                 SET total_stars = total_stars + excluded.total_stars`,
              score.participantId,
              stars,
            );
          }
          previousTotal = score.total;
          previousRank = competitionRank;
        }
        for (const [participantId, failureKind] of photoFailures) {
          const safetyExcluded = failureKind === "SAFETY_BLOCK";
          this.ctx.storage.sql.exec(
            `INSERT INTO prototype_act_results(
              round_id, participant_id, topic_clear, expression, creative_fun,
              total, competition_rank, stars, feedback, submitted, result_reason, excluded
            ) VALUES (?, ?, 0, 0, 0, 0, NULL, 0, ?, 1, ?, 1)`,
            prepared.roundId,
            participantId,
            safetyExcluded
              ? "사진 판정에서 제외되어 공개하지 않아요."
              : "사진 판정을 완료하지 못해 이번 판은 0점이에요.",
            safetyExcluded ? "SAFETY_EXCLUDED" : "JUDGE_FAILED",
          );
          this.ctx.storage.sql.exec(
            `UPDATE prototype_photos SET state = 'DELETE_PENDING'
              WHERE round_id = ? AND participant_id = ?`,
            prepared.roundId,
            participantId,
          );
        }
        const submittedParticipantIds = new Set(
          prepared.photos.map((photo) => photo.participant_id),
        );
        const missingParticipants = this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM prototype_round_roster
              WHERE round_id = ? ORDER BY seat_ordinal`,
            prepared.roundId,
          )
          .toArray()
          .filter((participant) => !submittedParticipantIds.has(participant.participant_id));
        for (const participant of missingParticipants) {
          this.ctx.storage.sql.exec(
            `INSERT INTO prototype_act_results(
              round_id, participant_id, topic_clear, expression, creative_fun,
              total, competition_rank, stars, feedback, submitted, result_reason, excluded
            ) VALUES (?, ?, 0, 0, 0, 0, NULL, 0, ?, 0, 'MISSING', 0)`,
            prepared.roundId,
            participant.participant_id,
            "사진 미제출로 이번 판은 0점이에요.",
          );
        }
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos SET state = 'DELETE_PENDING'
            WHERE round_id = ? AND state = 'CLAIMED'`,
          prepared.roundId,
        );
        const judgedAtMs = Date.now();
        // Do not load photos during the countdown or participant-by-participant
        // score reveal. The private photo window starts after that sequence ends.
        const revealStepMs = prototypeResultRevealStepMs({
          gameId: "ACT",
          revealAtMs: judgedAtMs + PROTOTYPE_RESULT_REVEAL_DELAY_MS,
          photoRevealDeadlineMs: null,
          totalCount: safeScores.length,
        });
        const revealDeadlineMs = judgedAtMs + PROTOTYPE_RESULT_REVEAL_DELAY_MS +
          revealStepMs * safeScores.length +
          PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS;
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                  round_outcome = 'SCORED', judge_mode = ?, judge_model = ?,
                  photo_reveal_deadline_ms = ?
            WHERE singleton_id = 1`,
          judgedAtMs,
          finalJudgeMode,
          finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
          revealDeadlineMs,
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_PHOTO_EXPIRE",
          scopeType: "PROTOTYPE_ROUND",
          scopeId: prepared.roundId,
          generation: prepared.roundNumber,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: 2,
          dueAtMs: revealDeadlineMs,
          canonicalPriority: PROTOTYPE_PHOTO_EXPIRE_PRIORITY,
          payload: { roundId: prepared.roundId },
        });
      }
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                               'PROTOTYPE_ACT_JUDGE_DEADLINE')
            AND scope_id = ?`,
        prepared.roundId,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    const resultCommitMs = Date.now() - resultCommitStartedAtMs;
    const postCommitStartedAtMs = Date.now();
    if (result.status === "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    const postCommitMs = Date.now() - postCommitStartedAtMs;
    const roundOutcome = result.status === "OK"
      ? result.snapshot.roundOutcome ?? "NONE"
      : "INVALID_STATE";
    const committedJudgeMode = result.status === "OK"
      ? result.snapshot.judgeMode
      : finalJudgeMode;
    if (result.status === "OK" && photoFailures.size > 0) {
      const failureCounts = new Map<PrototypeActPhotoFailureKind, number>();
      for (const failureKind of photoFailures.values()) {
        failureCounts.set(failureKind, (failureCounts.get(failureKind) ?? 0) + 1);
      }
      console.info("prototype_act_photo_failures", {
        roundNumber: prepared.roundNumber,
        cardId: prepared.cardId,
        judgeMode: committedJudgeMode,
        roundOutcome,
        failures: Object.fromEntries(
          [...failureCounts.entries()].sort(([left], [right]) => left.localeCompare(right)),
        ),
      });
      for (const [failureKind, count] of failureCounts) {
        this.writeAnalyticsDataPoint(prototypeActPhotoFailureDataPoint({
          roundNumber: prepared.roundNumber,
          cardId: prepared.cardId,
          judgeMode: committedJudgeMode,
          roundOutcome,
          failureKind,
          count,
        }));
      }
    }
    if (prepared.requestedMode === "GEMINI_PENDING") {
      const totalServerMs = Math.max(0, Date.now() - input.serverNowMs);
      const sortedGeminiRequestMs = [...geminiRequestMs]
        .sort((left, right) => left - right);
      console.info("prototype_act_judge_latency", {
        photoCount: prepared.photos.length,
        aiReservationMs,
        r2ReadMs,
        geminiWallMs,
        geminiRequestMs: sortedGeminiRequestMs,
        precommitTotalMs: resultCommitStartedAtMs - judgePipelineStartedAtMs,
        resultCommitMs,
        postCommitMs,
        totalServerMs,
        aiLimitReached,
        photoPipelineFailed,
      });
      this.writeAnalyticsDataPoint(prototypeActJudgeTimingDataPoint({
        roundNumber: prepared.roundNumber,
        cardId: prepared.cardId,
        judgeMode: committedJudgeMode,
        roundOutcome,
        photoCount: prepared.photos.length,
        totalServerMs,
        aiReservationMs,
        r2ReadMs,
        geminiWallMs,
        geminiRequestMs: sortedGeminiRequestMs,
        resultCommitMs,
        postCommitMs,
        aiLimitReached,
        photoPipelineFailed,
      }));
    }
    return result;
  }

  private prototypeLiarTopTargets(
    roundId: string,
    votePhase: 1 | 2,
  ): string[] {
    const rows = this.ctx.storage.sql
      .exec<{ target_participant_id: string; vote_count: number; seat_ordinal: number }>(
        `SELECT v.target_participant_id, COUNT(*) AS vote_count, r.seat_ordinal
           FROM prototype_liar_votes v
           JOIN prototype_round_roster r
             ON r.round_id = v.round_id AND r.participant_id = v.target_participant_id
          WHERE v.round_id = ? AND v.vote_phase = ?
          GROUP BY v.target_participant_id, r.seat_ordinal
          ORDER BY vote_count DESC, r.seat_ordinal ASC`,
        roundId,
        votePhase,
      )
      .toArray();
    const maximum = rows[0]?.vote_count;
    return maximum === undefined
      ? []
      : rows.filter((row) => row.vote_count === maximum).map((row) => row.target_participant_id);
  }

  private enterPrototypeLiarPhase(
    roundId: string,
    roundNumber: number,
    state: "DISCUSSING" | "VOTING" | "RUNOFF" | "GUESSING",
    durationMs: number,
    ordinal: number,
    serverNowMs: number,
  ): void {
    const deadlineMs = serverNowMs + durationMs;
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
      roundId,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = ?, started_at_ms = ?, deadline_ms = ?
        WHERE singleton_id = 1 AND round_id = ?`,
      state,
      serverNowMs,
      deadlineMs,
      roundId,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_ROUND_DEADLINE",
      scopeType: "PROTOTYPE_ROUND",
      scopeId: roundId,
      generation: roundNumber,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal,
      dueAtMs: deadlineMs,
      canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
      payload: { roundId, phase: state },
    });
  }

  private finishPrototypeLiarHiddenResult(input: {
    roundId: string;
    outcome: "LIAR_PHOTO_MISSING" | "VOID_PHOTO_AI_FAILURE" | "VOID_MIN_VOTES";
    serverNowMs: number;
    safeParticipantIds?: ReadonlySet<string>;
  }): void {
    const roster = this.ctx.storage.sql
      .exec<{ participant_id: string }>(
        `SELECT participant_id FROM prototype_round_roster
          WHERE round_id = ? ORDER BY seat_ordinal`,
        input.roundId,
      )
      .toArray();
    this.ctx.storage.sql.exec("DELETE FROM prototype_liar_results WHERE round_id = ?", input.roundId);
    if (
      input.outcome === "LIAR_PHOTO_MISSING" &&
      (input.safeParticipantIds?.size ?? 0) > 0
    ) {
      this.lockPrototypeScoringRoster(input.roundId);
    }
    for (const participant of roster) {
      const stars = input.outcome === "LIAR_PHOTO_MISSING" &&
          input.safeParticipantIds?.has(participant.participant_id)
        ? 1
        : 0;
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_liar_results(
          round_id, participant_id, stars, effective_vote_target_id,
          vote_missing, roles_revealed
        ) VALUES (?, ?, ?, NULL, 0, 0)`,
        input.roundId,
        participant.participant_id,
        stars,
      );
      if (stars > 0) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_scores(participant_id, total_stars)
           VALUES (?, ?)
           ON CONFLICT(participant_id) DO UPDATE
             SET total_stars = total_stars + excluded.total_stars`,
          participant.participant_id,
          stars,
        );
      }
    }
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = ?, photo_reveal_deadline_ms = NULL
        WHERE singleton_id = 1 AND round_id = ?`,
      input.serverNowMs,
      input.outcome,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_photos SET state = 'DELETE_PENDING'
        WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
      input.roundId,
    );
  }

  private finishPrototypeLiarScoredResult(input: {
    roundId: string;
    roundNumber: number;
    outcome:
      | "LIAR_SURVIVED"
      | "LIAR_RUNOFF_TIE"
      | "LIAR_CAUGHT_CORRECT"
      | "LIAR_CAUGHT_WRONG";
    votePhase: 1 | 2;
    serverNowMs: number;
  }): void {
    const role = this.ctx.storage.sql
      .exec<{ liar_participant_id: string }>(
        "SELECT liar_participant_id FROM prototype_liar_roles WHERE round_id = ?",
        input.roundId,
      )
      .toArray()[0];
    if (role === undefined) throw new Error("PROTOTYPE_LIAR_ROLE_MISSING");
    const roster = this.ctx.storage.sql
      .exec<{ participant_id: string }>(
        `SELECT participant_id FROM prototype_round_roster
          WHERE round_id = ? ORDER BY seat_ordinal`,
        input.roundId,
      )
      .toArray();
    const effectiveVotes = new Map(
      this.ctx.storage.sql
        .exec<{ voter_participant_id: string; target_participant_id: string }>(
          `SELECT voter_participant_id, target_participant_id
             FROM prototype_liar_votes
            WHERE round_id = ? AND vote_phase = ?`,
          input.roundId,
          input.votePhase,
        )
        .toArray()
        .map((vote) => [vote.voter_participant_id, vote.target_participant_id] as const),
    );
    this.ctx.storage.sql.exec("DELETE FROM prototype_liar_results WHERE round_id = ?", input.roundId);
    const soloTestMode = roster.length === 1;
    if (!soloTestMode) this.lockPrototypeScoringRoster(input.roundId);
    for (const participant of roster) {
      const effectiveTarget = soloTestMode
        ? role.liar_participant_id
        : effectiveVotes.get(participant.participant_id) ?? null;
      const voteMissing = effectiveTarget === null;
      const isLiar = participant.participant_id === role.liar_participant_id;
      let stars: number;
      if (voteMissing) {
        stars = 0;
      } else if (isLiar) {
        stars = input.outcome === "LIAR_CAUGHT_WRONG" ? 0 : 5;
      } else if (effectiveTarget !== role.liar_participant_id) {
        stars = 1;
      } else if (input.outcome === "LIAR_CAUGHT_CORRECT") {
        stars = 2;
      } else if (input.outcome === "LIAR_CAUGHT_WRONG") {
        stars = 3;
      } else {
        stars = 1;
      }
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_liar_results(
          round_id, participant_id, stars, effective_vote_target_id,
          vote_missing, roles_revealed
        ) VALUES (?, ?, ?, ?, ?, 1)`,
        input.roundId,
        participant.participant_id,
        stars,
        effectiveTarget,
        voteMissing ? 1 : 0,
      );
      if (stars > 0) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_scores(participant_id, total_stars)
           VALUES (?, ?)
           ON CONFLICT(participant_id) DO UPDATE
             SET total_stars = total_stars + excluded.total_stars`,
          participant.participant_id,
          stars,
        );
      }
    }
    const revealDeadlineMs = input.serverNowMs + PROTOTYPE_LIAR_REVEAL_DURATION_MS;
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = ?, photo_reveal_deadline_ms = ?
        WHERE singleton_id = 1 AND round_id = ?`,
      input.serverNowMs,
      input.outcome,
      revealDeadlineMs,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
      input.roundId,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_PHOTO_EXPIRE",
      scopeType: "PROTOTYPE_ROUND",
      scopeId: input.roundId,
      generation: input.roundNumber,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: 5,
      dueAtMs: revealDeadlineMs,
      canonicalPriority: PROTOTYPE_PHOTO_EXPIRE_PRIORITY,
      payload: { roundId: input.roundId },
    });
  }

  private async judgePrototypeLiarCapture(input: {
    participantId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    type PreparedLiar = {
      readonly roundId: string;
      readonly roundNumber: number;
      readonly location: string;
      readonly requestedMode: "DETERMINISTIC_MOCK" | "GEMINI_PENDING";
      readonly rosterCount: number;
      readonly photos: ReadonlyArray<{
        readonly participant_id: string;
        readonly object_key: string;
        readonly upload_id: string;
        readonly assigned_job: string;
      }>;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): { readonly terminal: PrototypeActionResult } | PreparedLiar => {
        const actor = this.prototypeActor(input.participantId);
        if (actor === null) return { terminal: { status: "NOT_VISIBLE" } };
        const game = this.prototypeGame();
        if (game.host_participant_id !== input.participantId) {
          return { terminal: { status: "NOT_HOST" } };
        }
        if (game.state !== "CAPTURING" || game.game_id !== "LIAR" || game.round_id === null) {
          return { terminal: { status: "INVALID_STATE" } };
        }
        const deadlineMs = game.deadline_ms ?? 0;
        if (
          input.serverNowMs >= deadlineMs &&
          this.deferPrototypePhotoDeadlineForActiveClaims({
            roundId: game.round_id,
            roundNumber: game.round_number,
            deadlineMs,
            serverNowMs: input.serverNowMs,
          })
        ) {
          return { terminal: { status: "WAITING_FOR_ANSWERS" } };
        }
        const role = this.ctx.storage.sql
          .exec<{
            liar_participant_id: string;
            majority_job: string;
            minority_job: string;
          }>("SELECT * FROM prototype_liar_roles WHERE round_id = ?", game.round_id)
          .toArray()[0];
        if (role === undefined) throw new Error("PROTOTYPE_LIAR_ROLE_MISSING");
        const rosterCount = this.prototypeRosterCount(game.round_id);
        const photos = this.ctx.storage.sql
          .exec<{
            participant_id: string;
            object_key: string;
            upload_id: string;
          }>(
            `SELECT p.participant_id, p.object_key, p.upload_id
               FROM prototype_photos p
               JOIN prototype_round_roster r
                 ON r.round_id = p.round_id AND r.participant_id = p.participant_id
              WHERE p.round_id = ? AND p.state = 'STORED'
              ORDER BY r.seat_ordinal`,
            game.round_id,
          )
          .toArray()
          .map((photo) => ({
            ...photo,
            assigned_job: photo.participant_id === role.liar_participant_id
              ? role.minority_job
              : role.majority_job,
          }));
        if (photos.length < rosterCount && input.serverNowMs < (game.deadline_ms ?? 0)) {
          return { terminal: { status: "WAITING_FOR_ANSWERS" } };
        }
        const requestedMode = this.prototypeRequestedJudgeMode();
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game SET state = 'JUDGING', judge_mode = ?, judge_model = ?
            WHERE singleton_id = 1 AND state = 'CAPTURING' AND round_id = ?`,
          requestedMode,
          requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
          game.round_id,
        );
        this.bumpPrototypeVersion();
        return {
          roundId: game.round_id,
          roundNumber: game.round_number,
          location: game.prompt_text ?? "",
          requestedMode,
          rosterCount,
          photos,
        };
      },
    );
    if ("terminal" in prepared) {
      if (prepared.terminal.status === "WAITING_FOR_ANSWERS") {
        await this.rescheduleAlarm();
      }
      return prepared.terminal;
    }

    await this.broadcastPrototypeSnapshot();
    const photoBytes = new Map<string, Uint8Array>();
    let providerFailed = false;
    try {
      await Promise.all(prepared.photos.map(async (photo) => {
        const object = await this.env.PROTOTYPE_PHOTOS.get(photo.object_key);
        if (object === null) throw new Error("PROTOTYPE_PHOTO_MISSING");
        const bytes = new Uint8Array(await object.arrayBuffer());
        if (bytes.length < 4 || bytes.length > PROTOTYPE_PHOTO_MAX_BYTES) {
          throw new Error("PROTOTYPE_PHOTO_SIZE_INVALID");
        }
        photoBytes.set(photo.participant_id, bytes);
      }));
    } catch {
      providerFailed = true;
    }
    const safeParticipantIds = new Set<string>();
    let finalJudgeMode: "DETERMINISTIC_MOCK" | "GEMINI_3_5_FLASH_LITE" =
      "DETERMINISTIC_MOCK";
    if (!providerFailed && prepared.requestedMode === "GEMINI_PENDING" && prepared.photos.length > 0) {
      if (
        this.env.GEMINI_API_KEY === undefined ||
        this.env.PROTOTYPE_GEMINI_MODEL !== PROTOTYPE_GEMINI_MODEL
      ) {
        providerFailed = true;
      } else {
        const outcomes = await Promise.allSettled(prepared.photos.map((photo) =>
          judgeActPhotoWithGemini({
            apiKey: this.env.GEMINI_API_KEY!,
            model: PROTOTYPE_GEMINI_MODEL,
            participantId: photo.participant_id,
            prompt: `${prepared.location}에서 ${photo.assigned_job} 역할`,
            jpeg: photoBytes.get(photo.participant_id)!,
            fallbackVariantKey: `${prepared.roundId}:${photo.participant_id}`,
          })
        ));
        for (let index = 0; index < outcomes.length; index += 1) {
          const outcome = outcomes[index]!;
          if (outcome.status === "fulfilled" && outcome.value.safetyFlag === "ALLOW") {
            safeParticipantIds.add(prepared.photos[index]!.participant_id);
          } else if (
            outcome.status === "fulfilled" ||
            (outcome.reason instanceof PrototypeGeminiError &&
              outcome.reason.code === "GEMINI_SAFETY_BLOCK")
          ) {
            // A safety block is a participant-level missing photo, not a provider failure.
          } else {
            console.warn("prototype_liar_photo_judge_failed", {
              code: outcome.reason instanceof PrototypeGeminiError
                ? outcome.reason.code
                : "UNKNOWN",
              providerHttpStatus: outcome.reason instanceof PrototypeGeminiError
                ? outcome.reason.providerHttpStatus
                : null,
              providerErrorStatus: outcome.reason instanceof PrototypeGeminiError
                ? outcome.reason.providerErrorStatus
                : null,
            });
            providerFailed = true;
          }
        }
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      }
    } else if (!providerFailed) {
      for (const photo of prepared.photos) safeParticipantIds.add(photo.participant_id);
    }

    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const game = this.prototypeGame();
      if (game.state !== "JUDGING" || game.round_id !== prepared.roundId) {
        return { status: "INVALID_STATE" };
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game SET judge_mode = ?, judge_model = ? WHERE singleton_id = 1`,
        finalJudgeMode,
        finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
      );
      if (providerFailed) {
        this.finishPrototypeLiarHiddenResult({
          roundId: prepared.roundId,
          outcome: "VOID_PHOTO_AI_FAILURE",
          serverNowMs: input.serverNowMs,
        });
      } else if (safeParticipantIds.size < prepared.rosterCount) {
        this.finishPrototypeLiarHiddenResult({
          roundId: prepared.roundId,
          outcome: "LIAR_PHOTO_MISSING",
          serverNowMs: input.serverNowMs,
          safeParticipantIds,
        });
      } else {
        this.enterPrototypeLiarPhase(
          prepared.roundId,
          prepared.roundNumber,
          "DISCUSSING",
          PROTOTYPE_LIAR_DISCUSSION_DURATION_MS,
          1,
          input.serverNowMs,
        );
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  private async judgePrototypeLiarRound(input: {
    participantId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    const current = this.prototypeGame();
    if (current.state === "CAPTURING") return this.judgePrototypeLiarCapture(input);
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (game.host_participant_id !== input.participantId) return { status: "NOT_HOST" };
      if (game.game_id !== "LIAR" || game.round_id === null) return { status: "INVALID_STATE" };
      if (game.state === "DISCUSSING") {
        if (input.serverNowMs < (game.deadline_ms ?? 0)) return { status: "WAITING_FOR_ANSWERS" };
        if (this.prototypeRosterCount(game.round_id) === 1) {
          this.enterPrototypeLiarPhase(
            game.round_id,
            game.round_number,
            "GUESSING",
            PROTOTYPE_LIAR_GUESS_DURATION_MS,
            4,
            input.serverNowMs,
          );
        } else {
          this.enterPrototypeLiarPhase(
            game.round_id,
            game.round_number,
            "VOTING",
            PROTOTYPE_LIAR_VOTE_DURATION_MS,
            2,
            input.serverNowMs,
          );
        }
      } else if (game.state === "VOTING" || game.state === "RUNOFF") {
        const votePhase: 1 | 2 = game.state === "RUNOFF" ? 2 : 1;
        const validVoteCount = this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM prototype_liar_votes
              WHERE round_id = ? AND vote_phase = ?`,
            game.round_id,
            votePhase,
          )
          .toArray()[0]?.count ?? 0;
        const requiredCount = votePhase === 1
          ? this.prototypeRosterCount(game.round_id)
          : this.ctx.storage.sql
              .exec<{ count: number }>(
                `SELECT COUNT(*) AS count FROM prototype_liar_votes
                  WHERE round_id = ? AND vote_phase = 1`,
                game.round_id,
              )
              .toArray()[0]?.count ?? 0;
        if (validVoteCount < requiredCount && input.serverNowMs < (game.deadline_ms ?? 0)) {
          return { status: "WAITING_FOR_ANSWERS" };
        }
        const minimumValidVotes = Math.min(3, this.prototypeRosterCount(game.round_id));
        if (validVoteCount < minimumValidVotes) {
          this.finishPrototypeLiarHiddenResult({
            roundId: game.round_id,
            outcome: "VOID_MIN_VOTES",
            serverNowMs: input.serverNowMs,
          });
        } else {
          const topTargets = this.prototypeLiarTopTargets(game.round_id, votePhase);
          if (topTargets.length > 1 && votePhase === 1) {
            this.enterPrototypeLiarPhase(
              game.round_id,
              game.round_number,
              "RUNOFF",
              PROTOTYPE_LIAR_RUNOFF_DURATION_MS,
              3,
              input.serverNowMs,
            );
          } else if (topTargets.length > 1) {
            this.finishPrototypeLiarScoredResult({
              roundId: game.round_id,
              roundNumber: game.round_number,
              outcome: "LIAR_RUNOFF_TIE",
              votePhase,
              serverNowMs: input.serverNowMs,
            });
          } else {
            const role = this.ctx.storage.sql
              .exec<{ liar_participant_id: string }>(
                "SELECT liar_participant_id FROM prototype_liar_roles WHERE round_id = ?",
                game.round_id,
              )
              .toArray()[0];
            if (role === undefined) throw new Error("PROTOTYPE_LIAR_ROLE_MISSING");
            if (topTargets[0] !== role.liar_participant_id) {
              this.finishPrototypeLiarScoredResult({
                roundId: game.round_id,
                roundNumber: game.round_number,
                outcome: "LIAR_SURVIVED",
                votePhase,
                serverNowMs: input.serverNowMs,
              });
            } else {
              this.enterPrototypeLiarPhase(
                game.round_id,
                game.round_number,
                "GUESSING",
                PROTOTYPE_LIAR_GUESS_DURATION_MS,
                4,
                input.serverNowMs,
              );
            }
          }
        }
      } else if (game.state === "GUESSING") {
        if (input.serverNowMs < (game.deadline_ms ?? 0)) return { status: "WAITING_FOR_ANSWERS" };
        const votePhase: 1 | 2 = this.ctx.storage.sql
            .exec<{ count: number }>(
              "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = 2",
              game.round_id,
            )
            .toArray()[0]?.count
          ? 2
          : 1;
        this.finishPrototypeLiarScoredResult({
          roundId: game.round_id,
          roundNumber: game.round_number,
          outcome: "LIAR_CAUGHT_WRONG",
          votePhase,
          serverNowMs: input.serverNowMs,
        });
      } else {
        return { status: "INVALID_STATE" };
      }
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.deletePendingPrototypePhotos();
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async submitPrototypeLiarVote(input: {
    participantId: string;
    targetParticipantId: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { status: "NOT_VISIBLE" };
      const game = this.prototypeGame();
      if (
        game.game_id !== "LIAR" ||
        game.round_id === null ||
        (game.state !== "VOTING" && game.state !== "RUNOFF")
      ) {
        return { status: "INVALID_STATE" };
      }
      if (input.serverNowMs >= (game.deadline_ms ?? 0)) return { status: "DEADLINE_EXPIRED" };
      if (input.targetParticipantId === input.participantId) return { status: "INVALID_VOTE" };
      const rosterIds = this.ctx.storage.sql
        .exec<{ participant_id: string }>(
          "SELECT participant_id FROM prototype_round_roster WHERE round_id = ?",
          game.round_id,
        )
        .toArray()
        .map((row) => row.participant_id);
      if (!rosterIds.includes(input.participantId) || !rosterIds.includes(input.targetParticipantId)) {
        return { status: "INVALID_VOTE" };
      }
      const votePhase: 1 | 2 = game.state === "RUNOFF" ? 2 : 1;
      if (votePhase === 2) {
        const primaryVote = this.ctx.storage.sql
          .exec<{ target_participant_id: string }>(
            `SELECT target_participant_id FROM prototype_liar_votes
              WHERE round_id = ? AND vote_phase = 1 AND voter_participant_id = ?`,
            game.round_id,
            input.participantId,
          )
          .toArray()[0];
        const topTargets = this.prototypeLiarTopTargets(game.round_id, 1);
        if (primaryVote === undefined || !topTargets.includes(input.targetParticipantId)) {
          return { status: "INVALID_VOTE" };
        }
      }
      const existing = this.ctx.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_liar_votes
            WHERE round_id = ? AND vote_phase = ? AND voter_participant_id = ?`,
          game.round_id,
          votePhase,
          input.participantId,
        )
        .toArray()[0]?.count ?? 0;
      if (existing !== 0) return { status: "ALREADY_SUBMITTED" };
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_liar_votes(
          round_id, vote_phase, voter_participant_id,
          target_participant_id, submitted_at_ms
        ) VALUES (?, ?, ?, ?, ?)`,
        game.round_id,
        votePhase,
        input.participantId,
        input.targetParticipantId,
        input.serverNowMs,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status !== "OK") return result;
    await this.broadcastPrototypeSnapshot();
    const game = this.prototypeGame();
    if (game.host_participant_id !== null && (game.state === "VOTING" || game.state === "RUNOFF")) {
      const votePhase = game.state === "RUNOFF" ? 2 : 1;
      const submitted = this.ctx.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = ?",
          game.round_id,
          votePhase,
        )
        .toArray()[0]?.count ?? 0;
      const required = votePhase === 1
        ? this.prototypeRosterCount(game.round_id!)
        : this.ctx.storage.sql
            .exec<{ count: number }>(
              "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = 1",
              game.round_id,
            )
            .toArray()[0]?.count ?? 0;
      if (submitted >= required) {
        return this.judgePrototypeLiarRound({
          participantId: game.host_participant_id,
          serverNowMs: input.serverNowMs,
        });
      }
    }
    return result;
  }

  async submitPrototypeLiarGuess(input: {
    participantId: string;
    guess: string;
    serverNowMs: number;
  }): Promise<PrototypeActionResult> {
    const guess = input.guess.normalize("NFC").trim().replace(/\s+/gu, " ");
    const graphemes = [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(guess)];
    if (
      graphemes.length < 1 ||
      graphemes.length > 20 ||
      /[\u0000-\u001f\u007f\r\n]/u.test(guess) ||
      /https?:\/\/|www\./iu.test(guess)
    ) {
      return { status: "INVALID_ANSWER" };
    }
    type PreparedSemanticGuess = {
      readonly roundId: string;
      readonly roundNumber: number;
      readonly majorityJob: string;
      readonly guess: string;
      readonly votePhase: 1 | 2;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): { readonly terminal: PrototypeActionResult } | PreparedSemanticGuess => {
      const actor = this.prototypeActor(input.participantId);
      if (actor === null) return { terminal: { status: "NOT_VISIBLE" } };
      const game = this.prototypeGame();
      if (game.game_id !== "LIAR" || game.state !== "GUESSING" || game.round_id === null) {
        return { terminal: { status: "INVALID_STATE" } };
      }
      if (input.serverNowMs >= (game.deadline_ms ?? 0)) {
        return { terminal: { status: "DEADLINE_EXPIRED" } };
      }
      const role = this.ctx.storage.sql
        .exec<{ liar_participant_id: string; majority_job: string }>(
          "SELECT liar_participant_id, majority_job FROM prototype_liar_roles WHERE round_id = ?",
          game.round_id,
        )
        .toArray()[0];
      if (role === undefined || role.liar_participant_id !== input.participantId) {
        return { terminal: { status: "INVALID_STATE" } };
      }
      const existing = this.ctx.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_liar_guess WHERE round_id = ?",
          game.round_id,
        )
        .toArray()[0]?.count ?? 0;
      if (existing !== 0) return { terminal: { status: "ALREADY_SUBMITTED" } };
      const exactMatch = guess.toLocaleLowerCase("ko-KR") ===
        role.majority_job.normalize("NFC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("ko-KR");
      const votePhase: 1 | 2 = this.ctx.storage.sql
          .exec<{ count: number }>(
            "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = 2",
            game.round_id,
          )
          .toArray()[0]?.count
        ? 2
        : 1;
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_liar_guess(round_id, guess_text, correct, submitted_at_ms)
         VALUES (?, ?, ?, ?)`,
        game.round_id,
        guess,
        exactMatch ? 1 : 0,
        input.serverNowMs,
      );
      if (exactMatch) {
        this.finishPrototypeLiarScoredResult({
          roundId: game.round_id,
          roundNumber: game.round_number,
          outcome: "LIAR_CAUGHT_CORRECT",
          votePhase,
          serverNowMs: input.serverNowMs,
        });
        this.bumpPrototypeVersion();
        return {
          terminal: {
            status: "OK",
            snapshot: this.prototypeSnapshot(input.participantId)!,
          },
        };
      }
      if (
        this.prototypeRequestedJudgeMode() !== "GEMINI_PENDING" ||
        this.env.GEMINI_API_KEY === undefined ||
        this.env.PROTOTYPE_GEMINI_MODEL !== PROTOTYPE_GEMINI_MODEL
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET judge_mode = ?, judge_model = NULL
            WHERE singleton_id = 1`,
          this.prototypeRequestedJudgeMode() === "GEMINI_PENDING"
            ? "DETERMINISTIC_MOCK_FALLBACK"
            : "DETERMINISTIC_MOCK",
        );
        this.finishPrototypeLiarScoredResult({
          roundId: game.round_id,
          roundNumber: game.round_number,
          outcome: "LIAR_CAUGHT_WRONG",
          votePhase,
          serverNowMs: input.serverNowMs,
        });
        this.bumpPrototypeVersion();
        return {
          terminal: {
            status: "OK",
            snapshot: this.prototypeSnapshot(input.participantId)!,
          },
        };
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', judge_mode = 'GEMINI_PENDING', judge_model = ?
          WHERE singleton_id = 1 AND round_id = ? AND state = 'GUESSING'`,
        PROTOTYPE_GEMINI_MODEL,
        game.round_id,
      );
      this.bumpPrototypeVersion();
      return {
        roundId: game.round_id,
        roundNumber: game.round_number,
        majorityJob: role.majority_job,
        guess,
        votePhase,
      };
    });
    if ("terminal" in prepared) {
      if (prepared.terminal.status === "OK") {
        await this.rescheduleAlarm();
        await this.broadcastPrototypeSnapshot();
      }
      return prepared.terminal;
    }

    await this.broadcastPrototypeSnapshot();
    let correct = false;
    let finalJudgeMode: "GEMINI_3_5_FLASH_LITE" | "DETERMINISTIC_MOCK_FALLBACK" =
      "GEMINI_3_5_FLASH_LITE";
    try {
      correct = await judgeLiarGuessWithGemini({
        apiKey: this.env.GEMINI_API_KEY!,
        model: PROTOTYPE_GEMINI_MODEL,
        canonicalJob: prepared.majorityJob,
        guess: prepared.guess,
      });
    } catch {
      finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
      correct = false;
    }
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const game = this.prototypeGame();
      if (game.state !== "JUDGING" || game.round_id !== prepared.roundId) {
        return { status: "INVALID_STATE" };
      }
      this.ctx.storage.sql.exec(
        "UPDATE prototype_liar_guess SET correct = ? WHERE round_id = ?",
        correct ? 1 : 0,
        prepared.roundId,
      );
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game SET judge_mode = ?, judge_model = ? WHERE singleton_id = 1`,
        finalJudgeMode,
        finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
      );
      this.finishPrototypeLiarScoredResult({
        roundId: prepared.roundId,
        roundNumber: prepared.roundNumber,
        outcome: correct ? "LIAR_CAUGHT_CORRECT" : "LIAR_CAUGHT_WRONG",
        votePhase: prepared.votePhase,
        serverNowMs: Date.now(),
      });
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  private async judgePrototypeBalanceRound(input: {
    participantId: string;
    serverNowMs: number;
  }, systemAuthority = false): Promise<PrototypeActionResult> {
    type BalanceArgument = {
      readonly participant_id: string;
      readonly answer_text: string;
      readonly side: PrototypeBalanceSide;
      readonly seat_ordinal: number;
    };
    type BalanceChoice = {
      readonly participant_id: string;
      readonly side: PrototypeBalanceSide;
      readonly seat_ordinal: number;
    };
    type PreparedBalanceJudge = {
      readonly roundId: string;
      readonly roundNumber: number;
      readonly judgeDeadlineMs: number;
      readonly optionA: string;
      readonly optionB: string;
      readonly requestedMode: "DETERMINISTIC_MOCK" | "GEMINI_PENDING";
      readonly choices: readonly BalanceChoice[];
      readonly arguments: readonly BalanceArgument[];
      readonly unanimousSide: PrototypeBalanceSide | null;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): PrototypeActionResult | PreparedBalanceJudge => {
        const actor = this.prototypeActor(input.participantId);
        if (actor === null && !systemAuthority) return { status: "NOT_VISIBLE" };
        const game = this.prototypeGame();
        if (!systemAuthority && game.host_participant_id !== input.participantId) {
          return { status: "NOT_HOST" };
        }
        if (game.state !== "ANSWERING" || game.game_id !== "BAL" || game.round_id === null) {
          return { status: "INVALID_STATE" };
        }
        const choicesForRound = this.ctx.storage.sql
          .exec<BalanceChoice>(
            `SELECT c.participant_id, c.side, r.seat_ordinal
               FROM prototype_balance_choices c
               JOIN prototype_round_roster r
                 ON r.round_id = c.round_id AND r.participant_id = c.participant_id
              WHERE c.round_id = ? ORDER BY r.seat_ordinal`,
            game.round_id,
          )
          .toArray();
        const choiceSides = [...new Set(choicesForRound.map((choice) => choice.side))];
        const unanimousSide = choiceSides.length === 1 ? choiceSides[0]! : null;
        const argumentsForRound = this.ctx.storage.sql
          .exec<BalanceArgument>(
            `SELECT a.participant_id, a.answer_text, c.side, r.seat_ordinal
               FROM prototype_answers a
               JOIN prototype_balance_choices c
                 ON c.round_id = a.round_id AND c.participant_id = a.participant_id
               JOIN prototype_round_roster r
                 ON r.round_id = a.round_id AND r.participant_id = a.participant_id
              WHERE a.round_id = ? ORDER BY r.seat_ordinal`,
            game.round_id,
          )
          .toArray();
        if (
          this.prototypeBalancePendingArgumentCount(game.round_id) > 0 &&
          input.serverNowMs < (game.deadline_ms ?? 0)
        ) {
          return { status: "WAITING_FOR_ANSWERS" };
        }
        if (argumentsForRound.length < PROTOTYPE_MIN_VALID_ANSWERS) {
          this.ctx.storage.sql.exec(
            `UPDATE prototype_game
                SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                    round_outcome = 'VOID_MIN_ARGUMENTS',
                    judge_mode = 'DETERMINISTIC_MOCK', judge_model = NULL
              WHERE singleton_id = 1`,
            input.serverNowMs,
          );
          this.ctx.storage.sql.exec(
            `DELETE FROM due_events
              WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
            game.round_id,
          );
          this.bumpPrototypeVersion();
          return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
        }
        const requestedMode = this.prototypeRequestedJudgeMode();
        const judgeDeadlineMs = input.serverNowMs + PROTOTYPE_BAL_VERDICT_JUDGE_TIMEOUT_MS;
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET state = 'JUDGING', deadline_ms = ?, judge_mode = ?, judge_model = ?
            WHERE singleton_id = 1 AND state = 'ANSWERING' AND round_id = ?`,
          judgeDeadlineMs,
          requestedMode,
          requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
          game.round_id,
        );
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
          game.round_id,
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_BAL_JUDGE_DEADLINE",
          scopeType: "PROTOTYPE_ROUND",
          scopeId: game.round_id,
          generation: game.round_number,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: 2,
          dueAtMs: judgeDeadlineMs,
          canonicalPriority: PROTOTYPE_BAL_JUDGE_DEADLINE_PRIORITY,
          payload: { roundId: game.round_id, stage: "VERDICT" },
        });
        this.bumpPrototypeVersion();
        return {
          roundId: game.round_id,
          roundNumber: game.round_number,
          judgeDeadlineMs,
          optionA: game.option_a ?? "",
          optionB: game.option_b ?? "",
          requestedMode,
          choices: choicesForRound,
          arguments: argumentsForRound,
          unanimousSide,
        };
      },
    );
    if ("status" in prepared) {
      if (prepared.status === "OK") {
        await this.rescheduleAlarm();
        await this.broadcastPrototypeSnapshot();
      }
      return prepared;
    }

    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    const transmissionNowMs = Date.now();
    const verdictLeaseActive = this.ctx.storage.transactionSync(() => {
      const game = this.prototypeGame();
      return game.state === "JUDGING" &&
        game.game_id === "BAL" &&
        game.round_id === prepared.roundId &&
        game.round_number === prepared.roundNumber &&
        game.deadline_ms === prepared.judgeDeadlineMs &&
        transmissionNowMs < prepared.judgeDeadlineMs &&
        (this.ctx.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM due_events
              WHERE event_kind = 'PROTOTYPE_BAL_JUDGE_DEADLINE'
                AND scope_id = ? AND generation = ? AND ordinal = 2
                AND due_at_ms = ?`,
            prepared.roundId,
            prepared.roundNumber,
            prepared.judgeDeadlineMs,
          )
          .toArray()[0]?.count ?? 0) === 1;
    });
    if (!verdictLeaseActive) {
      const recovered = this.ctx.storage.transactionSync(() => {
        const game = this.prototypeGame();
        if (
          game.state !== "JUDGING" || game.game_id !== "BAL" ||
          game.round_id !== prepared.roundId || game.round_number !== prepared.roundNumber ||
          game.deadline_ms !== prepared.judgeDeadlineMs ||
          transmissionNowMs < prepared.judgeDeadlineMs
        ) return false;
        this.finishPrototypeBalanceFallbackVerdictWithinTransaction({
          roundId: prepared.roundId,
          serverNowMs: transmissionNowMs,
        });
        this.bumpPrototypeVersion();
        return true;
      });
      if (recovered) {
        await this.rescheduleAlarm();
        await this.broadcastPrototypeSnapshot();
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }
      return { status: "INVALID_STATE" };
    }
    const mockPersonalScores = (): readonly PrototypeBalancePersonalScore[] =>
      prepared.arguments.map((argument) => ({
        ...prototypeBalanceScore(argument.answer_text),
        participantId: argument.participant_id,
      }));
    let finalJudgeMode:
      | "DETERMINISTIC_MOCK"
      | "GEMINI_3_5_FLASH_LITE"
      | "DETERMINISTIC_MOCK_FALLBACK" = "DETERMINISTIC_MOCK";
    let personalScores: readonly PrototypeBalancePersonalScore[];
    const aiReserved = prepared.requestedMode !== "GEMINI_PENDING" ||
      await this.reservePrototypeAiCalls(prepared.roundId, 1);
    // The cross-DO quota reservation can outlive this judge lease. Recheck the
    // exact round immediately before the adapter is allowed to start its first
    // provider request, just as the hedge path does for its second request.
    const firstTransmissionActive = prepared.requestedMode === "GEMINI_PENDING" && aiReserved &&
      this.ctx.storage.transactionSync(() =>
        this.prototypeTextJudgeTransmissionStatusWithinTransaction({
          gameId: "BAL",
          roundId: prepared.roundId,
          roundNumber: prepared.roundNumber,
          judgeDeadlineMs: prepared.judgeDeadlineMs,
          serverNowMs: Date.now(),
        })
      ) === "ACTIVE";
    if (
      prepared.requestedMode === "GEMINI_PENDING" &&
      firstTransmissionActive &&
      this.env.GEMINI_API_KEY !== undefined &&
      this.env.PROTOTYPE_GEMINI_MODEL === PROTOTYPE_GEMINI_MODEL
    ) {
      try {
        const candidates = prepared.arguments.map((argument) => ({
            participantId: argument.participant_id,
            selectedOption: argument.side === "A" ? prepared.optionA : prepared.optionB,
            argument: argument.answer_text,
          }));
        const judged = await judgeBalanceWithGemini({
          apiKey: this.env.GEMINI_API_KEY,
          model: PROTOTYPE_GEMINI_MODEL,
          deadlineAtMs: prepared.judgeDeadlineMs,
          optionA: prepared.optionA,
          optionB: prepared.optionB,
          candidates,
          beforeHedge: async () => {
            const statusBeforeReservation = this.ctx.storage.transactionSync(() =>
              this.prototypeTextJudgeTransmissionStatusWithinTransaction({
                gameId: "BAL",
                roundId: prepared.roundId,
                roundNumber: prepared.roundNumber,
                judgeDeadlineMs: prepared.judgeDeadlineMs,
                serverNowMs: Date.now(),
              })
            );
            if (statusBeforeReservation !== "ACTIVE") return false;
            // Reserve before the second text batch is transmitted. If the
            // lease changes while the cross-DO quota call is in flight, the
            // reservation is conservatively consumed but no second request
            // is sent.
            const reserved = await this.reservePrototypeAiCalls(prepared.roundId, 1);
            if (!reserved) return false;
            const statusAfterReservation = this.ctx.storage.transactionSync(() =>
              this.prototypeTextJudgeTransmissionStatusWithinTransaction({
                gameId: "BAL",
                roundId: prepared.roundId,
                roundNumber: prepared.roundNumber,
                judgeDeadlineMs: prepared.judgeDeadlineMs,
                serverNowMs: Date.now(),
              })
            );
            return statusAfterReservation === "ACTIVE";
          },
        });
        personalScores = judged.personalScores;
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      } catch {
        personalScores = mockPersonalScores();
        finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
      }
    } else {
      personalScores = mockPersonalScores();
      finalJudgeMode = prepared.requestedMode === "GEMINI_PENDING"
        ? "DETERMINISTIC_MOCK_FALLBACK"
        : "DETERMINISTIC_MOCK";
    }

    const personalById = new Map(
      personalScores.map((score) => [score.participantId, score] as const),
    );
    const scored = prepared.arguments.map((argument) => {
      const score = personalById.get(argument.participant_id);
      if (score === undefined) throw new Error("PROTOTYPE_BAL_SCORE_MISSING");
      return {
        ...argument,
        ...score,
        total: score.persuasive + score.hardToRebut + score.novelAngle + score.concisePoint,
      };
    });
    const opinionMax = Math.max(...scored.map((row) => row.total));
    const sideMax = (side: PrototypeBalanceSide) => Math.max(
      ...scored.filter((row) => row.side === side).map((row) => row.total),
    );
    const maxA = prepared.unanimousSide === null ? sideMax("A") : null;
    const maxB = prepared.unanimousSide === null ? sideMax("B") : null;
    const sideAverageHundredths = (side: PrototypeBalanceSide): number => {
      const sideRows = scored.filter((row) => row.side === side);
      const sum = sideRows.reduce((total, row) => total + row.total, 0);
      const choiceCount = prepared.choices.filter((choice) => choice.side === side).length;
      return Math.round((sum * 100) / choiceCount);
    };
    const averageA = prepared.unanimousSide === null ? sideAverageHundredths("A") : null;
    const averageB = prepared.unanimousSide === null ? sideAverageHundredths("B") : null;
    const outcome: PrototypeRoundOutcome = prepared.unanimousSide !== null
      ? "BAL_UNANIMOUS"
      : averageA === averageB
        ? "BAL_TIE"
        : averageA! > averageB!
          ? "BAL_A_WINS"
          : "BAL_B_WINS";
    const winningSide: PrototypeBalanceSide | null = outcome === "BAL_A_WINS"
      ? "A"
      : outcome === "BAL_B_WINS"
        ? "B"
        : null;
    const soloPractice = prepared.choices.length === 1;
    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const current = this.prototypeGame();
      if (
        current.state !== "JUDGING" || current.game_id !== "BAL" ||
        current.round_id !== prepared.roundId ||
        current.round_number !== prepared.roundNumber ||
        current.deadline_ms !== prepared.judgeDeadlineMs
      ) {
        return { status: "INVALID_STATE" };
      }
      const commitNowMs = Date.now();
      if (commitNowMs >= prepared.judgeDeadlineMs) {
        this.finishPrototypeBalanceFallbackVerdictWithinTransaction({
          roundId: prepared.roundId,
          serverNowMs: commitNowMs,
        });
        this.bumpPrototypeVersion();
        return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
      }
      if (!soloPractice) this.lockPrototypeScoringRoster(prepared.roundId);
      for (const entry of scored) {
        const isRepresentative = prepared.unanimousSide !== null
          ? entry.total === opinionMax
          : entry.total === (entry.side === "A" ? maxA : maxB);
        const stars = soloPractice
          ? 0
          : prepared.unanimousSide !== null
          ? isRepresentative ? 5 : 1
          : winningSide === null
            ? isRepresentative ? 3 : 1
            : entry.side === winningSide
              ? isRepresentative ? 5 : 2
              : isRepresentative ? 3 : 1;
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_balance_results(
            round_id, participant_id, side, persuasive, hard_to_rebut,
            novel_angle, concise_point, total, is_representative, stars, feedback
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          prepared.roundId,
          entry.participant_id,
          entry.side,
          entry.persuasive,
          entry.hardToRebut,
          entry.novelAngle,
          entry.concisePoint,
          entry.total,
          isRepresentative ? 1 : 0,
          stars,
          entry.feedback,
        );
        if (!soloPractice) {
          this.ctx.storage.sql.exec(
            `INSERT INTO prototype_scores(participant_id, total_stars)
             VALUES (?, ?)
             ON CONFLICT(participant_id) DO UPDATE
               SET total_stars = total_stars + excluded.total_stars`,
            entry.participant_id,
            stars,
          );
        }
      }
      const submittedParticipantIds = new Set(scored.map((entry) => entry.participant_id));
      for (const missing of prepared.choices) {
        if (submittedParticipantIds.has(missing.participant_id)) continue;
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_balance_results(
            round_id, participant_id, side, persuasive, hard_to_rebut,
            novel_angle, concise_point, total, is_representative, stars, feedback
          ) VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0, ?)`,
          prepared.roundId,
          missing.participant_id,
          missing.side,
          "변론 미제출로 이번 판은 0점이에요.",
        );
      }
      this.ctx.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                round_outcome = ?, judge_mode = ?, judge_model = ?
          WHERE singleton_id = 1`,
        Date.now(),
        outcome,
        finalJudgeMode,
        finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                               'PROTOTYPE_BAL_JUDGE_DEADLINE')
            AND scope_id = ?`,
        prepared.roundId,
      );
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  private prototypeCookJudgeStyle(criterion: PrototypeCookCriterion): PrototypeCookJudgeStyle {
    switch (criterion) {
      case "NORMAL": return "CONVENTIONAL_NORMAL";
      case "STRICT": return "ABSURD_FORCED_FAIL";
      case "LENIENT": return "ABSURD_FORCED_PASS";
    }
  }

  private finishPrototypeCookRoundWithinTransaction(input: {
    roundId: string;
    roundNumber: number;
    serverNowMs: number;
    finalJudgeMode:
      | "DETERMINISTIC_MOCK"
      | "GEMINI_3_5_FLASH_LITE"
      | "DETERMINISTIC_MOCK_FALLBACK";
    judgmentsByParticipant?: ReadonlyMap<string, PrototypeCookJudgment>;
  }): boolean {
    const game = this.prototypeGame();
    if (
      game.game_id !== "COOK" || game.state !== "JUDGING" ||
      game.round_id !== input.roundId || game.round_number !== input.roundNumber ||
      game.prompt_id === null
    ) {
      return false;
    }
    const card = PROTOTYPE_COOK_CARDS.find((candidate) => candidate.id === game.prompt_id);
    if (card === undefined) {
      throw new Error("PROTOTYPE_COOK_ROUND_INVALID");
    }
    const roster = this.ctx.storage.sql
      .exec<{
        participant_id: string;
        answer_text: string | null;
        seat_ordinal: number;
      }>(
        `SELECT rr.participant_id, a.answer_text, rr.seat_ordinal
           FROM prototype_round_roster rr
           LEFT JOIN prototype_answers a
             ON a.round_id = rr.round_id AND a.participant_id = rr.participant_id
          WHERE rr.round_id = ? ORDER BY rr.seat_ordinal`,
        input.roundId,
      )
      .toArray();
    if (roster.length < 1) throw new Error("PROTOTYPE_COOK_ROSTER_EMPTY");
    const evaluated = roster.map((entry) => {
      const forbiddenIngredientMatched = matchesPrototypeCookForbiddenIngredient({
        ingredient: entry.answer_text,
        aliases: card.forbiddenIngredient?.aliases,
      });
      const forbiddenFallback = forbiddenIngredientMatched
        ? prototypeCookFallbackJudgment({
            foodName: card.foodName,
            criterion: "STRICT",
            participantId: entry.participant_id,
            ingredient: entry.answer_text,
            forbiddenIngredientLabel: card.forbiddenIngredient?.label,
          })
        : null;
      const generatedJudgment = input.judgmentsByParticipant?.get(entry.participant_id);
      const judgment = entry.answer_text === null
        ? prototypeCookFallbackJudgment({
            foodName: card.foodName,
            criterion: selectPrototypeCookCriterion({
              roundId: input.roundId,
              participantId: entry.participant_id,
            }),
            participantId: entry.participant_id,
            ingredient: null,
          })
        : forbiddenFallback !== null
          ? generatedJudgment?.verdict === "FAIL" ? generatedJudgment : forbiddenFallback
          : generatedJudgment ?? prototypeCookFallbackJudgment({
              foodName: card.foodName,
              criterion: selectPrototypeCookCriterion({
                roundId: input.roundId,
                participantId: entry.participant_id,
              }),
              participantId: entry.participant_id,
              ingredient: entry.answer_text,
            });
      return { ...entry, judgment };
    });
    const soloPractice = roster.length === 1;
    const hasPositiveAward = !soloPractice && evaluated.some((entry) => entry.judgment.passed);
    if (hasPositiveAward) this.lockPrototypeScoringRoster(input.roundId);
    this.ctx.storage.sql.exec(
      "DELETE FROM prototype_cook_results WHERE round_id = ?",
      input.roundId,
    );
    for (const entry of evaluated) {
      const submitted = entry.answer_text !== null;
      const stars = soloPractice ? 0 : entry.judgment.stars;
      const reason = entry.judgment.reason;
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_cook_results(
          round_id, participant_id, ingredient, submitted, passed, stars, reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        input.roundId,
        entry.participant_id,
        entry.answer_text ?? "",
        submitted ? 1 : 0,
        entry.judgment.passed ? 1 : 0,
        stars,
        reason,
      );
      if (stars > 0) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_scores(participant_id, total_stars)
           VALUES (?, ?)
           ON CONFLICT(participant_id) DO UPDATE
             SET total_stars = total_stars + excluded.total_stars`,
          entry.participant_id,
          stars,
        );
      }
    }
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = 'SCORED', judge_mode = ?, judge_model = ?
        WHERE singleton_id = 1 AND state = 'JUDGING' AND round_id = ?`,
      input.serverNowMs,
      input.finalJudgeMode,
      input.finalJudgeMode === "GEMINI_3_5_FLASH_LITE" ? PROTOTYPE_GEMINI_MODEL : null,
      input.roundId,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind IN ('PROTOTYPE_ROUND_DEADLINE',
                             'PROTOTYPE_COOK_JUDGE_DEADLINE')
          AND scope_id = ?`,
      input.roundId,
    );
    return true;
  }

  private async judgePrototypeCookRound(input: {
    participantId: string;
    serverNowMs: number;
    systemAuthority?: boolean;
  }, systemAuthority: boolean): Promise<PrototypeActionResult> {
    type PreparedCook = {
      readonly roundId: string;
      readonly roundNumber: number;
      readonly judgeDeadlineMs: number;
      readonly cardId: string;
      readonly foodName: string;
      readonly requestedMode: "DETERMINISTIC_MOCK" | "GEMINI_PENDING";
      readonly answers: ReadonlyArray<{
        readonly participant_id: string;
        readonly answer_text: string;
      }>;
    };
    const prepared = this.ctx.storage.transactionSync(
      (): PrototypeActionResult | PreparedCook => {
        const actor = this.prototypeActor(input.participantId);
        if (actor === null && !systemAuthority) return { status: "NOT_VISIBLE" };
        const game = this.prototypeGame();
        if (!systemAuthority && game.host_participant_id !== input.participantId) {
          return { status: "NOT_HOST" };
        }
        if (
          game.game_id !== "COOK" || game.state !== "ANSWERING" ||
          game.round_id === null || game.prompt_id === null
        ) {
          return { status: "INVALID_STATE" };
        }
        const card = PROTOTYPE_COOK_CARDS.find((candidate) => candidate.id === game.prompt_id);
        if (card === undefined) {
          throw new Error("PROTOTYPE_COOK_ROUND_INVALID");
        }
        const answers = this.ctx.storage.sql
          .exec<{ participant_id: string; answer_text: string }>(
            `SELECT a.participant_id, a.answer_text
               FROM prototype_answers a
               JOIN prototype_round_roster rr
                 ON rr.round_id = a.round_id AND rr.participant_id = a.participant_id
              WHERE a.round_id = ? ORDER BY rr.seat_ordinal`,
            game.round_id,
          )
          .toArray();
        if (
          this.prototypeCookPendingIngredientCount(game.round_id) > 0 &&
          input.serverNowMs < (game.deadline_ms ?? 0)
        ) {
          return { status: "WAITING_FOR_ANSWERS" };
        }
        const requestedMode = this.prototypeRequestedJudgeMode();
        const judgeDeadlineMs = input.serverNowMs + PROTOTYPE_COOK_JUDGE_TIMEOUT_MS;
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game
              SET state = 'JUDGING', deadline_ms = ?, judge_mode = ?, judge_model = ?
            WHERE singleton_id = 1 AND state = 'ANSWERING' AND round_id = ?`,
          judgeDeadlineMs,
          requestedMode,
          requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
          game.round_id,
        );
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE' AND scope_id = ?`,
          game.round_id,
        );
        const room = this.readRoom();
        this.insertDueEvent({
          eventKind: "PROTOTYPE_COOK_JUDGE_DEADLINE",
          scopeType: "PROTOTYPE_ROUND",
          scopeId: game.round_id,
          generation: game.round_number,
          creationServerSeq: room?.server_seq ?? 0,
          ordinal: 0,
          dueAtMs: judgeDeadlineMs,
          canonicalPriority: PROTOTYPE_COOK_JUDGE_DEADLINE_PRIORITY,
          payload: { roundId: game.round_id },
        });
        this.bumpPrototypeVersion();
        return {
          roundId: game.round_id,
          roundNumber: game.round_number,
          judgeDeadlineMs,
          cardId: card.id,
          foodName: card.foodName,
          requestedMode,
          answers,
        };
      },
    );
    if ("status" in prepared) return prepared;

    const preparedCard = PROTOTYPE_COOK_CARDS.find((card) => card.id === prepared.cardId);
    if (preparedCard === undefined) throw new Error("PROTOTYPE_COOK_ROUND_INVALID");

    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    const fallbackJudgmentsByParticipant = new Map<string, PrototypeCookJudgment>(
      prepared.answers.map((answer) => [
        answer.participant_id,
        prototypeCookFallbackJudgment({
          foodName: prepared.foodName,
          criterion: selectPrototypeCookCriterion({
            roundId: prepared.roundId,
            participantId: answer.participant_id,
          }),
          participantId: answer.participant_id,
          ingredient: answer.answer_text,
          forbiddenIngredientLabel: matchesPrototypeCookForbiddenIngredient({
            ingredient: answer.answer_text,
            aliases: preparedCard.forbiddenIngredient?.aliases,
          }) ? preparedCard.forbiddenIngredient?.label : null,
        }),
      ] as const),
    );
    let finalJudgeMode:
      | "DETERMINISTIC_MOCK"
      | "GEMINI_3_5_FLASH_LITE"
      | "DETERMINISTIC_MOCK_FALLBACK" = "DETERMINISTIC_MOCK";
    let judgmentsByParticipant: ReadonlyMap<string, PrototypeCookJudgment> =
      fallbackJudgmentsByParticipant;
    const aiReserved = prepared.answers.length === 0 ||
      prepared.requestedMode !== "GEMINI_PENDING" ||
      await this.reservePrototypeAiCalls(prepared.roundId, 1);
    // Quota is external to the Room actor and can return after the alarm has
    // already closed this lease. Do not let that stale reservation authorize
    // the adapter's first provider request.
    const firstTransmissionActive = prepared.answers.length > 0 &&
      prepared.requestedMode === "GEMINI_PENDING" && aiReserved &&
      this.ctx.storage.transactionSync(() =>
        this.prototypeTextJudgeTransmissionStatusWithinTransaction({
          gameId: "COOK",
          roundId: prepared.roundId,
          roundNumber: prepared.roundNumber,
          judgeDeadlineMs: prepared.judgeDeadlineMs,
          serverNowMs: Date.now(),
        })
      ) === "ACTIVE";
    if (
      prepared.answers.length > 0 && prepared.requestedMode === "GEMINI_PENDING" &&
      firstTransmissionActive && this.env.GEMINI_API_KEY !== undefined &&
      this.env.PROTOTYPE_GEMINI_MODEL === PROTOTYPE_GEMINI_MODEL
    ) {
      try {
        const generated = await judgeCookWithGemini({
          apiKey: this.env.GEMINI_API_KEY,
          model: PROTOTYPE_GEMINI_MODEL,
          deadlineAtMs: prepared.judgeDeadlineMs,
          foodName: prepared.foodName,
          candidates: prepared.answers.map((answer) => {
            const forbiddenIngredientMatched = matchesPrototypeCookForbiddenIngredient({
              ingredient: answer.answer_text,
              aliases: preparedCard.forbiddenIngredient?.aliases,
            });
            return {
              participantId: answer.participant_id,
              ingredient: answer.answer_text,
              judgmentStyle: forbiddenIngredientMatched
                ? "ABSURD_FORCED_FAIL"
                : this.prototypeCookJudgeStyle(selectPrototypeCookCriterion({
                    roundId: prepared.roundId,
                    participantId: answer.participant_id,
                  })),
              forbiddenIngredient: forbiddenIngredientMatched
                ? preparedCard.forbiddenIngredient?.label
                : null,
            };
          }),
          beforeHedge: async () => {
            const statusBeforeReservation = this.ctx.storage.transactionSync(() =>
              this.prototypeTextJudgeTransmissionStatusWithinTransaction({
                gameId: "COOK",
                roundId: prepared.roundId,
                roundNumber: prepared.roundNumber,
                judgeDeadlineMs: prepared.judgeDeadlineMs,
                serverNowMs: Date.now(),
              })
            );
            if (statusBeforeReservation !== "ACTIVE") return false;
            const reserved = await this.reservePrototypeAiCalls(prepared.roundId, 1);
            if (!reserved) return false;
            const statusAfterReservation = this.ctx.storage.transactionSync(() =>
              this.prototypeTextJudgeTransmissionStatusWithinTransaction({
                gameId: "COOK",
                roundId: prepared.roundId,
                roundNumber: prepared.roundNumber,
                judgeDeadlineMs: prepared.judgeDeadlineMs,
                serverNowMs: Date.now(),
              })
            );
            return statusAfterReservation === "ACTIVE";
          },
        });
        judgmentsByParticipant = new Map(
          generated.map((entry) => [entry.participantId, {
            verdict: entry.verdict,
            passed: entry.verdict === "PASS",
            stars: entry.verdict === "PASS" ? 1 as const : 0 as const,
            reason: entry.reason,
          }] as const),
        );
        finalJudgeMode = "GEMINI_3_5_FLASH_LITE";
      } catch {
        finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
      }
    } else if (prepared.requestedMode === "GEMINI_PENDING") {
      finalJudgeMode = "DETERMINISTIC_MOCK_FALLBACK";
    }

    const result = this.ctx.storage.transactionSync((): PrototypeActionResult => {
      const current = this.prototypeGame();
      if (
        current.game_id !== "COOK" || current.state !== "JUDGING" ||
        current.round_id !== prepared.roundId || current.round_number !== prepared.roundNumber ||
        current.deadline_ms !== prepared.judgeDeadlineMs
      ) {
        return { status: "INVALID_STATE" };
      }
      const commitNowMs = Date.now();
      const withinLease = commitNowMs < prepared.judgeDeadlineMs;
      this.finishPrototypeCookRoundWithinTransaction({
        roundId: prepared.roundId,
        roundNumber: prepared.roundNumber,
        serverNowMs: commitNowMs,
        finalJudgeMode: withinLease ? finalJudgeMode : "DETERMINISTIC_MOCK_FALLBACK",
        judgmentsByParticipant: withinLease
          ? judgmentsByParticipant
          : fallbackJudgmentsByParticipant,
      });
      this.bumpPrototypeVersion();
      return { status: "OK", snapshot: this.prototypeSnapshot(input.participantId)! };
    });
    if (result.status === "OK") {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    return result;
  }

  async getDebugSnapshot(): Promise<DebugRoomSnapshot> {
    const room = this.readRoom();
    const game = this.prototypeGame();
    const participants = this.ctx.storage.sql
      .exec<{
        participant_id: string;
        candidate_id: string;
        visibility_state: string;
        seat_ordinal: number | null;
        join_order: number | null;
        membership: string | null;
        presence: string | null;
        connection_id: string | null;
      }>(
        `SELECT p.participant_id, p.candidate_id, p.visibility_state,
                p.seat_ordinal, p.join_order, p.membership, p.presence,
                a.connection_id
           FROM participants p
           LEFT JOIN session_admissions a
             ON a.participant_id = p.participant_id
          ORDER BY p.created_at_ms, p.participant_id`,
      )
      .toArray();
    const dueEvents = this.ctx.storage.sql
      .exec<{
        event_kind: string;
        due_at_ms: number;
        canonical_priority: number;
        scope_id: string;
      }>(
        `SELECT event_kind, due_at_ms, canonical_priority, scope_id
           FROM due_events
          ORDER BY due_at_ms, canonical_priority, stable_due_event_id`,
      )
      .toArray();

    return {
      room:
        room === null
          ? null
          : {
              roomId: room.room_id,
              roomCode: room.room_code,
              partyId: room.party_id,
              phase: room.phase as RoomPhase,
              roomVersion: room.room_version,
              serverSeq: room.server_seq,
              roomCreatedAtMs: room.room_created_at_ms,
              logicalCloseAtMs: room.logical_close_at_ms,
              closeReason: room.close_reason,
              nextSeatOrdinal: room.next_seat_ordinal,
              hostParticipantId: game.host_participant_id,
              roomConnectionEpoch: room.room_connection_epoch,
            },
      participants: participants.map((participant) => ({
        participantId: participant.participant_id,
        candidateId: participant.candidate_id,
        visibilityState: participant.visibility_state,
        seatOrdinal: participant.seat_ordinal,
        joinOrder: participant.join_order,
        membership: participant.membership,
        presence: participant.presence,
        connectionEpoch:
          participant.visibility_state === "VISIBLE" ? 1 : 0,
        activeConnectionId:
          participant.visibility_state === "VISIBLE"
            ? participant.connection_id
            : null,
      })),
      dueEvents: dueEvents.map((event) => ({
        eventKind: event.event_kind,
        dueAtMs: event.due_at_ms,
        canonicalPriority: event.canonical_priority,
        scopeId: event.scope_id,
      })),
    };
  }

  async alarm(): Promise<void> {
    const serverNowMs = Date.now();
    this.ctx.storage.transactionSync(() => {
      this.advanceOverdueWithinTransaction(serverNowMs, true);
    });
    await this.deletePendingPrototypePhotos();

    const game = this.prototypeGame();
    if (
      this.env.ENVIRONMENT_MODE === "development" &&
      (["ANSWERING", "CHOOSING", "CAPTURING", "DISCUSSING", "VOTING", "RUNOFF", "GUESSING"]
        .includes(game.state)) &&
      game.deadline_ms !== null &&
      game.deadline_ms <= serverNowMs
    ) {
      const systemJudgeAuthority =
        (game.game_id === "BAL" || game.game_id === "COOK" || game.game_id === "NAM" || game.game_id === "PIC") &&
          game.host_participant_id === null && game.round_id !== null
          ? this.ctx.storage.sql
              .exec<{ participant_id: string }>(
                `SELECT p.participant_id FROM participants p
                  JOIN prototype_round_roster r ON r.participant_id = p.participant_id
                 WHERE r.round_id = ? AND p.visibility_state = 'VISIBLE'
                   AND p.membership = 'ACTIVE'
                 ORDER BY r.seat_ordinal LIMIT 1`,
                game.round_id,
              )
              .toArray()[0]?.participant_id ?? null
          : null;
      const authorityParticipantId = game.host_participant_id ?? systemJudgeAuthority;
      if (authorityParticipantId !== null) {
        await this.judgePrototypeRound({
          participantId: authorityParticipantId,
          serverNowMs,
          systemAuthority: game.host_participant_id === null && systemJudgeAuthority !== null,
        });
      }
    }
    await this.rescheduleAlarm();
    if (this.env.ENVIRONMENT_MODE === "development") {
      await this.broadcastPrototypeSnapshot();
    }
  }

  async fetch(_request: Request): Promise<Response> {
    if (this.env.ENVIRONMENT_MODE !== "development") return serviceNotReady();
    const request = _request;
    const url = new URL(request.url);
    if (url.pathname !== "/__prototype/ws" || request.headers.get("Upgrade") !== "websocket") {
      return serviceNotReady();
    }
    const participantId = request.headers.get("X-Aipicial-Prototype-Participant") ?? "";
    const guard = request.headers.get("X-Aipicial-Prototype-Guard") ?? "";
    const room = this.readRoom();
    if (
      room === null ||
      !(await verifySessionReceipt(
        this.env.SESSION_RECEIPT_HMAC_KEY,
        "PROTOTYPE_WS",
        [room.room_id, participantId],
        guard,
      )) ||
      this.prototypeActor(participantId) === null
    ) {
      return new Response(null, { status: 403 });
    }
    const previousSockets = this.ctx.getWebSockets(participantId);
    const socketGeneration = this.ctx.storage.transactionSync(() => {
      const serverNowMs = Date.now();
      this.advanceOverdueWithinTransaction(serverNowMs);
      const participant = this.ctx.storage.sql
        .exec<{ prototype_socket_generation: number }>(
          `SELECT prototype_socket_generation FROM participants
            WHERE participant_id = ? AND visibility_state = 'VISIBLE'
              AND membership = 'ACTIVE'`,
          participantId,
        )
        .toArray()[0];
      if (participant === undefined) return null;
      const nextGeneration = participant.prototype_socket_generation + 1;
      this.ctx.storage.sql.exec(
        `UPDATE participants
            SET prototype_socket_generation = ?, presence = 'CONNECTED'
          WHERE participant_id = ?`,
        nextGeneration,
        participantId,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        participantId,
      );
      const game = this.prototypeGame();
      if (game.host_participant_id === null) {
        const nextHost = this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM participants
              WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
              ORDER BY join_order ASC LIMIT 1`,
          )
          .toArray()[0]?.participant_id ?? null;
        this.ctx.storage.sql.exec(
          "UPDATE prototype_game SET host_participant_id = ? WHERE singleton_id = 1",
          nextHost,
        );
      }
      this.resumePrototypeRhythmAfterReconnect(participantId, serverNowMs);
      this.bumpPrototypeVersion();
      return nextGeneration;
    });
    if (socketGeneration === null) return new Response(null, { status: 403 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const connectedAtMs = Date.now();
    server.serializeAttachment({ participantId, socketGeneration, connectedAtMs });
    this.ctx.acceptWebSocket(server, [participantId]);
    for (const previous of previousSockets) previous.close(1000, "replaced");
    this.writePrototypeConnectionMetric("WS_OPENED", {
      isReconnect: socketGeneration > 1,
      closeKind: "OPEN",
    });
    await this.rescheduleAlarm();
    await this.broadcastPrototypeSnapshot();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message === "PING") {
      socket.send("PONG");
      return;
    }
    if (typeof message !== "string" || !message.startsWith("ACT_CAPTURE_DIAG:")) return;
    const event = message.slice("ACT_CAPTURE_DIAG:".length);
    const allowedEvents = new Set([
      "SCHEDULED",
      "STARTED",
      "WAIT_HIDDEN",
      "WAIT_NO_STREAM",
      "WAIT_BUSY",
      "WAIT_NO_FRAME",
      "MISSED_DEADLINE",
      "BLOB_MISSED_DEADLINE",
      "CAPTURE_FAILED",
      "CAMERA_START_FAILED",
      "PLAY_FAILED",
    ]);
    if (!allowedEvents.has(event)) return;
    const game = this.prototypeGame();
    console.info("prototype_act_capture_client", {
      event,
      state: game.state,
      roundNumber: game.round_number,
      cardId: game.prompt_id,
    });
  }

  async webSocketClose(socket: WebSocket, code: number, reason: string): Promise<void> {
    const closedAtMs = Date.now();
    const attachment = socket.deserializeAttachment() as
      | { participantId?: string; socketGeneration?: number; connectedAtMs?: number }
      | null;
    const participantId = attachment?.participantId;
    const socketGeneration = attachment?.socketGeneration;
    let changed = false;
    if (participantId !== undefined && socketGeneration !== undefined) {
      changed = this.ctx.storage.transactionSync(() => {
        const participant = this.ctx.storage.sql
          .exec<{
            membership: string | null;
            presence: string | null;
            prototype_socket_generation: number;
          }>(
            `SELECT membership, presence, prototype_socket_generation
               FROM participants
              WHERE participant_id = ? AND visibility_state = 'VISIBLE'`,
            participantId,
          )
          .toArray()[0];
        if (
          participant === undefined ||
          participant.membership !== "ACTIVE" ||
          participant.prototype_socket_generation !== socketGeneration
        ) {
          return false;
        }
        const serverNowMs = Date.now();
        this.ctx.storage.sql.exec(
          "UPDATE participants SET presence = 'DISCONNECTED_GRACE' WHERE participant_id = ?",
          participantId,
        );
        this.pausePrototypeRhythmForDisconnect(participantId, serverNowMs);
        const game = this.prototypeGame();
        if (
          game.state !== "FINAL_RESULTS" &&
          game.host_participant_id === participantId
        ) {
          const room = this.readRoom();
          this.ctx.storage.sql.exec(
            `DELETE FROM due_events
              WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
            participantId,
          );
          this.insertDueEvent({
            eventKind: "PROTOTYPE_HOST_TRANSFER",
            scopeType: "PARTICIPANT",
            scopeId: participantId,
            generation: socketGeneration,
            creationServerSeq: room?.server_seq ?? 0,
            ordinal: 0,
            dueAtMs: serverNowMs + PROTOTYPE_HOST_RECONNECT_GRACE_MS,
            canonicalPriority: PROTOTYPE_HOST_TRANSFER_PRIORITY,
            payload: {},
          });
        }
        this.bumpPrototypeVersion();
        return true;
      });
    }
    if (changed) {
      await this.rescheduleAlarm();
      await this.broadcastPrototypeSnapshot();
    }
    const closeKind = reason === "replaced"
      ? "REPLACED"
      : reason === "heartbeat timeout"
        ? "HEARTBEAT_TIMEOUT"
        : code === 1000 ? "CLEAN" : "ABNORMAL";
    this.writePrototypeConnectionMetric("WS_CLOSED", {
      isReconnect: (socketGeneration ?? 0) > 1,
      closeCode: code,
      socketLifetimeMs: attachment?.connectedAtMs === undefined
        ? 0
        : Math.max(0, closedAtMs - attachment.connectedAtMs),
      activeConnectionClosed: changed,
      closeKind,
    });
    // 1005 means that the peer did not put a status code on the wire. It is a
    // reporting sentinel and cannot itself be sent in a close frame.
    const sendableCode = code === 1000 || (code >= 3_000 && code <= 4_999) ? code : 1000;
    socket.close(sendableCode, reason);
  }

  async webSocketError(socket: WebSocket, _error: unknown): Promise<void> {
    const attachment = socket.deserializeAttachment() as
      | { socketGeneration?: number; connectedAtMs?: number }
      | null;
    this.writePrototypeConnectionMetric("WS_ERROR", {
      isReconnect: (attachment?.socketGeneration ?? 0) > 1,
      closeCode: 1011,
      socketLifetimeMs: attachment?.connectedAtMs === undefined
        ? 0
        : Math.max(0, Date.now() - attachment.connectedAtMs),
      closeKind: "ERROR",
    });
    await this.webSocketClose(socket, 1011, "socket error");
  }

  private readRoom(): RoomRow | null {
    return (
      this.ctx.storage.sql
        .exec<RoomRow>(
          `SELECT room_id, room_code, party_id, score_epoch, room_created_at_ms,
                  room_version, server_seq, phase, next_seat_ordinal,
                  logical_close_at_ms, close_reason, room_connection_epoch
             FROM room_state WHERE singleton_id = 1`,
        )
        .toArray()[0] ?? null
    );
  }

  private prototypeActor(participantId: string): {
    participant_id: string;
    seat_ordinal: number;
  } | null {
    return (
      this.ctx.storage.sql
        .exec<{ participant_id: string; seat_ordinal: number }>(
          `SELECT participant_id, seat_ordinal FROM participants
            WHERE participant_id = ? AND visibility_state = 'VISIBLE'
              AND membership = 'ACTIVE'`,
          participantId,
        )
        .toArray()[0] ?? null
    );
  }

  /**
   * Add the current round's participants to the cumulative scoring roster.
   * This runs in the same transaction as the first positive award for a round;
   * later starts extend the roster for newly active participants.
   */
  private lockPrototypeScoringRoster(roundId: string): void {
    const room = this.readRoom();
    if (room === null) throw new Error("ROOM_NOT_INITIALIZED");
    this.ctx.storage.sql.exec(
      `INSERT OR IGNORE INTO prototype_scoring_roster(score_epoch, participant_id, seat_ordinal)
       SELECT ?, participant_id, seat_ordinal
         FROM prototype_round_roster
        WHERE round_id = ?
        ORDER BY seat_ordinal`,
      room.score_epoch,
      roundId,
    );
    const lockedCount = this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_scoring_roster
          WHERE score_epoch = ?`,
        room.score_epoch,
      )
      .toArray()[0]?.count ?? 0;
    if (lockedCount === 0) throw new Error("PROTOTYPE_SCORING_ROSTER_EMPTY");
  }

  private prototypeRosterCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM prototype_round_roster WHERE round_id = ?",
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeAnswerCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM prototype_answers WHERE round_id = ?",
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeBalanceChoiceCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM prototype_balance_choices WHERE round_id = ?",
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeBalanceAnswerCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_answers a
          JOIN prototype_balance_choices c
            ON c.round_id = a.round_id AND c.participant_id = a.participant_id
         WHERE a.round_id = ?`,
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeBalancePendingChoiceCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count
           FROM prototype_round_roster r
           LEFT JOIN prototype_balance_choices c
             ON c.round_id = r.round_id AND c.participant_id = r.participant_id
           LEFT JOIN prototype_input_terminals t
             ON t.round_id = r.round_id AND t.participant_id = r.participant_id
            AND t.input_kind = 'BAL_CHOICE'
          WHERE r.round_id = ? AND c.participant_id IS NULL AND t.participant_id IS NULL`,
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeBalancePendingArgumentCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count
           FROM prototype_round_roster r
           JOIN participants p ON p.participant_id = r.participant_id
           LEFT JOIN prototype_balance_choices c
             ON c.round_id = r.round_id AND c.participant_id = r.participant_id
           LEFT JOIN prototype_answers a
             ON a.round_id = r.round_id AND a.participant_id = r.participant_id
           LEFT JOIN prototype_input_terminals t
             ON t.round_id = r.round_id AND t.participant_id = r.participant_id
            AND t.input_kind = 'BAL_ARGUMENT'
          WHERE r.round_id = ? AND a.participant_id IS NULL AND t.participant_id IS NULL
            AND (
              c.participant_id IS NOT NULL OR
              p.visible_at_ms >= (
                SELECT started_at_ms FROM prototype_game
                 WHERE singleton_id = 1 AND round_id = r.round_id AND state = 'ANSWERING'
              )
            )`,
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeCookPendingIngredientCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count
           FROM prototype_round_roster r
           LEFT JOIN prototype_answers a
             ON a.round_id = r.round_id AND a.participant_id = r.participant_id
           LEFT JOIN prototype_input_terminals t
             ON t.round_id = r.round_id AND t.participant_id = r.participant_id
            AND t.input_kind = 'COOK_INGREDIENT'
          WHERE r.round_id = ? AND a.participant_id IS NULL AND t.participant_id IS NULL`,
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  private prototypeInputIsTerminal(
    roundId: string,
    participantId: string,
    inputKind: "BAL_CHOICE" | "BAL_ARGUMENT" | "COOK_INGREDIENT",
  ): boolean {
    return (this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_input_terminals
          WHERE round_id = ? AND participant_id = ? AND input_kind = ?`,
        roundId,
        participantId,
        inputKind,
      )
      .toArray()[0]?.count ?? 0) === 1;
  }

  private prototypeStoredActPhotoCount(roundId: string): number {
    return this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_photos p
          JOIN prototype_round_roster r
            ON r.round_id = p.round_id AND r.participant_id = p.participant_id
          JOIN participants member ON member.participant_id = p.participant_id
         WHERE p.round_id = ? AND p.state = 'STORED'
           AND member.visibility_state = 'VISIBLE'
           AND member.membership = 'ACTIVE'`,
        roundId,
      )
      .toArray()[0]?.count ?? 0;
  }

  /**
   * The last required input does not wait for provider I/O. Instead it moves
   * the already-durable round wake-up to now in the same SQLite transaction;
   * alarm() then starts the normal fenced judge path with system authority.
   */
  private armPrototypeImmediateRoundDeadline(
    roundId: string,
    roundNumber: number,
    serverNowMs: number,
  ): void {
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game SET deadline_ms = ?
        WHERE singleton_id = 1 AND round_id = ? AND round_number = ?
          AND state IN ('ANSWERING', 'CAPTURING')`,
      serverNowMs,
      roundId,
      roundNumber,
    );
    this.ctx.storage.sql.exec(
      `UPDATE due_events SET due_at_ms = ?
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'
          AND scope_id = ? AND generation = ?`,
      serverNowMs,
      roundId,
      roundNumber,
    );
  }

  private prototypeRecentCardHistory(gameId: PrototypeGameId): string[] {
    return this.ctx.storage.sql
      .exec<{ card_id: string }>(
        `SELECT card_id FROM prototype_recent_cards
          WHERE game_id = ?
          ORDER BY served_round_number DESC, card_id ASC
          LIMIT ?`,
        gameId,
        PROTOTYPE_RECENT_CARD_LIMIT,
      )
      .toArray()
      .map((row) => row.card_id);
  }

  private recordPrototypeCard(
    gameId: PrototypeGameId,
    cardId: string,
    roundNumber: number,
  ): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO prototype_recent_cards(game_id, card_id, served_round_number)
       VALUES (?, ?, ?)
       ON CONFLICT(game_id, card_id) DO UPDATE SET
         served_round_number = excluded.served_round_number`,
      gameId,
      cardId,
      roundNumber,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM prototype_recent_cards
        WHERE game_id = ?
          AND card_id NOT IN (
            SELECT card_id FROM prototype_recent_cards
             WHERE game_id = ?
             ORDER BY served_round_number DESC, card_id ASC
             LIMIT ?
          )`,
      gameId,
      gameId,
      PROTOTYPE_RECENT_CARD_LIMIT,
    );
  }

  private prototypeRhythmGame(): PrototypeRhythmRow | null {
    return this.ctx.storage.sql
      .exec<PrototypeRhythmRow>(
        `SELECT round_id, phase, turn_id, turn_number, current_participant_id,
                level, direction, bpm, turn_start_at_ms,
                expected_pattern_index, layout_json, completed_turns,
                failed_participant_id, failure_reason,
                reconnect_participant_id, reconnect_deadline_ms, paused_at_ms
           FROM prototype_rhythm_game LIMIT 1`,
      )
      .toArray()[0] ?? null;
  }

  private prototypeRhythmRoster(roundId: string): readonly string[] {
    return this.ctx.storage.sql
      .exec<{ participant_id: string }>(
        `SELECT participant_id FROM prototype_round_roster
          WHERE round_id = ? ORDER BY seat_ordinal`,
        roundId,
      )
      .toArray()
      .map((row) => row.participant_id);
  }

  private prototypeRhythmNextParticipantId(rhythm: PrototypeRhythmRow): string {
    const roster = this.prototypeRhythmRoster(rhythm.round_id);
    if (roster.length === 0) throw new Error("PROTOTYPE_RHYTHM_ROSTER_EMPTY");
    const currentIndex = roster.indexOf(rhythm.current_participant_id);
    if (currentIndex < 0) throw new Error("PROTOTYPE_RHYTHM_CURRENT_NOT_IN_ROSTER");
    return roster[(currentIndex + 1) % roster.length]!;
  }

  private prototypeRhythmDeadlineMs(
    turnStartAtMs: number,
    bpm: number,
    pattern: readonly (RhythmFruit | null)[],
    beatIndex: number,
  ): number {
    const duration = 60_000 / bpm;
    const lateWindow = pattern[beatIndex + 1] === null
      ? Math.max(
        RHYTHM_CLIENT_CONFIG.judgmentWindowMs,
        duration / 2 + RHYTHM_CLIENT_CONFIG.restBoundaryGraceMs,
      )
      : RHYTHM_CLIENT_CONFIG.judgmentWindowMs;
    return Math.round(
      turnStartAtMs + beatIndex * duration + lateWindow +
        PROTOTYPE_RHYTHM_INPUT_TRANSIT_GRACE_MS,
    );
  }

  private schedulePrototypeRhythmBeatDeadline(
    rhythm: PrototypeRhythmRow,
    expectedPatternIndex: number,
  ): number {
    const deadlineMs = this.prototypeRhythmDeadlineMs(
      rhythm.turn_start_at_ms,
      rhythm.bpm,
      rhythmPattern(rhythm.level),
      expectedPatternIndex,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_RHYTHM_BEAT_DEADLINE",
      scopeType: "PROTOTYPE_RHYTHM_TURN",
      scopeId: rhythm.turn_id,
      generation: rhythm.turn_number,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: expectedPatternIndex,
      dueAtMs: deadlineMs,
      canonicalPriority: PROTOTYPE_RHYTHM_DEADLINE_PRIORITY,
      payload: { roundId: rhythm.round_id, expectedPatternIndex },
    });
    this.ctx.storage.sql.exec(
      "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
      deadlineMs,
    );
    return deadlineMs;
  }

  private advancePrototypeRhythmTurn(
    rhythm: PrototypeRhythmRow,
    _serverNowMs: number,
  ): void {
    const nextDifficulty = advanceRhythmDifficulty({
      level: rhythm.level,
      direction: rhythm.direction,
      bpm: rhythm.bpm,
    });
    const nextPattern = rhythmPattern(nextDifficulty.level);
    const nextExpected = prototypeRhythmNextRequiredIndex(nextPattern, -1);
    if (nextExpected === null) throw new Error("PROTOTYPE_RHYTHM_PATTERN_EMPTY");
    const currentBeatDurationMs = 60_000 / rhythm.bpm;
    const nextTurnStartAtMs = Math.round(
      rhythm.turn_start_at_ms +
        rhythmPattern(rhythm.level).length * currentBeatDurationMs +
        rhythmTransitionLeadInBeats(nextDifficulty.level) * currentBeatDurationMs,
    );
    const nextTurnId = crypto.randomUUID();
    const nextTurnNumber = rhythm.turn_number + 1;
    const nextParticipantId = this.prototypeRhythmNextParticipantId(rhythm);
    this.ctx.storage.sql.exec(
      `UPDATE prototype_rhythm_game
          SET turn_id = ?, turn_number = ?, current_participant_id = ?,
              level = ?, direction = ?, bpm = ?, turn_start_at_ms = ?,
              expected_pattern_index = ?, completed_turns = completed_turns + 1
        WHERE round_id = ?`,
      nextTurnId,
      nextTurnNumber,
      nextParticipantId,
      nextDifficulty.level,
      nextDifficulty.direction,
      nextDifficulty.bpm,
      nextTurnStartAtMs,
      nextExpected,
      rhythm.round_id,
    );
    const nextRhythm = this.prototypeRhythmGame();
    if (nextRhythm === null) throw new Error("PROTOTYPE_RHYTHM_STATE_MISSING");
    this.schedulePrototypeRhythmBeatDeadline(nextRhythm, nextExpected);
  }

  private finishPrototypeRhythmFailure(
    rhythm: PrototypeRhythmRow,
    participantId: string,
    reason: PrototypeRhythmFailureReason,
    serverNowMs: number,
  ): void {
    this.ctx.storage.sql.exec(
      `UPDATE prototype_rhythm_game
          SET phase = 'RESULT', failed_participant_id = ?, failure_reason = ?,
              expected_pattern_index = NULL, reconnect_participant_id = NULL,
              reconnect_deadline_ms = NULL, paused_at_ms = NULL
        WHERE round_id = ? AND phase != 'RESULT'`,
      participantId,
      reason,
      rhythm.round_id,
    );
    this.ctx.storage.sql.exec(
      `INSERT INTO prototype_scores(participant_id, total_stars)
       VALUES (?, -1)
       ON CONFLICT(participant_id) DO UPDATE
         SET total_stars = total_stars - 1`,
      participantId,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = 'RHY_FAILED'
        WHERE singleton_id = 1`,
      serverNowMs,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind IN ('PROTOTYPE_RHYTHM_BEAT_DEADLINE',
                             'PROTOTYPE_RHYTHM_RECONNECT')`,
    );
    this.bumpPrototypeVersion();
  }

  private voidPrototypeRhythmForDisconnect(
    rhythm: PrototypeRhythmRow,
    serverNowMs: number,
  ): void {
    this.ctx.storage.sql.exec(
      `UPDATE prototype_rhythm_game
          SET phase = 'RESULT', failed_participant_id = reconnect_participant_id,
              failure_reason = 'DISCONNECTED', expected_pattern_index = NULL,
              reconnect_deadline_ms = NULL, paused_at_ms = NULL
        WHERE round_id = ? AND phase != 'RESULT'`,
      rhythm.round_id,
    );
    this.ctx.storage.sql.exec(
      `UPDATE prototype_game
          SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
              round_outcome = 'RHY_VOID_DISCONNECT'
        WHERE singleton_id = 1`,
      serverNowMs,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind IN ('PROTOTYPE_RHYTHM_BEAT_DEADLINE',
                             'PROTOTYPE_RHYTHM_RECONNECT')`,
    );
    this.bumpPrototypeVersion();
  }

  private pausePrototypeRhythmForDisconnect(
    participantId: string,
    serverNowMs: number,
  ): boolean {
    const game = this.prototypeGame();
    const rhythm = this.prototypeRhythmGame();
    if (
      game.game_id !== "RHY" || game.state !== "PLAYING" || rhythm === null ||
      rhythm.phase !== "PLAYING" ||
      !this.prototypeRhythmRoster(rhythm.round_id).includes(participantId)
    ) {
      return false;
    }
    const reconnectDeadlineMs = serverNowMs + PROTOTYPE_RHYTHM_RECONNECT_GRACE_MS;
    this.ctx.storage.sql.exec(
      `UPDATE prototype_rhythm_game
          SET phase = 'PAUSED', reconnect_participant_id = ?,
              reconnect_deadline_ms = ?, paused_at_ms = ?
        WHERE round_id = ?`,
      participantId,
      reconnectDeadlineMs,
      serverNowMs,
      rhythm.round_id,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_RHYTHM_BEAT_DEADLINE'`,
    );
    const room = this.readRoom();
    this.insertDueEvent({
      eventKind: "PROTOTYPE_RHYTHM_RECONNECT",
      scopeType: "PARTICIPANT",
      scopeId: participantId,
      generation: rhythm.turn_number,
      creationServerSeq: room?.server_seq ?? 0,
      ordinal: 0,
      dueAtMs: reconnectDeadlineMs,
      canonicalPriority: PROTOTYPE_RHYTHM_RECONNECT_PRIORITY,
      payload: { roundId: rhythm.round_id, turnId: rhythm.turn_id },
    });
    this.ctx.storage.sql.exec(
      "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
      reconnectDeadlineMs,
    );
    this.bumpPrototypeVersion();
    return true;
  }

  private resumePrototypeRhythmAfterReconnect(
    participantId: string,
    serverNowMs: number,
  ): boolean {
    const rhythm = this.prototypeRhythmGame();
    if (
      rhythm === null || rhythm.phase !== "PAUSED" ||
      rhythm.reconnect_participant_id !== participantId ||
      rhythm.reconnect_deadline_ms === null || rhythm.paused_at_ms === null ||
      serverNowMs >= rhythm.reconnect_deadline_ms ||
      rhythm.expected_pattern_index === null
    ) {
      return false;
    }
    const shiftedTurnStartAtMs = rhythm.turn_start_at_ms + (serverNowMs - rhythm.paused_at_ms);
    this.ctx.storage.sql.exec(
      `UPDATE prototype_rhythm_game
          SET phase = 'PLAYING', turn_start_at_ms = ?,
              reconnect_participant_id = NULL, reconnect_deadline_ms = NULL,
              paused_at_ms = NULL
        WHERE round_id = ?`,
      shiftedTurnStartAtMs,
      rhythm.round_id,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM due_events
        WHERE event_kind = 'PROTOTYPE_RHYTHM_RECONNECT' AND scope_id = ?`,
      participantId,
    );
    const resumed = this.prototypeRhythmGame();
    if (resumed === null) throw new Error("PROTOTYPE_RHYTHM_STATE_MISSING");
    this.schedulePrototypeRhythmBeatDeadline(resumed, rhythm.expected_pattern_index);
    this.bumpPrototypeVersion();
    return true;
  }

  private prototypeGame(): {
    state: string;
    round_number: number;
    round_id: string | null;
    game_id: PrototypeGameId | null;
    prompt_id: string | null;
    prompt_text: string | null;
    started_at_ms: number | null;
    judged_at_ms: number | null;
    option_a: string | null;
    option_b: string | null;
    round_outcome: PrototypeRoundOutcome | null;
    deadline_ms: number | null;
    judge_mode: PrototypeSnapshot["judgeMode"];
    judge_model: string | null;
    host_participant_id: string | null;
    photo_reveal_deadline_ms: number | null;
    card_skip_used: number;
    metrics_result_emitted: number;
  } {
    const row = this.ctx.storage.sql
      .exec<{
        state: string;
        round_number: number;
        round_id: string | null;
        game_id: PrototypeGameId | null;
        prompt_id: string | null;
        prompt_text: string | null;
        started_at_ms: number | null;
        judged_at_ms: number | null;
        option_a: string | null;
        option_b: string | null;
        round_outcome: PrototypeRoundOutcome | null;
        deadline_ms: number | null;
        judge_mode: PrototypeSnapshot["judgeMode"];
        judge_model: string | null;
        host_participant_id: string | null;
        photo_reveal_deadline_ms: number | null;
        card_skip_used: number;
        metrics_result_emitted: number;
      }>(
        `SELECT state, round_number, round_id, game_id, prompt_id, prompt_text,
                started_at_ms, judged_at_ms,
                option_a, option_b, round_outcome, deadline_ms,
                judge_mode, judge_model, host_participant_id,
                photo_reveal_deadline_ms, card_skip_used, metrics_result_emitted
           FROM prototype_game WHERE singleton_id = 1`,
      )
      .toArray()[0];
    if (row === undefined) throw new Error("PROTOTYPE_GAME_STATE_MISSING");
    return row;
  }

  private prototypeSequentialRevealPending(
    participantId: string,
    serverNowMs = Date.now(),
  ): boolean {
    return this.prototypeSnapshot(participantId, serverNowMs)?.resultRevealComplete === false;
  }

  private prototypeSnapshot(
    participantId: string,
    serverNowMs = Date.now(),
  ): PrototypeSnapshot | null {
    const room = this.readRoom();
    if (room === null || this.prototypeActor(participantId) === null) return null;
    const game = this.prototypeGame();
    const currentRoundRosterIds = game.state === "LOBBY" || game.round_id === null
      ? null
      : new Set(this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM prototype_round_roster
              WHERE round_id = ? ORDER BY seat_ordinal`,
            game.round_id,
          )
          .toArray()
          .map((row) => row.participant_id));
    const currentInputKind = game.game_id === "BAL" && game.state === "CHOOSING"
      ? "BAL_CHOICE"
      : game.game_id === "BAL" && game.state === "ANSWERING"
        ? "BAL_ARGUMENT"
        : game.game_id === "COOK" && game.state === "ANSWERING"
          ? "COOK_INGREDIENT"
          : null;
    const terminalCurrentInputIds = game.round_id === null || currentInputKind === null
      ? new Set<string>()
      : new Set(this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM prototype_input_terminals
              WHERE round_id = ? AND input_kind = ?`,
            game.round_id,
            currentInputKind,
          )
          .toArray()
          .map((row) => row.participant_id));
    const balanceAnsweringInputEligible =
      game.game_id !== "BAL" || game.state !== "ANSWERING" || game.round_id === null
        ? true
        : (this.ctx.storage.sql
            .exec<{ count: number }>(
              `SELECT COUNT(*) AS count
                 FROM prototype_round_roster r
                 JOIN participants p ON p.participant_id = r.participant_id
                 LEFT JOIN prototype_balance_choices c
                   ON c.round_id = r.round_id AND c.participant_id = r.participant_id
                WHERE r.round_id = ? AND r.participant_id = ?
                  AND (c.participant_id IS NOT NULL OR p.visible_at_ms >= ?)`,
              game.round_id,
              participantId,
              game.started_at_ms ?? Number.MAX_SAFE_INTEGER,
            )
            .toArray()[0]?.count ?? 0) === 1;
    const meRoundEligible = currentRoundRosterIds === null || (
      currentRoundRosterIds.has(participantId) &&
      !terminalCurrentInputIds.has(participantId) &&
      balanceAnsweringInputEligible
    );
    const canSkipCard = game.host_participant_id === participantId &&
      game.card_skip_used === 0 && game.deadline_ms !== null &&
      Date.now() < game.deadline_ms && (
        game.game_id === "ACT" && game.state === "PREPARING" &&
          this.ctx.storage.sql
            .exec<{ count: number }>(
              "SELECT COUNT(*) AS count FROM prototype_photos WHERE round_id = ?",
              game.round_id,
            )
            .toArray()[0]?.count === 0 ||
        game.game_id === "BAL" && game.state === "CHOOSING" &&
          this.prototypeBalanceChoiceCount(game.round_id ?? "") === 0
      );
    const participants = this.ctx.storage.sql
      .exec<{
        participant_id: string;
        display_name: string | null;
        seat_ordinal: number;
        total_stars: number | null;
        answer_submitted: number;
        choice_submitted: number;
        photo_submitted: number;
        photo_consent_valid: number;
        ready: number;
        membership: string;
        presence: string;
      }>(
        `SELECT p.participant_id,
                a.prototype_display_name AS display_name,
                p.seat_ordinal, s.total_stars, p.membership, p.presence, p.ready,
                p.photo_consent_valid,
                CASE WHEN pa.participant_id IS NULL THEN 0 ELSE 1 END AS answer_submitted,
                CASE WHEN pc.participant_id IS NULL THEN 0 ELSE 1 END AS choice_submitted,
                CASE WHEN pp.participant_id IS NULL THEN 0 ELSE 1 END AS photo_submitted
           FROM participants p
           JOIN session_admissions a ON a.participant_id = p.participant_id
           LEFT JOIN prototype_scores s ON s.participant_id = p.participant_id
           LEFT JOIN prototype_answers pa
             ON pa.participant_id = p.participant_id AND pa.round_id = ?
           LEFT JOIN prototype_balance_choices pc
             ON pc.participant_id = p.participant_id AND pc.round_id = ?
           LEFT JOIN prototype_photos pp
             ON pp.participant_id = p.participant_id AND pp.round_id = ?
            AND pp.state = 'STORED'
          WHERE p.visibility_state = 'VISIBLE' AND p.membership != 'LEFT'
          ORDER BY p.seat_ordinal`,
        game.round_id,
        game.round_id,
        game.round_id,
      )
      .toArray();
    const scoringRosterIds = new Set(
      this.ctx.storage.sql
        .exec<{ participant_id: string }>(
          `SELECT participant_id FROM prototype_scoring_roster
            WHERE score_epoch = ? ORDER BY seat_ordinal`,
          room.score_epoch,
        )
        .toArray()
        .map((row) => row.participant_id),
    );
    const standings: PrototypeStandingView[] = game.state === "FINAL_RESULTS"
      ? this.ctx.storage.sql
          .exec<{
            participant_id: string;
            display_name: string;
            seat_ordinal: number;
            total_stars: number;
            competition_rank: number;
            left: number;
          }>(
            `SELECT participant_id, display_name, seat_ordinal,
                    total_stars, competition_rank, left
               FROM prototype_final_standings
              WHERE left = 0
              ORDER BY competition_rank ASC, seat_ordinal ASC`,
          )
          .toArray()
          .map((row) => ({
            participantId: row.participant_id,
            displayName: row.display_name,
            seatOrdinal: row.seat_ordinal,
            totalStars: row.total_stars,
            competitionRank: row.competition_rank,
            left: row.left === 1,
          }))
      : scoringRosterIds.size === 0
        ? []
        : (() => {
          const sorted = participants
            .filter((participant) => scoringRosterIds.has(participant.participant_id))
            .sort(
            (left, right) =>
              (right.total_stars ?? 0) - (left.total_stars ?? 0) ||
              left.seat_ordinal - right.seat_ordinal,
          );
          let previousTotal: number | null = null;
          let previousRank = 0;
          return sorted.map((row, index) => {
            const totalStars = row.total_stars ?? 0;
            const competitionRank = totalStars === previousTotal ? previousRank : index + 1;
            previousTotal = totalStars;
            previousRank = competitionRank;
            return {
              participantId: row.participant_id,
              displayName: row.display_name ?? `참가자 ${row.seat_ordinal}`,
              seatOrdinal: row.seat_ordinal,
              totalStars,
              competitionRank,
              left: row.membership === "LEFT",
            };
          });
        })();
    let results: PrototypeResultView[] = [];
    if (game.state === "RESULTS" && (game.game_id === "SAL" || game.game_id === "NAM" || game.game_id === "PIC")) {
      results = this.ctx.storage.sql
          .exec<{
            participant_id: string;
            display_name: string;
            answer_text: string;
            goal_flip: number;
            wit: number;
            surprise_fit: number;
            concise: number;
            total: number;
            competition_rank: number;
            stars: number;
            feedback: string;
          }>(
            `SELECT r.participant_id,
                    COALESCE(sa.prototype_display_name, '참가자') AS display_name,
                    a.answer_text, r.goal_flip, r.wit, r.surprise_fit,
                    r.concise, r.total, r.competition_rank, r.stars, r.feedback
               FROM prototype_results r
               JOIN prototype_answers a
                 ON a.round_id = r.round_id AND a.participant_id = r.participant_id
               JOIN session_admissions sa ON sa.participant_id = r.participant_id
              WHERE r.round_id = ?
              ORDER BY r.competition_rank, r.participant_id`,
            game.round_id,
          )
          .toArray()
          .map((row) => ({
            gameId: game.game_id as "SAL" | "NAM" | "PIC",
            participantId: row.participant_id,
            displayName: row.display_name,
            // Preserve the display contract of rounds started before full-name input.
            answer: game.game_id === "NAM" && game.prompt_text?.includes("성을 빼고 이름만")
              ? (PROTOTYPE_NAM_CARDS.find((card) => card.id === game.prompt_id)?.surname ?? "") + row.answer_text
              : row.answer_text,
            goalFlip: row.goal_flip,
            wit: row.wit,
            surpriseFit: row.surprise_fit,
            concise: row.concise,
            total: row.total,
            competitionRank: row.competition_rank,
            stars: row.stars,
            feedback: row.feedback,
          }));
    } else if (game.state === "RESULTS" && game.game_id === "ACT") {
      results = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          display_name: string;
          topic_clear: number;
          expression: number;
          creative_fun: number;
          total: number;
          competition_rank: number | null;
          stars: number;
          feedback: string;
          submitted: number;
          result_reason: "SCORED" | "SAFETY_EXCLUDED" | "JUDGE_FAILED" | "MISSING";
          excluded: number;
          photo_state: string | null;
          seat_ordinal: number;
        }>(
          `SELECT r.participant_id,
                  COALESCE(sa.prototype_display_name, '참가자') AS display_name,
                  r.topic_clear, r.expression, r.creative_fun, r.total,
                  r.competition_rank, r.stars, r.feedback, r.submitted,
                  r.result_reason, r.excluded,
                  p.state AS photo_state, rr.seat_ordinal
             FROM prototype_act_results r
             JOIN prototype_round_roster rr
               ON rr.round_id = r.round_id AND rr.participant_id = r.participant_id
             JOIN session_admissions sa ON sa.participant_id = r.participant_id
             LEFT JOIN prototype_photos p
               ON p.round_id = r.round_id AND p.participant_id = r.participant_id
            WHERE r.round_id = ?
            ORDER BY CASE WHEN r.submitted = 0 THEN 1 ELSE 0 END ASC,
                     r.excluded ASC, r.competition_rank ASC, rr.seat_ordinal ASC`,
          game.round_id,
        )
        .toArray()
        .map((row) => ({
          gameId: "ACT" as const,
          participantId: row.participant_id,
          displayName: row.display_name,
          topicClear: row.topic_clear,
          expression: row.expression,
          creativeFun: row.creative_fun,
          total: row.total,
          competitionRank: row.competition_rank,
          stars: row.stars,
          feedback: row.feedback,
          submitted: row.result_reason !== "MISSING",
          resultReason: row.result_reason,
          excluded:
            row.result_reason === "SAFETY_EXCLUDED" || row.result_reason === "JUDGE_FAILED",
          photoAvailable:
            meRoundEligible &&
            row.result_reason === "SCORED" &&
            row.photo_state === "STORED" &&
            game.photo_reveal_deadline_ms !== null &&
            Date.now() < game.photo_reveal_deadline_ms,
        }));
    } else if (game.state === "RESULTS" && game.game_id === "LIAR") {
      results = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          display_name: string;
          stars: number;
          effective_vote_target_id: string | null;
          vote_missing: number;
          roles_revealed: number;
          liar_participant_id: string;
          majority_job: string;
          minority_job: string;
          photo_state: string | null;
          seat_ordinal: number;
        }>(
          `SELECT r.participant_id,
                  COALESCE(sa.prototype_display_name, '참가자') AS display_name,
                  r.stars, r.effective_vote_target_id, r.vote_missing,
                  r.roles_revealed, lr.liar_participant_id,
                  lr.majority_job, lr.minority_job,
                  p.state AS photo_state, rr.seat_ordinal
             FROM prototype_liar_results r
             JOIN prototype_liar_roles lr ON lr.round_id = r.round_id
             JOIN prototype_round_roster rr
               ON rr.round_id = r.round_id AND rr.participant_id = r.participant_id
             JOIN session_admissions sa ON sa.participant_id = r.participant_id
             LEFT JOIN prototype_photos p
               ON p.round_id = r.round_id AND p.participant_id = r.participant_id
            WHERE r.round_id = ?
            ORDER BY r.stars DESC, rr.seat_ordinal ASC`,
          game.round_id,
        )
        .toArray()
        .map((row) => {
          const revealed = row.roles_revealed === 1;
          const isLiar = revealed ? row.participant_id === row.liar_participant_id : null;
          return {
            gameId: "LIAR" as const,
            participantId: row.participant_id,
            displayName: row.display_name,
            stars: row.stars,
            isLiar,
            assignedJob: revealed
              ? isLiar
                ? row.minority_job
                : row.majority_job
              : null,
            effectiveVoteTargetId: row.effective_vote_target_id,
            voteMissing: row.vote_missing === 1,
            photoAvailable:
              revealed &&
              row.photo_state === "STORED" &&
              game.photo_reveal_deadline_ms !== null &&
              Date.now() < game.photo_reveal_deadline_ms,
          };
        });
    } else if (game.state === "RESULTS" && game.game_id === "BAL") {
      results = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          display_name: string;
          side: PrototypeBalanceSide | null;
          answer_text: string | null;
          persuasive: number | null;
          hard_to_rebut: number | null;
          novel_angle: number | null;
          concise_point: number | null;
          total: number | null;
          is_representative: number | null;
          stars: number | null;
          feedback: string | null;
          seat_ordinal: number;
        }>(
          `SELECT rr.participant_id,
                  COALESCE(sa.prototype_display_name, '참가자') AS display_name,
                  c.side, a.answer_text, r.persuasive, r.hard_to_rebut,
                  r.novel_angle, r.concise_point, r.total,
                  r.is_representative, r.stars, r.feedback, rr.seat_ordinal
             FROM prototype_round_roster rr
             JOIN session_admissions sa ON sa.participant_id = rr.participant_id
             LEFT JOIN prototype_balance_choices c
               ON c.round_id = rr.round_id AND c.participant_id = rr.participant_id
             LEFT JOIN prototype_balance_results r
               ON r.round_id = rr.round_id AND r.participant_id = rr.participant_id
             LEFT JOIN prototype_answers a
               ON a.round_id = rr.round_id AND a.participant_id = rr.participant_id
            WHERE rr.round_id = ?
            ORDER BY c.side, r.is_representative DESC, r.total DESC, rr.seat_ordinal`,
          game.round_id,
        )
        .toArray()
        .map((row) => ({
          gameId: "BAL" as const,
          participantId: row.participant_id,
          displayName: row.display_name,
          side: row.side,
          choiceSubmitted: row.side !== null,
          argument: row.answer_text ?? "",
          submitted: row.answer_text !== null,
          persuasive: row.persuasive ?? 0,
          hardToRebut: row.hard_to_rebut ?? 0,
          novelAngle: row.novel_angle ?? 0,
          concisePoint: row.concise_point ?? 0,
          total: row.total ?? 0,
          competitionRank: null,
          isRepresentative: row.is_representative === 1,
          stars: row.stars ?? 0,
          feedback: row.side === null
            ? "선택 미제출로 이번 판은 0점이에요."
            : row.feedback ?? "변론 미제출로 이번 판은 0점이에요.",
        }));
      const winningSide = game.round_outcome === "BAL_A_WINS"
        ? "A"
        : game.round_outcome === "BAL_B_WINS" ? "B" : null;
      results.sort((left, right) => {
        if (left.gameId !== "BAL" || right.gameId !== "BAL") return 0;
        const winningDifference = Number(right.side === winningSide) -
          Number(left.side === winningSide);
        if (winningSide !== null && winningDifference !== 0) return winningDifference;
        const representativeDifference = Number(right.isRepresentative) -
          Number(left.isRepresentative);
        if (representativeDifference !== 0) return representativeDifference;
        return right.total - left.total;
      });
      if (game.round_outcome === "BAL_UNANIMOUS") {
        let submittedIndex = 0;
        let previousTotal: number | null = null;
        let previousRank = 0;
        results = results.map((result) => {
          if (result.gameId !== "BAL" || !result.choiceSubmitted || !result.submitted) {
            return result;
          }
          submittedIndex += 1;
          const competitionRank = result.total === previousTotal
            ? previousRank
            : submittedIndex;
          previousTotal = result.total;
          previousRank = competitionRank;
          return { ...result, competitionRank };
        });
      }
    } else if (game.state === "RESULTS" && game.game_id === "COOK") {
      const cookCard = game.prompt_id === null
        ? undefined
        : PROTOTYPE_COOK_CARDS.find((card) => card.id === game.prompt_id);
      results = this.ctx.storage.sql
        .exec<{
          participant_id: string;
          display_name: string;
          ingredient: string;
          submitted: number;
          passed: number;
          stars: number;
          reason: string;
          seat_ordinal: number;
        }>(
          `SELECT r.participant_id,
                  COALESCE(sa.prototype_display_name, '참가자') AS display_name,
                  r.ingredient, r.submitted, r.passed, r.stars, r.reason,
                  rr.seat_ordinal
             FROM prototype_cook_results r
             JOIN prototype_round_roster rr
               ON rr.round_id = r.round_id AND rr.participant_id = r.participant_id
             JOIN session_admissions sa ON sa.participant_id = r.participant_id
            WHERE r.round_id = ?
            ORDER BY r.passed ASC, rr.seat_ordinal ASC`,
          game.round_id,
        )
        .toArray()
        .map((row) => ({
          gameId: "COOK" as const,
          participantId: row.participant_id,
          displayName: row.display_name,
          ingredient: row.ingredient,
          submitted: row.submitted === 1,
          passed: row.passed === 1,
          forbiddenIngredientRejected: row.submitted === 1 &&
            matchesPrototypeCookForbiddenIngredient({
              ingredient: row.ingredient,
              aliases: cookCard?.forbiddenIngredient?.aliases,
            }),
          stars: row.stars,
          reason: row.reason,
        }));
    }
    const balanceRosterCount = game.game_id === "BAL" && game.round_id !== null
      ? this.prototypeRosterCount(game.round_id)
      : 0;
    const balanceChoiceCount = game.game_id === "BAL" && game.round_id !== null
      ? this.prototypeBalanceChoiceCount(game.round_id)
      : 0;
    const balanceAverageRows = game.state === "RESULTS" && game.game_id === "BAL" &&
        game.round_id !== null &&
        (game.round_outcome === "BAL_A_WINS" || game.round_outcome === "BAL_B_WINS" ||
          game.round_outcome === "BAL_TIE")
      ? this.ctx.storage.sql
          .exec<{ side: PrototypeBalanceSide; total_sum: number; result_count: number }>(
            `SELECT side, SUM(total) AS total_sum, COUNT(*) AS result_count
               FROM prototype_balance_results
              WHERE round_id = ? GROUP BY side ORDER BY side`,
            game.round_id,
          )
          .toArray()
      : [];
    const balanceAverage = (side: PrototypeBalanceSide): number | null => {
      const row = balanceAverageRows.find((candidate) => candidate.side === side);
      return row === undefined || row.result_count < 1
        ? null
        : Math.round((row.total_sum * 100) / row.result_count) / 100;
    };
    const myChoice = game.game_id === "BAL" && game.round_id !== null
      ? this.ctx.storage.sql
          .exec<{ side: PrototypeBalanceSide }>(
            `SELECT side FROM prototype_balance_choices
              WHERE round_id = ? AND participant_id = ?`,
            game.round_id,
            participantId,
          )
          .toArray()[0]?.side ?? null
      : null;
    const liarRole = game.game_id === "LIAR" && game.round_id !== null
      ? this.ctx.storage.sql
          .exec<{
            liar_participant_id: string;
            majority_job: string;
            minority_job: string;
          }>("SELECT * FROM prototype_liar_roles WHERE round_id = ?", game.round_id)
          .toArray()[0] ?? null
      : null;
    const liarVotePhase: 1 | 2 = game.state === "RUNOFF" ? 2 : 1;
    const liarVotes = game.game_id === "LIAR" && game.round_id !== null
      ? this.ctx.storage.sql
          .exec<{ voter_participant_id: string; target_participant_id: string }>(
            `SELECT voter_participant_id, target_participant_id
               FROM prototype_liar_votes
              WHERE round_id = ? AND vote_phase = ?`,
            game.round_id,
            liarVotePhase,
          )
          .toArray()
      : [];
    const storedLiarGuess = game.game_id === "LIAR" && game.round_id !== null
      ? this.ctx.storage.sql
          .exec<{ guess_text: string }>(
            "SELECT guess_text FROM prototype_liar_guess WHERE round_id = ?",
            game.round_id,
          )
          .toArray()[0]?.guess_text ?? null
      : null;
    const liarRolesRevealed = game.game_id === "LIAR" && game.round_id !== null
      ? (this.ctx.storage.sql
          .exec<{ revealed: number }>(
            `SELECT COALESCE(MAX(roles_revealed), 0) AS revealed
               FROM prototype_liar_results WHERE round_id = ?`,
            game.round_id,
          )
          .toArray()[0]?.revealed ?? 0) === 1
      : false;
    const liarRosterIds = game.game_id === "LIAR" && game.round_id !== null
      ? this.ctx.storage.sql
          .exec<{ participant_id: string }>(
            `SELECT participant_id FROM prototype_round_roster
              WHERE round_id = ? ORDER BY seat_ordinal`,
            game.round_id,
          )
          .toArray()
          .map((row) => row.participant_id)
      : [];
    const liarVoteCandidateIds = game.game_id === "LIAR" && game.round_id !== null
      ? game.state === "RUNOFF"
        ? this.prototypeLiarTopTargets(game.round_id, 1)
        : liarRosterIds
      : [];
    const liarAccusedParticipantId = game.game_id === "LIAR" && game.round_id !== null &&
        (game.state === "GUESSING" || game.state === "RESULTS")
      ? (() => {
          if (liarRosterIds.length === 1 && game.state === "GUESSING") {
            return liarRole?.liar_participant_id ?? null;
          }
          const phase2Count = this.ctx.storage.sql
            .exec<{ count: number }>(
              "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = 2",
              game.round_id,
            )
            .toArray()[0]?.count ?? 0;
          const top = this.prototypeLiarTopTargets(game.round_id!, phase2Count > 0 ? 2 : 1);
          return top.length === 1 ? top[0]! : null;
        })()
      : null;
    const requiredSubmissionCount = game.round_id === null
      ? 0
      : game.state === "CHOOSING"
        ? balanceChoiceCount + this.prototypeBalancePendingChoiceCount(game.round_id)
        : game.state === "VOTING"
          ? this.prototypeRosterCount(game.round_id)
          : game.state === "RUNOFF"
            ? this.ctx.storage.sql
                .exec<{ count: number }>(
                  "SELECT COUNT(*) AS count FROM prototype_liar_votes WHERE round_id = ? AND vote_phase = 1",
                  game.round_id,
                )
                .toArray()[0]?.count ?? 0
            : game.state === "GUESSING"
              ? 1
        : game.game_id === "BAL" && game.state === "ANSWERING"
          ? this.prototypeBalanceAnswerCount(game.round_id) +
            this.prototypeBalancePendingArgumentCount(game.round_id)
          : game.game_id === "BAL"
            ? balanceChoiceCount
          : game.game_id === "COOK" && game.state === "ANSWERING"
            ? this.prototypeAnswerCount(game.round_id) +
              this.prototypeCookPendingIngredientCount(game.round_id)
            : this.prototypeRosterCount(game.round_id);
    const minimumValidAnswers = game.game_id !== "BAL"
      ? PROTOTYPE_MIN_VALID_ANSWERS
      : game.state === "CHOOSING"
        ? Math.min(PROTOTYPE_BAL_MIN_VALID_CHOICES, requiredSubmissionCount)
        : game.state === "ANSWERING" || game.state === "JUDGING" || game.state === "RESULTS"
          ? PROTOTYPE_MIN_VALID_ANSWERS
          : PROTOTYPE_MIN_VALID_ANSWERS;
    const rhythmRow = game.game_id === "RHY" ? this.prototypeRhythmGame() : null;
    const rhythm: PrototypeRhythmView | null = rhythmRow === null
      ? null
      : (() => {
          const layout = JSON.parse(rhythmRow.layout_json) as RhythmFruit[];
          const acceptedBeatIndices = this.ctx.storage.sql
            .exec<{ beat_index: number }>(
              `SELECT beat_index FROM prototype_rhythm_inputs
                WHERE turn_id = ? AND outcome = 'HIT' AND beat_index IS NOT NULL
                ORDER BY beat_index`,
              rhythmRow.turn_id,
            )
            .toArray()
            .map((row) => row.beat_index);
          const maximumSequenceNo = this.ctx.storage.sql
            .exec<{ maximum: number | null }>(
              `SELECT MAX(sequence_no) AS maximum FROM prototype_rhythm_inputs
                WHERE turn_id = ?`,
              rhythmRow.turn_id,
            )
            .toArray()[0]?.maximum ?? 0;
          return {
            phase: rhythmRow.phase,
            turnId: rhythmRow.turn_id,
            turnNumber: rhythmRow.turn_number,
            currentParticipantId: rhythmRow.current_participant_id,
            nextParticipantId: this.prototypeRhythmNextParticipantId(rhythmRow),
            level: rhythmRow.level,
            direction: rhythmRow.direction,
            bpm: rhythmRow.bpm,
            turnStartAtMs: rhythmRow.turn_start_at_ms,
            beatCount: rhythmPattern(rhythmRow.level).length,
            layout,
            acceptedBeatIndices,
            nextSequenceNo: maximumSequenceNo + 1,
            completedTurns: rhythmRow.completed_turns,
            failedParticipantId: rhythmRow.failed_participant_id,
            failureReason: rhythmRow.failure_reason,
            reconnectParticipantId: rhythmRow.reconnect_participant_id,
            reconnectDeadlineMs: rhythmRow.reconnect_deadline_ms,
          };
        })();
    const resultRevealAtMs = game.state === "RESULTS" && game.judged_at_ms !== null
      ? game.judged_at_ms + PROTOTYPE_RESULT_REVEAL_DELAY_MS
      : null;
    const resultReveal = resultRevealAtMs !== null && game.game_id !== null &&
        prototypeRoundUsesSequentialReveal(game.game_id, game.round_outcome)
      ? projectPrototypeResultsForReveal({
          gameId: game.game_id,
          results,
          revealAtMs: resultRevealAtMs,
          photoRevealDeadlineMs: game.photo_reveal_deadline_ms,
          serverNowMs,
        })
      : null;
    const revealPending = resultReveal !== null && !resultReveal.complete;
    const actCaptureDeadlineMs =
      game.game_id === "ACT" && game.state === "CAPTURING" && game.started_at_ms !== null
        ? Math.min(
            game.deadline_ms ?? Number.POSITIVE_INFINITY,
            game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS,
          )
        : null;
    const photoUploadDeadlineMs =
      game.game_id === "ACT" && game.state === "CAPTURING"
        ? game.deadline_ms
        : null;
    const currentRoundStars = new Map(
      results.map((result) => [result.participantId, result.stars] as const),
    );
    return {
      prototype: true,
      judgeMode: game.judge_mode,
      roomCode: room.room_code,
      serverSeq: room.server_seq,
      serverNowMs,
      meParticipantId: participantId,
      meRoundEligible,
      state: game.state as PrototypeSnapshot["state"],
      gameId: game.game_id,
      pictureUrl: game.game_id === "PIC"
        ? PROTOTYPE_PIC_CARDS.find((card) => card.id === game.prompt_id)?.imageUrl ?? null : null,
      roundNumber: game.round_number,
      roundId: game.round_id,
      prompt: game.prompt_text,
      cookForbiddenIngredient: game.game_id === "COOK" && game.prompt_id !== null
        ? PROTOTYPE_COOK_CARDS.find((card) => card.id === game.prompt_id)
          ?.forbiddenIngredient?.label ?? null
        : null,
      optionA: game.game_id === "LIAR" && !liarRolesRevealed ? null : game.option_a,
      optionB: game.game_id === "LIAR" && !liarRolesRevealed ? null : game.option_b,
      myLiarJob: liarRole === null || !liarRosterIds.includes(participantId)
        ? null
        : participantId === liarRole.liar_participant_id
          ? liarRole.minority_job
          : liarRole.majority_job,
      liarVoteCandidateIds,
      myLiarVoteTargetId:
        liarVotes.find((vote) => vote.voter_participant_id === participantId)
          ?.target_participant_id ?? null,
      liarAccusedParticipantId,
      liarGuess:
        participantId === liarRole?.liar_participant_id || game.state === "RESULTS"
          ? storedLiarGuess
          : null,
      liarRolesRevealed,
      myChoice,
      balanceAverageScoreA: revealPending ? null : balanceAverage("A"),
      balanceAverageScoreB: revealPending ? null : balanceAverage("B"),
      balanceIsPractice: game.game_id === "BAL" && balanceRosterCount === 1,
      balanceJudgeStage: game.game_id === "BAL" && game.state === "JUDGING"
        ? "VERDICT"
        : null,
      canSkipCard,
      requiredSubmissionCount,
      roundOutcome: revealPending ? null : game.round_outcome,
      deadlineMs: actCaptureDeadlineMs ?? game.deadline_ms,
      photoUploadDeadlineMs,
      myPhotoConsentAccepted:
        participants.find((row) => row.participant_id === participantId)?.photo_consent_valid === 1,
      photoRevealDeadlineMs: game.photo_reveal_deadline_ms,
      resultRevealAtMs,
      resultRevealStepMs: resultReveal?.stepMs ?? null,
      resultRevealTotalCount: resultReveal?.totalCount ?? null,
      resultRevealComplete: resultReveal?.complete ?? null,
      minimumPlayers: 1,
      minimumValidAnswers,
      participants: participants.map((row) => ({
        participantId: row.participant_id,
        displayName: row.display_name ?? `참가자 ${row.seat_ordinal}`,
        seatOrdinal: row.seat_ordinal,
        isHost: game.host_participant_id === row.participant_id,
        left: row.membership === "LEFT",
        connected: row.presence === "CONNECTED",
        totalStars: revealPending
          ? Math.max(0, (row.total_stars ?? 0) - (currentRoundStars.get(row.participant_id) ?? 0))
          : row.total_stars ?? 0,
        roundEligible: currentRoundRosterIds === null ||
          currentRoundRosterIds.has(row.participant_id) &&
            !terminalCurrentInputIds.has(row.participant_id),
        submitted: game.state === "CHOOSING"
          ? row.choice_submitted === 1
          : game.state === "VOTING" || game.state === "RUNOFF"
            ? liarVotes.some((vote) => vote.voter_participant_id === row.participant_id)
            : game.state === "GUESSING"
              ? row.participant_id === liarRole?.liar_participant_id && storedLiarGuess !== null
          : game.game_id === "ACT" || game.game_id === "LIAR"
            ? row.photo_submitted === 1
            : row.answer_submitted === 1,
        ready: row.ready === 1,
      })),
      standings: revealPending ? [] : standings,
      results: resultReveal?.results ?? results,
      rhythm,
    };
  }

  private bumpPrototypeVersion(): void {
    this.ctx.storage.sql.exec(
      `UPDATE room_state
          SET room_version = room_version + 1,
              server_seq = server_seq + 1
        WHERE singleton_id = 1`,
    );
  }

  private prototypeRequestedJudgeMode():
    | "DETERMINISTIC_MOCK"
    | "GEMINI_PENDING" {
    return this.env.PROTOTYPE_JUDGE_MODE === "gemini"
      ? "GEMINI_PENDING"
      : "DETERMINISTIC_MOCK";
  }

  /**
   * Pure lease check for the text judge hedge. Provider I/O and quota
   * reservation happen outside the Room transaction; this check is repeated
   * immediately before and after the second reservation so a stale round can
   * never start another request.
   */
  private prototypeTextJudgeTransmissionStatusWithinTransaction(input: {
    readonly gameId: "BAL" | "COOK";
    readonly roundId: string;
    readonly roundNumber: number;
    readonly judgeDeadlineMs: number;
    readonly serverNowMs: number;
  }): "ACTIVE" | "INVALID" | "EXPIRED" {
    const game = this.prototypeGame();
    if (
      game.state !== "JUDGING" ||
      game.game_id !== input.gameId ||
      game.round_id !== input.roundId ||
      game.round_number !== input.roundNumber ||
      game.deadline_ms !== input.judgeDeadlineMs
    ) {
      return "INVALID";
    }
    if (input.serverNowMs >= input.judgeDeadlineMs) return "EXPIRED";
    const eventKind = input.gameId === "BAL"
      ? "PROTOTYPE_BAL_JUDGE_DEADLINE"
      : "PROTOTYPE_COOK_JUDGE_DEADLINE";
    const ordinal = input.gameId === "BAL" ? 2 : 0;
    const dueEventCount = this.ctx.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM due_events
          WHERE event_kind = ? AND scope_id = ? AND generation = ?
            AND ordinal = ? AND due_at_ms = ?`,
        eventKind,
        input.roundId,
        input.roundNumber,
        ordinal,
        input.judgeDeadlineMs,
      )
      .toArray()[0]?.count ?? 0;
    return dueEventCount === 1 ? "ACTIVE" : "INVALID";
  }

  private async reservePrototypeAiCalls(roundId: string, amount: number): Promise<boolean> {
    if (this.prototypeRequestedJudgeMode() !== "GEMINI_PENDING") return true;
    if (this.env.PROTOTYPE_AI_ENABLED !== "true") return false;
    const configured = Number(this.env.PROTOTYPE_MAX_AI_CALLS_PER_DAY ?? "0");
    if (!Number.isSafeInteger(configured) || configured < 1 || amount < 1) return false;
    const multiplier = this.env.PROTOTYPE_LIMIT_PROFILE === "test" ? 100 : 1;
    const room = this.readRoom();
    if (room === null) return false;
    const gate = this.env.COST_GATE_DO.get(
      this.env.COST_GATE_DO.idFromName("prototype-global-v1"),
    );
    const result = await gate.reservePrototypeQuota({
      serverNowMs: Date.now(),
      rules: [
        {
          key: "AI:global:day",
          limit: configured * multiplier,
          windowMs: 24 * 60 * 60 * 1_000,
          amount,
        },
        {
          key: `AI:room:${room.room_id}:day`,
          limit: Math.min(configured, 80) * multiplier,
          windowMs: 24 * 60 * 60 * 1_000,
          amount,
        },
        {
          key: prototypeAiRoundQuotaKey(room.room_id, roundId),
          limit: 8,
          windowMs: 24 * 60 * 60 * 1_000,
          amount,
        },
      ],
    });
    return result.allowed;
  }

  private async observePrototypeJudge(
    pending: Promise<PrototypeActionResult>,
    startedAtMs: number,
  ): Promise<PrototypeActionResult> {
    const result = await pending;
    if (result.status === "OK" && result.snapshot.state === "RESULTS") {
      this.writePrototypeMetric(
        "JUDGE_FINISHED",
        result.snapshot,
        Math.max(0, Date.now() - startedAtMs),
      );
    }
    return result;
  }

  private writePrototypeMetric(
    eventName: "ROUND_STARTED" | "CARD_SKIPPED" | "ROUND_COMPLETED" | "JUDGE_FINISHED",
    snapshot?: PrototypeSnapshot,
    durationMs = 0,
  ): void {
    if (this.env.PLAYTEST_METRICS === undefined) return;
    const game = this.prototypeGame();
    const roundId = game.round_id;
    const rosterCount = roundId === null ? 0 : this.prototypeRosterCount(roundId);
    const results = snapshot?.results ?? [];
    const scoredTotals = results
      .filter((row) =>
        (!("submitted" in row) || row.submitted !== false) &&
        (!("excluded" in row) || row.excluded !== true) &&
        (!("choiceSubmitted" in row) || row.choiceSubmitted !== false)
      )
      .map((row) => "total" in row ? row.total : null)
      .filter((value): value is number => typeof value === "number");
    const averageScore = scoredTotals.length === 0
      ? 0
      : scoredTotals.reduce((sum, value) => sum + value, 0) / scoredTotals.length;
    const submittedCount = snapshot?.participants.filter(
      (participant) => participant.roundEligible && participant.submitted,
    ).length ?? 0;
    this.writeAnalyticsDataPoint({
        // Ordered v1 contract. Never add room, participant, install, nickname, answer,
        // photo, IP, or room-code identifiers to this operational dataset.
        blobs: [
          "v1",
          eventName,
          game.game_id ?? "NONE",
          game.prompt_id ?? "NONE",
          game.judge_mode,
          game.round_outcome ?? "NONE",
          game.card_skip_used === 1 ? "SKIPPED" : "ORIGINAL",
        ],
        doubles: [
          1,
          game.round_number,
          rosterCount,
          submittedCount,
          durationMs,
          averageScore,
          game.judge_mode === "DETERMINISTIC_MOCK_FALLBACK" ? 1 : 0,
        ],
        indexes: [`v1:${eventName}:${game.game_id ?? "NONE"}`],
    });
  }

  private writeAnalyticsDataPoint(point: AnalyticsEngineDataPoint): void {
    try {
      this.env.PLAYTEST_METRICS?.writeDataPoint(point);
    } catch {
      // Metrics are observational. A binding or quota failure cannot change play.
    }
  }

  private writePrototypeConnectionMetric(
    eventName: PrototypeConnectionMetricEvent,
    input: {
      readonly isReconnect: boolean;
      readonly closeCode?: number;
      readonly socketLifetimeMs?: number;
      readonly activeConnectionClosed?: boolean;
      readonly closeKind?: "OPEN" | "CLEAN" | "REPLACED" | "HEARTBEAT_TIMEOUT" | "ABNORMAL" | "ERROR";
    },
  ): void {
    if (this.env.PLAYTEST_METRICS === undefined) return;
    const game = this.prototypeGame();
    this.writeAnalyticsDataPoint(prototypeConnectionDataPoint({
      eventName,
      gameId: game.game_id ?? "NONE",
      gameState: game.state,
      roundNumber: game.round_number,
      ...input,
    }));
  }

  private flushPrototypeResultMetric(): void {
    if (this.env.PLAYTEST_METRICS === undefined) return;
    const shouldWrite = this.ctx.storage.transactionSync(() => {
      const game = this.prototypeGame();
      if (game.state !== "RESULTS" || game.metrics_result_emitted === 1) return false;
      this.ctx.storage.sql.exec(
        "UPDATE prototype_game SET metrics_result_emitted = 1 WHERE singleton_id = 1",
      );
      return true;
    });
    if (!shouldWrite) return;
    const participantId = this.ctx.storage.sql
      .exec<{ participant_id: string }>(
        `SELECT participant_id FROM participants
          WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
          ORDER BY seat_ordinal LIMIT 1`,
      )
      .toArray()[0]?.participant_id;
    this.writePrototypeMetric(
      "ROUND_COMPLETED",
      participantId === undefined ? undefined : this.prototypeSnapshot(participantId) ?? undefined,
    );
  }

  private async broadcastPrototypeSnapshot(): Promise<void> {
    if (this.env.ENVIRONMENT_MODE !== "development") return;
    this.flushPrototypeResultMetric();
    for (const socket of this.ctx.getWebSockets()) {
      try {
        const attachment = socket.deserializeAttachment() as
          | { participantId?: string }
          | null;
        const participantId = attachment?.participantId;
        if (participantId === undefined) continue;
        const snapshot = this.prototypeSnapshot(participantId);
        if (snapshot !== null) socket.send(JSON.stringify(snapshot));
      } catch {
        socket.close(1011, "snapshot failed");
      }
    }
  }

  private async deletePendingPrototypePhotos(): Promise<void> {
    const pending = this.ctx.storage.sql
      .exec<{ upload_id: string; object_key: string }>(
        `SELECT upload_id, object_key FROM prototype_photos
          WHERE state = 'DELETE_PENDING'
          ORDER BY created_at_ms, upload_id LIMIT 100`,
      )
      .toArray();
    for (const photo of pending) {
      try {
        await this.env.PROTOTYPE_PHOTOS.delete(photo.object_key);
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos
              SET state = 'DELETED', deleted_at_ms = ?
            WHERE upload_id = ? AND state = 'DELETE_PENDING'`,
          Date.now(),
          photo.upload_id,
        );
      } catch {
        // The row remains DELETE_PENDING; rescheduleAlarm retries without exposing it.
      }
    }

    const tombstones = this.ctx.storage.sql
      .exec<{
        upload_id: string;
        object_key: string;
        attempt_count: number;
        hard_end_ms: number;
        retain_until_ms: number;
        writer_finished_at_ms: number | null;
      }>(
        `SELECT upload_id, object_key, attempt_count, hard_end_ms, retain_until_ms,
                writer_finished_at_ms
           FROM prototype_photo_tombstones
          WHERE next_delete_at_ms <= ?
          ORDER BY next_delete_at_ms, upload_id LIMIT 100`,
        Date.now(),
      )
      .toArray();
    for (const tombstone of tombstones) {
      try {
        await this.env.PROTOTYPE_PHOTOS.delete(tombstone.object_key);
        const deletedAtMs = Date.now();
        this.ctx.storage.sql.exec(
          `DELETE FROM due_events
            WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
          tombstone.upload_id,
        );
        const room = this.readRoom();
        const uncertainWriterFinalVerifyAtMs =
          (room?.room_created_at_ms ?? deletedAtMs) + ROOM_MAX_AGE_MS +
          PROTOTYPE_PHOTO_TOMBSTONE_RETENTION_MS;
        if (
          deletedAtMs >= tombstone.retain_until_ms &&
          (tombstone.writer_finished_at_ms !== null ||
            deletedAtMs >= uncertainWriterFinalVerifyAtMs)
        ) {
          this.ctx.storage.sql.exec(
            "DELETE FROM prototype_photo_tombstones WHERE upload_id = ?",
            tombstone.upload_id,
          );
        } else {
          const nextDeleteAtMs = Math.min(
            tombstone.writer_finished_at_ms === null
              ? uncertainWriterFinalVerifyAtMs
              : tombstone.retain_until_ms,
            Math.max(
              tombstone.hard_end_ms + PROTOTYPE_PHOTO_TOMBSTONE_RETRY_MS,
              deletedAtMs + (deletedAtMs >= tombstone.retain_until_ms
                ? PROTOTYPE_PHOTO_UNCERTAIN_WRITER_RETRY_MS
                : PROTOTYPE_PHOTO_TOMBSTONE_RETRY_MS),
            ),
          );
          this.ctx.storage.sql.exec(
            `UPDATE prototype_photo_tombstones SET next_delete_at_ms = ?
              WHERE upload_id = ?`,
            nextDeleteAtMs,
            tombstone.upload_id,
          );
          this.insertDueEvent({
            eventKind: "PROTOTYPE_PHOTO_TOMBSTONE_DELETE",
            scopeType: "PROTOTYPE_PHOTO_UPLOAD",
            scopeId: tombstone.upload_id,
            generation: tombstone.attempt_count,
            creationServerSeq: room?.server_seq ?? 0,
            ordinal: 1,
            dueAtMs: nextDeleteAtMs,
            canonicalPriority: PROTOTYPE_PHOTO_TOMBSTONE_DELETE_PRIORITY,
            payload: {
              uploadId: tombstone.upload_id,
              phase: "POST_HARD_END_DELETE_VERIFY",
            },
          });
        }
      } catch {
        // Never leave an already-past tombstone in the alarm scheduler. During
        // an R2 outage that would hot-loop alarms; retain it until a confirmed
        // delete succeeds and retry with bounded backoff instead.
        this.backoffPrototypePhotoTombstoneDelete({
          uploadId: tombstone.upload_id,
          objectKey: tombstone.object_key,
          attemptCount: tombstone.attempt_count,
          retryBaseMs: Date.now(),
        });
      }
    }
  }

  private backoffPrototypePhotoTombstoneDelete(input: {
    uploadId: string;
    objectKey: string;
    attemptCount: number;
    retryBaseMs: number;
  }): void {
    const nextDeleteAtMs = input.retryBaseMs + PROTOTYPE_PHOTO_TOMBSTONE_RETRY_MS;
    this.ctx.storage.transactionSync(() => {
      this.ctx.storage.sql.exec(
        `UPDATE prototype_photo_tombstones SET next_delete_at_ms = ?
          WHERE upload_id = ? AND object_key = ?`,
        nextDeleteAtMs,
        input.uploadId,
        input.objectKey,
      );
      this.ctx.storage.sql.exec(
        `DELETE FROM due_events
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        input.uploadId,
      );
      const room = this.readRoom();
      this.insertDueEvent({
        eventKind: "PROTOTYPE_PHOTO_TOMBSTONE_DELETE",
        scopeType: "PROTOTYPE_PHOTO_UPLOAD",
        scopeId: input.uploadId,
        generation: input.attemptCount,
        creationServerSeq: room?.server_seq ?? 0,
        ordinal: 1,
        dueAtMs: nextDeleteAtMs,
        canonicalPriority: PROTOTYPE_PHOTO_TOMBSTONE_DELETE_PRIORITY,
        payload: {
          uploadId: input.uploadId,
          phase: "R2_DELETE_RETRY_BACKOFF",
        },
      });
    });
  }

  private insertDueEvent(input: {
    eventKind: string;
    scopeType: string;
    scopeId: string;
    generation: number;
    creationServerSeq: number;
    ordinal: number;
    dueAtMs: number;
    canonicalPriority: number;
    payload: Record<string, unknown>;
  }): void {
    const stableDueEventId = stableDueEventIdHex([
      input.eventKind,
      input.scopeType,
      input.scopeId,
      String(input.generation),
      String(input.creationServerSeq),
      String(input.ordinal),
    ]);
    this.ctx.storage.sql.exec(
      `INSERT INTO due_events(
        stable_due_event_id, event_kind, scope_type, scope_id, generation,
        creation_server_seq, ordinal, due_at_ms, canonical_priority, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      stableDueEventId,
      input.eventKind,
      input.scopeType,
      input.scopeId,
      input.generation,
      input.creationServerSeq,
      input.ordinal,
      input.dueAtMs,
      input.canonicalPriority,
      JSON.stringify(input.payload),
    );
  }

  private advanceOverdueWithinTransaction(
    serverNowMs: number,
    processPrototypeRoundDeadline = false,
  ): void {
    const dueEvents = this.ctx.storage.sql
      .exec<DueEventRow>(
        `SELECT stable_due_event_id, event_kind, scope_id, generation,
                due_at_ms, canonical_priority, ordinal
           FROM due_events
          WHERE due_at_ms <= ?
          ORDER BY due_at_ms, canonical_priority, stable_due_event_id`,
        serverNowMs,
      )
      .toArray();

    for (const event of dueEvents) {
      let consumeEvent = true;
      if (
        event.event_kind === "ROOM_MAX_AGE" &&
        event.canonical_priority === ROOM_MAX_AGE_PRIORITY
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE room_state
              SET logical_close_at_ms = COALESCE(logical_close_at_ms, ?),
                  close_reason = COALESCE(close_reason, 'MAX_AGE'),
                  phase = CASE WHEN logical_close_at_ms IS NULL
                               THEN 'CLOSING_DELETE' ELSE phase END,
                  phase_entered_at_ms = CASE WHEN logical_close_at_ms IS NULL
                                             THEN ? ELSE phase_entered_at_ms END
            WHERE singleton_id = 1`,
          event.due_at_ms,
          event.due_at_ms,
        );
      } else if (
        event.event_kind === "SESSION_ACCESS_STAGE_EXPIRE" &&
        event.canonical_priority === SESSION_STAGE_PRIORITY
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE participants
              SET visibility_state = 'NEVER_VISIBLE_EXPIRED'
            WHERE participant_id = ?
              AND session_ref_version = ?
              AND session_lease_expires_at_ms = ?
              AND visibility_state = 'PENDING_ABUSE_FINALIZE'`,
          event.scope_id,
          event.generation,
          event.due_at_ms,
        );
      } else if (
        event.event_kind === "PROTOTYPE_RHYTHM_RECONNECT" &&
        event.canonical_priority === PROTOTYPE_RHYTHM_RECONNECT_PRIORITY
      ) {
        const rhythm = this.prototypeRhythmGame();
        if (
          rhythm !== null && rhythm.phase === "PAUSED" &&
          rhythm.turn_number === event.generation &&
          rhythm.reconnect_participant_id === event.scope_id &&
          rhythm.reconnect_deadline_ms === event.due_at_ms
        ) {
          this.voidPrototypeRhythmForDisconnect(rhythm, event.due_at_ms);
        }
      } else if (
        event.event_kind === "PROTOTYPE_RHYTHM_BEAT_DEADLINE" &&
        event.canonical_priority === PROTOTYPE_RHYTHM_DEADLINE_PRIORITY
      ) {
        const rhythm = this.prototypeRhythmGame();
        if (
          rhythm !== null && rhythm.phase === "PLAYING" &&
          rhythm.turn_id === event.scope_id &&
          rhythm.turn_number === event.generation &&
          rhythm.expected_pattern_index === event.ordinal
        ) {
          this.finishPrototypeRhythmFailure(
            rhythm,
            rhythm.current_participant_id,
            "MISSING",
            event.due_at_ms,
          );
        }
      } else if (
        event.event_kind === "PROTOTYPE_COOK_JUDGE_DEADLINE" &&
        event.canonical_priority === PROTOTYPE_COOK_JUDGE_DEADLINE_PRIORITY
      ) {
        const game = this.prototypeGame();
        if (
          game.game_id === "COOK" && game.state === "JUDGING" &&
          game.round_id === event.scope_id && game.round_number === event.generation &&
          game.deadline_ms === event.due_at_ms
        ) {
          this.finishPrototypeCookRoundWithinTransaction({
            roundId: event.scope_id,
            roundNumber: event.generation,
            serverNowMs,
            finalJudgeMode: "DETERMINISTIC_MOCK_FALLBACK",
          });
        }
      } else if (
        event.event_kind === "PROTOTYPE_BAL_JUDGE_DEADLINE" &&
        event.canonical_priority === PROTOTYPE_BAL_JUDGE_DEADLINE_PRIORITY
      ) {
        const game = this.prototypeGame();
        if (
          game.game_id === "BAL" && game.state === "JUDGING" &&
          game.round_id === event.scope_id && game.round_number === event.generation &&
          game.deadline_ms === event.due_at_ms
        ) {
          if (event.ordinal === 1) {
            this.recoverPrototypeBalanceOpponentWithinTransaction({
              roundId: event.scope_id,
              roundNumber: event.generation,
              serverNowMs,
            });
          } else if (event.ordinal === 2) {
            this.finishPrototypeBalanceFallbackVerdictWithinTransaction({
              roundId: event.scope_id,
              serverNowMs,
            });
          } else {
            throw new Error("UNKNOWN_BAL_JUDGE_STAGE");
          }
        }
      } else if (
        event.event_kind === "PROTOTYPE_ACT_JUDGE_DEADLINE" &&
        event.canonical_priority === PROTOTYPE_ACT_JUDGE_DEADLINE_PRIORITY
      ) {
        this.expirePrototypeActJudgeWithinTransaction({
          roundId: event.scope_id,
          roundNumber: event.generation,
          deadlineMs: event.due_at_ms,
          serverNowMs,
        });
      } else if (
        event.event_kind === "PROTOTYPE_ROUND_DEADLINE" &&
        event.canonical_priority === PROTOTYPE_ROUND_DEADLINE_PRIORITY
      ) {
        const game = this.prototypeGame();
        if (
          (game.game_id === "NAM" || game.game_id === "PIC") && game.state === "JUDGING" &&
          game.round_id === event.scope_id && game.deadline_ms === event.due_at_ms
        ) {
          this.ctx.storage.sql.exec(`UPDATE prototype_game SET state = 'RESULTS', deadline_ms = NULL,
            judged_at_ms = ?, round_outcome = 'VOID_NAMING_AI_FAILURE',
            judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL WHERE singleton_id = 1`, serverNowMs);
          this.bumpPrototypeVersion();
        } else if (
          game.game_id === "ACT" && game.state === "PREPARING" &&
          game.round_id === event.scope_id && game.round_number === event.generation &&
          game.deadline_ms === event.due_at_ms
        ) {
          const captureStartedAtMs = event.due_at_ms;
          const captureDeadlineMs = captureStartedAtMs + PROTOTYPE_ACT_CAPTURE_DURATION_MS;
          const uploadDeadlineMs = captureDeadlineMs + PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
          this.ctx.storage.sql.exec(
            `UPDATE prototype_game
                SET state = 'CAPTURING', started_at_ms = ?, deadline_ms = ?
              WHERE singleton_id = 1 AND state = 'PREPARING' AND round_id = ?`,
            captureStartedAtMs,
            uploadDeadlineMs,
            event.scope_id,
          );
          const room = this.readRoom();
          this.insertDueEvent({
            eventKind: "PROTOTYPE_ROUND_DEADLINE",
            scopeType: "PROTOTYPE_ROUND",
            scopeId: event.scope_id,
            generation: event.generation,
            creationServerSeq: room?.server_seq ?? 0,
            ordinal: 1,
            dueAtMs: uploadDeadlineMs,
            canonicalPriority: PROTOTYPE_ROUND_DEADLINE_PRIORITY,
            payload: {
              roundId: event.scope_id,
              phase: "CAPTURING_UPLOAD_ONLY_GRACE",
              captureDeadlineMs,
            },
          });
        } else if (
          (game.game_id === "BAL" || game.game_id === "COOK") &&
          (game.state === "CHOOSING" || game.state === "ANSWERING") &&
          game.round_id === event.scope_id && game.round_number === event.generation
        ) {
          const systemAuthorityParticipant = this.ctx.storage.sql
            .exec<{ participant_id: string }>(
              `SELECT p.participant_id FROM participants p
                JOIN prototype_round_roster r ON r.participant_id = p.participant_id
               WHERE r.round_id = ? AND p.visibility_state = 'VISIBLE'
                 AND p.membership = 'ACTIVE'
               ORDER BY r.seat_ordinal LIMIT 1`,
              event.scope_id,
            )
            .toArray()[0]?.participant_id;
          if (
            processPrototypeRoundDeadline &&
            game.host_participant_id === null &&
            systemAuthorityParticipant === undefined
          ) {
            // With nobody left to receive a result, deterministic terminal
            // cleanup is the only meaningful host-independent action.
            if (game.game_id === "BAL") {
              this.advancePrototypeBalanceDeadlineWithinTransaction({
                roundId: event.scope_id,
                roundNumber: event.generation,
                serverNowMs,
              });
            } else {
              // A room with no remaining active recipient can safely finish
              // this text-only round without provider I/O.
              const requestedMode = this.prototypeRequestedJudgeMode();
              const judgeDeadlineMs = serverNowMs + PROTOTYPE_COOK_JUDGE_TIMEOUT_MS;
              this.ctx.storage.sql.exec(
                `UPDATE prototype_game
                    SET state = 'JUDGING', deadline_ms = ?, judge_mode = ?, judge_model = ?
                  WHERE singleton_id = 1 AND game_id = 'COOK' AND state = 'ANSWERING'`,
                judgeDeadlineMs,
                requestedMode,
                requestedMode === "GEMINI_PENDING" ? PROTOTYPE_GEMINI_MODEL : null,
              );
              this.finishPrototypeCookRoundWithinTransaction({
                roundId: event.scope_id,
                roundNumber: event.generation,
                serverNowMs,
                finalJudgeMode: "DETERMINISTIC_MOCK_FALLBACK",
              });
            }
          } else {
            // Admission/reconnect must never consume the wake-up. alarm() uses
            // the host or an active roster member as internal authority and
            // starts the normal Gemini-backed judge stage.
            consumeEvent = false;
          }
        } else if (
          processPrototypeRoundDeadline &&
          game.game_id === "ACT" &&
          game.state === "CAPTURING" &&
          game.round_id === event.scope_id &&
          game.round_number === event.generation &&
          game.host_participant_id === null
        ) {
          const deadlineMs = game.deadline_ms ?? event.due_at_ms;
          const usesUploadOnlyGrace = game.started_at_ms !== null &&
            deadlineMs >= game.started_at_ms + PROTOTYPE_ACT_CAPTURE_DURATION_MS +
              PROTOTYPE_ACT_UPLOAD_ONLY_GRACE_MS;
          const deferred = !usesUploadOnlyGrace && this.deferPrototypePhotoDeadlineForActiveClaims({
            roundId: event.scope_id,
            roundNumber: event.generation,
            deadlineMs,
            serverNowMs,
          });
          if (!deferred) {
            this.ctx.storage.sql.exec(
              `UPDATE prototype_game
                  SET state = 'RESULTS', deadline_ms = NULL, judged_at_ms = ?,
                      round_outcome = 'VOID_PHOTO_AI_FAILURE',
                      photo_reveal_deadline_ms = NULL,
                      judge_mode = 'DETERMINISTIC_MOCK_FALLBACK', judge_model = NULL
                WHERE singleton_id = 1 AND state = 'CAPTURING' AND round_id = ?`,
              serverNowMs,
              event.scope_id,
            );
            this.ctx.storage.sql.exec(
              `UPDATE prototype_photos SET state = 'DELETE_PENDING'
                WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
              event.scope_id,
            );
          }
        } else if (
          game.game_id === "ACT" && game.state === "CAPTURING" &&
          game.round_id === event.scope_id && game.round_number === event.generation
        ) {
          // ACT scoring performs R2/provider I/O outside SQLite. Preserve the
          // wake-up event when admission/reconnect observes it first; alarm()
          // will consume it only through the judge transition or safe void.
          consumeEvent = false;
        }
        // Otherwise the durable due-event is the wake-up authority. The alarm
        // handler performs scoring after this transaction so provider I/O,
        // WebSocket broadcast, and alarm rescheduling stay outside SQLite.
      } else if (
        event.event_kind === "PROTOTYPE_PHOTO_TOMBSTONE_DELETE" &&
        event.canonical_priority === PROTOTYPE_PHOTO_TOMBSTONE_DELETE_PRIORITY
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos
              SET state = 'DELETE_PENDING', deleted_at_ms = NULL
            WHERE upload_id = ? AND attempt_count = ?
              AND state IN ('CLAIMED', 'DELETE_PENDING', 'DELETED')`,
          event.scope_id,
          event.generation,
        );
      } else if (
        event.event_kind === "PROTOTYPE_PHOTO_EXPIRE" &&
        event.canonical_priority === PROTOTYPE_PHOTO_EXPIRE_PRIORITY
      ) {
        this.ctx.storage.sql.exec(
          `UPDATE prototype_photos SET state = 'DELETE_PENDING'
            WHERE round_id = ? AND state IN ('CLAIMED', 'STORED')`,
          event.scope_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE prototype_game SET photo_reveal_deadline_ms = NULL
            WHERE round_id = ?`,
          event.scope_id,
        );
      } else if (
        event.event_kind === "PROTOTYPE_HOST_TRANSFER" &&
        event.canonical_priority === PROTOTYPE_HOST_TRANSFER_PRIORITY
      ) {
        const disconnectedHost = this.ctx.storage.sql
          .exec<{
            membership: string | null;
            presence: string | null;
            prototype_socket_generation: number;
          }>(
            `SELECT membership, presence, prototype_socket_generation
               FROM participants WHERE participant_id = ?`,
            event.scope_id,
          )
          .toArray()[0];
        const game = this.prototypeGame();
        if (
          disconnectedHost?.membership === "ACTIVE" &&
          disconnectedHost.presence === "DISCONNECTED_GRACE" &&
          disconnectedHost.prototype_socket_generation === event.generation &&
          game.state !== "FINAL_RESULTS" &&
          game.host_participant_id === event.scope_id
        ) {
          const nextHost = this.ctx.storage.sql
            .exec<{ participant_id: string }>(
              `SELECT participant_id FROM participants
                WHERE visibility_state = 'VISIBLE' AND membership = 'ACTIVE'
                  AND presence = 'CONNECTED'
                  AND prototype_socket_generation > 0
                  AND participant_id != ?
                ORDER BY join_order ASC LIMIT 1`,
              event.scope_id,
            )
            .toArray()[0]?.participant_id ?? null;
          if (nextHost !== null) {
            this.ctx.storage.sql.exec(
              "UPDATE prototype_game SET host_participant_id = ? WHERE singleton_id = 1",
              nextHost,
            );
          }
        }
      } else {
        throw new Error("UNKNOWN_OR_MISPRIORITIZED_DUE_EVENT");
      }

      if (consumeEvent) {
        this.ctx.storage.sql.exec(
          "DELETE FROM due_events WHERE stable_due_event_id = ?",
          event.stable_due_event_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE room_state
              SET room_version = room_version + 1,
                  server_seq = server_seq + 1
            WHERE singleton_id = 1`,
        );
      }
    }
    this.purgeClosedPrototypeRoomWithinTransaction(serverNowMs);
  }

  /** Runs atomically with closure. Failure preserves the original due event
   * (or rolls back explicit leave); photo deletion remains independently durable.
   */
  private purgeClosedPrototypeRoomWithinTransaction(serverNowMs: number): void {
    if (this.env.ENVIRONMENT_MODE !== "development" || this.readRoom()?.logical_close_at_ms == null) return;

    const photos = this.ctx.storage.sql.exec<{
      upload_id: string; object_key: string; attempt_count: number; created_at_ms: number;
    }>("SELECT upload_id, object_key, attempt_count, created_at_ms FROM prototype_photos WHERE state != 'DELETED'").toArray();
    for (const photo of photos) {
      const existing = this.ctx.storage.sql.exec(
        "SELECT upload_id FROM prototype_photo_tombstones WHERE upload_id = ?", photo.upload_id,
      ).toArray();
      if (existing.length === 0) {
        this.schedulePrototypePhotoTombstoneDelete({
          uploadId: photo.upload_id, objectKey: photo.object_key,
          attemptCount: photo.attempt_count, createdAtMs: photo.created_at_ms, serverNowMs,
        });
      }
    }
    // Preserve hard-end, writer receipt and retention. A late PUT can still
    // complete after the participant and photo rows have been purged.
    this.ctx.storage.sql.exec(
      "UPDATE prototype_photo_tombstones SET next_delete_at_ms = MIN(next_delete_at_ms, ?)", serverNowMs,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM due_events WHERE event_kind != 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE'",
    );
    for (const table of [
      "prototype_answers", "prototype_results", "prototype_balance_results",
      "prototype_cook_results", "prototype_act_results", "prototype_final_standings",
      "prototype_balance_choices", "prototype_input_terminals", "prototype_round_roster",
      "prototype_scoring_roster", "prototype_scores", "prototype_cook_rounds",
      "prototype_liar_roles", "prototype_liar_votes", "prototype_liar_guess", "prototype_liar_results",
      "prototype_rhythm_inputs", "prototype_rhythm_game", "prototype_recent_cards",
      "prototype_photos", "processed_client_events", "client_event_heads",
      "session_admissions", "participants", "prototype_game",
    ]) {
      this.ctx.storage.sql.exec(`DELETE FROM ${table}`);
    }
    // Keep the room-code tombstone and schema, but invalidate captured judge
    // generations and remove all user-derived game state.
    this.ctx.storage.sql.exec(
      "INSERT INTO prototype_game(singleton_id, state, round_number) VALUES (1, 'LOBBY', 0)",
    );
  }

  private async rescheduleAlarm(): Promise<void> {
    const nextDueEvent = this.ctx.storage.sql
      .exec<{ due_at_ms: number }>(
        `SELECT due_at_ms FROM due_events
          ORDER BY due_at_ms, canonical_priority, stable_due_event_id LIMIT 1`,
      )
      .toArray()[0];
    const game = this.prototypeGame();
    const prototypeDeadline =
      this.env.ENVIRONMENT_MODE === "development" &&
      (game.state === "ANSWERING" || game.state === "CHOOSING" ||
        game.state === "PREPARING" || game.state === "CAPTURING") &&
      game.deadline_ms !== null &&
      game.deadline_ms > Date.now()
        ? game.deadline_ms
        : null;
    const pendingPhotoDelete = this.ctx.storage.sql
      .exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM prototype_photos WHERE state = 'DELETE_PENDING'",
      )
      .toArray()[0]?.count ?? 0;
    const retryDeleteAt = pendingPhotoDelete > 0 ? Date.now() + 5_000 : null;
    const tombstoneDeleteAt = this.ctx.storage.sql
      .exec<{ next_delete_at_ms: number }>(
        `SELECT next_delete_at_ms FROM prototype_photo_tombstones
          ORDER BY next_delete_at_ms, upload_id LIMIT 1`,
      )
      .toArray()[0]?.next_delete_at_ms ?? null;
    const scheduledAt =
      nextDueEvent === undefined
        ? prototypeDeadline
        : prototypeDeadline === null
          ? nextDueEvent.due_at_ms
          : Math.min(nextDueEvent.due_at_ms, prototypeDeadline);
    const ordinaryNextAt = scheduledAt === null
      ? retryDeleteAt
      : retryDeleteAt === null
        ? scheduledAt
        : Math.min(scheduledAt, retryDeleteAt);
    const nextAt = ordinaryNextAt === null
      ? tombstoneDeleteAt
      : tombstoneDeleteAt === null
        ? ordinaryNextAt
        : Math.min(ordinaryNextAt, tombstoneDeleteAt);
    if (nextAt === null) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.setAlarm(nextAt);
  }
}
