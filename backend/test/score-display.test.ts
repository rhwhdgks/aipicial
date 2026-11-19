import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("score display boundaries", () => {
  it("uses five distinct bands for every score, including exactly fifty", async () => {
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    const body = html.match(/function scoreTone\(total\)\{([^}]+)\}/u)![1]!;
    const tone = new Function("total", body) as (total: number) => string;
    for (let score = 0; score <= 100; score++) {
      expect(tone(score)).toBe("score-graded " + (score < 20 ? "score-very-low" : score < 40 ? "score-low" : score < 60 ? "score-mid" : score < 80 ? "score-high" : "score-top"));
    }
    for (const value of [NaN, Infinity, -Infinity, null, undefined, "50"]) {
      expect(tone(value as number)).toBe("score-unrated");
    }
    expect(tone(-1)).toBe("score-graded score-very-low");
    expect(tone(101)).toBe("score-graded score-top");
  });

  it("smoothly shades every band from its first to last score without altering scores", async () => {
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    const body = html.match(/function scoreStyle\(total\)\{([^}]+)\}/u)![1]!;
    const style = new Function("total", body) as (total: unknown) => string;
    for (const [start, end] of [[0, 19], [20, 39], [40, 59], [60, 79], [80, 100]] as const) {
      let previous = -1;
      for (let score = start; score <= end; score++) {
        const value = style(score);
        expect(value).toMatch(/^--score-mix:\d+\.\d{2}%$/u);
        const progress = Number(value.slice("--score-mix:".length, -1));
        expect(progress).toBeGreaterThan(previous);
        expect(progress).toBeCloseTo((score - start) / (end - start) * 100, 2);
        previous = progress;
      }
      expect(style(start)).toBe("--score-mix:0.00%");
      expect(style(end)).toBe("--score-mix:100.00%");
    }
    expect(style(50)).toBe("--score-mix:52.63%");
    expect(style(99)).toBe("--score-mix:95.00%");
    expect(style(-10)).toBe(style(0));
    expect(style(110)).toBe(style(100));
    expect(style(49.5)).toBe("--score-mix:50.00%");
    for (const value of [NaN, Infinity, null, undefined, '50; color:red']) expect(style(value)).toBe("");
  });

  it("shares token-based colors across result rows, winners, and sequential reveals", async () => {
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    const mid = html.match(/\.score-mid\{([^}]+)\}/u)![1]!;
    expect(mid).toContain("--score-start:var(--color-score-mid-start)");
    expect(mid).toContain("--score-end:var(--color-score-mid-end)");
    expect(html).toContain("--result-tone:color-mix(in oklab,var(--score-start),var(--score-end) var(--score-mix,0%))");
    const hues = ["very-low", "low", "mid", "high", "top"].map(band => {
      const color = html.match(new RegExp(`--color-score-${band}-start:oklch\\(([^)]+)\\)`))![1]!;
      return color.split(" ").at(-1);
    });
    expect(hues).toEqual(["29", "55", "235", "162", "86"]);
    for (const surface of ["result", "results-hero", "reveal-stage"]) {
      expect(html).toContain(`.${surface}.score-graded`);
    }
    expect(html).toContain(".result.score-graded .balance-result-score strong");
    expect(html).toContain(`style="'+scoreStyle(total)+fx.style+'"`);
    for (const input of ["actWinner.total", "missing||namingVoid?null:r.total", "missing||excluded?null:r.total", "choiceMissing||argumentMissing?null:r.total"]) {
      expect(html).toContain(`style="'+scoreStyle(${input})+'"`);
    }
    expect(html).toContain("scoreTone(missing||excluded?null:r.total)");
    expect(html).toContain("scoreTone(choiceMissing||argumentMissing?null:r.total)");
    expect(html).toContain("total=row.submitted===false||row.excluded===true||row.choiceSubmitted===false||String(s.roundOutcome||'').indexOf('VOID_')===0?null:row.total");
    expect(html).toContain(".score-unrated .result-stars,.score-unrated .reveal-score{border-color:var(--color-rule-2);color:var(--color-muted)}");
    expect(html).toContain(".cook-pass{--result-tone:var(--color-positive)");
    expect(html).toContain(".cook-fail{--result-tone:var(--color-accent-text)");
  });

  it("keeps all 101 score colors in sRGB and readable on the strongest tinted surface", async () => {
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    const body = html.match(/function scoreStyle\(total\)\{([^}]+)\}/u)![1]!;
    const style = new Function("total", body) as (total: number) => string;
    type Lab = [number, number, number];
    const lab = (token: string): Lab => {
      const [l, c, h] = html.match(new RegExp(`--color-${token}:oklch\\(([^)]+)\\)`))![1]!.split(" ").map(parseFloat) as Lab;
      return [l / 100, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180)];
    };
    const mix = (a: Lab, b: Lab, p: number): Lab => a.map((v, i) => v * (1 - p) + b[i]! * p) as Lab;
    const rgb = ([L, a, b]: Lab): Lab => {
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
      const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
      const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    };
    const luminance = ([r, g, b]: Lab) => r * 0.2126 + g * 0.7152 + b * 0.0722;
    const paper = lab("paper-2");
    for (let score = 0; score <= 100; score++) {
      const band = ["very-low", "low", "mid", "high", "top"][Math.min(4, Math.floor(score / 20))]!;
      const progress = parseFloat(style(score).slice("--score-mix:".length)) / 100;
      const tone = mix(lab(`score-${band}-start`), lab(`score-${band}-end`), progress);
      const foreground = rgb(tone);
      for (const channel of foreground) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
      const background = rgb(mix(paper, tone, 0.18));
      expect((luminance(foreground) + 0.05) / (luminance(background) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
