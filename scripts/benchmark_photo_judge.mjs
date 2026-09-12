// Synthetic-photo transport/prompt comparison; repeated photos are not four real players.
// No API traffic without --live. Example: --dry-run --rounds 2 --copies 1,4
// Live credentials: existing GEMINI_API_KEY / PROTOTYPE_GEMINI_API_KEY, or --env-file backend/.dev.vars.
import { readFile, writeFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { setTimeout as waitForInterval } from 'node:timers/promises';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = 'backend/src/prototype/gemini-judge.ts';
const args = process.argv.slice(2);
const options = { rounds: 2, copies: [1, 4], live: false, dryRun: false, out: null, envFile: null, baselineRef: 'HEAD', suite: 'repeated', intervalMs: 15000 };
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--live') options.live = true;
  else if (arg === '--dry-run') options.dryRun = true;
  else if (['--rounds', '--copies', '--out', '--env-file', '--baseline-ref', '--suite', '--interval-ms'].includes(arg)) {
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error('Missing option value');
    if (arg === '--rounds') options.rounds = Number(value);
    if (arg === '--copies') options.copies = value.split(',').map(Number);
    if (arg === '--out') options.out = resolve(value);
    if (arg === '--env-file') options.envFile = resolve(value);
    if (arg === '--baseline-ref') options.baselineRef = value;
    if (arg === '--suite') options.suite = value;
    if (arg === '--interval-ms') options.intervalMs = Number(value);
  } else throw new Error('Unknown benchmark option');
}
if (![1, 2, 3].includes(options.rounds) || !options.copies.length || options.copies.some(n => ![1, 4].includes(n)) || new Set(options.copies).size !== options.copies.length) throw new Error('Use --rounds 1/2/3 and --copies 1,4 (or one of those counts)');
if (!['repeated', 'mixed'].includes(options.suite)) throw new Error('Use --suite repeated or mixed');
if (options.suite === 'mixed' && (options.copies.length !== 1 || options.copies[0] !== 4)) throw new Error('--suite mixed requires --copies 4');
if (!Number.isSafeInteger(options.intervalMs) || options.intervalMs < 0 || options.intervalMs > 3600000) throw new Error('--interval-ms must be an integer between 0 and 3600000');
if (options.live && options.dryRun) throw new Error('--live and --dry-run are mutually exclusive');
if (options.live && !options.out) throw new Error('--live requires --out pointing to a new report file');
const git = (...argv) => execFileSync('git', argv, { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const head = git('rev-parse', '--verify', '--end-of-options', options.baselineRef + '^{commit}').trim();
const baselineSource = git('show', `${head}:${sourcePath}`);
const candidateSource = await readFile(resolve(root, sourcePath), 'utf8');
const digest = text => createHash('sha256').update(text).digest('hex');
async function loadJudge(source, baseline) {
  const result = await build({
    stdin: { contents: source, sourcefile: resolve(root, sourcePath), resolveDir: resolve(root, 'backend/src/prototype'), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
    plugins: baseline ? [{ name: 'committed-dependencies', setup(builder) {
      builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
        const repoPath = relative(root, path);
        if (repoPath.startsWith('..')) throw new Error('Dependency outside checkout');
        return { contents: git('show', `${head}:${repoPath}`), loader: 'ts', resolveDir: dirname(path) };
      });
    } }] : [],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const modules = { baseline: await loadJudge(baselineSource, true), candidate: await loadJudge(candidateSource, false) };
for (const mod of Object.values(modules)) {
  if (mod.PROTOTYPE_ACT_HEDGE_DELAY_MS !== 5000 || mod.PROTOTYPE_ACT_REQUEST_TIMEOUT_MS !== 40000) throw new Error('Expected existing 5s hedge and 40s attempt timeout');
  if (typeof mod.judgeActPhotosWithGemini !== 'function' || typeof mod.judgeObjPhotosWithGemini !== 'function') throw new Error('Photo judge exports missing');
}
if (modules.baseline.PROTOTYPE_GEMINI_MODEL !== modules.candidate.PROTOTYPE_GEMINI_MODEL) throw new Error('A/B must use the same model');
const fixturePaths = { ACT: resolve(root, 'tests/fixtures/photo-latency/actor-ice.jpg'), OBJ: resolve(root, 'tests/fixtures/photo-latency/red-mug.jpg') };
if (options.suite === 'mixed') {
  fixturePaths.ACT_NEUTRAL = resolve(root, 'tests/fixtures/photo-latency/actor-neutral.jpg');
  fixturePaths.OBJ_BLUE = resolve(root, 'tests/fixtures/photo-latency/blue-mug.jpg');
}
const fixtureIds = { ACT: 'actor-ice', OBJ: 'red-mug', ACT_NEUTRAL: 'actor-neutral', OBJ_BLUE: 'blue-mug' };
function topology(game, copies, round) {
  if (options.suite === 'repeated') return Array.from({ length: copies }, (_, index) => ({ participantId: `synthetic-${index + 1}`, fixtureKey: game, fixtureId: fixtureIds[game], ...(game === 'OBJ' ? { expectedCondition: true } : {}) }));
  const positive = game, negative = game === 'ACT' ? 'ACT_NEUTRAL' : 'OBJ_BLUE';
  const roles = round % 2 ? [positive, negative] : [negative, positive];
  return [1, 2].flatMap(copy => roles.map(fixtureKey => ({ participantId: `synthetic-${fixtureIds[fixtureKey]}-${copy}`, fixtureKey, fixtureId: fixtureIds[fixtureKey], ...(game === 'OBJ' ? { expectedCondition: fixtureKey === positive } : {}) })));
}
const fixtures = {};
for (const [game, path] of Object.entries(fixturePaths)) {
  try {
    const bytes = await readFile(path);
    if (bytes.length > 512000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('Fixture must be JPEG at most 512000 bytes');
    fixtures[game] = { bytes, byteLength: bytes.length, sha256: digest(bytes) };
  } catch (error) {
    if (error.code !== 'ENOENT' || options.live) throw new Error(`Missing or invalid synthetic ${game} JPEG fixture`);
    fixtures[game] = { missing: true };
  }
}
const plan = [];
for (let round = 1; round <= options.rounds; round++) {
  for (const game of ['ACT', 'OBJ']) for (const copies of options.copies) {
    for (const profile of round % 2 ? ['baseline', 'candidate'] : ['candidate', 'baseline']) plan.push({ round, game, copies, profile, responseStyle: profile === 'candidate' ? 'compact' : 'standard', topology: topology(game, copies, round) });
  }
}
const report = {
  startedAt: new Date().toISOString(), baselineCommit: head,
  sourceSha256: { baseline: digest(baselineSource), candidate: digest(candidateSource) },
  model: modules.candidate.PROTOTYPE_GEMINI_MODEL,
  config: { rounds: options.rounds, copies: options.copies, suite: options.suite, intervalMs: options.intervalMs, hedgeDelayMs: 5000, attemptTimeoutMs: 40000, maxLogicalCalls: plan.length, maxPhysicalRequests: plan.length * 2 },
  fixtures: Object.fromEntries(Object.entries(fixtures).map(([game, fixture]) => [game, { path: relative(root, fixturePaths[game]), bytes: fixture.byteLength ?? null, sha256: fixture.sha256 ?? null, missing: !!fixture.missing }])),
  limitation: 'Synthetic images only. Repeated suite uses one image per game; mixed suite repeats each of two contrasting images twice and rotates input order between rounds. Neither represents four diverse real players. OBJ expectedCondition concerns color only; conditionPass excludes room duplicate resolution and is not an awarded point. Small samples do not establish production latency.',
  plan, calls: [],
};
if (!options.live) {
  console.log(JSON.stringify({ mode: 'dry-run', dependencies: 'local esbuild available; both profiles bundled in memory', ...report }, null, 2));
  if (options.out) await writeFile(options.out, JSON.stringify({ mode: 'dry-run', ...report }, null, 2), { flag: 'wx', mode: 0o600 });
} else {
  // Reserve a new output path before any billable request. Never overwrite prior evidence.
  try { await stat(options.out); throw new Error('Report path already exists'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  let apiKey = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
  if (!apiKey && options.envFile) {
    const values = {};
    for (const line of (await readFile(options.envFile, 'utf8')).split(/\r?\n/)) {
      const match = line.match(/^\s*(GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      let value = match[2];
      if (/^["']/.test(value)) { const quote = value[0]; const end = value.indexOf(quote, 1); if (end < 0) throw new Error('Invalid quoted Gemini key'); value = value.slice(1, end); }
      else value = value.replace(/\s+#.*$/, '').trim();
      values[match[1]] = value;
    }
    apiKey = values.GEMINI_API_KEY || values.PROTOTYPE_GEMINI_API_KEY;
  }
  if (!apiKey) throw new Error('No Gemini key in allowed environment names or optional env file');
  await writeFile(options.out, JSON.stringify(report, null, 2), { flag: 'wx', mode: 0o600 });
  let physicalRequests = 0;
  const safeError = error => typeof error?.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code) ? error.code : error?.name === 'AbortError' ? 'ABORTED' : 'BENCHMARK_CALL_FAILED';
  const cleanText = value => typeof value === 'string' ? value.replaceAll(apiKey, '[REDACTED]').slice(0, 500) : null;
  const intervalAbort = new AbortController();
  const interrupt = () => intervalAbort.abort();
  process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
  let previousStart = null;
  for (const item of plan) {
    if (previousStart !== null) {
      const remaining = Math.max(0, options.intervalMs - (performance.now() - previousStart));
      if (remaining > 0) await waitForInterval(remaining, undefined, { signal: intervalAbort.signal }).catch(error => { if (error.name !== 'AbortError') throw error; });
    }
    if (intervalAbort.signal.aborted) { report.stoppedReason = 'INTERRUPTED'; report.skippedLogicalCalls = plan.length - report.calls.length; break; }
    const mod = modules[item.profile], call = { ...item, http: [], attemptTiming: [] }, readers = [];
    const started = performance.now();
    previousStart = started;
    call.startedAt = new Date().toISOString();
    const fetcher = async (url, init) => {
      if (call.http.length >= 2 || physicalRequests >= report.config.maxPhysicalRequests) throw new Error('Physical request budget exceeded');
      physicalRequests++;
      const http = { attempt: call.http.length + 1, status: null, headersMs: null, wallMs: null, usage: null };
      call.http.push(http);
      const start = performance.now();
      try {
        const response = await fetch(url, init);
        http.status = response.status; http.headersMs = Math.round(performance.now() - start);
        readers.push(response.clone().json().then(body => {
          const metadata = body?.usageMetadata;
          if (metadata) http.usage = Object.fromEntries(['promptTokenCount', 'candidatesTokenCount', 'thoughtsTokenCount', 'totalTokenCount', 'cachedContentTokenCount'].filter(key => Number.isFinite(metadata[key])).map(key => [key, metadata[key]]));
        }).catch(() => { http.bodyReadFailed = true; }).finally(() => { http.wallMs = Math.round(performance.now() - start); }));
        return response;
      } catch (error) { http.wallMs = Math.round(performance.now() - start); http.error = safeError(error); throw error; }
    };
    try {
      const scores = await mod[item.game === 'ACT' ? 'judgeActPhotosWithGemini' : 'judgeObjPhotosWithGemini']({
        apiKey, model: mod.PROTOTYPE_GEMINI_MODEL,
        responseStyle: item.responseStyle,
        prompt: item.game === 'ACT' ? '목 뒤에 얼음이 닿은 순간' : '빨강이 주된 색인 물건',
        photos: item.topology.map(entry => ({ participantId: entry.participantId, jpeg: fixtures[entry.fixtureKey].bytes })),
        fetcher, beforeHedge: () => call.http.length < 2 && physicalRequests < report.config.maxPhysicalRequests,
        onAttemptTiming: timing => call.attemptTiming.push(Object.fromEntries(Object.entries(timing).filter(([key]) => ['outcome', 'chunkPhotoCount', 'payloadBuildMs', 'requestBytesBucket', 'fetchHeadersMs', 'providerServerMs', 'responseBodyMs', 'parseValidateMs', 'attemptTotalMs', 'timeoutBudgetMs', 'timedOut', 'httpStatusClass'].includes(key)))),
      });
      call.ok = true;
      call.results = scores.map(score => item.game === 'ACT' ? {
        participantId: score.participantId, total: score.topicClear + score.expression + score.creativeFun,
        topicClear: score.topicClear, expression: score.expression, creativeFun: score.creativeFun,
        safety: score.safetyFlag, feedback: cleanText(score.feedback),
      } : { participantId: score.participantId, safety: score.safetyFlag, object: cleanText(score.objectName), objectKind: cleanText(score.objectKind), matchesCondition: score.matchesCondition, conditionPass: score.safetyFlag === 'ALLOW' && score.matchesCondition, feedback: cleanText(score.reason) });
      for (const result of call.results) {
        const entry = item.topology.find(photo => photo.participantId === result.participantId);
        result.fixtureId = entry.fixtureId;
        if (entry.expectedCondition !== undefined) result.expectedCondition = entry.expectedCondition;
      }
    } catch (error) { call.ok = false; call.error = safeError(error); }
    call.wallMs = Math.round(performance.now() - started);
    await Promise.allSettled(readers);
    call.httpCount = call.http.length;
    report.calls.push(call); report.physicalRequests = physicalRequests;
    if (call.error === 'GEMINI_RATE_LIMITED' || call.http.some(http => http.status === 429)) {
      report.stoppedReason = 'GEMINI_RATE_LIMITED';
      report.skippedLogicalCalls = plan.length - report.calls.length;
    }
    await writeFile(options.out, JSON.stringify(report, null, 2), { mode: 0o600 });
    console.log(JSON.stringify({ ...item, ok: call.ok, wallMs: call.wallMs, httpCount: call.httpCount, error: call.error }));
    if (report.stoppedReason) break;
  }
  report.finishedAt = new Date().toISOString();
  process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);
  await writeFile(options.out, JSON.stringify(report, null, 2), { mode: 0o600 });
  console.log(JSON.stringify({ completedLogicalCalls: report.calls.length, physicalRequests, stoppedReason: report.stoppedReason, skippedLogicalCalls: report.skippedLogicalCalls, report: options.out }));
}
