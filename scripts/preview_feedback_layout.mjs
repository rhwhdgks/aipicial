// Read-only local layout fixture. Uses the real stylesheet; no rooms, uploads or AI.
import {createServer} from 'node:http';
import {build} from 'esbuild';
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
const server = createServer((request,response)=>{
  const path = new URL(request.url,'http://localhost').pathname;
  if (request.method !== 'GET' || !['/','/feedback'].includes(path)) {response.writeHead(404);response.end();return;}
  response.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  response.end(path === '/feedback' ? feedback : entry);
});
server.listen(0,'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}`));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close());
