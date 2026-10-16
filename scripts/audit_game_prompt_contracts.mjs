// Offline request-contract audit. A fake fetch captures requests and rejects
// immediately; no provider calls, credentials, room writes or output rewrites.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {cases} from '../tests/fixtures/deadpan-release-cases.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (![2,4].includes(args.length) || args[0] !== '--baseline' || (args.length===4 && args[2]!=='--evidence')) throw Error('Use --baseline <saved report> [--evidence <comma-separated saved reports>]');
const baseline = JSON.parse(await readFile(resolve(root,args[1]),'utf8'));
assert.equal(baseline.mode,'live');
const hash = value => createHash('sha256').update(value).digest('hex');
assert.equal(hash(baseline.sourceSnapshot.text),baseline.sourceSnapshot.sha256);
const sourcePath = resolve(root,'backend/src/prototype/gemini-judge.ts');
const source = await readFile(sourcePath,'utf8');
function nonProseSource(text) {
  for(const name of ['TEXT_VERDICT_VOICE','TEXT_VERDICT_FIELD_DESCRIPTION','ACT_SYSTEM_INSTRUCTION','BALANCE_SYSTEM_INSTRUCTION','COOK_JUDGE_SYSTEM_INSTRUCTION','PICTURE_SYSTEM_INSTRUCTION','OBJ_SYSTEM_INSTRUCTION']) {
    const pattern=new RegExp('^const '+name+' = (?:`[\\s\\S]*?`|"(?:\\\\.|[^"\\\\])*");','gm');
    assert.equal([...text.matchAll(pattern)].length,1,`Missing or ambiguous prompt: ${name}`);
    text=text.replace(pattern,`const ${name} = PROMPT_PROSE;`);
  }
  const marker='? `You judge a Korean absurd naming contest. Players submit a full name';
  assert.equal(text.split(marker).length,2,'Missing or ambiguous NAM template');
  const start=text.indexOf(marker), end=text.indexOf('`\n            : SYSTEM_INSTRUCTION',start);
  assert.ok(end>start,'Missing NAM template end');
  text=text.slice(0,start)+'? NAM_PROMPT_PROSE'+text.slice(end+1);
  return text.replace(/description: "(?:\\.|[^"\\])*"/gu,'description: SCHEMA_PROSE').replace(/\s+/gu,' ');
}
const beforeLogic=nonProseSource(baseline.sourceSnapshot.text), afterLogic=nonProseSource(source);
assert.ok(beforeLogic===afterLogic,'Code outside prompt literals and schema descriptions changed');
async function load(sourceText) {
  const result = await build({stdin:{contents:sourceText,loader:'ts',sourcefile:sourcePath,resolveDir:dirname(sourcePath)},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const oldJudge = await load(baseline.sourceSnapshot.text);
const newJudge = await load(source);
const methods = {NAM:'judgeSalWithGemini',PIC:'judgeSalWithGemini',BAL:'judgeBalanceWithGemini',COOK:'judgeCookWithGemini',ACT:'judgeActPhotosWithGemini',OBJ:'judgeObjPhotosWithGemini'};
const constants = [
  'PROTOTYPE_GEMINI_MODEL','PROTOTYPE_ACT_MEDIA_RESOLUTION','PROTOTYPE_ACT_MAX_PHOTOS_PER_SINGLE_REQUEST',
  'PROTOTYPE_ACT_REQUEST_TIMEOUT_MS','PROTOTYPE_ACT_HEDGE_DELAY_MS',
  'PROTOTYPE_BAL_REQUEST_TIMEOUT_MS','PROTOTYPE_BAL_HEDGE_DELAY_MS',
  'PROTOTYPE_COOK_REQUEST_TIMEOUT_MS','PROTOTYPE_COOK_HEDGE_DELAY_MS',
  'PROTOTYPE_NAMING_ATTEMPT_TIMEOUT_MS','PROTOTYPE_NAMING_HEDGE_DELAY_MS',
];
for (const key of constants) assert.deepEqual(newJudge[key],oldJudge[key],`Changed provider/transport constant: ${key}`);
async function capture(judge,item,responseStyle) {
  const captured = [];
  try {
    await judge[methods[item.game]]({
      ...item.input,apiKey:'test-only-api-key-value',model:judge.PROTOTYPE_GEMINI_MODEL,
      ...(item.photos?{photos:item.photos.map(p=>({participantId:p.participantId,jpeg:new Uint8Array([255,216,255,217])}))}:{}),
      ...(responseStyle?{responseStyle}:{}),
      fetcher:async(url,init)=>{captured.push({url,body:JSON.parse(init.body)});return new Response('',{status:400});},
    });
  } catch {}
  assert.equal(captured.length,1,'Expected one local fake-fetch capture');
  return captured[0];
}
// Schema descriptions are prose; every structural key, range, array size and
// enum must remain equal, as must the actual input and non-prose generation settings.
function withoutDescriptions(value) {
  if(Array.isArray(value))return value.map(withoutDescriptions);
  if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>key!=='description').map(([key,v])=>[key,withoutDescriptions(v)]));
  return value;
}
const summaries=[];
for(const game of Object.keys(methods)) {
  const item=cases.find(c=>c.game===game);
  for(const style of ['ACT','OBJ'].includes(game)?[undefined,'standard']:[undefined]) {
    const before=await capture(oldJudge,item,style), after=await capture(newJudge,item,style);
    assert.equal(after.url,before.url,`${game}: model endpoint changed`);
    assert.deepEqual(after.body.contents,before.body.contents,`${game}: input changed`);
    assert.deepEqual(withoutDescriptions(after.body.generationConfig),withoutDescriptions(before.body.generationConfig),`${game}: structural/generation contract changed`);
    const text=after.body.systemInstruction.parts[0].text;
    assert.doesNotMatch(text,/말투 예시|Good tonal references|아래는 말투의 차이|말투만 참고할 별개 음식/u,`${game}: copied joke references remain`);
    assert.doesNotMatch(text,/Every ALLOW feedback must contain exactly one short dry punchline|중간 점수면 먹힌 부분과 아쉬운 지점을 한 문장에 함께/u,`${game}: mandatory joke or mixed verdict remains`);
    if(game==='ACT') {
      assert.ok(text.indexOf('ACTING EVIDENCE AND OBSERVATION')<text.indexOf('STEP 3 — SCORING'));
      assert.ok(text.includes('Expression strength and topic fit are separate'));
      assert.ok(text.includes('Observation is literal evidence; feedback may interpret it'));
      assert.ok(text.includes('Set safetyFlag to BLOCK only if'));
      assert.ok(text.includes('Multiple people are not a blocking reason'));
      assert.ok(text.includes('the server calculates totals, ties, ranks and stars'));
      assert.ok(text.includes('이 제출은 연기 점수 없이 판정에서 제외된다.'));
    }
    if(game==='NAM') {
      assert.ok(text.includes('Do not prepend the surname again'));
      assert.ok(text.includes('A real Korean word or phrase that happens to begin with the surname is the normal way to play'));
      assert.ok(text.includes('legacy rounds asking for the given name only'));
    }
    if(game==='PIC') {
      assert.ok(text.includes('A title may imagine a new context or use a metaphor'));
      assert.ok(text.includes('Do not invent additional visual evidence'));
      assert.ok(text.includes('Equally strong or equivalent jokes may tie'));
    }
    if(game==='BAL') {
      assert.ok(text.includes('Defense and relevant criticism of the opposing option are equally valid'));
      assert.ok(text.includes('any fixed condition in either option must total 0..49'));
      assert.ok(text.includes('The player answer is limited to 50 Korean graphemes'));
      assert.ok(text.includes('no teams or winning sides'));
    }
    if(game==='COOK') {
      for(const token of ['CONVENTIONAL_NORMAL','ABSURD_FORCED_PASS','ABSURD_FORCED_FAIL','always FAIL','always PASS','exact marker 통과예요.','exact marker 탈락이에요.','public forbidden-ingredient rule']) assert.ok(text.includes(token),`COOK missing ${token}`);
      assert.ok(text.includes('The invented part is the judgment logic'));
      assert.ok(text.includes('never reveal or hint at hidden style differences'));
    }
    if(game==='OBJ') {
      for(const token of ['KO_INITIAL','EN_INITIAL','COLOR','SHAPE','OPEN_LID','EMPTY_CONTAINER','VISIBLE_DROPLETS','server duplicate detection','안전 기준상 판정에서 제외됐어요.']) assert.ok(text.includes(token),`OBJ missing ${token}`);
      assert.ok(text.includes('text alone is not a safety block'));
      assert.ok(text.includes('tumblers are all 컵'));
      assert.ok(text.includes('you do not judge humor'));
      assert.ok(text.includes('first Latin letter of englishName'));
      assert.ok(text.includes('case-insensitively; do not use the Korean name'));
    }
    summaries.push({game,style:style??'default',beforeChars:before.body.systemInstruction.parts[0].text.length,afterChars:text.length,systemSha256:hash(text),contractSha256:hash(JSON.stringify({systemInstruction:after.body.systemInstruction,generationConfig:after.body.generationConfig}))});
  }
}
let evidence;
if(args.length===4) {
  const paths=args[3].split(',');
  assert.equal(new Set(paths).size,paths.length,'Repeated evidence file');
  const latest=new Map(), attempts=[];
  for(const path of paths) {
    const report=JSON.parse(await readFile(resolve(root,path),'utf8'));
    assert.equal(report.mode,'live');
    assert.ok(report.finishedAt,'Evidence run has not finished');
    assert.equal(hash(report.sourceSnapshot.text),report.sourceSnapshot.sha256);
    assert.equal(report.providerModel,newJudge.PROTOTYPE_GEMINI_MODEL);
    assert.equal(report.options.thinkingLevel,undefined);
    assert.equal(report.options.temperature,undefined);
    for(const call of report.calls) {
      const item=report.plan.find(p=>p.caseId===call.caseId && p.round===call.round);
      assert.ok(item,'Missing authored input');
      const current=await capture(newJudge,item);
      const currentContract=hash(JSON.stringify({systemInstruction:current.body.systemInstruction,generationConfig:current.body.generationConfig}));
      const entry={path,call,item,matchesCurrentContract:call.requestContractSha256===currentContract};
      attempts.push({path,caseId:call.caseId,ok:call.ok,matchesCurrentContract:entry.matchesCurrentContract});
      const key=call.caseId+':'+call.round;
      if(!latest.has(key) || latest.get(key).call.startedAt<call.startedAt)latest.set(key,entry);
    }
  }
  const byGame=Object.fromEntries(Object.keys(methods).map(game=>[game,{cases:0,submissions:0}]));
  let maxRawFeedbackChars=0, maxReturnedFeedbackChars=0, malformedRawAttempts=0;
  for(const {call,item,matchesCurrentContract} of latest.values()) {
    assert.ok(call.ok,`${call.caseId}: latest attempt failed`);
    assert.ok(matchesCurrentContract,`${call.caseId}: latest evidence is stale`);
    const rows=Array.isArray(call.results)?call.results:call.results?.personalScores;
    assert.ok(Array.isArray(rows));
    assert.equal(rows.length,(item.photos??item.input.candidates).length);
    byGame[call.game].cases++;
    byGame[call.game].submissions+=rows.length;
    let nativeWordingPreserved=false;
    for(const http of call.http.filter(h=>h.status===200 && typeof h.rawResponse==='string')) {
      let rawRows;
      try {
        const response=JSON.parse(http.rawResponse);
        const text=(response.candidates?.[0]?.content?.parts??[]).map(p=>p.text??'').join('');
        const parsed=JSON.parse(text);
        rawRows=parsed.scores??parsed.personalScores??parsed.judgments;
        assert.ok(Array.isArray(rawRows));
      } catch {malformedRawAttempts++;continue;}
      for(const r of rawRows)maxRawFeedbackChars=Math.max(maxRawFeedbackChars,Array.from(r.feedback??r.reason??'').length);
      if(rows.every(row=>{
        const raw=rawRows.find(r=>r.participantId===row.participantId);
        return raw && Object.entries(row).every(([key,value])=>raw[key]===value);
      }))nativeWordingPreserved=true;
    }
    assert.ok(nativeWordingPreserved,`${call.caseId}: result does not match a captured native response (possible fallback)`);
    for(const row of rows)maxReturnedFeedbackChars=Math.max(maxReturnedFeedbackChars,Array.from(row.feedback??row.reason??'').length);
  }
  for(const [game,count] of Object.entries(byGame))assert.ok(count.submissions>=10,`${game}: fewer than ten reviewed submissions`);
  evidence={scope:'Latest chronological attempt per authored case/round; all earlier failures and stale revisions remain listed. This is not a universal humor, accuracy or no-repetition guarantee.',byGame,uniqueCases:latest.size,maxRawFeedbackChars,maxReturnedFeedbackChars,malformedRawAttempts,attempts};
}
console.log(JSON.stringify({status:'PASS',baselineSourceSha256:baseline.sourceSnapshot.sha256,currentSourceSha256:hash(source),nonProseSourceUnchanged:true,nonProseSourceSha256:hash(afterLogic),unchangedConstants:constants,checks:summaries,...(evidence?{evidence}:{})},null,2));
