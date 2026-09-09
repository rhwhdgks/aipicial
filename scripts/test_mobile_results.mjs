// Chromium mobile-layout regression: not real iPhone, WebKit, camera, or AI validation.
// Run against the local mock `npm run dev:browser` server only.
import assert from 'node:assert/strict';
let playwright;
try { playwright = await import('playwright'); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  playwright = await import('/home/jonghan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
}
const target = new URL(process.env.MOBILE_RESULTS_TEST_URL || 'http://127.0.0.1:8787/dev');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname), 'Local mock only');
const browser = await playwright.chromium.launch({ headless: true });
const checks = [];
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(target.href);
  await page.locator('#name').fill('모바일결과검사');
  await page.locator('#baseConsent').check();
  await page.locator('#create').click();
  await page.locator('[data-game="NAM"]').waitFor();
  await page.evaluate(() => {
    window.mobileResultBase = structuredClone(app.snapshot);
    // Stop transport updates and camera/photo side effects. This is a DOM fixture,
    // not a round submitted to the server, nor evidence of camera functionality.
    applySnapshot = () => false;
    maybeAutoStartActCamera = () => {};
    loadVisiblePhotos = () => {};
  });
  for (const width of [320, 375, 414, 768]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : width === 768 ? 900 : 667 });
    for (const state of ['CAPTURING', 'ACT', 'NAM', 'PIC', 'COOK', 'BAL', 'FINAL_RESULTS']) {
      await page.evaluate(({ state }) => {
        const original = structuredClone(window.mobileResultBase);
        const participants = Array.from({ length: 12 }, (_, i) => ({
          ...original.participants[0], participantId: i ? 'fixture-' + i : original.meParticipantId,
          displayName: (i ? '아주긴닉네임ABCDEFGHIJK' : '내닉네임가나다라마바사아자차') + i,
          isHost: !i, connected: true, left: false, submitted: true,
        }));
        const feedback = '주제를 잘 전달했고 예상하지 못한 해석이 재미있습니다. 다만 마지막 표현은 조금 더 간결하게 정리하면 뜻을 더 쉽게 이해할 수 있어요. '.repeat(4);
        const results = participants.map((p, i) => ({
          participantId: p.participantId, displayName: p.displayName, submitted: true,
          competitionRank: i + 1, stars: Math.max(0, 5 - i), total: 100 - i * 7,
          answer: '마음만은세계최고의작명가', feedback, ingredient: '참기름', reason: feedback,
          passed: i % 2 === 0, forbiddenIngredientRejected: i === 1, excluded: false,
          topicClear: 40, expression: 35, creativeFun: 25, photoAvailable: false,
          side: i % 2 ? 'B' : 'A', choiceSubmitted: true, isRepresentative: i < 2,
          argument: '맛있는 음식을 매일 먹을 수 있다는 점이 가장 큰 장점이라고 생각합니다.',
          persuasive: 40, hardToRebut: 30, novelAngle: 20, concisePoint: 10,
        }));
        app.snapshot = {
          ...original, participants, results, standings: participants.map((p, i) => ({ ...p, competitionRank: i + 1, totalStars: 123 - i })),
          gameId: state === 'CAPTURING' ? 'ACT' : state === 'FINAL_RESULTS' ? 'NAM' : state,
          state: ['CAPTURING', 'FINAL_RESULTS'].includes(state) ? state : 'RESULTS',
          roundId: 'mobile-results-' + state, roundNumber: 12, requiredSubmissionCount: 12,
          resultRevealComplete: true, resultRevealAtMs: Date.now() - 600000,
          roundOutcome: state === 'BAL' ? 'BAL_A_WINS' : 'SCORED',
          deadlineMs: Date.now() + 600000, myPhotoConsentAccepted: true, meRoundEligible: true,
          photoRevealDeadlineMs: null, prompt: state === 'NAM' ? '성은 ‘마’. 성까지 포함한 전체 이름을 써 주세요!' : '처음 먹어본 고추잡채가 너무 매운 순간',
          pictureUrl: state === 'PIC' ? '/dev/assets/naming/PIC01.webp' : null,
          optionA: '평생 모든 음식을 무료로 먹지만 메뉴는 매번 무작위', optionB: '원하는 음식만 먹지만 매번 직접 재료부터 준비하기',
          balanceAverageScoreA: 87.25, balanceAverageScoreB: 75.5,
        };
        if (state === 'CAPTURING') app.snapshot.participants[0].submitted = false;
        render();
        clearInterval(app.timer);
        if (state === 'ACT') {
          const img = document.createElement('img');
          img.className = 'act-photo'; img.src = '/dev/assets/naming/PIC01.webp';
          document.querySelector('.result-top').after(img);
        }
      }, { state });
      await page.locator('img').evaluateAll(async images => { await Promise.all(images.map(img => img.decode().catch(() => {}))); });
      await page.waitForTimeout(350);
      const result = await page.evaluate(({ width, state }) => {
        const found = [];
        const check = (name, pass, detail) => found.push({ name: `${width} ${state}: ${name}`, pass: !!pass, detail });
        check('no horizontal document overflow', document.documentElement.scrollWidth <= innerWidth + 1,
          { scrollWidth: document.documentElement.scrollWidth, width: innerWidth });
        for (const [i, header] of [...document.querySelectorAll('.result-top,.score-row')].entries()) {
          if (!header.getClientRects().length) continue;
          const name = header.querySelector('.result-who b,.balance-result-name') || header.querySelector(':scope > b');
          const score = header.querySelector('.result-stars,.balance-result-score,.star-total');
          if (!name || !score) continue;
          const a = name.getBoundingClientRect(), b = score.getBoundingClientRect();
          check(`row ${i} name and score do not overlap`, a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1,
            { name: { left: a.left, right: a.right, top: a.top, bottom: a.bottom }, score: { left: b.left, right: b.right, top: b.top, bottom: b.bottom } });
          check(`row ${i} header contents fit`, [a,b].every(r => r.left >= -1 && r.right <= innerWidth + 1));
        }
        check('fixture renders expected content', state === 'CAPTURING' ? !!document.querySelector('#startCamera') : state === 'FINAL_RESULTS' ? document.querySelectorAll('.score-row').length === 12 : document.querySelectorAll('.result').length === 12);
        if (!['CAPTURING', 'FINAL_RESULTS'].includes(state)) {
          const actions = document.querySelector('#lobby')?.closest('.result-actions');
          const list = document.querySelector('.result-list');
          check('next-game controls precede all result rows in DOM', !!actions && !!list && !!(actions.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING));
          const source = app.snapshot.results[0];
          const feedbackNode = document.querySelector('.result .feedback');
          check('long feedback is preserved in full', feedbackNode?.textContent === (state === 'COOK' ? source.reason : source.feedback));
        }
        if (state === 'FINAL_RESULTS') {
          const button = document.querySelector('#newRoom'), board = document.querySelector('.scoreboard');
          check('new room action precedes final standings in DOM', !!button && !!board && !!(button.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING));
        }
        if (state === 'ACT') {
          const img = document.querySelector('.act-photo');
          check('result photo preserves full frame', getComputedStyle(img).objectFit === 'contain', getComputedStyle(img).objectFit);
        }
        if (state === 'CAPTURING' && width <= 414) {
          const rect = document.querySelector('#startCamera').getBoundingClientRect();
          check('camera start accessible on first screen', rect.bottom <= innerHeight + 1, { bottom: rect.bottom, height: innerHeight });
        }
        return found;
      }, { width, state });
      checks.push(...result);
    }
  }
  checks.push({ name: 'no browser runtime errors', pass: errors.length === 0, detail: errors });
  const failures = checks.filter(check => !check.pass);
  console.log(JSON.stringify({ environment: 'Chromium mobile viewport fixtures, not a real iPhone or camera', checks: checks.length, failures }, null, 2));
  assert.equal(failures.length, 0, `${failures.length} mobile result checks failed`);
} finally {
  await browser.close();
}
