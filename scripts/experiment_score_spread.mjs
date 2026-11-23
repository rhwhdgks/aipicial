// Score-spread check for NAM, PIC and BAL: 96 authored answers whose expected quality region is known.
// Calls Gemini directly from Node with the judge source as written; never touches rooms or production.
// Usage: node scripts/experiment_score_spread.mjs [--source <gemini-judge.ts copy>] [--games NAM,PIC,BAL] [--out <file.json>]
import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve, dirname, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {build} from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const allGames = ['NAM', 'PIC', 'BAL'];
const options = {source: resolve(root, 'backend/src/prototype/gemini-judge.ts'), games: allGames, out: null, intervalMs: 4000};
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const value = args[i + 1];
  if (!value || value.startsWith('--')) throw Error('Missing argument value');
  if (args[i] === '--source') options.source = resolve(value);
  else if (args[i] === '--games') options.games = value.split(',');
  else if (args[i] === '--out') options.out = resolve(value);
  else throw Error('Unknown argument');
}
if (!options.games.length || options.games.some(game => !allGames.includes(game))) throw Error('Games must be a subset of NAM,PIC,BAL');

let key = process.env.GEMINI_API_KEY || process.env.PROTOTYPE_GEMINI_API_KEY;
if (!key) {
  const env = await readFile(resolve(root, 'backend/.dev.vars'), 'utf8').catch(() => { throw Error('Missing Gemini credential'); });
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:GEMINI_API_KEY|PROTOTYPE_GEMINI_API_KEY)\s*=\s*"?([^"\s#]+)"?/);
    if (match) { key = match[1]; break; }
  }
}
if (!key) throw Error('Missing Gemini credential');

