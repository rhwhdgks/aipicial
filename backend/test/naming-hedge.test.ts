import { describe, expect, it, vi } from "vitest";
import {
  judgeSalWithGemini,
  PROTOTYPE_GEMINI_MODEL,
  PROTOTYPE_NAMING_ATTEMPT_TIMEOUT_MS,
  PROTOTYPE_NAMING_HEDGE_DELAY_MS,
} from "../src/prototype/gemini-judge";

const base = {
  apiKey: "test-only-api-key-value",
  model: PROTOTYPE_GEMINI_MODEL,
  prompt: "그림 제목을 지어 주세요",
  candidates: [{ participantId: "p1", answer: "퇴근의 무게" }],
  timeoutMs: 200,
  hedgeDelayMs: 2,
};
function success(): Response {
  return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{
    text: JSON.stringify({ scores: [{ participantId: "p1", goalFlip: 30, wit: 25,
      surpriseFit: 15, concise: 5, feedback: "반전이 재미있어요." }] }),
  }] } }] });
}
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe("NAM/PIC shared text hedge", () => {
  it("pins budgets and keeps fast results to one request", async () => {
    expect(PROTOTYPE_NAMING_HEDGE_DELAY_MS).toBe(5_000);
    expect(PROTOTYPE_NAMING_ATTEMPT_TIMEOUT_MS).toBe(15_000);
    for (const gameId of ["NAM", "PIC"] as const) {
      const beforeHedge = vi.fn(() => true);
      const fetcher = vi.fn(async () => success());
      await expect(judgeSalWithGemini({ ...base, gameId, beforeHedge, fetcher }))
        .resolves.toHaveLength(1);
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(beforeHedge).not.toHaveBeenCalled();
    }
  });

  it("hedges the identical text-only picture batch and cancels the loser", async () => {
    const signals: AbortSignal[] = [];
    const bodies: string[] = [];
    const fetcher: typeof fetch = async (_url, init) => {
      signals.push(init!.signal!);
      bodies.push(String(init!.body));
      if (signals.length === 1) return new Promise<Response>(() => {});
      return success();
    };
    const beforeHedge = vi.fn(() => true);
    await judgeSalWithGemini({ ...base, gameId: "PIC", sceneDescription: "가방 든 펭귄",
      beforeHedge, fetcher });
    expect(beforeHedge).toHaveBeenCalledTimes(1);
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toBe(bodies[1]);
    const request = JSON.parse(bodies[0]!);
    expect(request.contents[0].parts).toHaveLength(1);
    expect(Object.keys(request.contents[0].parts[0])).toEqual(["text"]);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
  });

  it("keeps the first request if quota denies the hedge", async () => {
    const beforeHedge = vi.fn(() => false);
    const fetcher = vi.fn(async () => { await wait(15); return success(); });
    await judgeSalWithGemini({ ...base, beforeHedge, fetcher });
    expect(beforeHedge).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("does not wait on a stuck permission callback after first completion", async () => {
    const fetcher = vi.fn(async () => { await wait(15); return success(); });
    await judgeSalWithGemini({ ...base, fetcher,
      beforeHedge: () => new Promise<boolean>(() => {}) });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("treats a safety block during the race as terminal and cancels the other request", async () => {
    const signals: AbortSignal[] = [];
    const fetcher: typeof fetch = async (_url, init) => {
      signals.push(init!.signal!);
      if (signals.length === 1) return new Promise<Response>(() => {});
      return Response.json({ promptFeedback: { blockReason: "SAFETY" } });
    };
    await expect(judgeSalWithGemini({ ...base, beforeHedge: () => true, fetcher }))
      .rejects.toMatchObject({ code: "GEMINI_SAFETY_BLOCK" });
    expect(signals).toHaveLength(2);
    expect(signals[0]!.aborted).toBe(true);
  });

  it("does not retry a fast rate limit, and hides provider bodies", async () => {
    const beforeHedge = vi.fn(() => true);
    const fetcher = vi.fn(async () => new Response("private answer text", { status: 429 }));
    await expect(judgeSalWithGemini({ ...base, retryDelayMs: 1, beforeHedge, fetcher }))
      .rejects.toMatchObject({ message: "GEMINI_RATE_LIMITED" });
    expect(beforeHedge).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("retries a fast provider 5xx up to three requests, and hides provider bodies", async () => {
    const beforeHedge = vi.fn(() => true);
    const fetcher = vi.fn(async () => new Response("private answer text", { status: 500 }));
    const failure = await judgeSalWithGemini({ ...base, retryDelayMs: 1, beforeHedge, fetcher })
      .then(() => null, (error: unknown) => error);
    expect(failure).toMatchObject({ message: "GEMINI_PROVIDER_UNAVAILABLE" });
    expect(String((failure as Error).message)).not.toContain("private answer text");
    expect(beforeHedge).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("recognizes provider safety responses before any hedge", async () => {
    for (const response of [
      Response.json({ candidates: [{ finishReason: "SPII" }] }),
      Response.json({ error: { status: "INVALID_ARGUMENT", message: "PROHIBITED_CONTENT" } }, { status: 400 }),
    ]) {
      const beforeHedge = vi.fn(() => true);
      const fetcher = vi.fn(async () => response);
      await expect(judgeSalWithGemini({ ...base, beforeHedge, fetcher }))
        .rejects.toMatchObject({ code: "GEMINI_SAFETY_BLOCK" });
      expect(beforeHedge).not.toHaveBeenCalled();
    }
  });

  it("sends one more request after both hedged attempts fail fast with 5xx, and stops at three", async () => {
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) await wait(15);
      return new Response("private provider error", { status: 503 });
    };
    await expect(judgeSalWithGemini({ ...base, retryDelayMs: 1, beforeHedge: () => true, fetcher }))
      .rejects.toMatchObject({ code: "GEMINI_PROVIDER_UNAVAILABLE" });
    expect(calls).toBe(3);
  });

  it("bounds both attempts by the shared absolute deadline even for a stuck fetch", async () => {
    const signals: AbortSignal[] = [];
    const fetcher: typeof fetch = async (_url, init) => {
      signals.push(init!.signal!);
      return new Promise<Response>(() => {});
    };
    await expect(judgeSalWithGemini({ ...base, deadlineAtMs: Date.now() + 30,
      beforeHedge: () => true, fetcher })).rejects.toMatchObject({ code: "GEMINI_TIMEOUT" });
    expect(signals).toHaveLength(2);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  it("does not start an expired attempt", async () => {
    const fetcher = vi.fn(async () => success());
    await expect(judgeSalWithGemini({ ...base, deadlineAtMs: Date.now() - 1, fetcher }))
      .rejects.toMatchObject({ code: "GEMINI_TIMEOUT" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("lets the pending attempt win after the other fails schema validation", async () => {
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) { await wait(15); return success(); }
      return Response.json({ candidates: [{ content: { parts: [{ text: "{}" }] } }] });
    };
    await expect(judgeSalWithGemini({ ...base, beforeHedge: () => true, fetcher }))
      .resolves.toHaveLength(1);
    expect(calls).toBe(2);
  });

  it("distinguishes network failure and aborts a stalled response body on timeout", async () => {
    await expect(judgeSalWithGemini({ ...base, fetcher: async () => { throw new Error("private detail"); } }))
      .rejects.toMatchObject({ code: "GEMINI_NETWORK_OR_TIMEOUT" });
    await expect(judgeSalWithGemini({ ...base, timeoutMs: 5,
      fetcher: async () => ({ text: () => new Promise<string>(() => {}) }) as Response }))
      .rejects.toMatchObject({ code: "GEMINI_TIMEOUT" });
  });
});
