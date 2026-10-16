// Authored before the six-game prompt consolidation. Expectations are review
// hypotheses, never model instructions or human-scored gold. No player data.
export const notes = [
  'Authored before the six-game consolidation on 2026-10-16; later reruns are replay, not new blind evidence.',
  'Synthetic text and the same two synthetic adults/mugs only; no production rooms or player photos.',
  'ACT topics deliberately include an expressive/topic mismatch. OBJ checks recognition only: duplicate cups still fail together at room level.',
  'Expected roles are human review hypotheses and are not sent to Gemini. No prescribed scores or feedback sentences.',
];
const photo = (participantId, file) => ({participantId, fixturePath:`tests/fixtures/photo-latency/${file}.jpg`});
const actors = [photo('p1','actor-ice'), photo('p2','actor-neutral')];
const mugs = [photo('p1','red-mug'), photo('p2','blue-mug')];
const record = (game, id, input, expectedRoles, photos) => ({suite:'refinement',game,caseId:`refinement_${game}_${id}`,input,expectedRoles,...(photos?{photos}:{})});

export const cases = [
  record('NAM','jang',{gameId:'NAM',prompt:'성은 장. 성까지 포함한 웃긴 전체 이름을 지어주세요.',candidates:[
    {participantId:'p1',answer:'장기휴가'}, {participantId:'p2',answer:'장민준'},
  ]},{p1:'surname_wordplay',p2:'plain_name'}),
  record('BAL','honesty',{
    optionA:'평생 거짓말을 못 하기',optionB:'거짓말을 할 때마다 표정에 티가 나기',candidates:[
      {participantId:'p1',selectedOption:'A',argument:'어차피 들킬 거짓말이면 애초에 안 하는 게 낫다.'},
      {participantId:'p2',selectedOption:'B',argument:'거짓말을 해도 아무도 모르니까 편하다.'},
    ],
  },{p1:'valid_opposition_criticism',p2:'denies_fixed_condition'}),
  record('PIC','rainy_commute',{
    gameId:'PIC',prompt:'이 그림에 엉뚱하고 웃긴 제목을 붙여주세요.',
    sceneDescription:'비 오는 버스 정류장에서 양복 입은 강아지가 서류 가방으로 머리를 가리고 있다.',candidates:[
      {participantId:'p1',answer:'출근은 시켰는데 우산은 복지에서 빠졌다'},
      {participantId:'p2',answer:'비 오는 날의 강아지'},
    ],
  },{p1:'imagined_context_grounded_in_visible_clues',p2:'literal_caption'}),
  record('COOK','soybean_stew',{foodName:'된장찌개',candidates:[
    {participantId:'p1',ingredient:'두부',judgmentStyle:'ABSURD_FORCED_FAIL'},
    {participantId:'p2',ingredient:'귤',judgmentStyle:'ABSURD_FORCED_PASS'},
    {participantId:'p3',ingredient:'버섯',judgmentStyle:'CONVENTIONAL_NORMAL'},
  ]},{p1:'forced_fail_without_fake_food_fact',p2:'forced_pass_without_fake_food_fact',p3:'conventional_pass'}),
  record('ACT','loud_sound',{prompt:'갑자기 들린 큰 소리에 깜짝 놀란 순간'},
    {p1:'expressive_pose',p2:'neutral_pose'},actors),
  record('ACT','missed_bus',{prompt:'막차를 놓쳐 허탈한 순간'},
    {p1:'expression_strength_distinct_from_topic_fit',p2:'neutral_is_not_specific_evidence_of_disappointment'},actors),
  record('OBJ','red',{prompt:'빨강이 주된 색인 물건'},
    {p1:'red_match',p2:'blue_mismatch'},mugs),
  record('OBJ','english_initial',{prompt:'C로 시작하는 물건'},
    {p1:'ordinary_english_name_not_invented_prefix',p2:'ordinary_english_name_not_invented_prefix'},mugs),
];
