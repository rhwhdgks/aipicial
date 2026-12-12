import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { selectPrototypeCard } from "../src/prototype/cards";
import { PROTOTYPE_PIC_CANDIDATES, PROTOTYPE_PIC_CARDS, PROTOTYPE_PIC_EXCLUSIONS } from "../src/prototype/naming-cards";
import { handlePrototypeRequest } from "../src/prototype/router";

const expectedIds = Array.from({ length: 54 }, (_, index) => `PIC${String(index + 1).padStart(2, "0")}`);
const excludedIds = ["PIC01", "PIC03", "PIC05", "PIC10", "PIC11", "PIC13", "PIC14", "PIC15", "PIC20", "PIC21", "PIC24", "PIC25", "PIC26", "PIC30", "PIC32", "PIC33", "PIC36", "PIC40"];
const activeIds = expectedIds.filter((id) => !excludedIds.includes(id));

describe("prepared picture deck", () => {
  it("contains fifty-four uniquely identified, described pictures with matching asset paths", () => {
    expect(PROTOTYPE_PIC_CANDIDATES).toHaveLength(54);
    expect(PROTOTYPE_PIC_CANDIDATES.map((card) => card.id)).toEqual(expectedIds);
    expect(new Set(PROTOTYPE_PIC_CANDIDATES.map((card) => card.imageUrl)).size).toBe(54);
    expect(new Set(PROTOTYPE_PIC_CANDIDATES.map((card) => card.sceneDescription)).size).toBe(54);
    for (const card of PROTOTYPE_PIC_CANDIDATES) {
      expect(card.version).toBeGreaterThanOrEqual(1);
      expect(card.imageUrl).toBe(`/dev/assets/naming/${card.id}.webp`);
      expect(card.prompt.trim().length).toBeGreaterThan(0);
      expect(card.sceneDescription?.trim().length).toBeGreaterThan(20);
    }
  });

  it("curates thirty-six active pictures and records eighteen exclusion reasons", () => {
    expect(PROTOTYPE_PIC_CARDS).toHaveLength(36);
    expect(PROTOTYPE_PIC_CARDS.map((card) => card.id)).toEqual(activeIds);
    expect(Object.keys(PROTOTYPE_PIC_EXCLUSIONS).sort()).toEqual(excludedIds);
    for (const reason of Object.values(PROTOTYPE_PIC_EXCLUSIONS)) expect(reason.trim().length).toBeGreaterThan(0);
  });

  it.each(activeIds)("serves %s as a real WebP through GET and a bodyless HEAD, development only", async (id) => {
    const url = `https://prototype.test/dev/assets/naming/${id}.webp`;
    const response = await exports.default.fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("image/webp");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(bytes.byteLength).toBeGreaterThan(100);
    // RIFF container magic, then the WEBP form type at byte 8.
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x52, 0x49, 0x46, 0x46]);
    expect(Array.from(bytes.slice(8, 12))).toEqual([0x57, 0x45, 0x42, 0x50]);
    const head = await exports.default.fetch(url, { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("Content-Type")).toContain("image/webp");
    expect((await head.arrayBuffer()).byteLength).toBe(0);
    expect(await handlePrototypeRequest(new Request(url), { ...env, ENVIRONMENT_MODE: "disabled" } as Env)).toBeNull();
  });

  it.each([...excludedIds.map((id) => `${id}.webp`), "PIC00.webp", "PIC55.webp", "PIC99.webp", "PIC1.webp", "PIC0520.webp", "PIC01.jpg", "unknown.webp"])(
    "does not serve an excluded, unknown or out-of-range asset %s", async (filename) => {
      const url = `https://prototype.test/dev/assets/naming/${filename}`;
      for (const method of ["GET", "HEAD"]) {
        expect((await exports.default.fetch(url, { method })).status).not.toBe(200);
      }
    },
  );

  it("makes every picture equally reachable in each complete accepted random cycle", () => {
    expect(PROTOTYPE_PIC_CARDS).toHaveLength(36);
    const counts = new Map<string, number>();
    for (let value = 0; value < activeIds.length * 10; value++) {
      const card = selectPrototypeCard(PROTOTYPE_PIC_CARDS, new Set(), () => value);
      counts.set(card.id, (counts.get(card.id) ?? 0) + 1);
    }
    expect([...counts.keys()]).toEqual(activeIds);
    expect([...counts.values()]).toEqual(Array(36).fill(10));
    expect([...counts.keys()].some((id) => excludedIds.includes(id))).toBe(false);
    expect(selectPrototypeCard(PROTOTYPE_PIC_CARDS, new Set(), () => Math.floor(0x1_0000_0000 / activeIds.length) * activeIds.length - 1).id).toBe("PIC54");
  });

  it("excludes recent pictures while keeping all remaining pictures reachable", () => {
    const recent = new Set(activeIds.slice(0, 8));
    const selected = Array.from({ length: activeIds.length - 8 }, (_, value) => selectPrototypeCard(PROTOTYPE_PIC_CARDS, recent, () => value).id);
    expect(selected).toEqual(activeIds.slice(8));
    expect(selected.some((id) => recent.has(id))).toBe(false);
    expect(selectPrototypeCard(PROTOTYPE_PIC_CARDS, new Set(activeIds.slice(0, -1)), () => 0).id).toBe("PIC54");
    const exhausted = Array.from({ length: activeIds.length }, (_, value) => selectPrototypeCard(PROTOTYPE_PIC_CARDS, new Set(expectedIds), () => value).id);
    expect(exhausted).toEqual(activeIds);
    expect(exhausted.some((id) => excludedIds.includes(id))).toBe(false);
  });
});
