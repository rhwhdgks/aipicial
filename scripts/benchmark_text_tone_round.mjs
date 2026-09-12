// Synthetic text only. Opt-in live run: at most 12 logical / 24 HTTP calls.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {build} from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let baselinePath;
let mode;
let gameFilter;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--baseline-source' && !baselinePath && args[i + 1] && !args[i + 1].startsWith('--')) {
    baselinePath = resolve(args[++i]);
  } else if (arg === '--game' && !gameFilter && ['NAM', 'PIC', 'BAL'].includes(args[i + 1])) {
    gameFilter = args[++i];
  } else if (['--live', '--dry-run'].includes(arg) && !mode) {
    mode = arg;
  } else {
    throw Error('Use --baseline-source <snapshot.ts> [--live | --dry-run]');
  }
}
if (!baselinePath) throw Error('--baseline-source <snapshot.ts> is required');
const live = mode === '--live';
const sourcePath = resolve(root, 'backend/src/prototype/gemini-judge.ts');
const sources = {
  baseline: await readFile(baselinePath, 'utf8'),
  candidate: await readFile(sourcePath, 'utf8'),
};
const modules = {};
for (const [profile, contents] of Object.entries(sources)) {
  // Only the judge source differs: both resolve dependencies from the current tree.
  const bundle = await build({
    stdin: {contents, loader: 'ts', sourcefile: sourcePath, resolveDir: dirname(sourcePath)},
    bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
  });
  modules[profile] = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
}

const cases = [
  {caseId: 'NAM_old', game: 'NAM', fn: 'judgeSalWithGemini', input: {
    gameId: 'NAM', prompt: '성은 마. 성까지 포함한 웃긴 전체 이름을 지어주세요.',
    candidates: [{participantId: 'p1', answer: '마감임박'}, {participantId: 'p2', answer: '마민수'}],
  }},
  {caseId: 'NAM_new', game: 'NAM', fn: 'judgeSalWithGemini', input: {
    gameId: 'NAM', prompt: '성은 방. 성까지 포함한 웃긴 전체 이름을 지어주세요.',
    candidates: [{participantId: 'p1', answer: '방탈출'}, {participantId: 'p2', answer: '방민수'}],
  }},
  {caseId: 'PIC_old', game: 'PIC', fn: 'judgeSalWithGemini', input: {
    gameId: 'PIC', prompt: '그림에 엉뚱하고 웃긴 제목을 붙여주세요.',
    sceneDescription: '펭귄 세 마리가 회의실 책상에 앉아 있다.',
    candidates: [{participantId: 'p1', answer: '남극 지점도 에어컨은 26도'}, {participantId: 'p2', answer: '회의하는 펭귄 세 마리'}],
  }},
  {caseId: 'PIC_new', game: 'PIC', fn: 'judgeSalWithGemini', input: {
    gameId: 'PIC', prompt: '그림에 엉뚱하고 웃긴 제목을 붙여주세요.',
    sceneDescription: '정장을 입은 고양이가 계산대 앞 의자에 앉아 있다',
    candidates: [{participantId: 'p1', answer: '츄르로 결제되나요'}, {participantId: 'p2', answer: '계산대 앞 고양이'}],
  }},
  {caseId: 'BAL_old', game: 'BAL', fn: 'judgeBalanceWithGemini', input: {
    optionA: '평생 여름만 살기', optionB: '평생 겨울만 살기',
    candidates: [{participantId: 'p1', selectedOption: 'B', argument: '추우면 옷을 더 입지만 더우면 벗는 데 한계가 있다.'}, {participantId: 'p2', selectedOption: 'A', argument: '그냥 여름이 좋다.'}],
  }},
  {caseId: 'BAL_new', game: 'BAL', fn: 'judgeBalanceWithGemini', input: {
    optionA: '평생 모든 음식을 뜨겁게 먹기', optionB: '평생 모든 음식을 차갑게 먹기',
    candidates: [{participantId: 'p1', selectedOption: 'B', argument: '차가운 건 바로 먹지만 뜨거운 건 매번 입을 데인다.'}, {participantId: 'p2', selectedOption: 'A', argument: '뜨거운 게 맛있다.'}],
  }},
];
const plan = cases.filter(item => !gameFilter || item.game === gameFilter).flatMap((item, index) => (index % 2 ? ['candidate', 'baseline'] : ['baseline', 'candidate']).map(profile => ({...item, profile})));
const maxLogicalCalls = gameFilter ? 4 : 12;
const maxHttpCalls = maxLogicalCalls * 2;
const intervalMs = 15000;
const report = {
  baselineSource: baselinePath,
  candidateSource: sourcePath,
  dependencySource: 'Both profiles use unchanged current-worktree dependencies.',
  sourceSha256: Object.fromEntries(Object.entries(sources).map(([key, value]) => [key, createHash('sha256').update(value).digest('hex')])),
  startedAt: new Date().toISOString(),
  model: modules.baseline.PROTOTYPE_GEMINI_MODEL,
  plan, calls: [], maxLogicalCalls, maxHttpCalls, intervalMs,
  limitation: 'One paired call per case, two synthetic answers each; first/second answers are intended stronger/plain roles, not human gold. PIC uses scene text, not image input. Provider-only latency; no production rooms, no independent quality or speed estimate. COOK, ACT, OBJ excluded.',
};
if (modules.candidate.PROTOTYPE_GEMINI_MODEL !== report.model) throw Error('Model mismatch');
if (plan.length !== maxLogicalCalls) throw Error('Logical call budget mismatch');
if (!live) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

