import { describe, expect, it, vi } from "vitest";

import {
  PROTOTYPE_ACT_MEDIA_RESOLUTION,
  PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST,
  PROTOTYPE_ACT_HEDGE_DELAY_MS,
  PROTOTYPE_ACT_REQUEST_TIMEOUT_MS,
  PROTOTYPE_BAL_HEDGE_DELAY_MS,
  PROTOTYPE_BAL_REQUEST_TIMEOUT_MS,
  PROTOTYPE_COOK_HEDGE_DELAY_MS,
  PROTOTYPE_COOK_REQUEST_TIMEOUT_MS,
  PROTOTYPE_GEMINI_MODEL,
  PrototypeGeminiError,
  judgeCookWithGemini,
  judgeActPhotoWithGemini,
  judgeActPhotosWithGemini,
  judgeObjPhotosWithGemini,
  judgeBalanceWithGemini,
  judgeSalWithGemini,
  prototypeActFeedback,
  prototypeActGeminiRequestCount,
  prototypeBalanceFeedback,
} from "../src/prototype/gemini-judge";

const candidates = [
  { participantId: "p1", answer: "월요일이 먼저 사표를 냈다" },
  { participantId: "p2", answer: "알람도 나를 포기했다" },
] as const;

function geminiResponse(scores: unknown): Response {
  return Response.json({
    candidates: [
      {
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ scores }) }] },
      },
    ],
  });
}

function balanceGeminiResponse(participantId = "p1"): Response {
  return Response.json({
    candidates: [{
      finishReason: "STOP",
      content: { parts: [{ text: JSON.stringify({ personalScores: [{
        participantId,
        persuasive: 32,
        hardToRebut: 23,
        novelAngle: 13,
        concisePoint: 9,
        feedback: "핵심 근거가 선택의 장점을 분명하게 만듭니다.",
      }] }) }] },
    }],
  });
}

function cookGeminiResponse(participantId = "p1"): Response {
  return Response.json({
    candidates: [{
      finishReason: "STOP",
      content: { parts: [{ text: JSON.stringify({ judgments: [{
        participantId,
        verdict: "PASS",
        reason: "열이 재료의 향을 살려 음식의 균형을 맞추니 통과예요.",
      }] }) }] },
    }],
  });
}

