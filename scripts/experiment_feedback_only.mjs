// Two opt-in, synthetic PIC feedback-only diagnostic calls. Not a production path.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv.length > 3 || (process.argv[2] && !['--live', '--dry-run'].includes(process.argv[2]))) throw Error('Use --live or --dry-run');
const sourceReportRef = 'docs/experiments/game-feedback-1789218469618.json';
const sourceReport = JSON.parse(await readFile(resolve(root, sourceReportRef), 'utf8'));
const systemInstruction = `너는 사진 제목짓기 게임의 태연하고 입담 있는 심판이다. 점수는 이미 확정됐으니 바꾸지 말고, 각 제목에 판정 한마디만 붙인다. 설명문이나 감상평 대신 제목이 실제로 해낸 일 또는 들켜버린 빈틈을 어이없지만 반박하기 어렵게 짚어라. 좋은 제목은 억지로 깎지 말고 그 제목이 만든 웃긴 현실을 인정한다. 평범한 제목은 왜 평범한지 그 답에 맞춰 찌른다. 제공된 장면과 제목에만 근거하고 보이지 않는 사건이나 사물을 사실처럼 만들지 않는다. 사람의 능력, 성격, 노력은 공격하지 않는다. 짧은 한국어 한 문장, 60자 이내를 목표로 한다. 점수 항목이나 채점 절차는 설명하지 않는다. 출력은 results 배열 안의 participantId와 feedback만 담은 JSON이다.`;
const plan = sourceReport.plan.filter(item => item.game === 'PIC').map(item => {
  const results = sourceReport.calls.find(call => call.caseId === item.caseId)?.results;
  if (!results) throw Error('Missing source score');
  return {caseId: item.caseId, input: {...item.input, candidates: item.input.candidates.map(candidate => {
    const result = results.find(result => result.participantId === candidate.participantId);
    if (!result) throw Error('Missing participant score');
    const {feedback, participantId, ...scores} = result;
    return {...candidate, scores};
  })}};
});
if (plan.length !== 2) throw Error('Expected exactly two PIC cases');
const report = {startedAt: new Date().toISOString(), sourceReportRef, providerModel: 'gemini-3.5-flash-lite', experimental: true, limitation: 'Additional feedback-only call, not production judging; source scores retained from an earlier Flash diagnostic. Two synthetic cases do not establish quality or latency.', systemInstruction, plan, maxHttpCalls: 2, calls: []};
if (process.argv[2] !== '--live') {console.log(JSON.stringify(report, null, 2)); process.exit(0);}
let key = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
if (!key) {
  let env;
  try {env = await readFile(resolve(root, 'backend/.dev.vars'), 'utf8');} catch {throw Error('Missing Gemini credential');}
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const value = match[1];
    if (/^["']/.test(value)) {const end = value.indexOf(value[0], 1); if (end < 0) throw Error('Malformed quoted Gemini credential'); key = value.slice(1, end);}
    else key = value.replace(/\s+#.*$/, '').trim();
    if (key) break;
  }
}
if (!key) throw Error('Missing Gemini credential');
const outDir = resolve(root, 'docs/experiments'); await mkdir(outDir, {recursive: true});
const out = resolve(outDir, `feedback-only-${Date.now()}.json`);
const serialize = () => JSON.stringify(report, null, 2).replaceAll(key, '[REDACTED]');
await writeFile(out, serialize(), {flag: 'wx', mode: 0o600});
const abort = new AbortController(); const interrupt = () => abort.abort();
process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
let lastStart = null;
try {
  for (const item of plan) {
    if (lastStart !== null) await sleep(Math.max(0, 15000 - (performance.now() - lastStart)), undefined, {signal: abort.signal}).catch(error => {if (error.name !== 'AbortError') throw error;});
    if (abort.signal.aborted) {report.stoppedReason = 'INTERRUPTED'; break;}
    const call = {caseId: item.caseId, startedAt: new Date().toISOString()};
    const start = performance.now(); lastStart = start;
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${report.providerModel}:generateContent`, {
        method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': key}, signal: AbortSignal.any([abort.signal, AbortSignal.timeout(25000)]),
        body: JSON.stringify({systemInstruction: {parts: [{text: systemInstruction}]}, contents: [{role: 'user', parts: [{text: JSON.stringify(item.input)}]}], generationConfig: {responseMimeType: 'application/json', thinkingConfig: {thinkingLevel: 'minimal'}, maxOutputTokens: 512, responseSchema: {type: 'OBJECT', required: ['results'], properties: {results: {type: 'ARRAY', items: {type: 'OBJECT', required: ['participantId', 'feedback'], properties: {participantId: {type: 'STRING'}, feedback: {type: 'STRING'}}}}}}}}),
      });
      call.httpStatus = response.status;
      if (response.status === 429) {report.stoppedReason = 'RATE_LIMITED'; throw Error('RATE_LIMITED');}
      if (!response.ok) throw Error('PROVIDER_HTTP_FAILED');
      const body = await response.json();
      const parsed = JSON.parse(body.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('') ?? '');
      const ids = item.input.candidates.map(candidate => candidate.participantId);
      if (!Array.isArray(parsed.results) || parsed.results.length !== ids.length || new Set(parsed.results.map(result => result.participantId)).size !== ids.length || parsed.results.some(result => !ids.includes(result.participantId) || typeof result.feedback !== 'string' || !result.feedback.trim())) throw Error('INVALID_RESULT');
      call.results = parsed.results.map(({participantId, feedback}) => ({participantId, feedback})); call.ok = true;
    } catch (error) {call.ok = false; call.error = /^[A-Z_]+$/.test(error.message ?? '') ? error.message : 'EXPERIMENT_CALL_FAILED';}
    call.wallMs = Math.round(performance.now() - start); report.calls.push(call);
    await writeFile(out, serialize(), {mode: 0o600});
    console.log(JSON.stringify({caseId: call.caseId, ok: call.ok, wallMs: call.wallMs}));
    if (report.stoppedReason || abort.signal.aborted) break;
  }
} finally {
  report.finishedAt = new Date().toISOString();
  if (abort.signal.aborted && !report.stoppedReason) report.stoppedReason = 'INTERRUPTED';
  await writeFile(out, serialize(), {mode: 0o600});
  process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);
}
console.log(JSON.stringify({report: out, calls: report.calls.length}));
