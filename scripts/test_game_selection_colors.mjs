// Local Chromium UI checks; not a real iPhone/WebKit certification.
import assert from 'node:assert/strict';
import {build,stop} from 'esbuild';
import {fileURLToPath} from 'node:url';
let playwright;
try { playwright = await import('playwright'); }
catch { playwright = await import('/home/jonghan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'); }
const built = await build({entryPoints:[fileURLToPath(new URL('../backend/src/prototype/web-page.ts', import.meta.url))],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const html = prototypePage();
stop();
const browser = await playwright.chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('http://localhost/**', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('http://localhost/dev');
  assert.equal(await page.title(), 'AI피셜');
  assert.equal(await page.locator('.brand').textContent().then(t => /개발판|프로토타입/.test(t)), false);
  await page.evaluate(() => {
    app.code = '1234';
    el('landing').classList.add('hidden'); el('room').classList.remove('hidden');
    app.snapshot = { roomCode: '1234', state: 'LOBBY', minimumPlayers: 1, participants: [{ participantId: 'self', displayName: '방장', connected: true, isHost: true }], meParticipantId: 'self', results: [] };
    render(); clearInterval(app.timer);
  });
  assert.equal(await page.locator('.mock-note').count(), 0, 'Lobby should not show a judging status');
  for (const width of [320, 375, 414, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const result = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d');
      const luminance = color => {
        ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
        const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
        return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
      };
      const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
      const cards = [...document.querySelectorAll('.game-card')];
      return { overflow: document.documentElement.scrollWidth > innerWidth, colors: cards.map(c => getComputedStyle(c).backgroundColor), cards: cards.map(c => {
        const css = getComputedStyle(c), r = c.getBoundingClientRect();
        return { height: r.height, within: r.left >= 0 && r.right <= innerWidth, contrasts: [...c.querySelectorAll('strong,p,.game-arrow')].map(t => ratio(getComputedStyle(t).color, css.backgroundColor)), border: ratio(css.borderColor, css.backgroundColor) };
      }) };
    });
    assert.equal(result.overflow, false);
    assert.equal(new Set(result.colors).size, 6);
    for (const card of result.cards) {
      assert.ok(card.height >= 44 && card.within, JSON.stringify(card));
      assert.ok(card.contrasts.every(c => c >= 4.5), JSON.stringify(card));
      assert.ok(card.border >= 3, JSON.stringify(card));
    }
    await page.screenshot({ path: `/tmp/llmgame-selection-${width}.png`, fullPage: true });
    console.log(`${width}px: six colors, contrast, touch targets and overflow passed`);
  }
  await page.locator('[data-game="ACT"]').focus();
  assert.equal(await page.locator('[data-game="ACT"]').evaluate(c => getComputedStyle(c).outlineStyle), 'solid');
  await page.evaluate(() => { window.started = []; action = (name, body) => window.started.push([name, body.gameId]); });
  for (const id of ['ACT', 'BAL', 'COOK', 'NAM', 'PIC', 'OBJ']) await page.locator(`[data-game="${id}"]`).click();
  assert.deepEqual(await page.evaluate(() => window.started), ['ACT', 'BAL', 'COOK', 'NAM', 'PIC', 'OBJ'].map(id => ['start', id]));
  await page.evaluate(() => { app.snapshot.minimumPlayers = 2; render(); clearInterval(app.timer); });
  assert.equal(await page.locator('.game-card:disabled').count(), 6);
  await page.evaluate(() => { app.snapshot.participants[0].isHost = false; render(); clearInterval(app.timer); });
  assert.equal(await page.locator('[data-game]').count(), 0);
  assert.equal(await page.locator('div.game-card[data-game-tone]').count(), 6);
  assert.deepEqual(errors, []);
  console.log('Focus, all six start actions, disabled and guest read-only checks passed');
} finally { await browser.close(); }