let key = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
if (!key) {
  const env = await readFile(resolve(root, 'backend/.dev.vars'), 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const value = match[1];
    key = /^["']/.test(value) ? value.slice(1, value.indexOf(value[0], 1)) : value.replace(/\s+#.*$/, '').trim();
    if (key) break;
  }
}
if (!key) throw Error('Missing Gemini credential');
const outputDir = resolve(root, 'docs/experiments');
await mkdir(outputDir, {recursive: true});
const out = resolve(outputDir, 'text-tone-round-' + Date.now() + '.json');
const serialize = () => JSON.stringify(report, null, 2).replaceAll(key, '[REDACTED]');
await writeFile(out, serialize(), {flag: 'wx', mode: 0o600});
const abort = new AbortController();
const interrupt = () => abort.abort();
process.once('SIGINT', interrupt);
process.once('SIGTERM', interrupt);
let count = 0;
let lastStart = null;
let rateLimited = false;
try {
  for (const item of plan) {
    if (lastStart !== null) {
      await sleep(Math.max(0, intervalMs - (performance.now() - lastStart)), undefined, {signal: abort.signal}).catch(error => {
        if (error.name !== 'AbortError') throw error;
      });
    }
    if (abort.signal.aborted) { report.stoppedReason = 'INTERRUPTED'; break; }
    const call = {caseId: item.caseId, game: item.game, profile: item.profile, startedAt: new Date().toISOString(), http: []};
    const start = performance.now();
    lastStart = start;
    const fetcher = async (url, init) => {
      if (abort.signal.aborted || rateLimited) throw Error('Benchmark stopped');
      if (call.http.length >= 2 || count >= maxHttpCalls) throw Error('Budget exceeded');
      count++;
      const http = {status: null};
      call.http.push(http);
      const requestStart = performance.now();
      const signal = init?.signal ? AbortSignal.any([init.signal, abort.signal]) : abort.signal;
      try {
        const response = await fetch(url, {...init, signal});
        http.status = response.status;
        if (response.status === 429) rateLimited = true;
        return response;
      } finally {
        http.headersMs = Math.round(performance.now() - requestStart);
      }
    };
    try {
      call.results = await modules[item.profile][item.fn]({
        ...item.input, apiKey: key, model: report.model, fetcher,
        beforeHedge: () => !abort.signal.aborted && !rateLimited && count < maxHttpCalls && call.http.length < 2,
      });
      call.ok = true;
    } catch (error) {
      call.ok = false;
      call.error = /^[A-Z][A-Z0-9_]+$/.test(error.code ?? '') ? error.code : 'BENCHMARK_CALL_FAILED';
    }
    call.wallMs = Math.round(performance.now() - start);
    report.calls.push(call);
    report.httpCalls = count;
    if (rateLimited) report.stoppedReason = 'RATE_LIMITED';
    else if (abort.signal.aborted) report.stoppedReason = 'INTERRUPTED';
    await writeFile(out, serialize(), {mode: 0o600});
    console.log(JSON.stringify({caseId: call.caseId, profile: call.profile, ok: call.ok, wallMs: call.wallMs, http: call.http.length}));
    if (report.stoppedReason) break;
  }
} finally {
  report.finishedAt = new Date().toISOString();
  report.httpCalls = count;
  report.remainingLogicalCalls = plan.length - report.calls.length;
  await writeFile(out, serialize(), {mode: 0o600});
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
}
console.log(JSON.stringify({report: out, calls: report.calls.length, httpCalls: count, stoppedReason: report.stoppedReason}));