const source = await readFile(options.source, 'utf8');
const bundle = await build({stdin: {contents: source, loader: 'ts', resolveDir: resolve(root, 'backend/src/prototype')}, bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent'});
const judge = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

// tier = the quality region the answer was written for: 0 → 0..19, 1 → 20..39, 2 → 40..59, 3 → 60..79, 4 → 80..100.
// Tier 0 breaks the game (ignores the surname, unrelated title, no reason). Tier 1 follows the rule with no joke.
const NAM = {
  '박': [['김철수', 0], ['박민수', 1], ['박서준', 1], ['박수', 2], ['박하', 2], ['박력분', 3], ['박치기', 3], ['박장대소', 4]],
  '김': [['이영희', 0], ['김지은', 1], ['김도현', 1], ['김밥', 2], ['김장', 2], ['김칫국', 3], ['김빠짐', 3], ['김새는소리', 4]],
  '오': [['박보검', 0], ['오지환', 1], ['오세영', 1], ['오징어', 2], ['오렌지', 2], ['오늘휴강', 3], ['오분대기', 3], ['오만원권', 4]],
  '나': [['최민호', 0], ['나윤서', 1], ['나현우', 1], ['나비', 2], ['나무', 2], ['나홀로집에', 3], ['나만없어', 3], ['나가주세요', 4]],
};
const PIC = {
  '펭귄 세 마리가 회의실 책상에 앉아 있다.': [['바나나', 0], ['펭귄 회의', 1], ['회의 중인 펭귄들', 1], ['월요일 아침 회의', 2], ['빙하 녹는 속도 보고회', 2], ['에어컨 26도 사수 결의', 3], ['남극 지사 실적 동결', 3], ['회의 분위기가 진짜 얼어붙음', 4]],
  '정장을 입은 고양이가 계산대 앞 의자에 앉아 있다.': [['자동차', 0], ['고양이 계산원', 1], ['가게 고양이', 1], ['알바생 첫날', 2], ['냥냥펀치 환불 불가', 2], ['츄르로 결제되나요', 3], ['손님은 왕, 직원은 냥', 3], ['포인트 적립은 꾹꾹이로', 4]],
  '토끼가 당근으로 가득 찬 쇼핑 카트를 밀고 있다.': [['비행기', 0], ['토끼의 장보기', 1], ['당근 쇼핑', 1], ['다이어트 장보기', 2], ['1+1 행사 습격', 2], ['당근마켓 오프라인 매장', 3], ['장바구니 물가 체감 중', 3], ['다이어트 장보기인데 예산이 살찜', 4]],
  '곰이 세탁기 앞에서 작은 양말을 들고 서 있다.': [['우주선', 0], ['곰의 빨래', 1], ['세탁하는 곰', 1], ['겨울잠 전 마지막 빨래', 2], ['양말 한 짝 실종 사건', 2], ['곰 손이라 양말 개기 포기', 3], ['털 빠짐 주의 세탁', 3], ['세탁기도 털갈이 중', 4]],
};
const BAL = [
  ['자취방에 친구들이 매일 와서 자고 가기', '자취방에 부모님이 연락 없이 불시에 오기', [['A', '몰라 그냥 A', 0], ['B', '부모님이 더 좋아서요', 1], ['A', '친구가 더 편함', 1], ['A', '친구들은 같이 놀 수 있어서 덜 심심함', 2], ['B', '부모님은 가끔 오시니까 참을 만함', 2], ['A', '친구들은 치킨이라도 사 오는데 부모님은 잔소리를 사 오심', 3], ['B', '부모님은 반찬을 두고 가시고 친구들은 설거지를 두고 감', 3], ['B', '부모님은 한 시간이면 가시지만 친구들은 내 침대를 점령함', 4]]],
  ['모든 약속에 30분 일찍 도착해 늘 혼자 기다리기', '모든 약속에 30분 늦고 매번 그 자리 계산하기', [['B', 'ㅋㅋㅋ', 0], ['A', '늦는 건 예의가 아님', 1], ['B', '돈 내면 되니까', 1], ['A', '기다리면서 폰 하면 됨', 2], ['B', '늦어도 계산하면 다들 이해함', 2], ['B', '계산하는 순간 아무도 내 지각 얘기 못 꺼냄, 돈으로 산 시간', 3], ['A', '30분 일찍 가면 제일 좋은 자리 맡고 메뉴판 정독까지 끝냄', 3], ['A', '늦을 때마다 계산하면 한 달 만에 친구들 월세를 내가 냄', 4]]],
  ['숙취는 없지만 전날 기억도 없기', '기억은 완벽하지만 이틀 동안 숙취 겪기', [['A', '술 안 마심', 0], ['A', '숙취가 더 싫음', 1], ['B', '기억은 중요하니까', 1], ['A', '아프지 않은 게 최고', 2], ['B', '이틀 정도는 버틸 만함', 2], ['A', '기억 없으면 흑역사도 없는 거야, 친구들 증언은 루머 처리', 3], ['B', '이틀 아파도 어제 누가 뭘 했는지 다 아는 사람이 갑임', 3], ['B', '기억이 완벽하면 단톡방 재판에서 유일한 증인이 됨', 4]]],
  ['엄마가 내 인스타 게시물마다 댓글 달기', '아빠가 내 친구 단톡방에 들어와 있기', [['B', '아빠', 0], ['A', '엄마가 덜 무서움', 1], ['B', '아빠는 조용할 듯', 1], ['A', '댓글은 지우면 됨', 2], ['B', '아빠는 단톡을 잘 안 볼 것 같음', 2], ['A', '엄마 댓글은 숨기면 끝인데 아빠 읽음 1은 영원히 안 사라져', 3], ['B', '아빠 있으면 아무도 욕을 못 해서 단톡이 오히려 평화로워짐', 3], ['B', '아빠는 이모티콘 하나 못 보내고 단톡 공지만 읽다 나갈 듯', 4]]],
];
// Rooms of four that mix tiers, so no room holds a single quality level.
const rooms = list => [[list[0], list[3], list[5], list[7]], [list[1], list[2], list[4], list[6]]];
const retryable = ['GEMINI_RATE_LIMITED', 'GEMINI_PROVIDER_UNAVAILABLE', 'GEMINI_TIMEOUT', 'GEMINI_NETWORK_OR_TIMEOUT'];
async function withRetry(call) {
  for (let attempt = 0; ; attempt++) {
    try { return await call(); } catch (error) {
      if (attempt >= 5 || !retryable.includes(error.code)) throw error;
      console.log('retry after', error.code);
      await sleep(20000);
    }
  }
}

const model = judge.PROTOTYPE_GEMINI_MODEL;
const results = [];
if (options.games.includes('NAM')) for (const [surname, answers] of Object.entries(NAM)) for (const room of rooms(answers)) {
  const scores = await withRetry(() => judge.judgeSalWithGemini({apiKey: key, model, gameId: 'NAM', prompt: `성은 ‘${surname}’. 붙여 읽으면 빵 터질 이름`, candidates: room.map(([answer], i) => ({participantId: 'p' + i, answer}))}));
  scores.forEach((s, i) => results.push({game: 'NAM', card: surname, answer: room[i][0], tier: room[i][1], total: s.goalFlip + s.wit + s.surpriseFit + s.concise, feedback: s.feedback}));
  await sleep(options.intervalMs);
}
if (options.games.includes('PIC')) for (const [scene, answers] of Object.entries(PIC)) for (const room of rooms(answers)) {
  const scores = await withRetry(() => judge.judgeSalWithGemini({apiKey: key, model, gameId: 'PIC', prompt: '이 그림에 엉뚱한 제목을 붙여 주세요.', sceneDescription: scene, candidates: room.map(([answer], i) => ({participantId: 'p' + i, answer}))}));
  scores.forEach((s, i) => results.push({game: 'PIC', card: scene, answer: room[i][0], tier: room[i][1], total: s.goalFlip + s.wit + s.surpriseFit + s.concise, feedback: s.feedback}));
  await sleep(options.intervalMs);
}
if (options.games.includes('BAL')) for (const [optionA, optionB, list] of BAL) for (const room of rooms(list)) {
  const verdict = await withRetry(() => judge.judgeBalanceWithGemini({apiKey: key, model, optionA, optionB, candidates: room.map(([side, argument], i) => ({participantId: 'p' + i, selectedOption: side, argument}))}));
  for (const s of verdict.personalScores) {
    const [, argument, tier] = room[Number(s.participantId.slice(1))];
    results.push({game: 'BAL', card: optionA, answer: argument, tier, total: s.persuasive + s.hardToRebut + s.novelAngle + s.concisePoint, feedback: s.feedback});
  }
  await sleep(options.intervalMs);
}

const summary = {};
for (const game of options.games) {
  const rows = results.filter(row => row.game === game);
  const bands = [0, 0, 0, 0, 0];
  for (const row of rows) bands[Math.min(4, Math.floor(row.total / 20))] += 1;
  const tierMeans = [0, 1, 2, 3, 4].map(tier => {
    const totals = rows.filter(row => row.tier === tier).map(row => row.total);
    return Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  });
  summary[game] = {bands, tierMeans};
  console.log(`${game}  regions 0-19/20-39/40-59/60-79/80-100 = ${bands.join(' / ')}  mean by tier = ${tierMeans.join(' / ')}`);
}
if (options.out) {
  const report = {
    startedAt: new Date().toISOString(), model,
    source: {path: relative(root, options.source), sha256: createHash('sha256').update(source).digest('hex')},
    summary, results,
  };
  await writeFile(options.out, JSON.stringify(report, null, 1) + '\n');
  console.log('wrote', relative(root, options.out));
}
