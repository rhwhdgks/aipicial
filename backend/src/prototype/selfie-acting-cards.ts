export const PROTOTYPE_ACT_CARD_CATEGORIES = [
  "SURPRISE_PANIC",
  "PHYSICAL_REACTION",
  "SOCIAL_AWKWARD",
  "HIDDEN_EMOTION",
  "ACTION_POSE",
  "EMOTION_REVEAL",
] as const;

export type PrototypeActCardCategory = typeof PROTOTYPE_ACT_CARD_CATEGORIES[number];

/**
 * ACT deck: one front-camera selfie frame, face, hands and upper body only.
 * Bump a card version whenever its prompt changes; IDs never get reused.
 */
export const SELFIE_ACTING_CARDS = [
  { id: "ACT-001", version: 1, primaryCategory: "EMOTION_REVEAL", prompt: "복권 1등에 당첨된 순간" },
  { id: "ACT-002", version: 2, primaryCategory: "SOCIAL_AWKWARD", prompt: "사진사가 `자연스럽게 웃어 주세요`라고 한 순간" },
  { id: "ACT-003", version: 1, primaryCategory: "PHYSICAL_REACTION", prompt: "생각보다 열 배 매운 음식을 먹은 순간" },
  { id: "ACT-005", version: 2, primaryCategory: "PHYSICAL_REACTION", prompt: "얼음이 갑자기 목 뒤에 닿은 순간" },
  { id: "ACT-006", version: 2, primaryCategory: "HIDDEN_EMOTION", prompt: "비밀을 숨기고 있는데 바로 그 얘기를 질문받은 순간" },
  { id: "ACT-007", version: 1, primaryCategory: "PHYSICAL_REACTION", prompt: "단체사진을 찍기 직전에 재채기가 나오려는 순간" },
  { id: "ACT-011", version: 2, primaryCategory: "SURPRISE_PANIC", prompt: "약속 시간에 눈을 뜨고 첫 1초 동안 상황을 파악한 순간" },
  { id: "ACT-016", version: 2, primaryCategory: "EMOTION_REVEAL", prompt: "기다리던 음식 냄새를 맡고 참지 못해 입맛을 다시는 순간" },
  { id: "ACT-019", version: 3, primaryCategory: "ACTION_POSE", prompt: "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간" },
  { id: "ACT-020", version: 1, primaryCategory: "HIDDEN_EMOTION", prompt: "웃으면 안 되는 조용한 자리에서 웃음이 터지려는 순간" },
  { id: "ACT-022", version: 1, primaryCategory: "SOCIAL_AWKWARD", prompt: "누군가 손을 흔들어 답했는데 나에게 한 인사가 아니었던 순간" },
  { id: "ACT-023", version: 3, primaryCategory: "SOCIAL_AWKWARD", prompt: "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간" },
  { id: "ACT-027", version: 2, primaryCategory: "PHYSICAL_REACTION", prompt: "입 안에 음식이 가득한데 갑자기 대답을 요구받은 순간" },
  { id: "ACT-030", version: 2, primaryCategory: "SOCIAL_AWKWARD", prompt: "자신 있게 대답했는데 방 안의 모두가 침묵한 순간" },
  { id: "ACT-035", version: 1, primaryCategory: "SURPRISE_PANIC", prompt: "누군가 진지하게 `우리 얘기 좀 해`라고 말한 순간" },
  { id: "ACT-036", version: 2, primaryCategory: "HIDDEN_EMOTION", prompt: "겁먹었지만 친구 앞에서 태연한 척하는 순간" },
  { id: "ACT-039", version: 2, primaryCategory: "HIDDEN_EMOTION", prompt: "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간" },
  { id: "ACT-041", version: 1, primaryCategory: "SURPRISE_PANIC", prompt: "한 사람에게 보낼 말을 단체 채팅방에 올린 걸 확인한 순간" },
  { id: "ACT-042", version: 3, primaryCategory: "HIDDEN_EMOTION", prompt: "취향과 정반대인 선물을 받고 억지로 활짝 웃는 순간" },
  { id: "ACT-043", version: 1, primaryCategory: "PHYSICAL_REACTION", prompt: "발가락을 세게 찧었지만 소리를 내면 안 돼서 참는 순간" },
  { id: "ACT-044", version: 1, primaryCategory: "SOCIAL_AWKWARD", prompt: "모두가 웃는 농담을 혼자 이해하지 못했지만 따라 웃는 순간" },
  { id: "ACT-045", version: 1, primaryCategory: "SURPRISE_PANIC", prompt: "우연히 들린 대화에서 갑자기 내 이름이 나온 순간" },
  { id: "ACT-047", version: 1, primaryCategory: "HIDDEN_EMOTION", prompt: "좋아하는 사람이 갑자기 바로 옆자리에 앉은 순간" },
  { id: "ACT-049", version: 1, primaryCategory: "ACTION_POSE", prompt: "코앞에 앉은 모기를 놓치지 않으려고 노려보는 순간" },
  { id: "ACT-050", version: 1, primaryCategory: "EMOTION_REVEAL", prompt: "아무것도 하지 않았는데 모두가 나를 범인으로 지목한 순간" },
  { id: "ACT-052", version: 1, primaryCategory: "SURPRISE_PANIC", prompt: "무서운 이야기를 비웃다가 바로 뒤에서 소리가 난 순간" },
  { id: "ACT-053", version: 1, primaryCategory: "SOCIAL_AWKWARD", prompt: "모르는 사람을 아는 척했는데 상대가 내 이름을 물은 순간" },
  { id: "ACT-055", version: 1, primaryCategory: "ACTION_POSE", prompt: "승부에서 졌는데 상대가 너무 신나서 쿨한 척 엄지척하는 순간" },
  { id: "ACT-056", version: 1, primaryCategory: "HIDDEN_EMOTION", prompt: "상대의 뻔한 거짓말을 이미 알고 모르는 척 듣는 순간" },
  { id: "ACT-057", version: 1, primaryCategory: "HIDDEN_EMOTION", prompt: "축하해야 하지만 내가 원하던 상을 친구가 받은 순간" },
  { id: "ACT-059", version: 1, primaryCategory: "HIDDEN_EMOTION", prompt: "절대 안 울겠다고 버티는데 마지막 인사를 듣는 순간" },
  { id: "ACT-060", version: 1, primaryCategory: "EMOTION_REVEAL", prompt: "기다리던 답장 알림인 줄 알았는데 광고였던 순간" },
  { id: "ACT-061", version: 1, primaryCategory: "SOCIAL_AWKWARD", prompt: "이어폰이 연결된 줄 알고 크게 노래했는데 아니었던 순간" },
  { id: "ACT-062", version: 2, primaryCategory: "HIDDEN_EMOTION", prompt: "내 아이디어를 가로챈 친구 앞에서 화를 참고 웃는 순간" },
  { id: "ACT-063", version: 1, primaryCategory: "SURPRISE_PANIC", prompt: "아무 준비 없이 건배사를 떠맡은 순간" },
  { id: "ACT-064", version: 1, primaryCategory: "SOCIAL_AWKWARD", prompt: "노래방에서 고음 직전에 음이탈을 직감한 순간" },
  { id: "ACT-065", version: 1, primaryCategory: "PHYSICAL_REACTION", prompt: "숨 참기 대결에서 마지막 3초를 버티는 순간" },
  { id: "ACT-066", version: 1, primaryCategory: "EMOTION_REVEAL", prompt: "처음 본 아기가 나를 보고 활짝 웃어 준 순간" },
] as const satisfies readonly {
  readonly id: string;
  readonly version: number;
  readonly prompt: string;
  readonly primaryCategory: PrototypeActCardCategory;
}[];
