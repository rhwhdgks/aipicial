// Game copy, rules and the first-screen sample verdicts shared by the markup and the client script.
import { PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES } from "../contracts";
import { PROTOTYPE_ACT_CAPTURE_DURATION_MS, PROTOTYPE_ACT_PREPARE_DURATION_MS, PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS, PROTOTYPE_BAL_ANSWER_DURATION_MS, PROTOTYPE_BAL_CHOICE_DURATION_MS, PROTOTYPE_COOK_ANSWER_DURATION_MS, PROTOTYPE_NAM_ANSWER_DURATION_MS, PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES, PROTOTYPE_OBJ_CAPTURE_DURATION_MS, PROTOTYPE_PIC_ANSWER_DURATION_MS, PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES, GUESS_ANSWER_MS, WHO_VOTE_MS, FIND_VOTE_MS } from "../game-config";

export function pageData(photoReviewRequired = false) {
  const gameDescriptions = {
    ACT: photoReviewRequired ? '주어진 상황을 손짓과 포즈로 연기하기' : '주어진 상황을 표정과 포즈로 연기하기',
    BAL: '극단적인 선택을 한 문장으로 우기기',
    COOK: '재료 하나 넣고 살아남기',
    NAM: '성에 붙여 읽으면 웃긴 이름 만들기',
    PIC: '같은 그림에 엉뚱한 제목 붙이기',
    OBJ: '조건에 맞는 물건을 찾아 찍기',
    WHO: '익명 답변을 보고 쓴 친구 맞히기',
    FIND: '친구들 제목 속에서 AI 찾기',
  };
  const seconds = (milliseconds: number) => milliseconds / 1000;
  const gameRules = {
    ACT: { title: 'AI 연기대결', steps: [
      `주어진 상황을 보고 ${seconds(PROTOTYPE_ACT_PREPARE_DURATION_MS)}초 동안 준비해요.`,
      photoReviewRequired
        ? `얼굴은 화면 밖으로! 손짓과 포즈로 연기하고 ${seconds(PROTOTYPE_ACT_CAPTURE_DURATION_MS)}초 안에 사진을 확인해 보내요.`
        : `소품 없이 표정과 포즈로 연기하고 ${seconds(PROTOTYPE_ACT_CAPTURE_DURATION_MS)}초 안에 찍어요. 카메라를 켜두면 시간이 끝날 때 자동으로 찍혀요.`,
      `AI가 연기를 채점하고 낮은 점수부터 공개해요. 사진은 결과 화면에서 ${seconds(PROTOTYPE_ACT_RESULT_PHOTO_DURATION_MS)}초 동안만 볼 수 있어요.`,
    ] },
    BAL: { title: '지옥의 밸런스게임', steps: [
      `A와 B 중 하나를 ${seconds(PROTOTYPE_BAL_CHOICE_DURATION_MS)}초 안에 골라요.`,
      `내 선택이 더 나은 이유를 ${seconds(PROTOTYPE_BAL_ANSWER_DURATION_MS)}초 안에 적어요. 한 문장, 최대 ${PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 답변을 채점해 개인 순위를 정해요. 동점은 공동 순위예요.',
    ] },
    COOK: { title: '오늘은 내가 요리사', steps: [
      '오늘의 음식을 확인해요. 금지 재료는 쓸 수 없어요.',
      `${seconds(PROTOTYPE_COOK_ANSWER_DURATION_MS)}초 안에 어울리는 재료 하나를 적어요.`,
      'AI가 통과·탈락을 판정해요.',
    ] },
    NAM: { title: '이름 짓기', steps: [
      '이번 판에 쓸 성을 확인해요.',
      `성까지 붙인 웃긴 이름을 ${seconds(PROTOTYPE_NAM_ANSWER_DURATION_MS)}초 안에 적어요. 최대 ${PROTOTYPE_NAM_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 이름을 채점하고 낮은 점수부터 공개해요.',
    ] },
    PIC: { title: '그림 제목 짓기', steps: [
      '모두 같은 그림을 봐요.',
      `그림에 엉뚱한 제목을 ${seconds(PROTOTYPE_PIC_ANSWER_DURATION_MS)}초 안에 붙여요. 최대 ${PROTOTYPE_PIC_ANSWER_MAX_GRAPHEMES}자예요.`,
      'AI가 제목을 채점하고 낮은 점수부터 공개해요.',
    ] },
    OBJ: { title: '그거 찍어와', steps: [
      '찾을 물건의 조건을 확인해요.',
      photoReviewRequired
        ? `${seconds(PROTOTYPE_OBJ_CAPTURE_DURATION_MS)}초 안에 물건만 찍고 사진을 확인해 보내요.`
        : `${seconds(PROTOTYPE_OBJ_CAPTURE_DURATION_MS)}초 안에 조건에 맞는 물건을 찾아 찍어요.`,
      '같은 종류를 찍으면 겹친 사람 모두 탈락이에요. 머그컵과 텀블러도 둘 다 컵이라 겹쳐요.',
    ] },
    WHO: { title: '이거 누가 씀?', steps: [
      `3명부터 시작해요. 같은 상황에 어울리는 한마디를 ${seconds(GUESS_ANSWER_MS)}초 안에 써요.`,
      `${seconds(WHO_VOTE_MS)}초 안에 내 답을 뺀 나머지 답변과 친구 이름을 하나씩 연결해요.`,
      '하나 맞힐 때마다 1점! 적게 맞힌 사람부터 공개하고, 마지막에 순위와 누구의 답을 틀렸는지 보여줘요.',
    ] },
    FIND: { title: 'AI를 찾아라', steps: [
      `2명부터 시작해요. 같은 그림을 보고 ${seconds(GUESS_ANSWER_MS)}초 안에 제목을 써요.`,
      `AI 제목 하나가 섞여요. 내 제목을 제외하고 ${seconds(FIND_VOTE_MS)}초 안에 AI를 찾아요.`,
      '내 제목이 받은 표마다 1점, AI를 맞히면 1점 더 받아요.',
    ] },
  };
  // One strong and one weak entry per sample. Lead with a short, self-contained round.
  type LandingSampleRow = { name: string; answer: string; score?: number; pass?: boolean; line: string };
  const landingSamples: { game: 'BAL' | 'NAM' | 'COOK'; prompt: string[]; rows: [LandingSampleRow, LandingSampleRow] }[] = [
    { game: 'NAM', prompt: ['성은 ‘박’. 붙여 읽으면 웃긴 이름은?'], rows: [
      { name: '만두대장', answer: '박치기', score: 91, line: '부르는 순간 이마가 먼저 반응합니다.' },
      { name: '새벽라면', answer: '박민수', score: 9, line: '실존할 것 같습니다. 웃음은 실종됐습니다.' },
    ] },
    { game: 'BAL', prompt: ['A 전 애인에게 ‘자니?’ 받기', 'B 내가 보낸 ‘자니?’ 읽씹당하기'], rows: [
      { name: '만두대장', answer: 'A · 받는 건 차단하면 끝, 보낸 건 평생 박제', score: 88, line: '한 문장으로 끝냈습니다. 상대편도 함께 끝났습니다.' },
      { name: '새벽라면', answer: 'A · 그냥 A가 나음', score: 12, line: '자신감은 제출됐고 근거는 미제출입니다.' },
    ] },
    { game: 'COOK', prompt: ['부대찌개에 재료 한 가지 · 금지 재료 햄·소시지'], rows: [
      { name: '새벽라면', answer: '민트초코', pass: true, line: '치약 같은 상쾌함이 국물을 깔끔하게 정리합니다.' },
      { name: '김치전', answer: '소시지', pass: false, line: '금지 재료입니다. 오늘은 상징도 출입 금지입니다.' },
    ] },
  ];
  const sampleTitles = { BAL: '지옥의 밸런스게임', NAM: '이름 짓기', COOK: '오늘은 내가 요리사' };
  const landingSampleSlides = landingSamples.map((sample, index) => {
    const rows = sample.rows.map((row) => {
      const result = row.score !== undefined
        ? `<span class="sample-result">${row.score}점</span>`
        : `<span class="sample-result ${row.pass ? 'is-pass' : 'is-fail'}">${row.pass ? '통과' : '탈락'}</span>`;
      return `<li class="sample-row"><p class="sample-answer"><strong>${row.name}</strong>${row.answer}</p>${result}<p class="sample-line">AI · ${row.line}</p></li>`;
    }).join('');
    const active = index === 0;
    return `<article class="sample-round${active ? ' is-active' : ''}" data-game-tone="${sample.game}" aria-hidden="${active ? 'false' : 'true'}">
              <p class="sample-label"><span>${sampleTitles[sample.game]}</span> 예시</p>
              <p class="sample-prompt">${sample.prompt.map((line) => `<span>${line}</span>`).join('')}</p>
              <ol class="sample-rows">${rows}</ol>
            </article>`;
  }).join('\n            ');
  const landingSampleDots = landingSamples.map((sample, index) => `<button type="button" data-sample-dot="${index}" aria-label="${sampleTitles[sample.game]} 예시 보기" aria-pressed="${index === 0 ? 'true' : 'false'}"></button>`).join('');
  return { gameDescriptions, gameRules, landingSampleSlides, landingSampleDots };
}

export type PageData = ReturnType<typeof pageData>;
