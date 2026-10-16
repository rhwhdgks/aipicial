// Synthetic six-game tone evaluation. Dry-run by default; never touches production rooms.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {build} from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const allGames = ['NAM', 'PIC', 'BAL', 'COOK', 'ACT', 'OBJ'];
const options = {games: allGames, suite: 'dev', rounds: 1, maxCalls: 24, intervalMs: 15000, live: false};
const seen = new Set();
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (seen.has(arg)) throw Error('Duplicate argument');
  seen.add(arg);
  if (arg === '--live') options.live = true;
  else if (arg === '--dry-run') options.live = false;
  else if (arg === '--capture-raw') options.captureRaw = true;
  else if (arg === '--no-hedge') options.noHedge = true;
  else if (['--games', '--suite', '--rounds', '--max-calls', '--interval-ms', '--provider-model', '--thinking-level', '--players', '--temperature', '--case-ids'].includes(arg)) {
    const value = args[++i];
    if (!value || value.startsWith('--')) throw Error('Missing argument value');
    if (arg === '--games') options.games = value.split(',');
    if (arg === '--suite') options.suite = value;
    if (arg === '--rounds') options.rounds = Number(value);
    if (arg === '--max-calls') options.maxCalls = Number(value);
    if (arg === '--interval-ms') options.intervalMs = Number(value);
    if (arg === '--provider-model') options.providerModel = value;
    if (arg === '--thinking-level') options.thinkingLevel = value;
    if (arg === '--temperature') options.temperature = Number(value);
    if (arg === '--players') options.players = Number(value);
    if (arg === '--case-ids') options.caseIds = value.split(',');
  } else throw Error('Unknown argument');
}
if (seen.has('--live') && seen.has('--dry-run')) throw Error('Choose live or dry-run');
if (!options.games.length || options.games.some(game => !allGames.includes(game)) || new Set(options.games).size !== options.games.length) throw Error('Games must be a unique subset of NAM,PIC,BAL,COOK,ACT,OBJ');
if (!['dev', 'holdout', 'fresh', 'release', 'refinement'].includes(options.suite) || ![1, 2].includes(options.rounds)) throw Error('Use suite dev/holdout/fresh/release/refinement and rounds 1/2');
if (!Number.isSafeInteger(options.maxCalls) || options.maxCalls < 1 || options.maxCalls > 24) throw Error('Max calls must be 1..24');
if (!Number.isSafeInteger(options.intervalMs) || options.intervalMs < 15000 || options.intervalMs > 3600000) throw Error('Minimum start-to-start interval is 15000 ms');
if (options.providerModel !== undefined && !['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'].includes(options.providerModel)) throw Error('Provider model must be gemini-3.5-flash-lite, gemini-3.5-flash, or gemini-3.8-flash');
if (options.thinkingLevel !== undefined && !['minimal', 'low'].includes(options.thinkingLevel)) throw Error('Experimental thinking level must be minimal or low');
if (options.temperature !== undefined && (!Number.isFinite(options.temperature) || options.temperature < 0 || options.temperature > 2)) throw Error('Experimental temperature must be a number between 0 and 2');
if (options.players !== undefined && (!([1, 12].includes(options.players)) || options.games.some(game => game === 'ACT' ? false : !['PIC', 'BAL'].includes(game) || options.players !== 12))) throw Error('Players override supports ACT 1/12 or PIC/BAL 12');
const digest = value => createHash('sha256').update(value).digest('hex');
const fixturePath = options.suite === 'refinement' ? 'tests/fixtures/prompt-refinement-holdout.mjs' : options.suite === 'release' ? 'tests/fixtures/deadpan-release-cases.mjs' : 'tests/fixtures/game-feedback-cases.json';
const fixtureSource = await readFile(resolve(root, fixturePath), 'utf8');
const fixtureData = options.suite === 'refinement' ? await import('../tests/fixtures/prompt-refinement-holdout.mjs') : options.suite === 'release' ? await import('../tests/fixtures/deadpan-release-cases.mjs') : JSON.parse(fixtureSource);
const cases = fixtureData.cases.filter(item => item.suite === options.suite && options.games.includes(item.game)).map(item => {
  if (options.players === undefined) return item;
  if (item.game === 'ACT') {
    const original = item.photos;
    if (!Array.isArray(original) || !original.length) throw Error('ACT scaling requires fixture photos');
    const expectedRoles = {};
    const photos = Array.from({length: options.players}, (_, index) => {
      const photo = original[index % original.length];
      const participantId = `p${index + 1}`;
      expectedRoles[participantId] = item.expectedRoles[photo.participantId];
      return {...photo, participantId};
    });
    return {...item, photos, expectedRoles, scaling: {originalCandidates: original.length, players: options.players, note: 'Round-robin synthetic photo copies with neutral unique IDs; parser/token-cap regression, not distinct real players.'}};
  }
  const original = item.input.candidates;
  if (!Array.isArray(original) || !original.length) throw Error('Scaling requires fixture candidates');
  const expectedRoles = {};
  const candidates = Array.from({length: options.players}, (_, index) => {
    const candidate = original[index % original.length];
    const participantId = `p${index + 1}`;
    expectedRoles[participantId] = item.expectedRoles[candidate.participantId];
    return {...candidate, participantId};
  });
  return {...item, input: {...item.input, candidates}, expectedRoles, scaling: {
    originalCandidates: original.length, players: options.players,
    note: 'Round-robin copies of authored fixture submissions with neutral unique IDs; parser/token-cap regression, not 12 distinct ideas or tone acceptance.',
  }};
});
const expectedCases = game => options.suite === 'refinement' ? (['ACT','OBJ'].includes(game) ? 2 : 1) : options.suite === 'release' && game === 'ACT' ? 5 : 2;
if (options.games.some(game => cases.filter(item => item.game === game).length !== expectedCases(game))) throw Error('Unexpected cases per game');
if (options.caseIds && (!options.caseIds.length || new Set(options.caseIds).size !== options.caseIds.length || options.caseIds.some(id=>!cases.some(c=>c.caseId===id)))) throw Error('Case IDs must uniquely select cases from the requested games and suite');
if (options.suite === 'release' && options.players === undefined) {
  for (const game of options.games) if (cases.filter(c=>c.game===game).reduce((n,c)=>n+(c.photos??c.input.candidates).length,0)!==10) throw Error('Release suite requires ten submissions per game');
}
const selectedCases = options.caseIds ? cases.filter(c=>options.caseIds.includes(c.caseId)) : cases;
const plan = Array.from({length: options.rounds}, (_, index) => selectedCases.map(item => ({...item, round: index + 1}))).flat();
if (plan.length > options.maxCalls) throw Error('Plan exceeds logical call budget');
const sourcePath = resolve(root, 'backend/src/prototype/gemini-judge.ts');
const source = await readFile(sourcePath, 'utf8');
const bundle = await build({stdin: {contents: source, loader: 'ts', sourcefile: sourcePath, resolveDir: dirname(sourcePath)}, bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent'});
const bundleSource = bundle.outputFiles[0].text;
const judge = await import('data:text/javascript;base64,' + Buffer.from(bundleSource).toString('base64'));
const providerModel = options.providerModel ?? judge.PROTOTYPE_GEMINI_MODEL;
function providerUrl(input) {
  const url = new URL(input);
  if (url.origin !== 'https://generativelanguage.googleapis.com' || url.username || url.password || url.hash) throw Error('Unexpected provider origin');
  const match = url.pathname.match(/^\/v1beta\/models\/([^/]+):generateContent$/);
  if (!match || match[1] !== judge.PROTOTYPE_GEMINI_MODEL) throw Error('Unexpected adapter model endpoint');
  url.pathname = `/v1beta/models/${providerModel}:generateContent`;
  return url.toString();
}
// Exercise the validated mapping even during dry-run; it never makes a request.
providerUrl(`https://generativelanguage.googleapis.com/v1beta/models/${judge.PROTOTYPE_GEMINI_MODEL}:generateContent`);
const functions = {NAM: 'judgeSalWithGemini', PIC: 'judgeSalWithGemini', BAL: 'judgeBalanceWithGemini', COOK: 'judgeCookWithGemini', ACT: 'judgeActPhotosWithGemini', OBJ: 'judgeObjPhotosWithGemini'};
const fixtures = new Map();
for (const item of cases) for (const photo of item.photos ?? []) {
  if (fixtures.has(photo.fixturePath)) continue;
  const path = resolve(root, photo.fixturePath);
  if (!path.startsWith(resolve(root, 'tests/fixtures/photo-latency') + '/')) throw Error('Photo outside synthetic fixture directory');
  const bytes = await readFile(path);
  if (bytes.length > 512000 || bytes[0] !== 255 || bytes[1] !== 216) throw Error('Expected small synthetic JPEG');
  fixtures.set(photo.fixturePath, bytes);
}
const report = {
  schemaVersion: 1, startedAt: new Date().toISOString(), mode: options.live ? 'live' : 'dry-run',
  model: judge.PROTOTYPE_GEMINI_MODEL, adapterModel: judge.PROTOTYPE_GEMINI_MODEL, providerModel,
  experimentalProviderOverride: providerModel !== judge.PROTOTYPE_GEMINI_MODEL, options,
  experimentalThinkingOverride: options.thinkingLevel !== undefined,
  experimentalTemperatureOverride: options.temperature !== undefined,
  sourceSnapshot: {path: relative(root, sourcePath), sha256: digest(source), text: source, bundleSha256: digest(bundleSource), fixturePath, fixtureCasesSha256: digest(fixtureSource), note: 'In-memory source and dependency bundle captured before any request; hashes identify the exact evaluated snapshot.'},
  fixtures: Object.fromEntries([...fixtures].map(([path, bytes]) => [path, {bytes: bytes.length, sha256: digest(bytes)}])),
  notes: [...fixtureData.notes, 'Current worktree only, no baseline comparison. Small sample is not a production latency estimate or proof that every future joke will land.', 'An optional provider-model override changes only the validated outbound model URL for this experiment; the adapter, prompts, schemas, and production configuration are unchanged.', 'capture-raw is opt-in synthetic-only evidence; raw generated text may differ from final adapter feedback when a structural fallback is used. no-hedge is a runner-only call-budget override, not a production change.'],
  maxLogicalCalls: options.maxCalls, plannedLogicalCalls: plan.length, maxHttpCalls: plan.length * (options.noHedge ? 1 : 2),
  ...(options.players !== undefined ? {scaling: {players: options.players, note: 'Only IDs/counts change; source fixture text and role assignments are repeated round-robin.'}} : {}),
  plan, calls: [], httpCalls: 0,
};
if (!options.live) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}
let key = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
if (!key) {
  let env;
  try { env = await readFile(resolve(root, 'backend/.dev.vars'), 'utf8'); }
  catch { throw Error('Missing Gemini credential'); }
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const value = match[1];
    if (/^["']/.test(value)) {
      const end = value.indexOf(value[0], 1);
      if (end < 0) throw Error('Malformed quoted Gemini credential');
      key = value.slice(1, end);
    } else key = value.replace(/\s+#.*$/, '').trim();
    if (key) break;
  }
}
if (!key) throw Error('Missing Gemini credential');
const outDir = resolve(root, 'docs/experiments');
await mkdir(outDir, {recursive: true});
const out = resolve(outDir, `game-feedback-${Date.now()}.json`);
const serialize = () => JSON.stringify(report, null, 2).replaceAll(key, '[REDACTED]');
await writeFile(out, serialize(), {flag: 'wx', mode: 0o600});
const controller = new AbortController();
const interrupt = () => controller.abort();
process.once('SIGINT', interrupt);
process.once('SIGTERM', interrupt);
let lastStart = null;
let rateLimited = false;
let clientRejected = false;
try {
  for (const item of plan) {
    if (lastStart !== null) await sleep(Math.max(0, options.intervalMs - (performance.now() - lastStart)), undefined, {signal: controller.signal}).catch(error => {if (error.name !== 'AbortError') throw error;});
    if (controller.signal.aborted) {report.stoppedReason = 'INTERRUPTED'; break;}
    const call = {caseId: item.caseId, game: item.game, round: item.round, startedAt: new Date().toISOString(), http: [], attemptTiming: []};
    const rawCaptures = [];
    const start = performance.now();
    lastStart = start;
    const fetcher = async (url, init) => {
      if (controller.signal.aborted || rateLimited) throw Error('Evaluation stopped');
      if (call.http.length >= (options.noHedge ? 1 : 2) || report.httpCalls >= report.maxHttpCalls) throw Error('Request budget exceeded');
      let parsedBody;
      try { parsedBody = JSON.parse(init?.body); }
      catch { throw Error('Request contract requires a JSON body'); }
      if (!parsedBody?.systemInstruction || !parsedBody?.generationConfig) throw Error('Request contract missing instruction or generation config');
      if (options.thinkingLevel !== undefined) {
        parsedBody.generationConfig.thinkingConfig = {thinkingLevel: options.thinkingLevel};
      }
      if (options.temperature !== undefined) parsedBody.generationConfig.temperature = options.temperature;
      call.requestMaxOutputTokens = parsedBody.generationConfig.maxOutputTokens;
      call.requestThinkingConfig = parsedBody.generationConfig.thinkingConfig;
      const requestContractSha256 = digest(JSON.stringify({systemInstruction: parsedBody.systemInstruction, generationConfig: parsedBody.generationConfig}));
      if (call.requestContractSha256 && call.requestContractSha256 !== requestContractSha256) {
        call.requestContractMismatch = true;
        const error = new Error('Request contract changed between attempts');
        error.code = 'REQUEST_CONTRACT_CHANGED';
        throw error;
      }
      call.requestContractSha256 = requestContractSha256;
      report.httpCalls++;
      const http = {status: null};
      call.http.push(http);
      const requestStart = performance.now();
      try {
        const response = await fetch(providerUrl(url), {...init, ...(options.thinkingLevel !== undefined || options.temperature !== undefined ? {body: JSON.stringify(parsedBody)} : {}), signal: init?.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal});
        http.status = response.status;
        if (response.status >= 400 && response.status < 500) {
          rateLimited = response.status === 429;
          clientRejected = !rateLimited;
          controller.abort();
        }
        if (options.captureRaw) {
          // Clone without delaying the adapter's body read or changing its input.
          // The fixture loader above permits only authored text/synthetic JPEGs.
          rawCaptures.push(response.clone().text().then(text => {http.rawResponse = text;}).catch(() => {http.rawCaptureFailed = true;}));
        }
        return response;
      } finally {http.headersMs = Math.round(performance.now() - requestStart);}
    };
    try {
      call.results = await judge[functions[item.game]]({
        ...item.input,
        ...(item.photos ? {photos: item.photos.map(photo => ({participantId: photo.participantId, jpeg: fixtures.get(photo.fixturePath)}))} : {}),
        apiKey: key, model: report.model, fetcher,
        beforeHedge: () => !options.noHedge && !controller.signal.aborted && !rateLimited && call.http.length < 2 && report.httpCalls < report.maxHttpCalls,
        onAttemptTiming: timing => call.attemptTiming.push(Object.fromEntries(Object.entries(timing).filter(([name]) => ['outcome', 'chunkPhotoCount', 'payloadBuildMs', 'requestBytesBucket', 'fetchHeadersMs', 'providerServerMs', 'responseBodyMs', 'parseValidateMs', 'attemptTotalMs', 'timeoutBudgetMs', 'timedOut', 'httpStatusClass'].includes(name)))),
      });
      if (call.requestContractMismatch) {
        const error = new Error('Request contract changed between attempts');
        error.code = 'REQUEST_CONTRACT_CHANGED';
        throw error;
      }
      call.ok = true;
    } catch (error) {
      call.ok = false;
      call.error = typeof error?.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code) ? error.code : 'EVALUATION_CALL_FAILED';
    }
    call.wallMs = Math.round(performance.now() - start);
    await Promise.all(rawCaptures);
    report.calls.push(call);
    if (rateLimited) report.stoppedReason = 'RATE_LIMITED';
    else if (clientRejected) report.stoppedReason = 'PROVIDER_CLIENT_REJECTED';
    else if (controller.signal.aborted) report.stoppedReason = 'INTERRUPTED';
    await writeFile(out, serialize(), {mode: 0o600});
    console.log(JSON.stringify({caseId: call.caseId, round: call.round, ok: call.ok, wallMs: call.wallMs, http: call.http.length}));
    if (report.stoppedReason) break;
  }
} finally {
  report.finishedAt = new Date().toISOString();
  report.remainingLogicalCalls = plan.length - report.calls.length;
  await writeFile(out, serialize(), {mode: 0o600});
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
console.log(JSON.stringify({report: out, calls: report.calls.length, httpCalls: report.httpCalls, stoppedReason: report.stoppedReason}));
