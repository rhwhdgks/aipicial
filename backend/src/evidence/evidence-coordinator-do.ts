import { DurableObject } from "cloudflare:workers";

import { serviceNotReady } from "../shared/http";

// Reports, blocks and suspensions for the playtest. One instance holds them all
// so a room can check a player in one call. Players are identified only by the
// hashed install key the room already keeps; nicknames and answers are stored
// with a report so the operator can review it, and are deleted on a schedule.

const DAY_MS = 24 * 60 * 60 * 1_000;
/** Report text is kept a month for review, then deleted. */
const REPORT_RETENTION_MS = 30 * DAY_MS;
/** A reported photo is kept a week, then deleted from R2. */
const REPORT_PHOTO_RETENTION_MS = 7 * DAY_MS;
/** How long "이용 정지" keeps an install out of every room. */
export const PROTOTYPE_SANCTION_MS = 30 * DAY_MS;
const BLOCK_RETENTION_MS = 365 * DAY_MS;
const REPORTS_PER_HOUR = 10;

export const PROTOTYPE_REPORT_REASONS = [
  "ABUSE",
  "SEXUAL",
  "PRIVACY",
  "HARASSMENT",
  "AI_FEEDBACK",
  "OTHER",
] as const;
export type PrototypeReportReason = typeof PROTOTYPE_REPORT_REASONS[number];

export interface PrototypeReportInput {
  readonly reportId: string;
  readonly reason: PrototypeReportReason;
  readonly roomCode: string;
  readonly gameId: string | null;
  readonly roundNumber: number;
  readonly reporterInstallKey: string;
  readonly targetInstallKey: string;
  readonly targetName: string;
  readonly contentText: string | null;
  readonly feedbackText: string | null;
  readonly photoKey: string | null;
  readonly serverNowMs: number;
}

export interface PrototypeReportRecord {
  readonly reportId: string;
  readonly status: "OPEN" | "DISMISSED" | "SANCTIONED";
  readonly reason: PrototypeReportReason;
  readonly roomCode: string;
  readonly gameId: string | null;
  readonly roundNumber: number;
  readonly targetInstallKey: string;
  readonly targetName: string;
  readonly contentText: string | null;
  readonly feedbackText: string | null;
  readonly photoKey: string | null;
  readonly createdAtMs: number;
}

