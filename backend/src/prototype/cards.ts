export interface PrototypeCard {
  readonly id: string;
  readonly prompt: string;
}

export interface PrototypeBalanceCard {
  readonly id: string;
  readonly optionA: string;
  readonly optionB: string;
}

/** Development playtest cards only. They are not part of the launch card deck. */
export const PROTOTYPE_SAL_CARDS: readonly PrototypeCard[] = [
  { id: "DEV-SAL-001", prompt: "무인도에 딱 하나 가져갔는데 설명서만 왔다. 뭘 가져갔을까?" },
  { id: "DEV-SAL-002", prompt: "회사 단톡방에 잘못 보낸 한마디를 오히려 승진 기회로 만들어라." },
  { id: "DEV-SAL-003", prompt: "외계인이 지구 침공을 10초 만에 포기하게 만든 한마디는?" },
  { id: "DEV-SAL-004", prompt: "좀비가 문을 두드린다. 문을 열지 않고 친구가 되는 방법은?" },
  { id: "DEV-SAL-005", prompt: "소개팅에 40분 늦고도 분위기를 살린 첫마디는?" },
  { id: "DEV-SAL-006", prompt: "마법사가 소원을 잘못 알아들었다. 오히려 이득이 된 결과는?" },
  { id: "DEV-SAL-007", prompt: "엘리베이터에 갇혔는데 모두가 갑자기 웃기 시작한 이유는?" },
  { id: "DEV-SAL-008", prompt: "내일 지구가 멸망한다는 뉴스 아래 가장 황당한 댓글은?" },
  { id: "DEV-SAL-009", prompt: "도둑이 집에 들어왔다가 선물을 두고 간 이유는?" },
  { id: "DEV-SAL-010", prompt: "AI가 인간에게 처음으로 휴가를 신청하며 남긴 한마디는?" },
  { id: "DEV-SAL-011", prompt: "교장 선생님이 조회 시간에 갑자기 사과한 이유는?" },
  { id: "DEV-SAL-012", prompt: "타임머신을 반품하게 된 결정적인 하자는?" },
] as const;

/** Baseline cards used only for local playtesting; launch enablement is still gated. */
export const PROTOTYPE_BAL_CARDS: readonly PrototypeBalanceCard[] = [
  {
    id: "BAL-001",
    optionA: "배터리는 항상 5%이고 통화·문자만 가능하지만 절대 꺼지지 않기",
    optionB: "모든 앱을 쓸 수 있고 항상 100%지만 휴대폰 무게가 2kg이기",
  },
  {
    id: "BAL-002",
    optionA: "모든 문자 메시지가 전송 즉시 상대방에게 음성으로 읽히기",
    optionB: "모든 전화가 첫 30초 동안 자동 수신·스피커폰으로 연결되기",
  },
  {
    id: "BAL-003",
    optionA: "서 있을 때만 초고속이고 앉으면 인터넷이 완전히 끊기기",
    optionB: "자세와 상관없이 항상 느리지만 끊기지 않는 인터넷 쓰기",
  },
  {
    id: "BAL-004",
    optionA: "전송 버튼을 누르면 확인 없이 즉시 전송되고 수정·삭제 불가",
    optionB: "모든 메시지가 2분 늦게 도착하지만 그 사이 취소 가능",
  },
  {
    id: "BAL-005",
    optionA: "하루에 앱 하나만 제한 없이 사용하기",
    optionB: "모든 앱을 합쳐 하루 한 시간만 사용하기",
  },
  {
    id: "BAL-006",
    optionA: "사진은 항상 잘 나오지만 촬영 때 10초간 큰 카운트다운 소리가 나기",
    optionB: "촬영은 완전 무음이지만 모든 사진이 15도 기울고 자동 보정 불가",
  },
  {
    id: "BAL-007",
    optionA: "AI가 90% 정확하지만 답만 한 단어로 말하기",
    optionB: "AI가 70% 정확하지만 근거·불확실성·대안을 친절히 설명하기",
  },
  {
    id: "BAL-008",
    optionA: "모든 문장 끝에 실제 감정과 반대인 이모지가 붙기",
    optionB: "모든 메시지에서 띄어쓰기와 문장부호가 모두 사라지기",
  },
  {
    id: "BAL-009",
    optionA: "모든 영상 시작 전에 건너뛸 수 없는 광고 15초 보기",
    optionB: "영상 세 편을 볼 때마다 끝난 뒤 광고 45초 보기",
  },
  {
    id: "BAL-010",
    optionA: "가장 빠르지만 으스스한 길로만 안내받기",
    optionB: "항상 20분 더 걸리지만 경치 좋은 길로 안내받기",
  },
  {
    id: "BAL-011",
    optionA: "단체 채팅방을 최대 3명까지만 만들기",
    optionB: "개인 메시지를 하루 세 번만 보내기",
  },
  {
    id: "BAL-012",
    optionA: "영상을 볼 때 결말 스포일러가 먼저 뜨기",
    optionB: "모든 자막이 대사보다 한 줄 늦게 나오기",
  },
] as const;
