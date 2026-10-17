// Read-only local layout fixture. Uses the real stylesheet; no rooms, uploads or AI.
import {createServer} from 'node:http';
import {build,stop} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const built = await build({entryPoints:[resolve(root,'backend/src/prototype/web-page.ts')],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const entry = prototypePage();
const css = entry.match(/<style>([\s\S]*?)<\/style>/u)?.[1];
if (!css) throw Error('Missing real page stylesheet');
const samples = [
  ['지옥의 밸런스게임','매일 충전은 귀찮아도 10kg 벽돌을 들고 다니진 않는다.'],
  ['그림 제목 짓기','백악기 입맛을 삼각김밥 예산이 버텨내지 못한다.'],
  ['AI 연기대결','아무렇지 않은 척이라더니 온몸으로 들켰다고 외치는 중이다.'],
  ['오늘은 내가 요리사','김치볶음밥에 김치가 들어가면 너무 김치 맛이 나버려서 탈락이에요.'],
  ['이름 짓기','작명대회에 와서 너무 평범한 호적을 파왔다.'],
  ['그거 찍어와','물체가 파란색입니다.'],
];
const feedback = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>AI피셜 로컬 가독성 확인</title><style>${css}</style></head><body class="results-screen"><main class="app"><div id="game"><div class="section-head"><h2>한마디 팩폭 · 로컬 글자 확인</h2></div>${samples.map(([game,line])=>`<section class="panel"><div class="result"><div class="result-top"><b>${game}</b></div><div class="feedback">${line}</div></div></section>`).join('')}</div></main></body></html>`;
const toneBody = entry.match(/function scoreTone\(total\)\{([^}]+)\}/u)?.[1];
if (!toneBody) throw Error('Missing production score tone helper');
const scoreTone = new Function('total', toneBody);
const styleBody = entry.match(/function scoreStyle\(total\)\{([^}]+)\}/u)?.[1];
if (!styleBody) throw Error('Missing production score shade helper');
const scoreStyle = new Function('total', styleBody);
const scores = Array.from({length:101}, (_,score)=>score);
const sampleScores = [0,10,19,20,30,39,40,50,59,60,70,79,80,90,100];
const scorePreview = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>AI피셜 점수 색 · 로컬 확인</title><style>${css}</style></head><body class="results-screen"><main class="app"><div class="section-head"><h2>점수 색 · 다섯 구간</h2></div><div class="result-list">${scores.map(score=>`<section class="result ${scoreTone(score)}" style="${scoreStyle(score)}" data-score="${score}" ${sampleScores.includes(score)?'':'hidden'}><div class="result-top balance-result-top"><div class="balance-result-person"><div class="result-meta"><span class="rank">1위</span></div><b class="balance-result-name">${score}점</b></div><div class="balance-result-score"><span>AI 점수</span><strong>${score}</strong><small>/100</small></div></div><p class="feedback">${score < 20 ? '성적표가 아니라 출석 확인에 가깝다.' : score < 40 ? '자신감은 만점인데 답은 아직 안 왔다.' : score < 60 ? '웃기기 직전에서 예의를 차려버렸다.' : score < 80 ? '웃음 참는 척하기엔 이미 늦었다.' : '이걸 이기려면 다음 생의 드립을 당겨와야 한다.'}</p></section>`).join('')}</div><section class="result score-unrated"><b>판정 없음</b><p class="feedback">점수 없는 결과는 중립색을 유지해요.</p></section><section class="results-hero ${scoreTone(50)}" style="${scoreStyle(50)}"><div class="winner-index">#1</div><div class="winner-copy"><div class="winner-name">50점 대표 결과</div><span class="winner-score">점수 50/100</span></div></section><section class="reveal-stage ${scoreTone(50)}" style="${scoreStyle(50)}"><div><h2>50점 순차 공개</h2><span class="reveal-score">점수 50/100</span></div></section></main></body></html>`;
const server = createServer((request,response)=>{
  const path = new URL(request.url,'http://localhost').pathname;
  if (request.method !== 'GET' || !['/','/feedback','/scores'].includes(path)) {response.writeHead(404);response.end();return;}
  response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  response.end(path === '/feedback' ? feedback : path === '/scores' ? scorePreview : entry);
});
server.listen(0,'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}`));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{
  server.close(()=>stop());
  server.closeAllConnections();
});
