// Deterministic rendering only. No browser, service, camera or Gemini calls.
import assert from 'node:assert/strict';
import {stop} from 'esbuild';
import {loadPage,renderFixture,scenarios} from './preview_game_flow.mjs';

const page=await loadPage();
stop();
const rendered=new Map(scenarios.map(s=>[s.id,renderFixture(page,s).gameHTML]));
for(const [id,html] of rendered) assert.ok(html.length>100,'Empty fixture '+id);
const host=rendered.get('lobby-host'),guest=rendered.get('lobby-guest');
assert.equal([...host.matchAll(/\bdata-game="/gu)].length,6);
assert.equal([...guest.matchAll(/\bdata-game="/gu)].length,0);
for(const html of [host,guest]) {
  assert.equal([...html.matchAll(/\bdata-rule-game="/gu)].length,6);
  assert.match(html,/<div class="lobby-rules"><span class="lobby-rules-label">규칙<\/span>/u);
}
assert.match(host,/게임을 누르면 바로 시작해요/u);
assert.match(guest,/방장이 게임을 고르고 있어요/u);
assert.match(rendered.get('balance-choice'),/더 나은 쪽은\?/u);
assert.match(rendered.get('balance-choice'),/모두 고르거나 시간이 끝나면 이유를 적어요/u);
for(const [game,label,maximum,object] of [['bal','답변',50,'답변을'],['cook','재료',30,'재료를'],['nam','이름',12,'이름을'],['pic','제목',40,'제목을']]) {
  const input=rendered.get(game+'-answer'),waiting=rendered.get(game+'-submitted');
  assert.match(input,new RegExp('data-max="'+maximum+'"'));
  assert.match(input,new RegExp('>'+label+' 제출<'));
  assert.match(waiting,new RegExp(label+' 제출 완료'));
  assert.match(waiting,new RegExp('다른 사람의 '+object+' 기다리고 있어요'));
  assert.match(waiting,/남은 1명/u);
  assert.match(waiting,/모두 제출하거나 시간이 끝나면 자동으로 판정해요/u);
  assert.doesNotMatch(waiting,/id="answer"/u);
}
for(const game of ['act','obj']) {
  const capture=rendered.get(game+'-consent');
  assert.match(capture,/Google Gemini/u);
  assert.match(capture,/사업자 보관/u);
  assert.match(capture,game==='act'?/0초에 자동으로 찍혀요/u:/물건 하나를 직접 찍어요/u);
  assert.match(rendered.get(game+'-submitted'),/다른 사람의 사진을 기다리고 있어요/u);
  assert.match(rendered.get(game+'-upload'),/사진 전송 확인 중/u);
  assert.match(rendered.get(game+'-expired'),/사진 제출 시간이 끝났어요/u);
  assert.doesNotMatch(rendered.get(game+'-expired'),/id="(?:photoConsent|takePhoto|startCamera)"/u);
}
assert.match(rendered.get('cook-answer'),/고추/u);
assert.match(rendered.get('cook-answer'),/금지 재료/u);
assert.match(rendered.get('nam-answer'),/성은 ‘마’/u);
assert.match(rendered.get('nam-answer'),/성까지 붙여/u);
assert.match(rendered.get('pic-answer'),/alt="모두에게 주어진 공통 그림"/u);
for(const game of ['act','bal','cook','nam','pic','obj']) {
  assert.match(rendered.get(game+'-judging'),/판정이 끝나면 결과가 자동으로 공개돼요/u);
}
assert.match(rendered.get('nam-complete'),/곧 판정을 시작해요/u);
assert.match(rendered.get('nam-complete'),/자동 판정/u);
assert.match(rendered.get('act-spectator'),/다음 판부터 참가해요/u);
assert.doesNotMatch(rendered.get('nam-spectator'),/id="answer"/u);
console.log(`GAME_READABILITY=PASS SCENARIOS=${rendered.size} CAMERA=BLOCKED NETWORK=BLOCKED`);
