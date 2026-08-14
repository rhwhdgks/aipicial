import { DurableObject } from "cloudflare:workers";

import { serviceNotReady } from "../shared/http";

export interface PrototypeQuotaRule {
  readonly key: string;
  readonly limit: number;
  readonly windowMs: number;
  readonly amount?: number;
}

export type PrototypeQuotaResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterMs: number };

export class CostGateDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS prototype_quota_buckets (
        quota_key TEXT NOT NULL,
        window_start_ms INTEGER NOT NULL,
        used INTEGER NOT NULL CHECK (used >= 0),
        PRIMARY KEY (quota_key, window_start_ms)
      ) STRICT`,
    );
  }

  async reservePrototypeQuota(input: {
    readonly serverNowMs: number;
    readonly rules: readonly PrototypeQuotaRule[];
  }): Promise<PrototypeQuotaResult> {
    if (
      !Number.isSafeInteger(input.serverNowMs) || input.serverNowMs < 0 ||
      !Array.isArray(input.rules) || input.rules.length < 1 || input.rules.length > 12
    ) {
      return { allowed: false, retryAfterMs: 60_000 };
    }
    const rules = input.rules.map((rule) => ({
      key: rule.key,
      limit: rule.limit,
      windowMs: rule.windowMs,
      amount: rule.amount ?? 1,
    }));
    if (rules.some((rule) =>
      typeof rule.key !== "string" || rule.key.length < 1 || rule.key.length > 200 ||
      !Number.isSafeInteger(rule.limit) || rule.limit < 1 || rule.limit > 1_000_000 ||
      !Number.isSafeInteger(rule.windowMs) || rule.windowMs < 1_000 ||
      rule.windowMs > 31 * 24 * 60 * 60 * 1_000 ||
      !Number.isSafeInteger(rule.amount) || rule.amount < 1 || rule.amount > rule.limit
    )) {
      return { allowed: false, retryAfterMs: 60_000 };
    }

    return this.ctx.storage.transactionSync((): PrototypeQuotaResult => {
      let retryAfterMs = 0;
      const buckets = rules.map((rule) => {
        const windowStartMs = Math.floor(input.serverNowMs / rule.windowMs) * rule.windowMs;
        const used = this.ctx.storage.sql
          .exec<{ used: number }>(
            `SELECT used FROM prototype_quota_buckets
              WHERE quota_key = ? AND window_start_ms = ?`,
            rule.key,
            windowStartMs,
          )
          .toArray()[0]?.used ?? 0;
        if (used + rule.amount > rule.limit) {
          retryAfterMs = Math.max(
            retryAfterMs,
            windowStartMs + rule.windowMs - input.serverNowMs,
          );
        }
        return { ...rule, windowStartMs, used };
      });
      if (retryAfterMs > 0) {
        const aiDenials = buckets
          .filter((bucket) =>
            bucket.key.startsWith("AI:") && bucket.used + bucket.amount > bucket.limit
          )
          .map((bucket) => ({
            scope: bucket.key === "AI:global:day"
              ? "GLOBAL_DAY"
              : bucket.key.startsWith("AI:room:")
                ? "ROOM_DAY"
                : bucket.key.startsWith("AI:round:") ? "ROUND" : "OTHER",
            used: bucket.used,
            requested: bucket.amount,
            limit: bucket.limit,
          }));
        if (aiDenials.length > 0) {
          console.warn("prototype_ai_quota_denied", { aiDenials, retryAfterMs });
        }
        return { allowed: false, retryAfterMs };
      }

      for (const bucket of buckets) {
        this.ctx.storage.sql.exec(
          `INSERT INTO prototype_quota_buckets(quota_key, window_start_ms, used)
           VALUES (?, ?, ?)
           ON CONFLICT(quota_key, window_start_ms) DO UPDATE
             SET used = used + excluded.used`,
          bucket.key,
          bucket.windowStartMs,
          bucket.amount,
        );
      }
      this.ctx.storage.sql.exec(
        "DELETE FROM prototype_quota_buckets WHERE window_start_ms < ?",
        input.serverNowMs - 31 * 24 * 60 * 60 * 1_000,
      );
      return { allowed: true };
    });
  }

  async fetch(_request: Request): Promise<Response> {
    return serviceNotReady();
  }
}
