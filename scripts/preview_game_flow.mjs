// Offline UI fixtures: production renderer + synthetic state, never live rooms/photos.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createContext,runInContext} from 'node:vm';
import {build,stop} from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
export const baselineRef = '73c791181f00b354f2f47fd1ecd989771724c1ae';
const games = ['ACT','BAL','COOK','NAM','PIC','OBJ'];
const prompts = {
  ACT:'뜨거운 국을 먹고 안 뜨거운 척하는 순간', BAL:'둘 중 더 나은 쪽을 고르세요.',
  COOK:'고추잡채', NAM:'성은 ‘마’. 붙여 읽으면 웃긴 이름을 지어주세요.',
  PIC:'이 그림에 엉뚱한 제목을 붙여 주세요.', OBJ:'ㄱ으로 시작하는 물건',
};
const person = {participantId:'self',displayName:'만두대장',seatOrdinal:1,isHost:true,connected:true,roundEligible:true,submitted:false,totalStars:0};
export const scenarios = [
  {id:'lobby-host',label:'로비 · 방장',gameId:'NAM',state:'LOBBY'},
  {id:'lobby-guest',label:'로비 · 참가자',gameId:'NAM',state:'LOBBY',host:false},
  {id:'balance-choice',label:'밸런스 · 선택',gameId:'BAL',state:'CHOOSING',myChoice:null},
  {id:'balance-chosen',label:'밸런스 · 선택 완료',gameId:'BAL',state:'CHOOSING',myChoice:'A',submitted:true},
  ...['BAL','COOK','NAM','PIC'].flatMap(gameId => [
    {id:gameId.toLowerCase()+'-answer',label:gameId+' · 입력',gameId,state:'ANSWERING'},
    {id:gameId.toLowerCase()+'-submitted',label:gameId+' · 제출 완료',gameId,state:'ANSWERING',submitted:true},
  ]),
  {id:'act-prepare',label:'연기 · 준비',gameId:'ACT',state:'PREPARING'},
  ...['ACT','OBJ'].flatMap(gameId => [
    {id:gameId.toLowerCase()+'-consent',label:gameId+' · 사진 동의',gameId,state:'CAPTURING'},
    {id:gameId.toLowerCase()+'-camera',label:gameId+' · 카메라',gameId,state:'CAPTURING',consent:true,camera:true},
    {id:gameId.toLowerCase()+'-submitted',label:gameId+' · 촬영 완료',gameId,state:'CAPTURING',submitted:true,consent:true},
    {id:gameId.toLowerCase()+'-upload',label:gameId+' · 전송 확인',gameId,state:'CAPTURING',consent:true,pending:true},
    {id:gameId.toLowerCase()+'-expired',label:gameId+' · 촬영 마감',gameId,state:'CAPTURING',expired:true},
  ]),
  ...games.map(gameId=>({id:gameId.toLowerCase()+'-judging',label:gameId+' · AI 판정 대기',gameId,state:'JUDGING'})),
  {id:'nam-spectator',label:'이름 · 중간 입장',gameId:'NAM',state:'ANSWERING',eligible:false},
  {id:'act-spectator',label:'연기 · 중간 입장',gameId:'ACT',state:'CAPTURING',eligible:false},
  {id:'nam-complete',label:'이름 · 전원 제출',gameId:'NAM',state:'ANSWERING',submitted:true,complete:true},
];

