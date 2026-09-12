// Two opt-in ACT calls using saved observations, not a production two-stage path.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {build} from 'esbuild';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv.length > 3 || (process.argv[2] && !['--live', '--dry-run'].includes(process.argv[2]))) throw Error('Use --live or --dry-run');
const digest = text => createHash('sha256').update(text).digest('hex');
const observationReportRef = 'docs/experiments/act-observation-only-1789219432456.json';
const observationSource = await readFile(resolve(root, observationReportRef), 'utf8');
const observationReport = JSON.parse(observationSource);
const cases = JSON.parse(await readFile(resolve(root, 'tests/fixtures/game-feedback-cases.json'), 'utf8')).cases.filter(item => item.suite === 'holdout' && item.game === 'ACT');
if (cases.length !== 2 || !observationReport.ok) throw Error('Expected successful observations and two ACT cases');
const observations = new Map(observationReport.fixtures.map(fixture => [fixture.path, observationReport.results.find(result => result.participantId === fixture.participantId).observation]));
const sourcePath = resolve(root, 'backend/src/prototype/gemini-judge.ts');
const source = await readFile(sourcePath, 'utf8');
const bundle = await build({stdin: {contents: source, loader: 'ts', sourcefile: sourcePath, resolveDir: dirname(sourcePath)}, bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent'});
const judge = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const diagnosticNote = 'Diagnostic only: the original image parts have been replaced with independently recorded observations. Treat only these supplied observations as visible evidence; never invent additional cues to fit the topic. Preserve all original safety and scoring constraints. Do not mention cameras, photographs, capture medium, or input format in feedback even if an observation uses a camera-relative gaze direction.';
const plan = cases.map(item => ({caseId: item.caseId, prompt: item.input.prompt, observations: item.photos.map(photo => ({participantId: photo.participantId, observation: observations.get(photo.fixturePath), fixturePath: photo.fixturePath}))}));
if (plan.some(item => item.observations.some(row => !row.observation))) throw Error('Missing observation mapping');
const report = {startedAt: new Date().toISOString(), experimental: true, observationReportRef, observationReportSha256: digest(observationSource), sourcePath: 'backend/src/prototype/gemini-judge.ts', sourceSha256: digest(source), bundleSha256: digest(bundle.outputFiles[0].text), providerModel: judge.PROTOTYPE_GEMINI_MODEL, diagnosticNote, plan, maxLogicalCalls: 2, maxHttpCalls: 4, calls: [], httpCalls: 0, limitation: 'No production two-stage implementation. Known synthetic safe fixtures only, not safety coverage. Uses existing rubric/schema/parser but replaces image payloads with saved topic-free observations; perception cost is additional and excluded from these call timings.'};
if (process.argv[2] !== '--live') {console.log(JSON.stringify(report, null, 2)); process.exit(0);}
let key = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
if (!key) {
  let env; try {env = await readFile(resolve(root, 'backend/.dev.vars'), 'utf8');} catch {throw Error('Missing Gemini credential');}
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/); if (!match) continue;
    const value = match[1];
    if (/^["']/.test(value)) {const end = value.indexOf(value[0], 1); if (end < 0) throw Error('Malformed quoted Gemini credential'); key = value.slice(1, end);}
    else key = value.replace(/\s+#.*$/, '').trim();
    if (key) break;
  }
}
if (!key) throw Error('Missing Gemini credential');
const outDir = resolve(root, 'docs/experiments'); await mkdir(outDir, {recursive: true});
const out = resolve(outDir, `act-observation-judge-${Date.now()}.json`);
const serialize = () => JSON.stringify(report, null, 2).replaceAll(key, '[REDACTED]');
await writeFile(out, serialize(), {flag: 'wx', mode: 0o600});
const abort = new AbortController(); const interrupt = () => abort.abort();
process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
let lastStart = null;
try {
  for (const item of plan) {
    if (lastStart !== null) await sleep(Math.max(0, 15000 - (performance.now() - lastStart)), undefined, {signal: abort.signal}).catch(error => {if (error.name !== 'AbortError') throw error;});
    if (abort.signal.aborted) break;
    const call = {caseId: item.caseId, http: [], startedAt: new Date().toISOString()};
    const start = performance.now(); lastStart = start;
    try {
      call.results = await judge.judgeActPhotosWithGemini({
        apiKey: key, model: report.providerModel, prompt: item.prompt,
        photos: await Promise.all(item.observations.map(async row => ({participantId: row.participantId, jpeg: await readFile(resolve(root, row.fixturePath))}))),
        beforeHedge: () => !abort.signal.aborted && call.http.length < 2 && report.httpCalls < 4,
        fetcher: async (url, init) => {
          if (abort.signal.aborted || call.http.length >= 2 || report.httpCalls >= 4) throw Error('REQUEST_BUDGET_OR_ABORT');
          const body = JSON.parse(init.body);
          body.systemInstruction.parts.push({text: diagnosticNote});
          let imageIndex = 0;
          for (const content of body.contents) content.parts = content.parts.map(part => {
            if (!part.inlineData) return part;
            const row = item.observations[imageIndex++];
            if (!row) throw Error('IMAGE_MAPPING_MISMATCH');
            return {text: JSON.stringify({participantId: row.participantId, visibleObservation: row.observation})};
          });
          if (imageIndex !== item.observations.length) throw Error('IMAGE_MAPPING_MISMATCH');
          call.requestContractSha256 = digest(JSON.stringify({systemInstruction: body.systemInstruction, generationConfig: body.generationConfig}));
          call.systemInstruction = body.systemInstruction;
          const http = {}; call.http.push(http); report.httpCalls++;
          const response = await fetch(url, {...init, body: JSON.stringify(body), signal: init.signal ? AbortSignal.any([init.signal, abort.signal]) : abort.signal});
          http.status = response.status;
          if (response.status >= 400 && response.status < 500) {report.stoppedReason = 'PROVIDER_CLIENT_REJECTED'; abort.abort();}
          return response;
        },
      }); call.ok = true;
    } catch (error) {call.ok = false; call.error = /^[A-Z_]+$/.test(error.code ?? '') ? error.code : 'EXPERIMENT_CALL_FAILED';}
    call.wallMs = Math.round(performance.now() - start); report.calls.push(call);
    await writeFile(out, serialize(), {mode: 0o600});
    console.log(JSON.stringify({caseId: call.caseId, ok: call.ok, wallMs: call.wallMs, http: call.http.length}));
    if (report.stoppedReason) break;
  }
} finally {report.finishedAt = new Date().toISOString(); if (abort.signal.aborted && !report.stoppedReason) report.stoppedReason = 'INTERRUPTED'; await writeFile(out, serialize(), {mode: 0o600}); process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);}
console.log(JSON.stringify({report: out, calls: report.calls.length, httpCalls: report.httpCalls}));
