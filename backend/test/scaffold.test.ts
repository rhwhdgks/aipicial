import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("fail-closed backend scaffold", () => {
  it.each([
    ["http://aips.kr/방?room=AB12", "https://aips.kr/%EB%B0%A9?room=AB12"],
    ["http://www.aips.kr/play?room=CD34", "https://aips.kr/play?room=CD34"],
    ["https://www.aips.kr/play?room=EF56", "https://aips.kr/play?room=EF56"],
  ])("redirects %s to the canonical HTTPS host", async (source, target) => {
    const response = await exports.default.fetch(source, { redirect: "manual" });

    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe(target);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
  });

  it("exposes only a content-free health response", async () => {
    const response = await exports.default.fetch("https://example.com/healthz");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      status: "scaffold",
      publicAdmission: false,
      externalProviders: false,
    });
  });

  it("rejects every unimplemented public route", async () => {
    const response = await exports.default.fetch("https://example.com/rooms", {
      method: "POST",
    });

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "SERVICE_NOT_READY",
    });
  });

  it.each([
    ["ROOM_DO", env.ROOM_DO],
    ["ABUSE_GATE_DO", env.ABUSE_GATE_DO],
    ["COST_GATE_DO", env.COST_GATE_DO],
    ["UPLOAD_LIFECYCLE_DO", env.UPLOAD_LIFECYCLE_DO],
    ["EVIDENCE_COORDINATOR_DO", env.EVIDENCE_COORDINATOR_DO],
  ] as const)("binds %s as a fail-closed Durable Object", async (_name, namespace) => {
    const stub = namespace.get(namespace.idFromName("scaffold-test"));
    const response = await stub.fetch("https://do.invalid/");

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: "SERVICE_NOT_READY",
    });
  });
});