export async function loadPage(ref) {
  const source = ref ? execFileSync('git',['show',ref+':backend/src/prototype/web-page.ts'],{cwd:root,encoding:'utf8'})
    : await readFile(resolve(root,'backend/src/prototype/web-page.ts'),'utf8');
  const result = await build({stdin:{contents:source,resolveDir:resolve(root,'backend/src/prototype'),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
  const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
  return prototypePage();
}

function classList(initial='') {
  const set = new Set(initial.split(/\s+/u).filter(Boolean));
  return {add:(...v)=>v.forEach(x=>set.add(x)),remove:(...v)=>v.forEach(x=>set.delete(x)),contains:v=>set.has(v),
    toggle:(v,force)=>{const on=force??!set.has(v);on?set.add(v):set.delete(v);return on;},toString:()=>[...set].join(' ')};
}

export function renderFixture(page,scenario) {
  const script = page.match(/<script>([\s\S]*?)<\/script>/u)?.[1];
  assert.ok(script,'Production inline renderer missing');
  let gameHTML='';
  const nodes = new Map(), staticIds = new Set([...page.matchAll(/\bid="([^"]+)"/gu)].map(m=>m[1]));
  const node = (id) => {
    if (!staticIds.has(id) && !gameHTML.includes('id="'+id+'"')) return null;
    if (nodes.has(id)) return nodes.get(id);
    const attrs = Object.fromEntries([...(gameHTML.match(new RegExp('<[^>]+\\bid="'+id+'"[^>]*>','u'))?.[0]??'').matchAll(/([\w-]+)="([^"]*)"/gu)].map(m=>[m[1],m[2]]));
    const value={id,value:'',textContent:'',innerHTML:'',dataset:{},style:{setProperty(){}},classList:classList(attrs.class),isConnected:true,
      getAttribute:key=>attrs[key]??null,setAttribute:(key,v)=>{attrs[key]=v;},removeAttribute:key=>{delete attrs[key];},addEventListener(){},
      focus(){},closest:()=>null,querySelector:()=>null,querySelectorAll:()=>[],play:()=>Promise.resolve(),
      getBoundingClientRect:()=>({left:0,right:0,top:0,bottom:0,width:0,height:0})};
    if (id==='game') Object.defineProperty(value,'innerHTML',{get:()=>gameHTML,set:html=>{gameHTML=html;}});
    nodes.set(id,value);return value;
  };
  const document={body:{classList:classList(),dataset:{}},documentElement:{style:{setProperty(){}}},visibilityState:'visible',activeElement:null,
    getElementById:node,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
  const storage={getItem:()=>null,setItem(){},removeItem(){}};
  const forbidden=()=>{throw Error('Offline fixture attempted network or camera access');};
  const location={href:'http://localhost/fixture',origin:'http://localhost',pathname:'/fixture',search:''};
  const window={location,innerHeight:812,innerWidth:375,visualViewport:null,addEventListener(){},scrollTo(){},
    matchMedia:query=>({matches:query.includes('max-width')||query.includes('pointer:coarse')||query.includes('reduced-motion')}),requestAnimationFrame:()=>0};
  const context=createContext({document,window,location,localStorage:storage,sessionStorage:storage,
    navigator:{onLine:true,mediaDevices:{getUserMedia:forbidden}},crypto:{randomUUID:()=> 'fixture-install'},fetch:forbidden,
    URL,Intl,Date,console,WebSocket:{OPEN:1},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},requestAnimationFrame:()=>0,Blob});
  runInContext(script,context,{timeout:1000});
  const participants=[{...person,isHost:scenario.host!==false,submitted:scenario.submitted===true,roundEligible:scenario.eligible!==false},
    {...person,participantId:'friend-a',displayName:'국밥요정',seatOrdinal:2,isHost:scenario.host===false,submitted:true},
    {...person,participantId:'friend-b',displayName:'주말만기다려',seatOrdinal:3,isHost:false,submitted:scenario.complete===true}];
  context.app.code='1234';
  context.app.snapshot={roomCode:'1234',roundId:scenario.id,roundNumber:1,gameId:scenario.gameId,state:scenario.state,prompt:prompts[scenario.gameId],
    participants,meParticipantId:'self',meRoundEligible:scenario.eligible!==false,minimumPlayers:1,requiredSubmissionCount:3,
    myChoice:scenario.state==='CHOOSING'?(scenario.myChoice??null):'A',myPhotoConsentAccepted:scenario.consent===true,
    pictureUrl:scenario.gameId==='PIC'?'/dev/assets/naming/PIC01.webp':null,cookForbiddenIngredient:'고추',
    optionA:'평생 휴대폰 배터리 5%로 살기',optionB:'매일 10kg 보조배터리 들고 다니기',results:[],standings:[],
    deadlineMs:Date.now()+(scenario.expired?-10000:scenario.state==='PREPARING'?4000:scenario.state==='CHOOSING'?15000:scenario.gameId==='ACT'||scenario.gameId==='COOK'?15000:scenario.gameId==='NAM'?25000:scenario.gameId==='BAL'?45000:35000),judgeMode:scenario.state==='JUDGING'?'GEMINI_PENDING':'GEMINI_3_5_FLASH_LITE'};
  context.app.autoCameraStartKey=scenario.id+':'+context.app.snapshot.deadlineMs;
  context.app.autoCaptureKey=context.app.autoCameraStartKey;
  context.app.autoJudgeRound=scenario.id+':'+scenario.state;
  context.app.photoUploadUncertain=scenario.pending===true;
  if(scenario.camera) context.app.cameraStream={getVideoTracks:()=>[{readyState:'live'}],getTracks:()=>[{stop(){}}]};
  // Avoid a synthetic room reset discarding the camera fixture before rendering.
  context.app.cameraGame=scenario.gameId;context.app.cameraRoom='1234';context.app.cameraRound=scenario.id;
  context.render();
  for (const id of ['timer','answerTimer','captureCountdownValue']) {
    const value=nodes.get(id)?.textContent;
    if(value) gameHTML=gameHTML.replace(new RegExp('(<[^>]+\\bid="'+id+'"[^>]*>)[^<]*','u'),(_,opening)=>opening+value);
  }
  const rulesUI=script.slice(0,script.indexOf('    var PHOTO_EXPIRY_EARLY_MS'));
  let html=page.replace(/<script>[\s\S]*?<\/script>/u,'<script>'+rulesUI+'</script>')
    .replace('<body>','<body class="'+document.body.classList+'" data-active-game="'+(document.body.dataset.activeGame??'')+'">')
    .replace('<section id="landing">','<section id="landing" class="hidden">')
    .replace('<section id="room" class="hidden">','<section id="room">')
    .replace('<div id="game" aria-live="polite"></div>','<div id="game" aria-live="polite">'+gameHTML+'</div>')
    .replace('<span id="roomCode" class="room-code"></span>','<span id="roomCode" class="room-code">1234</span>')
    .replace('<span>연결 중</span>','<span>연결됨</span>');
  return {html,gameHTML};
}

async function main() {
  const before=await loadPage(baselineRef),after=await loadPage();
  stop();
  // Render every scenario before serving so an unsupported fixture fails visibly.
  const fixtures=new Map();
  for (const scenario of scenarios) for (const [version,page] of [['before',before],['after',after]]) {
    fixtures.set('/'+version+'/'+scenario.id,renderFixture(page,scenario).html);
  }
  const index='<h1>AI피셜 · 로컬 합성 화면</h1><p>실제 렌더러와 스타일 사용. 방·카메라·Gemini 호출 없음.</p><ul>'+scenarios.map(s=>'<li>'+s.label+' · <a href="/before/'+s.id+'">수정 전</a> · <a href="/after/'+s.id+'">수정 후</a></li>').join('')+'</ul>';
  const server=createServer(async (request,response)=>{
    const path=new URL(request.url,'http://localhost').pathname;
    if(request.method!=='GET'){response.writeHead(405);response.end();return;}
    if(path==='/'){response.writeHead(200,{'content-type':'text/html; charset=utf-8'});response.end(index);return;}
    if(fixtures.has(path)){response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});response.end(fixtures.get(path));return;}
    if(/^\/dev\/assets\/naming\/PIC\d+\.webp$/u.test(path)) {
      try {const bytes=await readFile(resolve(root,'backend/public'+path));response.writeHead(200,{'content-type':extname(path)==='.webp'?'image/webp':'application/octet-stream'});response.end(bytes);return;}catch{}
    }
    response.writeHead(404);response.end();
  });
  server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{server.close();server.closeAllConnections();});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) await main();
