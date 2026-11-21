// Offline Chromium fixtures only; no real camera, API, AI, or device certification.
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
assert.doesNotMatch(html, /모두 같은 순간에 결과를 봅니다/);
const games = ['ACT', 'OBJ', 'BAL', 'COOK', 'NAM', 'PIC'];
const prompts = { ACT: '뜨거운 커피를 마신 순간', OBJ: '빨간색 사물', BAL: '둘 중 더 나은 쪽', COOK: '김치찌개', NAM: '성은 ‘김’. 웃긴 이름을 지어 주세요.', PIC: '이 그림에 제목을 붙여 주세요.' };
const person = { participantId: 'self', displayName: '테스터', connected: true, isHost: true, seatOrdinal: 1, submitted: false, roundEligible: true, totalStars: 0 };
const pictureUrl = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220"><rect width="400" height="220" fill="#ffe2a1"/><circle cx="200" cy="110" r="65" fill="#ec704a"/></svg>');
const browser = await playwright.chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 900 }, reducedMotion: 'reduce' });
  const errors = [], unexpectedRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (route.request().url() === 'http://localhost/dev') return route.fulfill({ contentType: 'text/html', body: html });
    if (route.request().url().startsWith('http://localhost/dev/api/')) unexpectedRequests.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    window.fixtureCameraCalls = 0;
    navigator.mediaDevices.getUserMedia = async () => { window.fixtureCameraCalls++; throw new Error('Fixture must not open a camera'); };
  });
  await page.goto('http://localhost/dev');
  assert.match(await page.locator('.consent-details').textContent(), /게임 사진.*Google Gemini/);
  await page.evaluate(() => {
    app.code = '1234';
    el('landing').classList.add('hidden'); el('room').classList.remove('hidden');
  });
  let fixtureIndex = 0;
  async function show(gameId, state, overrides = {}, transient = {}) {
    const snapshot = {
      roomCode: '1234', roundId: 'copy-' + ++fixtureIndex, roundNumber: 1,
      gameId, state, prompt: prompts[gameId], participants: [person], meParticipantId: 'self',
      meRoundEligible: true, minimumPlayers: 1, requiredSubmissionCount: 1,
      myPhotoConsentAccepted: false, results: [], standings: [], judgeMode: state === 'RESULTS' ? 'GEMINI_3_5_FLASH_LITE' : 'GEMINI_PENDING',
      optionA: '평생 아침형 인간', optionB: '평생 저녁형 인간', myChoice: 'A',
      pictureUrl: gameId === 'PIC' ? pictureUrl : null, ...overrides,
    };
    await page.evaluate(({ snapshot, transient }) => {
      clearInterval(app.timer);
      app.photoUploadUncertain = false; app.photoUploadInFlight = false; app.photoCaptureInFlight = false;
      const duration = snapshot.state === 'CAPTURING' ? snapshot.gameId === 'ACT' ? 20000 : 45000 : snapshot.gameId === 'BAL' ? 60000 : snapshot.gameId === 'COOK' ? 20000 : snapshot.gameId === 'PIC' ? 40000 : 30000;
      app.snapshot = { deadlineMs: Date.now() + duration, ...snapshot };
      // Fixtures inspect rendering without exercising automatic camera or API work.
      app.autoCameraStartKey = app.snapshot.roundId + ':' + app.snapshot.deadlineMs;
      app.autoCaptureKey = app.snapshot.roundId + ':' + app.snapshot.deadlineMs;
      app.autoJudgeRound = app.snapshot.roundId + ':' + app.snapshot.state;
      Object.assign(app, transient);
      render(); clearInterval(app.timer);
    }, { snapshot, transient });
    const text = await page.locator('#game').textContent();
    assert.doesNotMatch(text, /판정 시점|점수 안내|잠그기|읽히는 글자|대등한 재판/, gameId + ' ' + state);
    return text;
  }
  for (const game of games) {
    await show(game, 'JUDGING', { judgeMode: 'GEMINI_PENDING' });
    assert.equal(await page.locator('.judging h2').innerText(), '판정 중…');
    // The wait shows what the judge is doing and how long it has taken, nothing else.
    assert.equal(await page.locator('.judging p').count(), 2, 'Judging line and elapsed only');
    assert.ok((await page.locator('.judging .judging-line').innerText()).length > 0, game + ' judging line');
    assert.match(await page.locator('.judging .judging-elapsed').innerText(), /초째/);
  }
  for (const [game, label, limit] of [['BAL', '답변 제출', 50], ['COOK', '재료 제출', 30], ['NAM', '이름 제출', 12], ['PIC', '제목 제출', 40]]) {
    const text = await show(game, 'ANSWERING', game === 'COOK' ? { cookForbiddenIngredient: '돼지고기' } : {});
    assert.equal(await page.locator('#submit').innerText(), label);
    assert.equal(await page.locator('#answer').getAttribute('data-max'), String(limit));
    if (game === 'COOK') { assert.match(text, /금지 재료/); assert.match(text, /돼지고기/); assert.match(text, /중복 제출은 가능/); }
    if (game === 'BAL') { assert.match(text, /내 선택/); assert.match(text, /평생 아침형 인간/); }
    if (game === 'NAM') assert.match(text, /성까지 붙여/);
    if (game === 'PIC') assert.equal(await page.locator('img[alt="모두에게 주어진 공통 그림"]').count(), 1);
    await page.screenshot({ path: `/tmp/llmgame-copy-${game}.png`, fullPage: true });
    await show(game, 'ANSWERING', { participants: [{ ...person, submitted: true }] });
    assert.equal(await page.locator('#submit').count(), 0);
    assert.match(await page.locator('.locked').innerText(), /제출 완료/);
  }
  for (const game of ['ACT', 'OBJ']) {
    const text = await show(game, 'CAPTURING');
    assert.match(text, /사진 판정 동의/); assert.match(text, /Google Gemini/); assert.match(text, /30초/);
    assert.match(text, /원본 삭제를 시도/); assert.match(text, /사업자 보관/);
    assert.equal(await page.locator('#photoConsent').innerText(), '동의하고 카메라 켜기');
    if (game === 'OBJ') {
      assert.match(text, /사람·개인정보는 담지 마세요/); assert.match(text, /일반 화면·제품명·책 제목은 괜찮아요/);
      assert.match(text, /자동 촬영하지 않으며 45초/); assert.match(text, /같은 종류/);
    } else { assert.match(text, /얼굴·손·상반신/); assert.match(text, /0초에 자동 촬영/); }
    await page.screenshot({ path: `/tmp/llmgame-copy-${game}.png`, fullPage: true });
    await show(game, 'CAPTURING', { myPhotoConsentAccepted: true });
    assert.match(await page.locator('.photo-picker').innerText(), /촬영하면 미리보기 없이 바로 전송/);
    const pending = await show(game, 'CAPTURING', { myPhotoConsentAccepted: true }, { photoUploadUncertain: true });
    assert.match(pending, /사진 전송 확인 중/);
    const expired = await show(game, 'CAPTURING', { deadlineMs: Date.now() - 10000, photoUploadDeadlineMs: Date.now() - 10000 });
    assert.match(expired, /사진 제출 시간이 끝났어요/); assert.match(expired, /결과를 기다려\s?주세요/);
    assert.equal(await page.locator('#photoConsent, #startCamera, #takePhoto').count(), 0);
  }
  for (const game of games) {
    const row = { participantId: 'self', displayName: '테스터', submitted: true, choiceSubmitted: true, competitionRank: 1,
      total: 87, stars: 0, feedback: '표현의 핵심이 잘 드러났어요.', reason: '이 재료가 음식에 잘 어울려요.',
      answer: '김웃음', ingredient: '김치', objectName: '빨간 컵', matchesCondition: true, passed: true,
      duplicateCount: 1, side: 'A', argument: '아침에 여유가 생겨요.', photoAvailable: false };
    const text = await show(game, 'RESULTS', { results: [row], balanceIsPractice: game === 'BAL', roundOutcome: 'SCORED' });
    assert.match(text, /1인 플레이/); assert.match(text, /누적 순위/);
    assert.match(text, game === 'COOK' ? /이 재료가 음식에 잘 어울려요/ : /표현의 핵심이 잘 드러났어요/);
    if (!['COOK', 'OBJ'].includes(game)) assert.match(text, /87/);
    else assert.match(text, /통과/);
    assert.equal(await page.locator('[data-game]').innerText(), '같은 게임 한 판 더');
  }
  const balanceText = await show('BAL', 'RESULTS', { roundOutcome: 'SCORED', requiredSubmissionCount: 3, results: [
    { participantId: 'a', displayName: '낮은 점수', side: 'A', total: 60, stars: 2, competitionRank: 3, submitted: true, choiceSubmitted: true, argument: '첫 의견', feedback: '피드백' },
    { participantId: 'b', displayName: '높은 점수 B', side: 'B', total: 90, stars: 5, competitionRank: 1, submitted: true, choiceSubmitted: true, argument: '둘째 의견', feedback: '피드백' },
    { participantId: 'c', displayName: '높은 점수 A', side: 'A', total: 90, stars: 5, competitionRank: 1, submitted: true, choiceSubmitted: true, argument: '셋째 의견', feedback: '피드백' },
  ] });
  assert.match(await page.locator('.verdict').innerText(), /이번 카드/);
  assert.doesNotMatch(balanceText, /진영|평균|대표 변론|모두 같은 선택/);
  assert.deepEqual(await page.locator('.balance-result-name').allTextContents(), ['높은 점수 B', '높은 점수 A', '낮은 점수']);
  assert.deepEqual(await page.locator('.result-meta .rank').allTextContents(), ['1위', '1위', '3위']);
  await page.screenshot({ path: '/tmp/llmgame-copy-BAL-results.png', fullPage: true });
  await show('NAM', 'FINAL_RESULTS', { standings: [{ ...person, competitionRank: 1, totalStars: 3 }] });
  assert.equal(await page.locator('.winner-summary').count(), 0);
  assert.match(await page.locator('.winner-label').innerText(), /최종 1위/);
  assert.match(await page.locator('.scoreboard').innerText(), /3점/);
  await page.screenshot({ path: '/tmp/llmgame-copy-final.png', fullPage: true });
  await show('NAM', 'FINAL_RESULTS');
  assert.match(await page.locator('.winner-summary').innerText(), /아직 지급된 점수가 없어요/);
  assert.equal(await page.locator('.winner-name').innerText(), '최종 순위 없음');
  assert.deepEqual(errors, []); assert.deepEqual(unexpectedRequests, []);
  assert.equal(await page.evaluate(() => window.fixtureCameraCalls), 0);
  console.log('Six games: judging, input/capture, consent, pending/expired, solo feedback/scores, and final copy passed. Screenshots: /tmp/llmgame-copy-{ACT,OBJ,BAL,COOK,NAM,PIC,final}.png');
} finally { await browser.close(); }
