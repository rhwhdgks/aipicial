import { env, exports } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";

import { prototypeRoomHandle } from "../src/prototype/orchestrator";

interface CreatedRoom {
  readonly roomCode: string;
  readonly participantId: string;
  readonly token: string;
}

async function createRoom(displayName: string): Promise<CreatedRoom> {
  const response = await exports.default.fetch("https://prototype.test/dev/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId: crypto.randomUUID(),
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(201);
  return await response.json() as CreatedRoom;
}

async function action(
  room: CreatedRoom,
  name: "start" | "choice",
  body: Record<string, unknown>,
): Promise<Response> {
  return exports.default.fetch(
    `https://prototype.test/dev/api/rooms/${room.roomCode}/${name}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${room.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("text judge provider lease", () => {
  it.each([
    {
      gameId: "BAL" as const,
      displayName: "밸런스리스",
      expectedOutcome: "BAL_UNANIMOUS",
    },
    {
      gameId: "COOK" as const,
      displayName: "요리리스",
      expectedOutcome: "SCORED",
    },
  ])("does not dispatch the first $gameId provider request after quota outlives the lease", async ({
    gameId,
    displayName,
    expectedOutcome,
  }) => {
    const host = await createRoom(displayName);
    expect((await action(host, "start", { gameId })).status).toBe(200);
    if (gameId === "BAL") {
      expect((await action(host, "choice", { side: "A" })).status).toBe(200);
    }

    const providerFetch = vi.fn<typeof fetch>(async () => Response.json({}));
    vi.stubGlobal("fetch", providerFetch);
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    try {
      const observation = await runInDurableObject(room, async (instance, state) => {
        const mutableEnv = (instance as unknown as { env: Env }).env;
        const originalJudgeMode = mutableEnv.PROTOTYPE_JUDGE_MODE;
        const originalGeminiApiKey = mutableEnv.GEMINI_API_KEY;
        const originalCostGate = mutableEnv.COST_GATE_DO;
        const quotaStarted = deferred<void>();
        const quotaMayFinish = deferred<void>();
        let quotaReservationCount = 0;

        const fakeCostGate = {
          idFromName: () => originalCostGate.idFromName("prototype-global-v1"),
          get: () => ({
            reservePrototypeQuota: async () => {
              quotaReservationCount += 1;
              quotaStarted.resolve();
              await quotaMayFinish.promise;
              return { allowed: true as const };
            },
          }),
        } as unknown as Env["COST_GATE_DO"];

        mutableEnv.PROTOTYPE_JUDGE_MODE = "gemini";
        mutableEnv.GEMINI_API_KEY = "test-only-api-key-value";
        mutableEnv.COST_GATE_DO = fakeCostGate;

        state.storage.sql.exec(
          `INSERT INTO prototype_answers(
             round_id, participant_id, answer_text, submitted_at_ms
           ) VALUES ('prototype-round-1', ?, ?, ?)`,
          host.participantId,
          gameId === "BAL" ? "지금 바로 체감할 수 있어 더 설득력 있다" : "바삭한 김부각",
          Date.now(),
        );

        let judging: Promise<unknown> | undefined;
        try {
          judging = instance.judgePrototypeRound({
            participantId: host.participantId,
            serverNowMs: Date.now(),
          });
          await quotaStarted.promise;

          const expiredAtMs = Date.now() - 1;
          state.storage.sql.exec(
            "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
            expiredAtMs,
          );
          state.storage.sql.exec(
            `UPDATE due_events SET due_at_ms = ?
              WHERE event_kind = ? AND scope_id = 'prototype-round-1'`,
            expiredAtMs,
            gameId === "BAL"
              ? "PROTOTYPE_BAL_JUDGE_DEADLINE"
              : "PROTOTYPE_COOK_JUDGE_DEADLINE",
          );

          await instance.alarm();
          const atFallback = state.storage.sql
            .exec<{
              state: string;
              judge_mode: string;
              round_outcome: string | null;
            }>(
              `SELECT state, judge_mode, round_outcome
                 FROM prototype_game WHERE singleton_id = 1`,
            )
            .toArray()[0]!;
          const resultsAtFallback = state.storage.sql
            .exec<{ count: number }>(
              `SELECT COUNT(*) AS count FROM ${
                gameId === "BAL" ? "prototype_balance_results" : "prototype_cook_results"
              } WHERE round_id = 'prototype-round-1'`,
            )
            .toArray()[0]!.count;
          const judgeEventsAtFallback = state.storage.sql
            .exec<{ count: number }>(
              `SELECT COUNT(*) AS count FROM due_events
                WHERE event_kind = ? AND scope_id = 'prototype-round-1'`,
              gameId === "BAL"
                ? "PROTOTYPE_BAL_JUDGE_DEADLINE"
                : "PROTOTYPE_COOK_JUDGE_DEADLINE",
            )
            .toArray()[0]!.count;

          quotaMayFinish.resolve();
          await judging;

          const afterLateQuota = state.storage.sql
            .exec<{
              state: string;
              judge_mode: string;
              round_outcome: string | null;
            }>(
              `SELECT state, judge_mode, round_outcome
                 FROM prototype_game WHERE singleton_id = 1`,
            )
            .toArray()[0]!;
          const resultsAfterLateQuota = state.storage.sql
            .exec<{ count: number }>(
              `SELECT COUNT(*) AS count FROM ${
                gameId === "BAL" ? "prototype_balance_results" : "prototype_cook_results"
              } WHERE round_id = 'prototype-round-1'`,
            )
            .toArray()[0]!.count;

          return {
            atFallback,
            afterLateQuota,
            resultsAtFallback,
            resultsAfterLateQuota,
            judgeEventsAtFallback,
            quotaReservationCount,
          };
        } finally {
          quotaMayFinish.resolve();
          if (judging !== undefined) await judging.catch(() => undefined);
          mutableEnv.PROTOTYPE_JUDGE_MODE = originalJudgeMode;
          mutableEnv.GEMINI_API_KEY = originalGeminiApiKey;
          mutableEnv.COST_GATE_DO = originalCostGate;
        }
      });

      expect(observation.atFallback).toMatchObject({
        state: "RESULTS",
        judge_mode: "DETERMINISTIC_MOCK_FALLBACK",
        round_outcome: expectedOutcome,
      });
      expect(observation.resultsAtFallback).toBe(1);
      expect(observation.judgeEventsAtFallback).toBe(0);
      expect(observation.quotaReservationCount).toBe(1);
      expect(observation.afterLateQuota).toEqual(observation.atFallback);
      expect(observation.resultsAfterLateQuota).toBe(observation.resultsAtFallback);
      expect(providerFetch).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