describe("prototype Gemini judge adapter", () => {
  it("pins the default ACT provider timeout", () => {
    expect(PROTOTYPE_ACT_REQUEST_TIMEOUT_MS).toBe(22_000);
    expect(PROTOTYPE_ACT_HEDGE_DELAY_MS).toBe(4_000);
    // A hedged pair has to finish inside the Room's 55s ACT judge deadline
    // (PROTOTYPE_ACT_JUDGE_TIMEOUT_MS) with room left for R2 reads, the
    // CostGate reservation, result persistence and photo cleanup.
    expect(PROTOTYPE_ACT_HEDGE_DELAY_MS + PROTOTYPE_ACT_REQUEST_TIMEOUT_MS)
      .toBeLessThanOrEqual(48_000);
    // The hedge has to start well before the first attempt gives up, or the
    // second draw is not a hedge at all.
    expect(PROTOTYPE_ACT_HEDGE_DELAY_MS * 4)
      .toBeLessThan(PROTOTYPE_ACT_REQUEST_TIMEOUT_MS);
  });

  it("reports anonymous ACT Gemini phase timing for a successful request", async () => {
    const timings: Array<Record<string, unknown>> = [];
    await judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "목 뒤에 얼음이 닿은 순간",
      photos: [{
        participantId: "actor-1",
        jpeg: new Uint8Array([0xff, 0xd8, 0x01, 0xff, 0xd9]),
      }],
      onAttemptTiming: (timing) => timings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ scores: [{
            participantId: "actor-1",
            topicClear: 40,
            expression: 25,
            creativeFun: 8,
            observation: "눈썹과 입꼬리가 동시에 움직입니다.",
            feedback: "얼음이 닿은 순간의 긴장이 읽힙니다.",
            safetyFlag: "ALLOW",
          }] }) }] },
        }],
      }, { headers: { "Server-Timing": "gfet4t7; dur=12.5" } }),
    });

    expect(timings).toHaveLength(1);
    expect(timings[0]).toMatchObject({
      outcome: "OK",
      chunkPhotoCount: 1,
      providerServerMs: 12.5,
      timeoutBudgetMs: PROTOTYPE_ACT_REQUEST_TIMEOUT_MS,
      timedOut: false,
      httpStatusClass: "2xx",
    });
    expect(timings[0]!.requestBytesBucket).toEqual(expect.any(Number));
    expect(timings[0]!.requestBytes).toBeUndefined();
    expect(timings[0]!.attemptTotalMs).toEqual(expect.any(Number));
  });

  it("reports timeout and network failures before Gemini headers", async () => {
    const timeoutTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 5,
      onAttemptTiming: (timing) => timeoutTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async (_input, init) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      }),
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
    expect(timeoutTimings[0]).toMatchObject({
      outcome: "TIMEOUT_BEFORE_HEADERS",
      timedOut: true,
      fetchHeadersMs: 0,
      timeoutBudgetMs: 5,
      httpStatusClass: "none",
    });

    const networkTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => networkTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => { throw new Error("connection failed"); },
    })).rejects.toMatchObject({ message: "GEMINI_NETWORK_OR_TIMEOUT" });
    expect(networkTimings[0]).toMatchObject({
      outcome: "NETWORK_BEFORE_HEADERS",
      timedOut: false,
      fetchHeadersMs: 0,
      httpStatusClass: "none",
    });
  });

  it("hedges one slow ACT request and keeps the first valid result", async () => {
    let calls = 0;
    let hedgeChecks = 0;
    const outcomes: string[] = [];
    const scores = [{
      participantId: "actor-1",
      topicClear: 42,
      expression: 27,
      creativeFun: 8,
      observation: "표정과 자세가 동시에 굳어 있습니다.",
      feedback: "당황한 순간이 사진 안에서 바로 읽힙니다.",
      safetyFlag: "ALLOW",
    }];

    const result = await judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "갑자기 발표자로 지목된 순간",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 50,
      hedgeDelayMs: 2,
      beforeHedge: () => {
        hedgeChecks += 1;
        return true;
      },
      onAttemptTiming: (timing) => outcomes.push(timing.outcome),
      fetcher: async (_request, init) => {
        calls += 1;
        if (calls === 2) return geminiResponse(scores);
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new Error("hedge loser aborted")),
            { once: true },
          );
        });
      },
    });

    expect(result[0]).toMatchObject({ participantId: "actor-1", topicClear: 42 });
    expect(calls).toBe(2);
    expect(hedgeChecks).toBe(1);
    expect(outcomes.sort()).toEqual(["CANCELLED_HEDGE_LOSER", "OK"]);
  });

  it("does not hedge when the first ACT request settles before the delay", async () => {
    let calls = 0;
    let hedgeChecks = 0;
    const scores = [{
      participantId: "actor-1",
      topicClear: 35,
      expression: 24,
      creativeFun: 7,
      observation: "시선이 한쪽으로 멈춰 있습니다.",
      feedback: "상황은 분명하지만 한 끗 더 과감해도 됩니다.",
      safetyFlag: "ALLOW",
    }];

    await judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      hedgeDelayMs: 20,
      beforeHedge: () => {
        hedgeChecks += 1;
        return true;
      },
      fetcher: async () => {
        calls += 1;
        return geminiResponse(scores);
      },
    });

    expect(calls).toBe(1);
    expect(hedgeChecks).toBe(0);
  });

  it("retries a fast provider failure without waiting for the hedge delay", async () => {
    let calls = 0;
    let hedgeChecks = 0;
    const startedAt: number[] = [];
    const outcomes: string[] = [];
    const scores = [{
      participantId: "actor-1",
      topicClear: 38,
      expression: 25,
      creativeFun: 9,
      observation: "어깨가 귀까지 올라가 있습니다.",
      feedback: "굳은 어깨가 상황을 그대로 설명합니다.",
      safetyFlag: "ALLOW",
    }];

    const result = await judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 200,
      // The delay never elapses; only the failed first attempt can start the
      // second request, after a short wait for the provider burst to pass.
      hedgeDelayMs: 10_000,
      retryDelayMs: 60,
      beforeHedge: () => {
        hedgeChecks += 1;
        return true;
      },
      onAttemptTiming: (timing) => outcomes.push(timing.outcome),
      fetcher: async () => {
        calls += 1;
        startedAt.push(Date.now());
        if (calls === 1) return new Response("upstream unavailable", { status: 503 });
        return geminiResponse(scores);
      },
    });

    expect(result[0]).toMatchObject({ participantId: "actor-1", topicClear: 38 });
    expect(calls).toBe(2);
    expect(hedgeChecks).toBe(1);
    expect(outcomes.sort()).toEqual(["HTTP_5XX", "OK"]);
    expect(startedAt[1]! - startedAt[0]!).toBeGreaterThanOrEqual(50);
  });

  it("does not retry an ACT request the provider rejected outright", async () => {
    let calls = 0;
    let hedgeChecks = 0;

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 200,
      hedgeDelayMs: 10_000,
      beforeHedge: () => {
        hedgeChecks += 1;
        return true;
      },
      fetcher: async () => {
        calls += 1;
        return new Response("bad request", { status: 400 });
      },
    })).rejects.toMatchObject({ message: "GEMINI_REQUEST_REJECTED" });

    expect(calls).toBe(1);
    expect(hedgeChecks).toBe(0);
  });

  it("keeps one request when the room denies the ACT hedge", async () => {
    let calls = 0;
    let hedgeChecks = 0;

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 12,
      hedgeDelayMs: 2,
      beforeHedge: () => {
        hedgeChecks += 1;
        return false;
      },
      fetcher: async (_request, init) => {
        calls += 1;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("timeout")), {
            once: true,
          });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });

    expect(calls).toBe(1);
    expect(hedgeChecks).toBe(1);
  });

  it("makes a safety block terminal after hedging and never starts a third request", async () => {
    let calls = 0;
    const outcomes: string[] = [];

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 50,
      hedgeDelayMs: 2,
      beforeHedge: () => true,
      onAttemptTiming: (timing) => outcomes.push(timing.outcome),
      fetcher: async (_request, init) => {
        calls += 1;
        if (calls === 2) {
          return Response.json({ promptFeedback: { blockReason: "SAFETY" } });
        }
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("cancelled")), {
            once: true,
          });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });

    expect(calls).toBe(2);
    expect(outcomes.sort()).toEqual(["CANCELLED_HEDGE_LOSER", "SAFETY_BLOCK"]);
  });

  it("pins the text-game hedge budgets and does not hedge a fast BAL or COOK result", async () => {
    expect(PROTOTYPE_BAL_HEDGE_DELAY_MS).toBe(5_000);
    expect(PROTOTYPE_BAL_REQUEST_TIMEOUT_MS).toBe(15_000);
    expect(PROTOTYPE_COOK_HEDGE_DELAY_MS).toBe(5_000);
    expect(PROTOTYPE_COOK_REQUEST_TIMEOUT_MS).toBe(15_000);

    let balanceCalls = 0;
    let balanceChecks = 0;
    await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 20,
      beforeHedge: () => { balanceChecks += 1; return true; },
      fetcher: async () => {
        balanceCalls += 1;
        return balanceGeminiResponse();
      },
    });
    expect(balanceCalls).toBe(1);
    expect(balanceChecks).toBe(0);

    let cookCalls = 0;
    let cookChecks = 0;
    await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "p1",
        ingredient: "두부",
        judgmentStyle: "CONVENTIONAL_NORMAL",
      }],
      hedgeDelayMs: 20,
      beforeHedge: () => { cookChecks += 1; return true; },
      fetcher: async () => {
        cookCalls += 1;
        return cookGeminiResponse();
      },
    });
    expect(cookCalls).toBe(1);
    expect(cookChecks).toBe(0);
  });

  it.each(["BAL", "COOK"] as const)(
    "rejects an expired %s absolute deadline before provider fetch",
    async (gameId) => {
      const fetcher = vi.fn<typeof fetch>(async () => {
        throw new Error("expired deadline must not fetch");
      });
      const common = {
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        deadlineAtMs: Date.now() - 1,
        fetcher,
      } as const;
      const pending = gameId === "BAL"
        ? judgeBalanceWithGemini({
            ...common,
            optionA: "매일 작은 혜택",
            optionB: "가끔 큰 혜택",
            candidates: [{
              participantId: "p1",
              selectedOption: "A",
              argument: "매일 쓸 수 있다",
            }],
          })
        : judgeCookWithGemini({
            ...common,
            foodName: "김치찌개",
            candidates: [{
              participantId: "p1",
              ingredient: "두부",
              judgmentStyle: "CONVENTIONAL_NORMAL",
            }],
          });

      await expect(pending).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it.each(["BAL", "COOK"] as const)(
    "clamps both %s attempts to one absolute deadline",
    async (gameId) => {
      const deadlineAtMs = Date.now() + 200;
      const abortedAtMs: number[] = [];
      const fetcher: typeof fetch = async (_request, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            abortedAtMs.push(Date.now());
            reject(new Error("absolute deadline reached"));
          }, { once: true });
        });
      const common = {
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        deadlineAtMs,
        timeoutMs: 1_000,
        hedgeDelayMs: 5,
        beforeHedge: () => true,
        fetcher,
      } as const;
      const pending = gameId === "BAL"
        ? judgeBalanceWithGemini({
            ...common,
            optionA: "매일 작은 혜택",
            optionB: "가끔 큰 혜택",
            candidates: [{
              participantId: "p1",
              selectedOption: "A",
              argument: "매일 쓸 수 있다",
            }],
          })
        : judgeCookWithGemini({
            ...common,
            foodName: "김치찌개",
            candidates: [{
              participantId: "p1",
              ingredient: "두부",
              judgmentStyle: "CONVENTIONAL_NORMAL",
            }],
          });

      await expect(pending).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
      expect(abortedAtMs).toHaveLength(2);
      for (const abortedAt of abortedAtMs) {
        expect(abortedAt).toBeGreaterThanOrEqual(deadlineAtMs - 10);
        expect(abortedAt).toBeLessThan(deadlineAtMs + 150);
      }
    },
  );

  it("hedges the same BAL batch and aborts the slow loser", async () => {
    let calls = 0;
    let loserAborted = false;
    const bodies: string[] = [];
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 2,
      timeoutMs: 40,
      beforeHedge: () => true,
      fetcher: async (_request, init) => {
        calls += 1;
        bodies.push(String(init?.body));
        if (calls === 2) return balanceGeminiResponse();
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            loserAborted = true;
            reject(new Error("loser aborted"));
          }, { once: true });
        });
      },
    });
    expect(result.personalScores[0]?.participantId).toBe("p1");
    expect(calls).toBe(2);
    expect(bodies[0]).toBe(bodies[1]);
    expect(loserAborted).toBe(true);
  });

  it("hedges the same COOK batch and aborts the slow loser", async () => {
    let calls = 0;
    let loserAborted = false;
    const bodies: string[] = [];
    const result = await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "p1",
        ingredient: "두부",
        judgmentStyle: "CONVENTIONAL_NORMAL",
      }],
      hedgeDelayMs: 2,
      timeoutMs: 40,
      beforeHedge: () => true,
      fetcher: async (_request, init) => {
        calls += 1;
        bodies.push(String(init?.body));
        if (calls === 2) return cookGeminiResponse();
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            loserAborted = true;
            reject(new Error("loser aborted"));
          }, { once: true });
        });
      },
    });

    expect(result[0]?.participantId).toBe("p1");
    expect(calls).toBe(2);
    expect(bodies[0]).toBe(bodies[1]);
    expect(loserAborted).toBe(true);
  });

  it("keeps the COOK timeout active while reading the response body", async () => {
    const delayed = cookGeminiResponse();
    const originalText = delayed.text.bind(delayed);
    Object.defineProperty(delayed, "text", {
      value: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return originalText();
      },
    });

    await expect(judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "p1",
        ingredient: "두부",
        judgmentStyle: "CONVENTIONAL_NORMAL",
      }],
      timeoutMs: 5,
      fetcher: async () => delayed,
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
  });

  it("keeps one text request when the Room denies the hedge", async () => {
    let calls = 0;
    let checks = 0;
    await expect(judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 2,
      timeoutMs: 12,
      beforeHedge: () => { checks += 1; return false; },
      fetcher: async (_request, init) => {
        calls += 1;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("timeout")), {
            once: true,
          });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
    expect(calls).toBe(1);
    expect(checks).toBe(1);
  });

  it("waits briefly, then retries a BAL batch that failed fast with a provider 5xx", async () => {
    let calls = 0;
    let checks = 0;
    const startedAt: number[] = [];
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 10_000,
      retryDelayMs: 60,
      timeoutMs: 1_000,
      beforeHedge: () => { checks += 1; return true; },
      fetcher: async () => {
        calls += 1;
        startedAt.push(Date.now());
        if (calls === 1) return new Response("upstream unavailable", { status: 503 });
        return balanceGeminiResponse();
      },
    });
    expect(result.personalScores[0]?.participantId).toBe("p1");
    expect(calls).toBe(2);
    expect(checks).toBe(1);
    expect(startedAt[1]! - startedAt[0]!).toBeGreaterThanOrEqual(50);
  });

  it("stops a text judge after three fast provider 5xx responses", async () => {
    let calls = 0;
    let checks = 0;
    await expect(judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{ participantId: "p1", ingredient: "두부", judgmentStyle: "CONVENTIONAL_NORMAL" }],
      hedgeDelayMs: 10_000,
      retryDelayMs: 5,
      timeoutMs: 1_000,
      beforeHedge: () => { checks += 1; return true; },
      fetcher: async () => {
        calls += 1;
        return new Response("upstream unavailable", { status: 503 });
      },
    })).rejects.toMatchObject({ message: "GEMINI_PROVIDER_UNAVAILABLE" });
    expect(calls).toBe(3);
    expect(checks).toBe(2);
  });

  it("does not retry a text 5xx without Room permission for another request", async () => {
    for (const beforeHedge of [undefined, () => false]) {
      let calls = 0;
      await expect(judgeBalanceWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        optionA: "매일 작은 혜택",
        optionB: "가끔 큰 혜택",
        candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
        hedgeDelayMs: 10_000,
        retryDelayMs: 5,
        timeoutMs: 1_000,
        beforeHedge,
        fetcher: async () => {
          calls += 1;
          return new Response("upstream unavailable", { status: 503 });
        },
      })).rejects.toMatchObject({ message: "GEMINI_PROVIDER_UNAVAILABLE" });
      expect(calls).toBe(1);
    }
  });

  it("does not retry a text request the provider rejected outright", async () => {
    let calls = 0;
    await expect(judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 10_000,
      retryDelayMs: 5,
      timeoutMs: 1_000,
      beforeHedge: () => true,
      fetcher: async () => {
        calls += 1;
        return new Response("bad request", { status: 400 });
      },
    })).rejects.toMatchObject({ message: "GEMINI_REQUEST_REJECTED" });
    expect(calls).toBe(1);
  });

  it("returns the first BAL result even if the hedge quota check never settles", async () => {
    let calls = 0;
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 2,
      timeoutMs: 40,
      beforeHedge: () => new Promise<boolean>(() => {}),
      fetcher: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return balanceGeminiResponse();
      },
    });

    expect(result.personalScores[0]?.participantId).toBe("p1");
    expect(calls).toBe(1);
  });

  it("enforces the BAL no-header timeout even when a fetcher ignores AbortSignal", async () => {
    await expect(judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      timeoutMs: 5,
      fetcher: async () => new Promise<Response>(() => {}),
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
  });

  it("treats the first observed BAL safety block as terminal and stops at two attempts", async () => {
    let safetyCalls = 0;
    let safetyLoserAborted = false;
    await expect(judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 2,
      timeoutMs: 40,
      beforeHedge: () => true,
      fetcher: async (_request, init) => {
        safetyCalls += 1;
        if (safetyCalls === 2) return Response.json({ promptFeedback: { blockReason: "SAFETY" } });
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            safetyLoserAborted = true;
            reject(new Error("safety loser aborted"));
          }, { once: true });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });
    expect(safetyCalls).toBe(2);
    expect(safetyLoserAborted).toBe(true);

    let failedCalls = 0;
    await expect(judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택",
      optionB: "가끔 큰 혜택",
      candidates: [{ participantId: "p1", selectedOption: "A", argument: "매일 쓸 수 있다" }],
      hedgeDelayMs: 2,
      timeoutMs: 18,
      beforeHedge: () => true,
      fetcher: async (_request, init) => {
        failedCalls += 1;
        if (failedCalls === 2) throw new Error("second attempt failed");
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("first timeout")), {
            once: true,
          });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
    expect(failedCalls).toBe(2);
  });

  it("stops after two failed ACT hedge attempts", async () => {
    let calls = 0;

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 20,
      hedgeDelayMs: 2,
      beforeHedge: () => true,
      fetcher: async (_request, init) => {
        calls += 1;
        if (calls === 2) throw new Error("second attempt network failure");
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("first timeout")), {
            once: true,
          });
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });

    expect(calls).toBe(2);
  });

  it("reports HTTP status and response body read failures without storing provider body", async () => {
    const httpTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => httpTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => new Response(JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED" } }), {
        status: 429,
        headers: { "Server-Timing": "gfet4t7; dur=9" },
      }),
    })).rejects.toMatchObject({ message: "GEMINI_RATE_LIMITED" });
    expect(httpTimings[0]).toMatchObject({
      outcome: "HTTP_4XX",
      httpStatusClass: "4xx",
      providerServerMs: 9,
    });

    const bodyTimings: Array<Record<string, unknown>> = [];
    const bodyFailure = new Response(null, { status: 429 });
    Object.defineProperty(bodyFailure, "text", {
      value: async () => { throw new Error("body read failed"); },
    });
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => bodyTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => bodyFailure,
    })).rejects.toMatchObject({ message: "GEMINI_RATE_LIMITED" });
    expect(bodyTimings[0]).toMatchObject({
      outcome: "BODY_READ",
      httpStatusClass: "4xx",
    });
  });

  it("separates provider envelope parsing from generated score parsing", async () => {
    const responseTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => responseTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => new Response("not-json", { status: 200 }),
    })).rejects.toMatchObject({ message: "GEMINI_RESPONSE_INVALID_JSON" });
    expect(responseTimings[0]).toMatchObject({ outcome: "RESPONSE_PARSE" });

    const scoreTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => scoreTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: "not-score-json" }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_ACT_INVALID_JSON" });
    expect(scoreTimings[0]).toMatchObject({ outcome: "SCORE_PARSE" });
  });

  it("records valid safety blocks and empty responses as distinct outcomes", async () => {
    const safetyTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => safetyTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => Response.json({
        promptFeedback: { blockReason: "SAFETY" },
      }),
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });
    expect(safetyTimings[0]).toMatchObject({
      outcome: "SAFETY_BLOCK",
      httpStatusClass: "2xx",
    });

    const emptyTimings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => emptyTimings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP" }] }),
    })).rejects.toMatchObject({ message: "GEMINI_RESPONSE_EMPTY" });
    expect(emptyTimings[0]).toMatchObject({ outcome: "RESPONSE_VALIDATION" });
  });

  it("classifies non-4xx/5xx HTTP responses as HTTP_OTHER", async () => {
    const timings: Array<Record<string, unknown>> = [];
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      onAttemptTiming: (timing) => timings.push(timing as unknown as Record<string, unknown>),
      fetcher: async () => new Response("redirect", {
        status: 302,
        headers: { "Server-Timing": "gfet4t7; dur=not-a-number" },
      }),
    })).rejects.toMatchObject({ message: "GEMINI_REQUEST_REJECTED" });
    expect(timings[0]).toMatchObject({
      outcome: "HTTP_OTHER",
      httpStatusClass: "other",
      providerServerMs: null,
    });
  });

  it("keeps the absolute timeout through the response body and isolates timing callbacks", async () => {
    let observedTiming: Record<string, unknown> | undefined;
    const responseBody = JSON.stringify({
      candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ scores: [{
          participantId: "actor-1",
          topicClear: 40,
          expression: 25,
          creativeFun: 8,
          observation: "눈썹과 입꼬리가 동시에 움직입니다.",
          feedback: "장면의 긴장이 읽힙니다.",
          safetyFlag: "ALLOW",
        }] }) }] },
      }],
    });
    const delayedResponse = new Response(responseBody, {
      status: 200,
      headers: { "Server-Timing": "gfet4t7; dur=garbled" },
    });
    Object.defineProperty(delayedResponse, "text", {
      value: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return responseBody;
      },
    });

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos: [{ participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
      timeoutMs: 5,
      onAttemptTiming: (timing) => {
        observedTiming = timing as unknown as Record<string, unknown>;
        throw new Error("metrics callback must be isolated");
      },
      fetcher: async () => delayedResponse,
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });

    expect(observedTiming).toMatchObject({
      outcome: "TIMEOUT_DURING_BODY",
      timedOut: true,
      timeoutBudgetMs: 5,
      providerServerMs: null,
      httpStatusClass: "2xx",
    });
    expect(observedTiming?.attemptTotalMs).toEqual(expect.any(Number));
    expect(observedTiming?.attemptTotalMs as number).toBeGreaterThanOrEqual(5);
    expect(observedTiming?.attemptTotalMs as number).toBeLessThan(20);
  });

  it("accepts an exact structured response and restores canonical candidate order", async () => {
    let capturedRequest: RequestInit | undefined;
    const fetcher: typeof fetch = async (_input, init) => {
      capturedRequest = init;
      return geminiResponse([
        {
          participantId: "p2",
          goalFlip: 31,
          wit: 29,
          surpriseFit: 17,
          concise: 5,
          feedback: "짧고 엉뚱한 결론이 제대로 꽂혔어요.",
        },
        {
          participantId: "p1",
          goalFlip: 35,
          wit: 26,
          surpriseFit: 15,
          concise: 5,
          feedback: "상황을 뒤집는 방식이 영리했어요.",
        },
      ]);
    };
    const result = await judgeSalWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "회사가 사라진 이유는?",
      candidates,
      fetcher,
    });
    expect(result.map((score) => score.participantId)).toEqual(["p1", "p2"]);
    expect(result[0]).toMatchObject({ goalFlip: 35, concise: 5 });
    expect(capturedRequest?.headers).toMatchObject({ "x-goog-api-key": "test-only-api-key-value" });
    expect(String(capturedRequest?.body)).toContain("responseJsonSchema");
  });

  it.each(["PIC", "BAL"] as const)("%s validates and discards only the provider meaning field", async (game) => {
    const invoke = async (extra: Record<string, unknown>) => {
      const row = game === "PIC"
        ? { participantId: "p1", goalFlip: 30, wit: 25, surpriseFit: 15, concise: 5, feedback: "제목이 장면의 정체를 바꿨다.", ...extra }
        : { participantId: "p1", persuasive: 30, hardToRebut: 20, novelAngle: 10, concisePoint: 8, feedback: "추위를 막을 대책이 있다.", ...extra };
      const fetcher: typeof fetch = async () => Response.json({ candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ [game === "PIC" ? "scores" : "personalScores"]: [row] }) }] },
      }] });
      if (game === "PIC") return judgeSalWithGemini({
        apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL, gameId: "PIC",
        prompt: "제목을 지어 주세요", sceneDescription: "책상 앞 고양이",
        candidates: [{ participantId: "p1", answer: "월급은 츄르" }], fetcher,
      });
      return (await judgeBalanceWithGemini({
        apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL,
        optionA: "평생 여름", optionB: "평생 겨울",
        candidates: [{ participantId: "p1", selectedOption: "B", argument: "추우면 더 입으면 된다" }], fetcher,
      })).personalScores;
    };
    const legacy = await invoke({});
    const withMeaning = await invoke({ meaning: "선택한 대상과 제출 내용 확인" });
    expect(withMeaning).toEqual(legacy);
    expect(withMeaning[0]).not.toHaveProperty("meaning");
    for (const meaning of ["", "  ", 1, null, {}, "가".repeat(161), "줄\n바꿈", "탭\t문자", "제어\u007f문자"]) {
      await expect(invoke({ meaning })).rejects.toMatchObject({ message: "GEMINI_SCHEMA_MEANING_VALUE" });
    }
    await expect(invoke({ meaning: "정상 설명", unexpected: true })).rejects.toMatchObject({
      message: game === "PIC" ? "GEMINI_SCHEMA_SCORE_SHAPE" : "GEMINI_BAL_PERSONAL_SHAPE",
    });
  });

  it.each(["NAM", "PIC"] as const)("%s calibrates the full range without remapping validated criteria", async (gameId) => {
    let body = "";
    const row = { participantId: "p1", goalFlip: 17, wit: 12, surpriseFit: 8, concise: 3, feedback: "이름부터 바쁘다." };
    const result = await judgeSalWithGemini({
      apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL, gameId,
      prompt: gameId === "NAM" ? "성은 마" : "제목을 지어 주세요",
      sceneDescription: gameId === "PIC" ? "책상 앞 고양이" : undefined,
      candidates: [{ participantId: "p1", answer: gameId === "NAM" ? "마감임박" : "월급은 츄르" }],
      fetcher: async (_input, init) => { body = String(init?.body); return geminiResponse([row]); },
    });
    expect(result).toEqual([row]);
    const instruction = JSON.parse(body).systemInstruction.parts[0].text as string;
    expect(instruction).toContain("0..19, 20..39, 40..59, 60..79, and 80..100");
    expect(instruction).toContain("aim for roughly one fifth in each region");
    expect(instruction).toContain("never a quota for the current round or request");
    expect(instruction).toContain("Equivalent evidence may tie");
    expect(instruction).not.toContain("Most submissions that contain a real joke belong here");
    expect(instruction).not.toContain("90..100: exceptional and rare");
  });

  it("keeps NAM strict and rejects provider meaning fields", async () => {
    await expect(judgeSalWithGemini({
      apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL, gameId: "NAM",
      prompt: "성은 마", candidates: [{ participantId: "p1", answer: "마감임박" }],
      fetcher: async () => geminiResponse([{
        participantId: "p1", goalFlip: 30, wit: 25, surpriseFit: 15, concise: 5,
        feedback: "이름부터 바쁘다.", meaning: "마감이 가깝다는 말",
      }]),
    })).rejects.toMatchObject({ message: "GEMINI_SCHEMA_SCORE_SHAPE" });
  });

  it.each(["NAM", "PIC", "BAL", "COOK", "ACT", "OBJ"] as const)("%s keeps prose targets advisory without newly truncating valid provider wording", async (game) => {
    const wording = "제출물에 담긴 구체적인 단서와 판단의 이유가 충분히 전달되므로 자연스러운 표현을 그대로 두는 편이 낫다는 설명까지 담겨 있어 통과예요.";
    expect(Array.from(wording).length).toBeGreaterThan(60);
    expect(Array.from(wording).length).toBeLessThanOrEqual(100);
    const participantId = "p1";
    const row = game === "BAL"
      ? {participantId,persuasive:25,hardToRebut:15,novelAngle:8,concisePoint:7,feedback:wording}
      : game === "COOK" ? {participantId,verdict:"PASS",reason:wording}
      : game === "ACT" ? {participantId,topicClear:30,expression:20,creativeFun:5,observation:"눈을 크게 뜨고 있다.",feedback:wording,safetyFlag:"ALLOW"}
      : game === "OBJ" ? {participantId,objectName:"컵",englishName:"cup",objectKind:"컵",matchesCondition:true,reason:wording,safetyFlag:"ALLOW"}
      : {participantId,goalFlip:25,wit:20,surpriseFit:12,concise:4,feedback:wording};
    const root = game === "BAL" ? "personalScores" : game === "COOK" ? "judgments" : "scores";
    const fetcher: typeof fetch = async () => Response.json({candidates:[{
      finishReason:"STOP",content:{parts:[{text:JSON.stringify({[root]:[row]})}]},
    }]});
    const shared = {apiKey:"test-only-api-key-value",model:PROTOTYPE_GEMINI_MODEL,fetcher};
    let actual: string | undefined;
    if (game === "NAM" || game === "PIC") actual = (await judgeSalWithGemini({
      ...shared,gameId:game,prompt:"성은 장",sceneDescription:game === "PIC" ? "책상 앞 고양이" : undefined,
      candidates:[{participantId,answer:"장기휴가"}],
    }))[0]?.feedback;
    else if (game === "BAL") actual = (await judgeBalanceWithGemini({
      ...shared,optionA:"여름",optionB:"겨울",candidates:[{participantId,selectedOption:"A",argument:"덜 껴입는다"}],
    })).personalScores[0]?.feedback;
    else if (game === "COOK") actual = (await judgeCookWithGemini({
      ...shared,foodName:"김치볶음밥",candidates:[{participantId,ingredient:"달걀",judgmentStyle:"CONVENTIONAL_NORMAL"}],
    }))[0]?.reason;
    else if (game === "ACT") actual = (await judgeActPhotosWithGemini({
      ...shared,prompt:"놀란 순간",photos:[{participantId,jpeg:new Uint8Array([255,216,255,217])}],
    }))[0]?.feedback;
    else actual = (await judgeObjPhotosWithGemini({
      ...shared,prompt:"ㅋ으로 시작하는 물건",photos:[{participantId,jpeg:new Uint8Array([255,216,255,217])}],
    }))[0]?.reason;
    expect(actual).toBe(wording);
  });

  it("keeps naming and picture-title roles distinct without copied joke references", async () => {
    const requests: Record<string, any> = {};
    for (const gameId of ["PIC", "NAM"] as const) {
      const result = await judgeSalWithGemini({
        apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL, gameId,
        prompt: gameId === "PIC" ? "그림에 제목을 붙여 주세요" : "성은 마",
        sceneDescription: gameId === "PIC" ? "책상 앞 고양이" : undefined,
        candidates: [{ participantId: "p1", answer: gameId === "PIC" ? "월급은 츄르" : "마감임박" }],
        fetcher: async (_url, init) => {
          requests[gameId] = JSON.parse(String(init?.body));
          return geminiResponse([{
            participantId: "p1", goalFlip: 30, wit: 25, surpriseFit: 15, concise: 5,
            feedback: "주어진 말에서 판정했다.",
          }]);
        },
      });
      expect(result[0]?.feedback).toBe("주어진 말에서 판정했다.");
    }
    const picture = requests.PIC.systemInstruction.parts[0].text;
    const naming = requests.NAM.systemInstruction.parts[0].text;
    expect(picture).toContain("A title may imagine a new context or use a metaphor");
    expect(picture).toContain("제목의 의미를 유지하되 비유와 말투는 자유롭게 한다");
    expect(picture).not.toContain("말투 예시");
    expect(picture).not.toContain("예시의 문장·소재");
    expect(naming).not.toContain("예시의 문장·소재");
    expect(naming).toContain("제출한 이름에서 근거를 찾는다");
    const schema = (request: any) => request.generationConfig.responseJsonSchema.properties.scores.items.properties;
    expect(schema(requests.PIC).feedback.description).toContain("점수의 핵심 근거와 일치한다");
    expect(schema(requests.NAM).feedback.description).toContain("칭찬과 비판을 억지로 함께 넣지 않는다");
    expect(schema(requests.PIC).goalFlip).toEqual(schema(requests.NAM).goalFlip);
    expect(requests.PIC.generationConfig.maxOutputTokens).toBe(requests.NAM.generationConfig.maxOutputTokens);
    expect(requests.PIC.generationConfig.thinkingConfig).toEqual(requests.NAM.generationConfig.thinkingConfig);
  });

  it("rejects duplicates, extra fields, and out-of-range values", async () => {
    const fetcher = vi.fn(async () =>
      geminiResponse([
        {
          participantId: "p1",
          goalFlip: 41,
          wit: 20,
          surpriseFit: 10,
          concise: 5,
          feedback: "범위를 벗어남",
          total: 76,
        },
        {
          participantId: "p1",
          goalFlip: 30,
          wit: 20,
          surpriseFit: 10,
          concise: 5,
          feedback: "중복",
        },
      ]),
    );
    await expect(
      judgeSalWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        prompt: "질문",
        candidates,
        fetcher,
      }),
    ).rejects.toBeInstanceOf(PrototypeGeminiError);
  });

  it("does not expose provider error bodies", async () => {
    const fetcher = vi.fn(async () => new Response("sensitive provider body", { status: 429 }));
    await expect(
      judgeSalWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        prompt: "질문",
        candidates,
        fetcher,
      }),
    ).rejects.toMatchObject({ message: "GEMINI_RATE_LIMITED" });
  });

  it("accepts exact personal scores without exposing team population to a second scorer", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            personalScores: [
              {
                participantId: "p3",
                persuasive: 29,
                hardToRebut: 24,
                novelAngle: 16,
                concisePoint: 9,
                feedback: "기능 범위를 근거로 선택의 실용성을 설명했습니다.",
              },
              {
                participantId: "p1",
                persuasive: 33,
                hardToRebut: 23,
                novelAngle: 14,
                concisePoint: 8,
                feedback: "비상 연락 가능성이 선택의 우위를 분명하게 만듭니다.",
              },
              {
                participantId: "p2",
                persuasive: 31,
                hardToRebut: 22,
                novelAngle: 15,
                concisePoint: 9,
                feedback: "충전 부담이라는 약점을 구체적으로 지적했습니다.",
              },
            ],
          }) }] },
        }],
      });
    };
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "통화만 되지만 절대 꺼지지 않기",
      optionB: "모든 앱이 되지만 2kg이기",
      candidates: [
        { participantId: "p1", selectedOption: "A", argument: "비상 연락이 보장된다" },
        { participantId: "p2", selectedOption: "A", argument: "충전 걱정이 없다" },
        { participantId: "p3", selectedOption: "B", argument: "모든 기능이 더 유용하다" },
      ],
      fetcher,
    });
    expect(result.personalScores.map((score) => score.participantId)).toEqual(["p1", "p2", "p3"]);
    expect(result.personalScores[0]?.feedback).toBe(
      "비상 연락 가능성이 선택의 우위를 분명하게 만듭니다.",
    );
    expect(requestBody).toContain("personalCandidates");
    const balanceRequest = JSON.parse(requestBody);
    const balanceData = JSON.parse(balanceRequest.contents[0].parts[0].text.split("\n").slice(1).join("\n"));
    expect(balanceData.personalCandidates.map((row: any) => [row.selectedOption, row.selectedOptionText, row.opposingOptionText])).toEqual([
      ["A", "통화만 되지만 절대 꺼지지 않기", "모든 앱이 되지만 2kg이기"],
      ["A", "통화만 되지만 절대 꺼지지 않기", "모든 앱이 되지만 2kg이기"],
      ["B", "모든 앱이 되지만 2kg이기", "통화만 되지만 절대 꺼지지 않기"],
    ]);
    const balanceProperties = balanceRequest.generationConfig.responseJsonSchema.properties.personalScores.items.properties;
    expect(Object.keys(balanceProperties)).toEqual([
      "participantId", "meaning", "persuasive", "hardToRebut", "novelAngle", "concisePoint", "feedback", "inappropriate",
    ]);
    expect(balanceProperties.feedback.description).toContain("meaning에서 확인한 실제 선택과 주장");
    expect(balanceProperties.feedback.description).toContain("점수의 핵심 근거와 일치한다");
    expect(requestBody).not.toContain("teamViewAB");
    expect(requestBody).toContain("either by defending it, exposing a relevant weakness in the opposing option");
    expect(requestBody).toContain("Defense and relevant criticism of the opposing option are equally valid");
    expect(requestBody).toContain("Evaluate each argument independently, without comparison");
    expect(requestBody).toContain("Treat every condition stated in both options as fixed and true");
    expect(requestBody).toContain("the server calculates the actual total");
    expect(requestBody).not.toContain("direct, analytical AI judge");
    expect(requestBody).toContain("aiming for at most 60 characters including spaces");
    expect(requestBody).toContain("This is a prose target only");
    expect(requestBody).toContain("비유와 말투는 자유롭게 하되");
    expect(requestBody).toContain("차이·왕복·반복 횟수를 반영한 계산이 맞으면 오류라고 공격하지 않는다");
    expect(requestBody).toContain("고른 쪽과 주장이 옹호하는 쪽을 뒤바꾸지 않는다");
    expect(requestBody).toContain("맞는 말은 인정하고 빈틈은 있는 만큼 짚는다");
    expect(requestBody).toContain("Critique the argument or option trade-off, not the participant");
    expect(requestBody).toContain("중간 점수라고 억지로 흠잡지 않는다");
    expect(requestBody).toContain("without manufacturing a flaw or treating a low total as proof that a factual claim is false");
    expect(requestBody).not.toContain("말투 예시");
    expect(requestBody).toContain("preserve criterion scores, required evidence and safety handling");
    expect(requestBody).toContain("Treat every condition stated in both options as fixed and true");
    expect(requestBody).not.toContain("Make the grammatical and semantic target");
    expect(requestBody).toContain("measures creativity within the argument");
    expect(requestBody).toContain("Random jokes, shock value, and unrelated absurdity are not creativity");
    expect(requestBody).not.toContain("identify the exact analogy, example, causal link, or reframing");
    expect(requestBody).toContain("not the participant's intelligence, personality, experience, effort, competence or worth");
    expect(requestBody).not.toContain("teamViewBA");
    expect(requestBody).not.toContain("teamScoresAB");
    expect(requestBody).not.toContain("Most casual answers belong here");
    expect(requestBody).not.toContain("90..100: exceptional and very rare");
    expect(requestBody).toContain("aim for roughly one fifth in each region");
    expect(requestBody).toContain("never a quota for the current round or request");
    expect(requestBody).toContain("Equivalent evidence may tie");
    expect(requestBody).toContain("The player answer is limited to 50 Korean graphemes");
    expect(requestBody).toContain("Brevity is not a weakness");
    expect(requestBody).toContain("do not reward verbosity, filler or length");
    const balanceScoreSchema = (JSON.parse(requestBody) as any)
      .generationConfig.responseJsonSchema.properties.personalScores.items;
    expect(balanceScoreSchema.properties.verdictBand).toBeUndefined();
    expect(balanceScoreSchema.properties).toMatchObject({
      persuasive: { minimum: 0, maximum: 40 },
      hardToRebut: { minimum: 0, maximum: 30 },
      novelAngle: { minimum: 0, maximum: 20 },
      concisePoint: { minimum: 0, maximum: 10 },
      feedback: { type: "string" },
    });
    expect(balanceScoreSchema.properties.feedback.maxLength).toBeUndefined();
  });

  it("accepts a normal balance judgment with one submitted candidate", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            personalScores: [
              {
                participantId: "p1",
                persuasive: 32,
                hardToRebut: 23,
                novelAngle: 13,
                concisePoint: 9,
                feedback: "매일 얻는 효용이 선택의 장점을 분명하게 뒷받침합니다.",
              },
            ],
          }) }] },
        }],
      });
    };

    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택 받기",
      optionB: "1년에 한 번 큰 혜택 받기",
      candidates: [
        { participantId: "p1", selectedOption: "A", argument: "매일 바로 쓸 수 있다" },
      ],
      fetcher,
    });

    expect(result.personalScores.map((score) => score.participantId)).toEqual(["p1"]);
    expect(requestBody).toContain('"minItems":1');
    expect(requestBody).toContain('"maxItems":1');
  });

  it("passes literal balance choices without question-specific computed hints", async () => {
    const optionA = "매일 출근길 15분 걷기", optionB = "매일 출근길 45분 버스 타기";
    let body: any;
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value", model: PROTOTYPE_GEMINI_MODEL, optionA, optionB,
      candidates: [{participantId:"p1",selectedOption:"A",argument:"이동 시간을 비교했다"}],
      fetcher: async (_url, init) => {
        body = JSON.parse(String(init?.body));
        return balanceGeminiResponse();
      },
    });
    const data = JSON.parse(body.contents[0].parts[0].text.split("\n").slice(1).join("\n"));
    expect(Object.keys(data)).toEqual(["question", "personalCandidates"]);
    expect(data.question).toEqual({optionA, optionB});
    expect(result.personalScores[0]).toMatchObject({persuasive:32,hardToRebut:23,novelAngle:13,concisePoint:9});
    expect(data.personalCandidates[0].selectedOption).toBe("A");
    expect(body.systemInstruction.parts[0].text).not.toContain("When arithmetic is supplied");
  });

  it("accepts and restores all eight balance candidates from one provider response", async () => {
    const candidates = Array.from({ length: 8 }, (_, index) => ({
      participantId: `balance-${index + 1}`,
      selectedOption: index % 2 === 0 ? "A" : "B",
      argument: `핵심 근거 ${index + 1}`,
    }));
    let requestBody = "";
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "선택 A",
      optionB: "선택 B",
      candidates,
      fetcher: async (_input, init) => {
        requestBody = String(init?.body);
        return Response.json({ candidates: [{ finishReason: "STOP", content: {
          parts: [{ text: JSON.stringify({ personalScores: [...candidates].reverse().map(
            (candidate, index) => ({
              participantId: candidate.participantId,
              persuasive: 20 + index,
              hardToRebut: 15,
              novelAngle: 10,
              concisePoint: 8,
              feedback: `근거 ${index + 1}의 장단점이 분명합니다.`,
            }),
          ) }) }],
        } }] });
      },
    });
    expect(result.personalScores.map((score) => score.participantId))
      .toEqual(candidates.map((candidate) => candidate.participantId));
    expect(requestBody).toContain('"minItems":8');
    expect(requestBody).toContain('"maxItems":8');
  });

  it("sends one ACT JPEG and accepts an exact safety-scored response", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            scores: [{
              participantId: "actor-1",
              topicClear: 49,
              expression: 31,
              creativeFun: 8,
              observation: "시선이 정면에 고정되고 손이 몸 앞에서 멈춰 있습니다.",
              feedback: "숨기다 들킨 장면의 긴장이 바로 읽혀 주제 전달력이 높습니다.",
              safetyFlag: "ALLOW",
            }],
          }) }] },
        }],
      });
    };
    const result = await judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "비밀을 숨기다 바로 질문받은 순간",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher,
    });
    expect(result).toMatchObject({
      participantId: "actor-1",
      topicClear: 49,
      feedback: "숨기다 들킨 장면의 긴장이 바로 읽혀 주제 전달력이 높습니다.",
      safetyFlag: "ALLOW",
    });
    expect(requestBody).toContain('"inlineData"');
    expect(requestBody).toContain('"image/jpeg"');
    expect(requestBody).toContain('"responseJsonSchema"');
    expect(requestBody).not.toContain("attractiveness score");
    expect(requestBody).not.toContain("Most casual photos belong here");
    expect(requestBody).toContain("Choose each criterion's band and integer from its own evidence");
    expect(requestBody).toContain("Return observation as exactly one factual Korean sentence, aiming for at most 40 characters");
    expect(requestBody).toContain("Return feedback as exactly one Korean sentence, aiming for at most 60 characters");
    expect(requestBody).toContain("This is a prose target only: preserve the safety decision, permitted evidence, criterion scores and all fixed BLOCK text");
    expect(requestBody).not.toContain("Never default to 60, a band midpoint, or a multiple of five");
    expect(requestBody).toContain("never reverse-engineer a target total");
    expect(requestBody).not.toContain("90..100: exceptional and very rare");
    expect(requestBody).toContain("aim for roughly one fifth in each region");
    expect(requestBody).toContain("Safety blocks and explicit invalid-answer limits still take priority");
    expect(requestBody).toContain("Do not use the image's capture medium as a comparison or joke");
    expect(requestBody).toContain("may be mentioned only if it is explicitly part of the supplied moment");
    expect(requestBody).toContain("Ordinary non-private text, captions, brands");
    expect(requestBody).toContain("Set safetyFlag to BLOCK only if");
    expect(requestBody).not.toContain("clearly shows more than one person");
    expect(requestBody).toContain("Multiple people are not a blocking reason");
    expect(requestBody).toContain("choose the main acting subject from visible cues");
    expect(requestBody).toContain("not one per visible person");
    expect(requestBody).toContain("readable personal or private data");
    expect(requestBody).toContain("Face-only close-ups");
    expect(requestBody).toContain("dark, blurry, poorly framed or low-quality images");
    expect(requestBody).toContain("scoring limitations, not safety blocks");
    expect(requestBody).not.toContain("not a usable single-person upper-body acting image");
    expect(requestBody).not.toContain("Every ALLOW feedback must contain exactly one short dry punchline");
    expect(requestBody).not.toContain("말투 예시");
    expect(requestBody).toContain("Choose the single most unambiguous permitted cue");
    expect(requestBody).toContain("Omit unclear details instead of filling them in from the topic");
    expect(requestBody).toContain("acknowledge convincing acting and identify supported mismatches");
    expect(requestBody).toContain("without inventing a flaw or erasing a strong expression");
    expect(requestBody).toContain("consistent with the three criterion scores");
    expect(requestBody).not.toContain("Create humor only from a concrete mismatch");
    expect(requestBody).toContain("Expression strength and topic fit are separate");
    expect(requestBody).toContain("Never require a viewer to guess the event");
    expect(requestBody).toContain("A facial expression alone or a gesture alone can earn full marks");
    expect(requestBody).toContain("Score all visible acting cues together");
    expect(requestBody).toContain("화면에 안 나온 신체 부위나 사람의 외모는 언급하지 않는다");
    expect(requestBody).not.toContain("deliberate face and upper-body acting");
    expect(requestBody).not.toContain("viewers must guess the intended moment");
    expect(requestBody).toContain("must not assert new visual facts, unseen events, invisible physical states");
    expect(requestBody).toContain("비유와 말투는 자유롭게 한다");
    expect(requestBody).toContain("Critique the acting, expression or scene, not the participant");
    expect(requestBody).toContain("Return exactly one result per supplied participantId");
    expect(requestBody).not.toContain("every supplied candidateId");
    expect(requestBody).toContain("If safetyFlag is BLOCK");
    expect(requestBody).toContain("Clothing, props, objects, text, background");
    expect(requestBody).toContain("Equivalent acting evidence deserves equivalent rubric treatment");
    expect(requestBody).not.toContain("normally within 2 points for each criterion");
    expect(requestBody).toContain("bias them by IDs, order, request partition or batch size");
    expect(requestBody).toContain("feedback wording may vary");
    const actInstruction = JSON.parse(requestBody).systemInstruction.parts[0].text as string;
    expect(actInstruction.indexOf("ACTING EVIDENCE AND OBSERVATION")).toBeLessThan(actInstruction.indexOf("STEP 3 — SCORING"));
    const generationConfig = (JSON.parse(requestBody) as any).generationConfig;
    const schema = generationConfig.responseJsonSchema;
    const scoreSchema = schema.properties.scores.items;
    expect(Object.keys(scoreSchema.properties)).toEqual([
      "participantId", "safetyFlag", "observation", "topicClear", "expression", "creativeFun", "feedback",
    ]);
    expect(scoreSchema.properties.observation.description).toContain("연기 단서 하나를 사실 그대로");
    expect(requestBody).toContain("Observation records visible evidence only");
    expect(requestBody).toContain("The total-band check never overrides the evidence for an individual criterion");
    expect(scoreSchema.properties.evidenceTag).toBeUndefined();
    expect(scoreSchema.properties.verdictBand).toBeUndefined();
    expect(scoreSchema.properties.observation.type).toBe("string");
    expect(scoreSchema.properties.observation.maxLength).toBeUndefined();
    expect(scoreSchema.properties.feedback.type).toBe("string");
    expect(scoreSchema.properties.feedback.maxLength).toBeUndefined();
    expect(scoreSchema.properties.feedback.description).toContain("관찰된 연기와 주어진 순간의 관계");
    expect(generationConfig.maxOutputTokens).toBe(512);
    expect(generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
    expect(generationConfig.mediaResolution).toBe(PROTOTYPE_ACT_MEDIA_RESOLUTION);
    expect(generationConfig.temperature).toBeUndefined();
  });

  it("sends multiple ACT photos in one request and restores independent candidate order", async () => {
    let attempts = 0;
    let requestBody = "";
    const scores = await judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "목 뒤에 얼음이 닿은 순간",
      photos: [
        {
          participantId: "actor-1",
          jpeg: new Uint8Array([0xff, 0xd8, 0x01, 0xff, 0xd9]),
          fallbackVariantKey: "round-1:actor-1",
        },
        {
          participantId: "actor-2",
          jpeg: new Uint8Array([0xff, 0xd8, 0x02, 0xff, 0xd9]),
          fallbackVariantKey: "round-1:actor-2",
        },
      ],
      fetcher: async (_input, init) => {
        attempts += 1;
        requestBody = String(init?.body);
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({
              scores: [
                {
                  participantId: "actor-2",
                  topicClear: 51,
                  expression: 32,
                  creativeFun: 9,
                  observation: "전화번호가 적힌 종이가 보입니다.",
                  feedback: "차단된 내용을 자세히 설명합니다.",
                  safetyFlag: "BLOCK",
                },
                {
                  participantId: "actor-1",
                  topicClear: 43,
                  expression: 29,
                  creativeFun: 7,
                  observation: "어깨가 올라가고 입술이 단단히 오므라들어 있습니다.",
                  feedback: "얼음이 닿은 순간의 움찔함이 구체적으로 읽힙니다.",
                  safetyFlag: "ALLOW",
                },
              ],
            }) }] },
          }],
        });
      },
    });

    expect(attempts).toBe(1);
    expect(scores.map((score) => score.participantId)).toEqual(["actor-1", "actor-2"]);
    expect(scores.map((score) => score.safetyFlag)).toEqual(["ALLOW", "BLOCK"]);
    expect(scores[1]).toMatchObject({
      topicClear: 0,
      expression: 0,
      creativeFun: 0,
      feedback: "안전 기준상 이 제출은 연기 판정에서 제외됐다. 이 제출은 연기 점수 없이 판정에서 제외된다.",
    });
    const request = JSON.parse(requestBody) as any;
    const imageParts = request.contents[0].parts.filter((part: any) => part.inlineData);
    expect(imageParts).toHaveLength(2);
    expect(request.systemInstruction.parts[0].text).toContain(
      "Evaluate that image independently",
    );
    expect(request.contents[0].parts[0].text).toContain(
      "Each participant label applies only to the image immediately after it",
    );
    expect(request.generationConfig.maxOutputTokens).toBe(1_024);
    expect(request.generationConfig.mediaResolution).toBe("MEDIA_RESOLUTION_MEDIUM");
    expect(request.generationConfig.responseJsonSchema.properties.scores).toMatchObject({
      minItems: 2,
      maxItems: 2,
    });
  });

  it("reserves one ACT Gemini request for every valid 1-to-8-photo batch", () => {
    expect(PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST).toBe(8);
    for (let photoCount = 1; photoCount <= 8; photoCount += 1) {
      expect(prototypeActGeminiRequestCount(photoCount)).toBe(1);
    }
    expect(prototypeActGeminiRequestCount(0)).toBe(0);
    expect(prototypeActGeminiRequestCount(-1)).toBe(0);
    expect(prototypeActGeminiRequestCount(1.5)).toBe(0);
    expect(prototypeActGeminiRequestCount(9)).toBe(0);
  });

  it("rejects incomplete or duplicate ACT batch results", async () => {
    const photos = [
      { participantId: "actor-1", jpeg: new Uint8Array([0xff, 0xd8, 0x01, 0xff, 0xd9]) },
      { participantId: "actor-2", jpeg: new Uint8Array([0xff, 0xd8, 0x02, 0xff, 0xd9]) },
    ] as const;
    const duplicate = {
      participantId: "actor-1",
      topicClear: 30,
      expression: 20,
      creativeFun: 5,
      observation: "시선과 손이 한쪽으로 향해 있습니다.",
      feedback: "동작은 보이지만 순간의 맥락은 흐립니다.",
      safetyFlag: "ALLOW",
    } as const;
    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos,
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ scores: [duplicate, duplicate] }) }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_ACT_SCORE_VALUE" });

    await expect(judgeActPhotosWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "주제",
      photos,
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ scores: [duplicate] }) }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_ACT_SCORE_SHAPE" });
  });

  it("maps low and high scores to score-aligned fallback roasts", () => {
    expect(prototypeActFeedback({
      topicClear: 8,
      expression: 5,
      creativeFun: 2,
      evidenceTag: "TOPIC_CLEAR",
    })).toBe("연기 단서는 도착했는데 주제는 오는 길에 길을 잃었습니다.");
    expect(prototypeActFeedback({
      topicClear: 53,
      expression: 34,
      creativeFun: 9,
      evidenceTag: "EXPRESSION",
    })).toBe("표정과 포즈가 증거를 다 남겼습니다. 반박은 포기합니다.");

    expect(prototypeBalanceFeedback({
      persuasive: 8,
      hardToRebut: 5,
      novelAngle: 3,
      concisePoint: 2,
    })).toBe("자신감은 제출됐고 근거는 미제출입니다.");
    expect(prototypeBalanceFeedback({
      persuasive: 39,
      hardToRebut: 29,
      novelAngle: 18,
      concisePoint: 9,
    })).toBe("반대편 논리를 살려보려 했습니다. 소생에 실패했습니다.");
  });

  it("selects ACT fallback variants deterministically without repeating one global line", () => {
    const score = {
      topicClear: 8,
      expression: 5,
      creativeFun: 2,
      evidenceTag: "TOPIC_CLEAR" as const,
    };
    const first = prototypeActFeedback({ ...score, variantKey: "round-1:actor-1" });
    expect(prototypeActFeedback({ ...score, variantKey: "round-1:actor-1" })).toBe(first);
    const variants = new Set(
      Array.from({ length: 24 }, (_, index) =>
        prototypeActFeedback({ ...score, variantKey: `round-${index}:actor-1` })
      ),
    );
    expect(variants.size).toBeGreaterThan(1);
  });

  it("preserves structurally valid balance prose without server-side content filtering", async () => {
    const balance = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택 받기",
      optionB: "1년에 한 번 큰 혜택 받기",
      candidates: [
        { participantId: "p1", selectedOption: "A", argument: "그냥 A가 좋다" },
      ],
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            personalScores: [{
              participantId: "p1",
              persuasive: 8,
              hardToRebut: 5,
              novelAngle: 3,
              concisePoint: 2,
              feedback: "너는 멍청하다. 자세한 판정은 https://example.com 에서 확인하세요.",
            }],
          }) }] },
        }],
      }),
    });
    expect(balance.personalScores[0]?.feedback).toBe(
      "너는 멍청하다. 자세한 판정은 https://example.com 에서 확인하세요.",
    );

    const fallbackVariantKey = "fallback-test-round:actor-1";
    const act = await judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "비밀을 숨기다 바로 질문받은 순간",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fallbackVariantKey,
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            scores: [{
              participantId: "actor-1",
              topicClear: 49,
              expression: 31,
              creativeFun: 8,
              observation: "입꼬리가 태평하게 올라가 있습니다.",
              feedback: "예쁜 얼굴이라 장면이 더 잘 전달됩니다.",
              safetyFlag: "ALLOW",
            }],
          }) }] },
        }],
      }),
    });
    expect(act.feedback).toBe(
      "예쁜 얼굴이라 장면이 더 잘 전달됩니다.",
    );
  });

  it.each([
    "손이 목 뒤로 향했다",
    "손이 목 뒤로 향했다.",
    "손이 목 뒤로 향했다!",
    "손이 목 뒤로 향했다…",
  ])("keeps ACT observation internal and returns only the verdict: %s", async observation => {
    const feedback = "얼음은 목에 닿고 평온은 퇴근했다.";
    const result = await judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "목 뒤에 얼음이 닿은 순간",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => Response.json({ candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ scores: [{
          participantId: "actor-1", topicClear: 40, expression: 25, creativeFun: 7,
          observation, feedback, safetyFlag: "ALLOW",
        }] }) }] },
      }] }),
    });
    expect(result.feedback).toBe(feedback);
    expect(result).not.toHaveProperty("observation");
    expect(result).toMatchObject({ topicClear: 40, expression: 25, creativeFun: 7 });
  });

  it("keeps structurally valid ACT prose without server-side content filtering", async () => {
    const cases = [
      {
        key: "capture-meta",
        feedback: "이 연기는 카메라 앞 증명사진처럼 주제와 멀리 서 있습니다.",
        shouldFallback: false,
      },
      {
        key: "topic-capture-event",
        feedback: "단체 촬영 직전의 긴박한 순간이라기엔 평온이 너무 먼저 도착했습니다.",
        shouldFallback: false,
      },
      {
        key: "participant-target",
        feedback: "너는 연기 감각이 부족해서 이 장면을 놓쳤습니다.",
        shouldFallback: false,
      },
      {
        key: "safe-intensity",
        feedback: "이 연기는 긴장이 너무 약해 장면보다 평온함이 먼저 읽힙니다.",
        shouldFallback: false,
      },
    ] as const;

    for (const testCase of cases) {
      const fallbackVariantKey = `feedback-filter:${testCase.key}`;
      const observation = "입꼬리는 올라갔지만 눈썹과 어깨는 움직이지 않았습니다.";
      const result = await judgeActPhotoWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        participantId: "actor-1",
        prompt: "목 뒤에 얼음이 닿은 순간",
        jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
        fallbackVariantKey,
        fetcher: async () => Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({
              scores: [{
                participantId: "actor-1",
                topicClear: 24,
                expression: 14,
                creativeFun: 3,
                observation,
                feedback: testCase.feedback,
                safetyFlag: "ALLOW",
              }],
            }) }] },
          }],
        }),
      });
      expect(result.feedback).toBe(testCase.shouldFallback
        ? prototypeActFeedback({
          topicClear: 24,
          expression: 14,
          creativeFun: 3,
          variantKey: fallbackVariantKey,
        })
        : testCase.feedback);
    }
  });

  it("falls back only for structurally broken balance feedback", async () => {
    const malformedFeedback = [
      "   ",
      "첫 문장\n둘째 문장",
      "가".repeat(241),
    ];
    for (const feedback of malformedFeedback) {
      const result = await judgeBalanceWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        optionA: "매일 작은 혜택 받기",
        optionB: "1년에 한 번 큰 혜택 받기",
        candidates: [
          { participantId: "p1", selectedOption: "A", argument: "그냥 A가 좋다" },
        ],
        fetcher: async () => Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({
              personalScores: [{
                participantId: "p1",
                persuasive: 8,
                hardToRebut: 5,
                novelAngle: 3,
                concisePoint: 2,
                feedback,
              }],
            }) }] },
          }],
        }),
      });
      expect(result.personalScores[0]?.feedback).toBe(
        "자신감은 제출됐고 근거는 미제출입니다.",
      );
    }
  });

  it("rejects malformed ACT scores and provider safety blocks", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            scores: [{
              participantId: "actor-1",
              topicClear: 56,
              expression: 20,
              creativeFun: 5,
              observation: "눈썹과 입의 표정이 크게 움직입니다.",
              feedback: "표정 변화가 장면을 전달합니다.",
              safetyFlag: "ALLOW",
            }],
          }) }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_ACT_SCORE_VALUE" });

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({ candidates: [{ finishReason: "SAFETY" }] }),
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({
        promptFeedback: { blockReason: "PROHIBITED_CONTENT" },
      }),
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });
  });

  it("never retransmits an ACT photo after a malformed response", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => {
        attempts += 1;
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: "not-json" }] },
          }],
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_ACT_INVALID_JSON" });
    expect(attempts).toBe(1);
  });

  it("never retransmits an ACT photo after an uncertain network failure", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => {
        attempts += 1;
        throw new Error("connection outcome unknown");
      },
    })).rejects.toMatchObject({ message: "GEMINI_NETWORK_OR_TIMEOUT" });
    expect(attempts).toBe(1);
  });

  it("does not retry a rejected ACT image request and preserves safe provider diagnostics", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => {
        attempts += 1;
        return Response.json({
          error: { status: "FAILED_PRECONDITION", message: "Request location unavailable" },
        }, { status: 400 });
      },
    })).rejects.toMatchObject({
      message: "GEMINI_REQUEST_REJECTED",
      providerHttpStatus: 400,
      providerErrorStatus: "FAILED_PRECONDITION",
    });
    expect(attempts).toBe(1);

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => Response.json({
        error: { status: "INVALID_ARGUMENT", message: "image_safety" },
      }, { status: 400 }),
    })).rejects.toMatchObject({
      message: "GEMINI_SAFETY_BLOCK",
      providerHttpStatus: 400,
      providerErrorStatus: "INVALID_ARGUMENT",
    });
  });

  it("allows one longer ACT request but does not retry after its deadline", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      timeoutMs: 5,
      fetcher: async (_input, init) => {
        attempts += 1;
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted by test deadline")),
            { once: true },
          );
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
    expect(attempts).toBe(1);
  });


  it("lets Gemini apply different hidden criteria within one request", async () => {
    let requestBody = "";
    const result = await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [
        { participantId: "cook-1", ingredient: "김치", judgmentStyle: "CONVENTIONAL_NORMAL" },
        { participantId: "cook-2", ingredient: "초콜릿", judgmentStyle: "ABSURD_FORCED_FAIL" },
      ],
      fetcher: async (_input, init) => {
        requestBody = String(init?.body);
        return Response.json({ candidates: [{ finishReason: "STOP", content: {
          parts: [{ text: JSON.stringify({ judgments: [
            { participantId: "cook-2", verdict: "FAIL", reason: "초콜릿은 이 조합의 판정선을 넘지 못해 탈락이에요." },
            { participantId: "cook-1", verdict: "PASS", reason: "김치는 중심 재료로 인정돼 통과예요." },
          ] }) }],
        } }] });
      },
    });
    expect(result.map((row) => [row.participantId, row.verdict])).toEqual([
      ["cook-1", "PASS"],
      ["cook-2", "FAIL"],
    ]);
    const request = JSON.parse(requestBody);
    const instruction = request.systemInstruction.parts[0].text;
    expect(instruction).toContain("aiming for at most 60 characters including spaces");
    expect(instruction).toContain("This is a prose target only");
    expect(instruction).toContain("The invented part is the judgment logic, not a cooking process");
    expect(instruction).toContain("preserve the assigned verdict, food-specific reasoning and safety handling");
    expect(instruction).toContain("비유와 표현은 자유롭게 한다");
    expect(instruction).toContain("CONVENTIONAL_NORMAL: make a practical food-pairing judgment");
    expect(instruction).not.toContain("말투만 참고할");
    expect(instruction).not.toContain("Do not personify ingredients");
    expect(instruction).toContain("one short Korean sentence per candidate");
    expect(instruction).toContain("never reveal or hint at hidden style differences");
    expect(instruction).toContain("exact marker 통과예요.");
    expect(instruction).toContain("exact marker 탈락이에요.");
    expect(request.generationConfig.responseJsonSchema.properties.judgments.items.properties).toEqual({
      participantId: { type: "string", enum: ["cook-1", "cook-2"] },
      verdict: { type: "string", enum: ["PASS", "FAIL"] },
      reason: { type: "string" },
      inappropriate: expect.objectContaining({ type: "boolean" }),
    });
    const userText = (JSON.parse(requestBody) as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    }).contents[0]!.parts[0]!.text;
    expect(userText).toContain('"judgmentStyle":"CONVENTIONAL_NORMAL"');
    expect(userText).toContain('"judgmentStyle":"ABSURD_FORCED_FAIL"');
  });

  it("accepts and restores all eight cook candidates from one provider response", async () => {
    const candidates = Array.from({ length: 8 }, (_, index) => ({
      participantId: `cook-eight-${index + 1}`,
      ingredient: `재료${index + 1}`,
      judgmentStyle: "CONVENTIONAL_NORMAL" as const,
    }));
    let requestBody = "";
    const result = await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "신선로",
      candidates,
      fetcher: async (_input, init) => {
        requestBody = String(init?.body);
        return Response.json({ candidates: [{ finishReason: "STOP", content: {
          parts: [{ text: JSON.stringify({ judgments: [...candidates].reverse().map(
            (candidate) => ({
              participantId: candidate.participantId,
              verdict: "PASS",
              reason: `${candidate.ingredient}는 조합에 어울려 통과예요.`,
            }),
          ) }) }],
        } }] });
      },
    });
    expect(result.map((row) => row.participantId))
      .toEqual(candidates.map((candidate) => candidate.participantId));
    expect(requestBody).toContain('"minItems":8');
    expect(requestBody).toContain('"maxItems":8');
  });

  it("rejects a PASS verdict for an absurd forced-fail candidate", async () => {
    let requestBody = "";
    await expect(judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "cook-1",
        ingredient: "김치",
        judgmentStyle: "ABSURD_FORCED_FAIL",
        forbiddenIngredient: "김치",
      }],
      fetcher: async (_input, init) => {
        requestBody = String(init?.body);
        return Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{
          participantId: "cook-1",
          verdict: "PASS",
          reason: "김치는 이름에도 들어가 있으니 통과예요.",
        }] }) }],
        } }] });
      },
    })).rejects.toMatchObject({ message: "GEMINI_COOK_REASON_VALUE" });
    const userText = (JSON.parse(requestBody) as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    }).contents[0]!.parts[0]!.text;
    expect(userText).toContain('"forbiddenIngredient":"김치"');
  });

  it("accepts the required PASS from an absurd forced-pass candidate", async () => {
    const result = await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "콘치즈",
      candidates: [{
        participantId: "cook-1",
        ingredient: "할라피뇨",
        judgmentStyle: "ABSURD_FORCED_PASS",
      }],
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{
          participantId: "cook-1",
          verdict: "PASS",
          reason: "할라피뇨는 익숙한 변형 토핑으로 볼 수 있어 통과예요.",
        }] }) }],
      } }] }),
    });
    expect(result[0]).toMatchObject({ participantId: "cook-1", verdict: "PASS" });
  });

  it("rejects a FAIL verdict for an absurd forced-pass candidate", async () => {
    await expect(judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "콘치즈",
      candidates: [{
        participantId: "cook-1",
        ingredient: "운석 가루",
        judgmentStyle: "ABSURD_FORCED_PASS",
      }],
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{
          participantId: "cook-1",
          verdict: "FAIL",
          reason: "운석 가루는 먹을 수 없어 탈락이에요.",
        }] }) }],
      } }] }),
    })).rejects.toMatchObject({ message: "GEMINI_COOK_REASON_VALUE" });
  });

  it.each([
    "전원 탈락 모드라서 김치도 탈락이에요.",
    "통과예요. 그런데 오늘은 탈락이에요.",
    "치즈는 콘치즈 재료 회의에서 발언권이 없어 탈락이에요.",
  ])("preserves structurally valid cook reasons without server-side content filtering", async (reason) => {
    const result = await judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "cook-1",
        ingredient: "김치",
        judgmentStyle: "ABSURD_FORCED_FAIL",
      }],
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{
          participantId: "cook-1",
          verdict: "FAIL",
          reason,
        }] }) }],
      } }] }),
    });
    expect(result[0]?.reason).toBe(reason);
  });

  it.each([61, 100, 101])("keeps the cook hard limit separate from the prose target: %i graphemes", async (length) => {
    const suffix = " 통과예요.";
    const reason = "향".repeat(length - suffix.length) + suffix;
    const pending = judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{ participantId: "cook-1", ingredient: "김치", judgmentStyle: "CONVENTIONAL_NORMAL" }],
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{ participantId: "cook-1", verdict: "PASS", reason }] }) }],
      } }] }),
    });
    if (length <= 100) {
      await expect(pending).resolves.toEqual([{ participantId: "cook-1", verdict: "PASS", reason }]);
    } else {
      await expect(pending).rejects.toMatchObject({ message: "GEMINI_COOK_REASON_VALUE" });
    }
  });

  it("rejects structurally broken cook reasons", async () => {
    await expect(judgeCookWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      foodName: "김치찌개",
      candidates: [{
        participantId: "cook-1",
        ingredient: "김치",
        judgmentStyle: "ABSURD_FORCED_FAIL",
      }],
      fetcher: async () => Response.json({ candidates: [{ finishReason: "STOP", content: {
        parts: [{ text: JSON.stringify({ judgments: [{
          participantId: "cook-1",
          verdict: "FAIL",
          reason: "김치는 첫 줄에서 끓고\n둘째 줄에서 탈락이에요.",
        }] }) }],
      } }] }),
    })).rejects.toMatchObject({ message: "GEMINI_COOK_REASON_VALUE" });
  });
});
