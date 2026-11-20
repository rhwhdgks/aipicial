import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { handlePrototypeRequest } from "../src/prototype/router";

describe("home-screen web app", () => {
  it.each(["/", "/dev", "/dev?room=1234"])("links installation metadata from %s", async path => {
    const response = await exports.default.fetch(`https://prototype.test${path}`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('rel="manifest" href="/dev/assets/app/manifest.webmanifest"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-title" content="AI피셜"');
    expect(html).toContain('rel="apple-touch-icon" sizes="180x180"');
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Permissions-Policy")).toBe("camera=(self), microphone=()");
    expect(html).not.toContain("serviceWorker.register");
  });

  it("serves a stable root-scoped manifest without room/session data", async () => {
    const response = await exports.default.fetch('https://prototype.test/dev/assets/app/manifest.webmanifest');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('application/manifest+json');
    const manifest = await response.json() as any;
    expect(manifest).toMatchObject({ id: '/', name: 'AI피셜', short_name: 'AI피셜', start_url: '/', scope: '/', display: 'standalone' });
    expect(manifest.icons).toHaveLength(2);
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png');
      expect((await exports.default.fetch(`https://prototype.test${icon.src}`)).status).toBe(200);
    }
  });

  it("lets age and AI-transfer consent wrap naturally with full details available", async () => {
    const response = await exports.default.fetch('https://prototype.test/');
    const html = await response.text();
    expect(html).toContain('<span>만 19세 이상이며, 답변·사진의 Gemini 전송·판정에 동의해요.</span>');
    const consent = html.match(/<label class="entry-consent"[^>]*>([\s\S]*?)<\/label>/)?.[1];
    expect(consent).toBeDefined();
    expect(consent).not.toMatch(/<br\s*\/?\s*>/i);
    const rule = html.match(/#landing \.entry-consent\{([^}]+)\}/)?.[1];
    expect(rule).toContain('width:100%');
    expect(rule).toContain('white-space:normal');
    expect(rule).not.toMatch(/line-clamp|text-overflow|overflow:hidden|max-height/);
    expect(html).toContain('닉네임·답변·게임 사진은 판정을 위해 Google Gemini로 전송됩니다.');
    expect(html).toContain('id="consentError" class="consent-error" role="alert" hidden');
  });

  it("keeps the consent disclosure aligned with its copy and separate from validation", async () => {
    const response = await exports.default.fetch('https://prototype.test/');
    const html = await response.text();
    expect(html).toContain('#landing .consent-box{padding:0;border:0;');
    expect(html).toContain('#landing .entry-consent{width:100%;min-width:0;min-height:44px;');
    expect(html).toContain('#landing .consent-details{margin:0;border:0}');
    expect(html).toContain('#landing .consent-error{display:flex;align-items:center;min-height:44px;margin:0;');
    expect(html).toContain('summary::-webkit-details-marker{display:none}');
    expect(html).toContain('#landing .entry-consent input:checked:before{opacity:1}');
    expect(html).toContain('#landing .entry-consent input:focus-visible{outline:');
    expect(html).not.toContain('#landing .consent-box:has(input:checked)');
    expect(html).not.toContain("#landing .consent-details summary:after{content:'+';");
    const details = html.match(/<details class="consent-details" id="consentInfoLabel">([\s\S]*?)<\/details>/)?.[1];
    expect(details).toContain('<summary>전송·보관 안내</summary>');
    expect(details).not.toContain('consentError');
    expect(html).toContain('<p id="consentError" class="consent-error" role="alert" hidden>');
  });

  it("keeps AI feedback at a readable base size on mobile without clipping the verdict", async () => {
    const response = await exports.default.fetch('https://prototype.test/');
    const html = await response.text();
    expect(html).toContain('--text-base:1rem;');
    const base = html.match(/\.feedback\{display:grid;([^}]+)\}/)?.[1];
    const mobile = html.match(/\.results-screen \.feedback\{([^}]+)\}/)?.[1];
    for (const rule of [base, mobile]) {
      expect(rule).toContain('font-size:var(--text-base)');
      expect(rule).toContain('line-height:1.5');
      expect(rule).not.toMatch(/line-clamp|text-overflow|white-space:nowrap|overflow:hidden|max-height/u);
    }
    expect(base).toContain('overflow-wrap:anywhere');
    expect(base).toContain('word-break:keep-all');
  });

  it.each([
    ['ACT', '주어진 상황을 표정과 포즈로 연기하기'],
    ['BAL', '극단적인 선택을 한 문장으로 우기기'],
    ['COOK', '재료 하나 넣고 살아남기'],
    ['NAM', '성에 붙여 읽으면 웃긴 이름 만들기'],
    ['PIC', '같은 그림에 엉뚱한 제목 붙이기'],
    ['OBJ', '조건에 맞는 물건을 찾아 찍기'],
  ])("shares the %s introduction between entry and lobby", async (gameId, description) => {
    const response = await exports.default.fetch('https://prototype.test/');
    const html = await response.text();
    expect(html).toContain(`<span>${description}</span>`);
    expect(html).toContain(`"${gameId}":"${description}"`);
    expect(html).toContain(`<p>'+esc(gameDescription('${gameId}'))+'</p>`);
  });

  it("serves the self-hosted display font as woff2 and preloads it", async () => {
    const url = "https://prototype.test/dev/assets/fonts/BlackHanSans-Regular.woff2";
    const response = await exports.default.fetch(url);
    expect(response.status).toBe(200);
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("wOF2");
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    expect(html).toContain('<link rel="preload" href="/dev/assets/fonts/BlackHanSans-Regular.woff2" as="font" type="font/woff2" crossorigin>');
    expect(html).toContain('font-display:swap');
    expect(await handlePrototypeRequest(new Request(url), { ...env, ENVIRONMENT_MODE: 'disabled' } as Env)).toBeNull();
  });

  it.each([['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]] as const)("serves %s as a real square PNG", async (name, size) => {
    const url = `https://prototype.test/dev/assets/app/${name}`;
    const response = await exports.default.fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('image/png');
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const header = new DataView(bytes.buffer);
    expect(header.getUint32(16)).toBe(size);
    expect(header.getUint32(20)).toBe(size);
    const head = await exports.default.fetch(url, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect((await head.arrayBuffer()).byteLength).toBe(0);
    expect(await handlePrototypeRequest(new Request(url), { ...env, ENVIRONMENT_MODE: 'disabled' } as Env)).toBeNull();
  });

  it("does not publish the discarded landing photo example", async () => {
    const url = 'https://prototype.test/dev/assets/app/acting-example.webp';
    const page = await exports.default.fetch('https://prototype.test/');
    const html = await page.text();
    expect(html).not.toContain('class="play-example"');
    expect(html).not.toContain('/dev/assets/app/acting-example.webp');
    const response = await exports.default.fetch(url);
    // Unhandled paths use the worker's existing fail-closed response, not asset serving.
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'SERVICE_NOT_READY' });
    expect(await handlePrototypeRequest(new Request(url), { ...env, ENVIRONMENT_MODE: 'disabled' } as Env)).toBeNull();
    expect(await handlePrototypeRequest(new Request(url), { ...env, ENVIRONMENT_MODE: 'development' } as Env)).toBeNull();
  });
});
