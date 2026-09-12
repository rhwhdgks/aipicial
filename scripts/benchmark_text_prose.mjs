// Synthetic answers only; explicit --live required. Maximum 8 logical / 16 HTTP calls.
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {build} from 'esbuild';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);
if(args.some(a=>!['--live','--dry-run'].includes(a))||args.length>1)throw Error('Use --live or --dry-run');
const live=args.includes('--live');
const sourcePath='backend/src/prototype/gemini-judge.ts';
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const baseline=git('rev-parse','7d7cf78^{commit}').trim();
const sources={baseline:git('show',`${baseline}:${sourcePath}`),candidate:await readFile(resolve(root,sourcePath),'utf8')};
const modules={};
for(const [profile,contents] of Object.entries(sources)){
  const bundle=await build({stdin:{contents,loader:'ts',sourcefile:resolve(root,sourcePath),resolveDir:resolve(root,'backend/src/prototype')},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',plugins:profile==='baseline'?[{name:'baseline',setup(b){b.onLoad({filter:/\.ts$/},({path})=>({contents:git('show',`${baseline}:${relative(root,path)}`),loader:'ts',resolveDir:dirname(path)}))}}]:[]});
  modules[profile]=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
}
const cases=[
  {game:'NAM',fn:'judgeSalWithGemini',input:{gameId:'NAM',prompt:'성은 마. 성까지 포함한 웃긴 전체 이름을 지어주세요.',candidates:[{participantId:'p1',answer:'마감임박'},{participantId:'p2',answer:'마민수'}]}},
  {game:'PIC',fn:'judgeSalWithGemini',input:{gameId:'PIC',prompt:'그림에 엉뚱하고 웃긴 제목을 붙여주세요.',sceneDescription:'펭귄 세 마리가 회의실 책상에 앉아 있다.',candidates:[{participantId:'p1',answer:'남극 지점도 에어컨은 26도'},{participantId:'p2',answer:'회의하는 펭귄 세 마리'}]}},
  {game:'BAL',fn:'judgeBalanceWithGemini',input:{optionA:'평생 여름만 살기',optionB:'평생 겨울만 살기',candidates:[{participantId:'p1',selectedOption:'B',argument:'추우면 옷을 더 입지만 더우면 벗는 데 한계가 있다.'},{participantId:'p2',selectedOption:'A',argument:'그냥 여름이 좋다.'}]}},
  {game:'COOK',fn:'judgeCookWithGemini',input:{foodName:'김치찌개',candidates:[{participantId:'p1',ingredient:'두부',judgmentStyle:'CONVENTIONAL_NORMAL'},{participantId:'p2',ingredient:'초콜릿',judgmentStyle:'ABSURD_FORCED_FAIL'}]}},
];
const plan=cases.flatMap((c,i)=>(i%2?['candidate','baseline']:['baseline','candidate']).map(profile=>({...c,profile})));
const report={baselineCommit:baseline,sourceSha256:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,createHash('sha256').update(v).digest('hex')])),startedAt:new Date().toISOString(),model:modules.baseline.PROTOTYPE_GEMINI_MODEL,plan,calls:[],maxLogicalCalls:8,maxHttpCalls:16,intervalMs:15000,limitation:'One paired call per game, two synthetic answers each. Provider-only latency, no production rooms, no independent quality or speed estimate.'};
if(modules.candidate.PROTOTYPE_GEMINI_MODEL!==report.model)throw Error('Model mismatch');
if(!live){console.log(JSON.stringify(report,null,2));process.exit(0)}
let key=process.env.GEMINI_API_KEY||process.env.PROTOTYPE_GEMINI_API_KEY;
if(!key){const env=await readFile(resolve(root,'backend/.dev.vars'),'utf8');for(const line of env.split(/\r?\n/)){const m=line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*(.*?)\s*$/);if(m){const v=m[1];key=/^["']/.test(v)?v.slice(1,v.indexOf(v[0],1)):v.replace(/\s+#.*$/,'').trim();if(key)break}}}
if(!key)throw Error('Missing Gemini credential');
const out=resolve(root,'docs/experiments/text-prose-'+Date.now()+'.json');
await writeFile(out,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
const abort=new AbortController();const interrupt=()=>abort.abort();process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
let count=0,lastStart=null;
for(const item of plan){
  if(lastStart!==null)await sleep(Math.max(0,15000-(performance.now()-lastStart)),undefined,{signal:abort.signal}).catch(e=>{if(e.name!=='AbortError')throw e});
  if(abort.signal.aborted){report.stoppedReason='INTERRUPTED';break}
  const call={game:item.game,profile:item.profile,startedAt:new Date().toISOString(),http:[]};const start=performance.now();lastStart=start;
  const fetcher=async(url,init)=>{if(call.http.length>=2||count>=16)throw Error('Budget exceeded');count++;const h={status:null};call.http.push(h);const r=await fetch(url,init);h.status=r.status;return r};
  try{call.results=await modules[item.profile][item.fn]({...item.input,apiKey:key,model:report.model,fetcher,beforeHedge:()=>count<16&&call.http.length<2});call.ok=true}catch(e){call.ok=false;call.error=/^[A-Z][A-Z0-9_]+$/.test(e.code??'')?e.code:'BENCHMARK_CALL_FAILED'}
  call.wallMs=Math.round(performance.now()-start);report.calls.push(call);report.httpCalls=count;
  if(call.http.some(h=>h.status===429)){report.stoppedReason='RATE_LIMITED'}
  await writeFile(out,JSON.stringify(report,null,2).replaceAll(key,'[REDACTED]'),{mode:0o600});
  console.log(JSON.stringify({game:call.game,profile:call.profile,ok:call.ok,wallMs:call.wallMs,http:call.http.length}));
  if(report.stoppedReason)break;
}
report.finishedAt=new Date().toISOString();await writeFile(out,JSON.stringify(report,null,2).replaceAll(key,'[REDACTED]'),{mode:0o600});
console.log(JSON.stringify({report:out,calls:report.calls.length,httpCalls:count,stoppedReason:report.stoppedReason}));
process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);
