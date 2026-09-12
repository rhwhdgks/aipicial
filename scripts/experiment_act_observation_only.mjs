// One synthetic topic-free perception request; opt-in, never a production path.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv.length > 3 || (process.argv[2] && !['--live', '--dry-run'].includes(process.argv[2]))) throw Error('Use --live or --dry-run');
const prompt = '사진마다 눈의 시선 방향, 입의 열림 또는 닫힘, 손의 위치, 몸의 자세 중 실제로 보이는 단서만 짧은 한국어 문장으로 관찰하라. 감정, 의도, 상황, 배역을 추측하지 말고 보이지 않거나 애매한 단서는 모른다고 하라. 신원, 외모 평가, 성격, 건강 상태는 언급하지 않는다. 점수나 연기 평가는 하지 않는다. 각 participantId에 observation 한 개를 반환한다.';
const paths = ['tests/fixtures/photo-latency/actor-ice.jpg', 'tests/fixtures/photo-latency/actor-neutral.jpg'];
const images = await Promise.all(paths.map(path => readFile(resolve(root, path))));
const report = {startedAt: new Date().toISOString(), experimental: true, providerModel: 'gemini-3.5-flash-lite', prompt, maxHttpCalls: 1, limitation: 'Synthetic images, one topic-free visual observation sample. Does not validate a two-stage judging architecture or production quality.', fixtures: paths.map((path, index) => ({participantId: `p${index + 1}`, path, sha256: createHash('sha256').update(images[index]).digest('hex')}))};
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
const out = resolve(outDir, `act-observation-only-${Date.now()}.json`);
const serialize = () => JSON.stringify(report, null, 2).replaceAll(key, '[REDACTED]');
await writeFile(out, serialize(), {flag: 'wx', mode: 0o600});
const abort = new AbortController(); const interrupt = () => abort.abort();
process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
const start = performance.now();
try {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${report.providerModel}:generateContent`, {
    method: 'POST', headers: {'content-type': 'application/json', 'x-goog-api-key': key}, signal: AbortSignal.any([abort.signal, AbortSignal.timeout(25000)]),
    body: JSON.stringify({systemInstruction: {parts: [{text: prompt}]}, contents: [{role: 'user', parts: images.flatMap((jpeg, index) => [{text: `participantId: p${index + 1}`}, {inlineData: {mimeType: 'image/jpeg', data: jpeg.toString('base64')}}])}], generationConfig: {responseMimeType: 'application/json', thinkingConfig: {thinkingLevel: 'minimal'}, mediaResolution: 'MEDIA_RESOLUTION_MEDIUM', maxOutputTokens: 512, responseSchema: {type: 'OBJECT', required: ['results'], properties: {results: {type: 'ARRAY', items: {type: 'OBJECT', required: ['participantId', 'observation'], properties: {participantId: {type: 'STRING'}, observation: {type: 'STRING'}}}}}}}}),
  });
  report.httpStatus = response.status;
  if (!response.ok) throw Error('PROVIDER_HTTP_FAILED');
  const body = await response.json();
  const parsed = JSON.parse(body.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('') ?? '');
  if (!Array.isArray(parsed.results) || parsed.results.length !== 2 || new Set(parsed.results.map(x => x.participantId)).size !== 2 || parsed.results.some(x => !['p1', 'p2'].includes(x.participantId) || typeof x.observation !== 'string' || !x.observation.trim())) throw Error('INVALID_RESULT');
  report.results = parsed.results.map(({participantId, observation}) => ({participantId, observation})); report.ok = true;
} catch (error) {report.ok = false; report.error = /^[A-Z_]+$/.test(error.message ?? '') ? error.message : 'EXPERIMENT_CALL_FAILED';}
finally {report.wallMs = Math.round(performance.now() - start); report.finishedAt = new Date().toISOString(); await writeFile(out, serialize(), {mode: 0o600}); process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);}
console.log(JSON.stringify({report: out, ok: report.ok, wallMs: report.wallMs, httpStatus: report.httpStatus}));
