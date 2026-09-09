// Browser regression with a synthetic visualViewport model, not a native iPhone keyboard/IME.
// Start the backend's mock `npm run dev:browser` server before running this script.
import assert from 'node:assert/strict';

let playwright;
try {
  playwright = await import('playwright');
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  playwright = await import('/home/jonghan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
}
const target = new URL(process.env.IPHONE_INPUT_TEST_URL || 'http://127.0.0.1:8787/dev');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname), 'Only a local mock server is permitted');
const browser = await playwright.chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(target.href);
  await page.locator('#name').fill('입력회귀검사');
  await page.locator('#baseConsent').check();
  await page.locator('#create').click();
  await page.locator('[data-game="NAM"]').click();
  await page.locator('#answer').waitFor();

  // Snapshot mutations below are deliberately browser-local, synchronous fixtures.
  // No synthetic answer is sent to the server and no production room is touched.
  const checks = await page.evaluate(async () => {
    const checks = [];
    const check = (name, passed, actual) => checks.push({ name, passed: !!passed, actual });
    const getAnswer = () => document.getElementById('answer');
    const input = (node, value, options = {}) => {
      node.value = value;
      node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', ...options }));
    };
    const original = structuredClone(app.snapshot);
    app.snapshot.deadlineMs = Date.now() + 600000;
    const node = getAnswer();
    check('NAM limit remains 12', node.dataset.max === '12', node.dataset.max);
    node.focus();
    input(node, '마음대로');
    node.setSelectionRange(1, 3);
    const originalFocus = document.activeElement;
    app.snapshot = structuredClone(app.snapshot);
    app.snapshot.participants[0].displayName = '갱신된 참가자';
    render();
    check('same-round snapshot preserves textarea identity', node === getAnswer());
    check('same-round snapshot preserves draft', getAnswer().value === '마음대로', getAnswer().value);
    check('same-round snapshot preserves focus', document.activeElement === originalFocus);
    check('same-round snapshot preserves selection', getAnswer().selectionStart === 1 && getAnswer().selectionEnd === 3);

    let composing = getAnswer();
    composing.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'ㄱ' }));
    const overLimit = '마' + '가'.repeat(11) + 'ㄱ';
    input(composing, overLimit, { isComposing: true, inputType: 'insertCompositionText', data: 'ㄱ' });
    check('composition input may temporarily exceed 12 graphemes', composing.value === overLimit, composing.value);
    render();
    check('snapshot during composition preserves textarea', composing === getAnswer());
    check('snapshot during composition preserves uncommitted text', getAnswer().value === overLimit, getAnswer().value);
    composing = getAnswer();
    let submitClicks = 0;
    const submit = document.getElementById('submit');
    const countClick = event => { event.preventDefault(); event.stopImmediatePropagation(); submitClicks++; };
    submit.addEventListener('click', countClick, true);
    composing.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', ctrlKey: true, isComposing: true }));
    composing.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', metaKey: true, isComposing: true }));
    check('IME modified Enter never submits', submitClicks === 0, submitClicks);
    composing.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '가' }));
    check('compositionend applies NAM limit', answerGraphemes(composing.value).length === 12, composing.value);
    check('compositionend synchronizes draft', app.answerDraft === composing.value, app.answerDraft);
    check('compositionend synchronizes counter', document.getElementById('counter').textContent === '12 / 12', document.getElementById('counter').textContent);
    composing.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', ctrlKey: true }));
    check('ordinary modified Enter still submits', submitClicks === 1, submitClicks);
    submit.removeEventListener('click', countClick, true);

    input(composing, '나'.repeat(20), { inputType: 'insertFromPaste' });
    check('paste enforces NAM limit immediately', composing.value === '나'.repeat(12), composing.value);
    input(composing, '👨‍👩‍👧‍👦'.repeat(13), { inputType: 'insertFromPaste' });
    check('limit counts graphemes rather than UTF-16 units', answerGraphemes(composing.value).length === 12, answerGraphemes(composing.value).length);

    for (const [gameId, max] of [['PIC', 40], ['COOK', 30], ['BAL', 50]]) {
      app.snapshot = { ...structuredClone(original), gameId, roundId: `input-regression-${gameId}`, deadlineMs: Date.now() + 600000, myChoice: 'A' };
      render();
      const next = getAnswer();
      check(`${gameId} input exists`, !!next);
      if (!next) continue;
      check(`${gameId} limit remains ${max}`, Number(next.dataset.max) === max, next.dataset.max);
      check(`${gameId} new round does not inherit previous draft`, next.value === '', next.value);
      input(next, '가'.repeat(max + 1), { inputType: 'insertFromPaste' });
      check(`${gameId} paste respects its own limit`, answerGraphemes(next.value).length === max, answerGraphemes(next.value).length);
    }

    const reset = () => { app.snapshot = { ...structuredClone(original), deadlineMs: Date.now() + 600000 }; render(); };
    // Model Safari/WebKit's shrinking visual viewport without pretending Chromium
    // opens a native keyboard. Coordinates below are layout-viewport coordinates.
    const viewport = window.visualViewport;
    const model = { height: 360, offsetTop: 0, scale: 1 };
    const descriptors = Object.fromEntries(Object.keys(model).map(key => [key, Object.getOwnPropertyDescriptor(viewport, key)]));
    for (const key of Object.keys(model)) Object.defineProperty(viewport, key, { configurable: true, get: () => model[key] });
    const keyboardOpen = () => document.body.classList.contains('keyboard-open');
    const checkBounds = (label, selector) => {
      const element = document.querySelector(selector);
      const rect = element?.getBoundingClientRect();
      const style = element && getComputedStyle(element);
      const visible = !!rect && rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
      check(label, visible && rect.top >= model.offsetTop - 1 && rect.bottom <= model.offsetTop + model.height + 1
        && rect.left >= -1 && rect.right <= innerWidth + 1,
      rect ? { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, visibleTop: model.offsetTop, visibleBottom: model.offsetTop + model.height } : null);
    };
    try {
      for (const gameId of ['NAM', 'PIC', 'COOK', 'BAL']) {
        app.snapshot = {
          ...structuredClone(original), gameId, roundId: `viewport-regression-${gameId}`,
          deadlineMs: Date.now() + 600000, myChoice: 'A',
          prompt: gameId === 'COOK' ? '고추잡채' : gameId === 'NAM' ? '성은 ‘마’. 성까지 포함한 전체 이름을 써 주세요!' : original.prompt,
          pictureUrl: gameId === 'PIC' ? '/dev/assets/naming/PIC01.webp' : null,
          cookForbiddenIngredient: gameId === 'COOK' ? '고추' : null,
          optionA: '평생 모든 음식 무료지만 메뉴는 랜덤',
          optionB: '원하는 음식만 먹지만 매번 직접 요리',
        };
        render();
        if (gameId === 'PIC') {
          const picture = document.querySelector('.naming-picture');
          await picture.decode();
          check('PIC fixture loads the actual local game image', picture.naturalWidth > 0 && picture.naturalHeight > 0);
        }
        getAnswer().focus({ preventScroll: true });
        for (const offsetTop of [0, 80]) {
          model.offsetTop = offsetTop;
          updateAnswerViewport();
          check(`${gameId} keyboard model opens at offset ${offsetTop}`, keyboardOpen());
          for (const selector of ['.prompt-card', '.answer-composer', '#answer', '#submit', '#answerTimer']) {
            checkBounds(`${gameId} ${selector} inside 360px visual viewport at offset ${offsetTop}`, selector);
          }
          const promptBounds = document.querySelector('.prompt-card').getBoundingClientRect();
          const composerBounds = document.querySelector('.answer-composer').getBoundingClientRect();
          check(`${gameId} question is above input without overlap at offset ${offsetTop}`,
            promptBounds.top >= model.offsetTop - 1 && promptBounds.bottom <= composerBounds.top + 1,
            { questionTop: promptBounds.top, questionBottom: promptBounds.bottom, inputTop: composerBounds.top });
          const questionSelectors = gameId === 'PIC' ? ['.naming-picture'] : gameId === 'NAM' ? ['.naming-surname']
            : gameId === 'COOK' ? ['.prompt-card .prompt', '.cook-forbidden strong'] : ['.balance-answer-option:first-child span', '.balance-answer-option:last-child span'];
          for (const selector of questionSelectors) {
            checkBounds(`${gameId} question content ${selector} visible at offset ${offsetTop}`, selector);
            const bounds = document.querySelector(selector).getBoundingClientRect();
            check(`${gameId} ${selector} is not covered by input at offset ${offsetTop}`, bounds.bottom <= composerBounds.top + 1,
              { questionBottom: bounds.bottom, inputTop: composerBounds.top });
          }
          if (gameId === 'PIC') {
            const picture = document.querySelector('.naming-picture');
            check(`PIC retains a usable contained image at offset ${offsetTop}`,
              picture.getBoundingClientRect().height >= 80 && getComputedStyle(picture).objectFit === 'contain',
              { height: picture.getBoundingClientRect().height, objectFit: getComputedStyle(picture).objectFit });
          }
          check(`${gameId} keyboard timer has countdown text at offset ${offsetTop}`, /남은 .+초/.test(document.getElementById('answerTimer').textContent));
        }
        document.getElementById('submit').focus({ preventScroll: true });
        updateAnswerViewport();
        check(`${gameId} submit focus keeps keyboard dock open`, keyboardOpen());
        checkBounds(`${gameId} focused submit remains visible`, '#submit');
        getAnswer().focus({ preventScroll: true });
        input(getAnswer(), '초안보존');
        const draftingNode = getAnswer();
        check(`${gameId} no question open/close control is needed`, !document.getElementById('promptPeek'));
        render();
        updateAnswerViewport();
        check(`${gameId} simultaneous question and input survives snapshot update`, keyboardOpen() && getAnswer() === draftingNode);
        check(`${gameId} simultaneous view preserves focused draft`, document.activeElement === draftingNode && draftingNode.value === '초안보존' && app.answerDraft === '초안보존');
        getAnswer().blur();
        updateAnswerViewport();
        check(`${gameId} blur exits keyboard mode`, !keyboardOpen());
        check(`${gameId} blur restores composer flow`, getComputedStyle(document.querySelector('.answer-composer')).position !== 'fixed');
        check(`${gameId} blur restores question flow`, getComputedStyle(document.querySelector('.prompt-card')).position !== 'fixed');
        check(`${gameId} blur clears placeholder height`, document.querySelector('.answer-composer-slot').style.minHeight === '');
        model.scale = 1.5;
        getAnswer().focus({ preventScroll: true });
        updateAnswerViewport();
        check(`${gameId} pinch zoom is not mistaken for keyboard`, !keyboardOpen());
        model.scale = 1;
        model.height = 664;
        updateAnswerViewport();
        check(`${gameId} full viewport exits keyboard mode even while focused`, !keyboardOpen());
        model.height = 360;
      }
      reset();
      getAnswer().focus({ preventScroll: true });
      updateAnswerViewport();
      check('RESULTS fixture begins with keyboard model open', keyboardOpen());
      app.snapshot.state = 'RESULTS';
      app.snapshot.results = [];
      app.snapshot.roundOutcome = 'VOID_NAMING_AI_FAILURE';
      app.snapshot.resultRevealAtMs = null;
      app.snapshot.resultRevealComplete = true;
      render();
      check('RESULTS render immediately exits keyboard mode', !keyboardOpen());
      updateAnswerViewport();
      check('RESULTS viewport update cannot reopen composer', !keyboardOpen() && !document.querySelector('.answer-composer'));
    } finally {
      for (const key of Object.keys(model)) {
        if (descriptors[key]) Object.defineProperty(viewport, key, descriptors[key]);
        else delete viewport[key];
      }
      updateAnswerViewport();
    }
    reset();
    app.snapshot.meRoundEligible = false;
    render();
    check('eligibility lock removes stale input', !getAnswer());
    reset();
    app.snapshot.participants.find(p => p.participantId === app.snapshot.meParticipantId).submitted = true;
    render();
    check('submitted snapshot removes stale input', !getAnswer());
    reset();
    app.snapshot.state = 'RESULTS';
    app.snapshot.results = [];
    app.snapshot.roundOutcome = 'VOID_NAMING_AI_FAILURE';
    app.snapshot.resultRevealAtMs = null;
    app.snapshot.resultRevealComplete = true;
    render();
    check('RESULTS snapshot removes stale input', !getAnswer());
    check('RESULTS clears draft', app.answerDraft === '', app.answerDraft);
    return checks;
  });
  console.log(JSON.stringify({ browser: 'Chromium', viewport: '390x664', nativeIPhoneKeyboardTested: false, checks, pageErrors: errors }, null, 2));
  assert.deepEqual(errors, [], 'Browser must have no uncaught errors');
  assert.equal(checks.filter(check => !check.passed).length, 0, 'All input regressions must pass');
} finally {
  await browser.close();
}
