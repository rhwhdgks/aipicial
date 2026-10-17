// Local Chromium layout and validation checks; no backend or Gemini calls.
import assert from 'node:assert/strict';
import {build,stop} from 'esbuild';
import {fileURLToPath} from 'node:url';
let playwright;
try { playwright = await import('playwright'); }
catch { playwright = await import('/home/jonghan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'); }
const built = await build({entryPoints:[fileURLToPath(new URL('../backend/src/prototype/web-page.ts', import.meta.url))],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const html = prototypePage();
const browser = await playwright.chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [], unexpectedRequests = [], failures = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    if (request.isNavigationRequest() && new URL(request.url()).origin === 'http://localhost') {
      return route.fulfill({ contentType: 'text/html', body: html });
    }
    unexpectedRequests.push(request.url());
    return route.abort();
  });
  await page.goto('http://localhost/dev');
  assert.equal(await page.title(), 'AI피셜');
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const layout = await page.evaluate(() => {
      const measure = selector => {
        const node = document.querySelector(selector), rect = node.getBoundingClientRect(), css = getComputedStyle(node);
        return { selector, width: rect.width, height: rect.height, fontSize: parseFloat(css.fontSize), visible: rect.width > 0 && rect.height > 0 && css.visibility === 'visible', within: rect.left >= 0 && rect.right <= innerWidth };
      };
      const singleLine = selector => {
        const node = document.querySelector(selector), range = document.createRange();
        range.selectNodeContents(node);
        const rects = [...range.getClientRects()].filter(rect => rect.width && rect.height);
        const lines = new Set(rects.map(rect => Math.round(rect.top)));
        return { selector, lines: lines.size, fits: node.scrollWidth <= node.clientWidth };
      };
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        labels: ['label[for="name"]', 'label[for="joinCode"]', 'label[for="baseConsent"]'].map(measure),
        targets: ['#create', '#join', 'label[for="baseConsent"]'].map(measure),
        inputs: ['#name', '#joinCode'].map(measure),
        buttons: ['#create', '#join'].map(singleLine),
      };
    });
    // Capture every width even when an earlier width exposes a regression.
    await page.screenshot({ path: `/tmp/llmgame-entry-${width}.png`, fullPage: true });
    try {
      assert.equal(layout.overflow, false, 'horizontal overflow');
      for (const label of layout.labels) assert.ok(label.visible && label.within, `visible associated label: ${JSON.stringify(label)}`);
      for (const target of layout.targets) assert.ok(target.height >= 44 && target.width >= 44 && target.within, `44px touch target: ${JSON.stringify(target)}`);
      for (const input of layout.inputs) assert.ok(input.fontSize >= 16 && input.within, `16px input: ${JSON.stringify(input)}`);
      for (const button of layout.buttons) assert.ok(button.lines === 1 && button.fits, `single-line button: ${JSON.stringify(button)}`);
      console.log(`${width}px: labels, touch targets, input sizes, button lines and overflow passed`);
    } catch (error) { failures.push(`${width}px: ${error.message}`); }
  }

  await page.setViewportSize({ width: 320, height: 900 });
  await page.locator('#create').click();
  assert.equal(await page.locator('#toast').textContent(), '닉네임을 먼저 입력해주세요.');
  assert.ok(await page.locator('#toast').evaluate(node => node.classList.contains('show')));
  assert.equal(await page.evaluate(() => document.activeElement.id), 'name');
  await page.locator('#name').fill('만두대장');
  await page.locator('#create').click();
  assert.equal(await page.locator('#toast').textContent(), '성인 확인과 Gemini 전송 동의가 필요해요.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'baseConsent');
  assert.equal(await page.locator('#consentError').isVisible(), true);
  assert.equal(await page.locator('#baseConsent').getAttribute('aria-invalid'), 'true');
  await page.locator('label[for="baseConsent"]').click();
  assert.equal(await page.locator('#baseConsent').isChecked(), true);
  assert.equal(await page.locator('#consentError').isVisible(), false);
  assert.equal(await page.locator('#baseConsent').getAttribute('aria-invalid'), null);
  await page.locator('#joinCode').fill('12');
  await page.locator('#join').click();
  assert.equal(await page.locator('#toast').textContent(), '4자리 방 코드를 입력해주세요.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'joinCode');
  assert.ok(await page.locator('#toast').evaluate(node => {
    const rect = node.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.width > 0 && rect.height > 0;
  }), 'validation text fits narrow viewport');
  await page.goto('http://localhost/dev?room=5678');
  assert.equal(await page.locator('#joinCode').inputValue(), '5678');
  assert.equal(await page.locator('#name').inputValue(), '만두대장');
  assert.equal(await page.locator('#landing').isVisible(), true);
  assert.deepEqual(unexpectedRequests, [], 'entry checks must not request APIs or external resources');
  assert.deepEqual(errors, []);
  console.log('Missing nickname, consent, short code, error focus, consent label and invitation prefill passed');
  assert.deepEqual(failures, [], 'entry layout regressions');
} finally { await browser.close(); stop(); }
