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

  it("serves the self-hosted display font as woff2 and preloads it", async () => {
    const url = "https://prototype.test/dev/assets/fonts/BlackHanSans-Regular.woff2";
    const response = await exports.default.fetch(url);
    expect(response.status).toBe(200);
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("wOF2");
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    expect(html).toContain('<link rel="preload" href="/dev/assets/fonts/BlackHanSans-Regular.woff2" as="font" type="font/woff2" crossorigin>');
    expect(html).toContain('font-display:swap');
    expect(html).toContain('--font-body:var(--font-display)');
    expect(html).toContain('--font-display:"AI Display",var(--font-reading)');
    expect(html).toContain('button,input,textarea{font:inherit}');
    expect(html).toContain('.photo-details p{font-family:var(--font-reading)}');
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