interface ReportRow extends Record<string, SqlStorageValue> {
  report_id: string;
  status: string;
  reason: string;
  room_code: string;
  game_id: string | null;
  round_number: number;
  target_install_key: string;
  target_name: string;
  content_text: string | null;
  feedback_text: string | null;
  photo_key: string | null;
  created_at_ms: number;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS prototype_reports (
    report_id TEXT PRIMARY KEY,
    created_at_ms INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'DISMISSED', 'SANCTIONED')),
    resolved_at_ms INTEGER,
    reason TEXT NOT NULL,
    room_code TEXT NOT NULL,
    game_id TEXT,
    round_number INTEGER NOT NULL,
    reporter_install_key TEXT NOT NULL,
    target_install_key TEXT NOT NULL,
    target_name TEXT NOT NULL,
    content_text TEXT,
    feedback_text TEXT,
    photo_key TEXT
  ) STRICT`,
  `CREATE INDEX IF NOT EXISTS prototype_reports_by_reporter
    ON prototype_reports(reporter_install_key, created_at_ms)`,
  `CREATE TABLE IF NOT EXISTS prototype_sanctions (
    install_key TEXT PRIMARY KEY,
    until_ms INTEGER NOT NULL,
    report_id TEXT NOT NULL,
    created_at_ms INTEGER NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS prototype_blocks (
    blocker_install_key TEXT NOT NULL,
    blocked_install_key TEXT NOT NULL,
    created_at_ms INTEGER NOT NULL,
    PRIMARY KEY (blocker_install_key, blocked_install_key)
  ) STRICT`,
] as const;

function toRecord(row: ReportRow): PrototypeReportRecord {
  return {
    reportId: row.report_id,
    status: row.status as PrototypeReportRecord["status"],
    reason: row.reason as PrototypeReportReason,
    roomCode: row.room_code,
    gameId: row.game_id,
    roundNumber: row.round_number,
    targetInstallKey: row.target_install_key,
    targetName: row.target_name,
    contentText: row.content_text,
    feedbackText: row.feedback_text,
    photoKey: row.photo_key,
    createdAtMs: row.created_at_ms,
  };
}

export class EvidenceCoordinatorDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      for (const statement of SCHEMA) ctx.storage.sql.exec(statement);
    });
  }

  async fetch(_request: Request): Promise<Response> {
    return serviceNotReady();
  }

  async recordPrototypeReport(
    input: PrototypeReportInput,
  ): Promise<{ status: "RECORDED" | "RATE_LIMITED" }> {
    const sql = this.ctx.storage.sql;
    const recent = sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_reports
          WHERE reporter_install_key = ? AND created_at_ms > ?`,
        input.reporterInstallKey,
        input.serverNowMs - 60 * 60 * 1_000,
      )
      .toArray()[0]?.count ?? 0;
    if (recent >= REPORTS_PER_HOUR) return { status: "RATE_LIMITED" };
    sql.exec(
      `INSERT INTO prototype_reports(
        report_id, created_at_ms, status, reason, room_code, game_id, round_number,
        reporter_install_key, target_install_key, target_name, content_text,
        feedback_text, photo_key
      ) VALUES (?, ?, 'OPEN', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.reportId,
      input.serverNowMs,
      input.reason,
      input.roomCode,
      input.gameId,
      input.roundNumber,
      input.reporterInstallKey,
      input.targetInstallKey,
      input.targetName,
      input.contentText,
      input.feedbackText,
      input.photoKey,
    );
    await this.scheduleCleanup(input.serverNowMs);
    return { status: "RECORDED" };
  }

  async getPrototypeReport(reportId: string): Promise<PrototypeReportRecord | null> {
    const row = this.ctx.storage.sql
      .exec<ReportRow>(
        `SELECT report_id, status, reason, room_code, game_id, round_number,
                target_install_key, target_name, content_text, feedback_text,
                photo_key, created_at_ms
           FROM prototype_reports WHERE report_id = ?`,
        reportId,
      )
      .toArray()[0];
    return row === undefined ? null : toRecord(row);
  }

  /** "이용 정지" suspends the reported install; "문제없음" closes the report. */
  async resolvePrototypeReport(input: {
    reportId: string;
    action: "SANCTION" | "DISMISS";
    serverNowMs: number;
  }): Promise<
    | { status: "OK" | "ALREADY_RESOLVED"; report: PrototypeReportRecord }
    | { status: "NOT_FOUND" }
  > {
    const report = await this.getPrototypeReport(input.reportId);
    if (report === null) return { status: "NOT_FOUND" };
    if (report.status !== "OPEN") return { status: "ALREADY_RESOLVED", report };
    const status = input.action === "SANCTION" ? "SANCTIONED" : "DISMISSED";
    this.ctx.storage.sql.exec(
      `UPDATE prototype_reports SET status = ?, resolved_at_ms = ? WHERE report_id = ?`,
      status,
      input.serverNowMs,
      input.reportId,
    );
    if (input.action === "SANCTION") {
      this.ctx.storage.sql.exec(
        `INSERT INTO prototype_sanctions(install_key, until_ms, report_id, created_at_ms)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(install_key) DO UPDATE SET
           until_ms = MAX(until_ms, excluded.until_ms),
           report_id = excluded.report_id`,
        report.targetInstallKey,
        input.serverNowMs + PROTOTYPE_SANCTION_MS,
        input.reportId,
        input.serverNowMs,
      );
    }
    return { status: "OK", report: { ...report, status } };
  }

  /** One call per admission: is this install suspended, and did the host block it? */
  async checkPrototypeAdmission(input: {
    installKey: string;
    hostInstallKey: string | null;
    serverNowMs: number;
  }): Promise<{ sanctioned: boolean; blockedByHost: boolean }> {
    const sql = this.ctx.storage.sql;
    const sanctioned = (sql
      .exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM prototype_sanctions WHERE install_key = ? AND until_ms > ?",
        input.installKey,
        input.serverNowMs,
      )
      .toArray()[0]?.count ?? 0) > 0;
    const blockedByHost = input.hostInstallKey !== null && input.hostInstallKey !== input.installKey &&
      (sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_blocks
            WHERE blocker_install_key = ? AND blocked_install_key = ?`,
          input.hostInstallKey,
          input.installKey,
        )
        .toArray()[0]?.count ?? 0) > 0;
    return { sanctioned, blockedByHost };
  }

  async addPrototypeBlock(input: {
    blockerInstallKey: string;
    blockedInstallKey: string;
    serverNowMs: number;
  }): Promise<void> {
    if (input.blockerInstallKey === input.blockedInstallKey) return;
    this.ctx.storage.sql.exec(
      `INSERT INTO prototype_blocks(blocker_install_key, blocked_install_key, created_at_ms)
       VALUES (?, ?, ?)
       ON CONFLICT(blocker_install_key, blocked_install_key)
       DO UPDATE SET created_at_ms = excluded.created_at_ms`,
      input.blockerInstallKey,
      input.blockedInstallKey,
      input.serverNowMs,
    );
    await this.scheduleCleanup(input.serverNowMs);
  }

  async prototypeBlockedInstallKeys(blockerInstallKey: string): Promise<string[]> {
    return this.ctx.storage.sql
      .exec<{ blocked_install_key: string }>(
        `SELECT blocked_install_key FROM prototype_blocks
          WHERE blocker_install_key = ? ORDER BY created_at_ms DESC LIMIT 200`,
        blockerInstallKey,
      )
      .toArray()
      .map((row) => row.blocked_install_key);
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const sql = this.ctx.storage.sql;
    const expiredPhotos = sql
      .exec<{ report_id: string; photo_key: string }>(
        `SELECT report_id, photo_key FROM prototype_reports
          WHERE photo_key IS NOT NULL AND created_at_ms <= ?`,
        now - REPORT_PHOTO_RETENTION_MS,
      )
      .toArray();
    if (expiredPhotos.length > 0) {
      await this.env.PROTOTYPE_PHOTOS.delete(expiredPhotos.map((row) => row.photo_key));
      for (const row of expiredPhotos) {
        sql.exec("UPDATE prototype_reports SET photo_key = NULL WHERE report_id = ?", row.report_id);
      }
    }
    const oldReportPhotos = sql
      .exec<{ photo_key: string }>(
        `SELECT photo_key FROM prototype_reports
          WHERE photo_key IS NOT NULL AND created_at_ms <= ?`,
        now - REPORT_RETENTION_MS,
      )
      .toArray();
    if (oldReportPhotos.length > 0) {
      await this.env.PROTOTYPE_PHOTOS.delete(oldReportPhotos.map((row) => row.photo_key));
    }
    sql.exec("DELETE FROM prototype_reports WHERE created_at_ms <= ?", now - REPORT_RETENTION_MS);
    sql.exec("DELETE FROM prototype_sanctions WHERE until_ms <= ?", now);
    sql.exec("DELETE FROM prototype_blocks WHERE created_at_ms <= ?", now - BLOCK_RETENTION_MS);
    await this.scheduleCleanup(now);
  }

  /** Wakes up when the oldest stored item is due for deletion. */
  private async scheduleCleanup(now: number): Promise<void> {
    const sql = this.ctx.storage.sql;
    const oldestPhoto = sql
      .exec<{ at: number | null }>(
        "SELECT MIN(created_at_ms) AS at FROM prototype_reports WHERE photo_key IS NOT NULL",
      )
      .toArray()[0]?.at ?? null;
    const oldestReport = sql
      .exec<{ at: number | null }>("SELECT MIN(created_at_ms) AS at FROM prototype_reports")
      .toArray()[0]?.at ?? null;
    const nextSanction = sql
      .exec<{ at: number | null }>("SELECT MIN(until_ms) AS at FROM prototype_sanctions")
      .toArray()[0]?.at ?? null;
    const oldestBlock = sql
      .exec<{ at: number | null }>("SELECT MIN(created_at_ms) AS at FROM prototype_blocks")
      .toArray()[0]?.at ?? null;
    const candidates = [
      oldestPhoto === null ? null : oldestPhoto + REPORT_PHOTO_RETENTION_MS,
      oldestReport === null ? null : oldestReport + REPORT_RETENTION_MS,
      nextSanction,
      oldestBlock === null ? null : oldestBlock + BLOCK_RETENTION_MS,
    ].filter((value): value is number => value !== null);
    if (candidates.length === 0) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.setAlarm(Math.max(now + 1_000, Math.min(...candidates)));
  }
}
