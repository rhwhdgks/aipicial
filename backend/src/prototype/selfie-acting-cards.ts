import { GENERATED_PROTOTYPE_ACT_CARDS } from "./cards.generated";

export const PROTOTYPE_ACT_CARD_CATEGORIES = [
  "SURPRISE_PANIC",
  "PHYSICAL_REACTION",
  "SOCIAL_AWKWARD",
  "HIDDEN_EMOTION",
  "ACTION_POSE",
  "EMOTION_REVEAL",
] as const;

export type PrototypeActCardCategory = typeof PROTOTYPE_ACT_CARD_CATEGORIES[number];

const EXCLUDED_ACT_CARD_IDS = new Set<string>([
  "ACT-008", // spicy/hot-food facial reaction overlap
  "ACT-009", // requires both hands while one hand holds the selfie camera
  "ACT-012", // broad surprise overlap
  "ACT-014", // camera-meta overlap and weak present-moment expression
  "ACT-017", // requires both hands while one hand holds the selfie camera
  "ACT-021", // hidden-positive-emotion overlap
  "ACT-024", // camera-meta/caught overlap
  "ACT-026", // spicy/hot-food facial reaction overlap
  "ACT-028", // requires both hands while one hand holds the selfie camera
  "ACT-032", // bodily-reflex suppression overlap
  "ACT-033", // caught-hiding-something overlap
  "ACT-037", // near-duplicate of ACT-023
  "ACT-038", // public-awkwardness overlap
  "ACT-040", // requires both arms while one hand holds the selfie camera
  "ACT-004", // replaced by ACT-052
  "ACT-010", // replaced by ACT-053
  "ACT-013", // replaced by ACT-054
  "ACT-015", // replaced by ACT-055
  "ACT-018", // replaced by ACT-056
  "ACT-025", // replaced by ACT-057
  "ACT-031", // replaced by ACT-058
  "ACT-034", // replaced by ACT-059
  "ACT-048", // replaced by ACT-060
  "ACT-051", // replaced by ACT-061
  "ACT-029", // replaced by ACT-063: needs the quiz context to read the frozen pose
  "ACT-046", // replaced by ACT-064: reads as generic annoyance in one frame
  "ACT-054", // replaced by ACT-065: deliberation looks like a neutral face
  "ACT-058", // replaced by ACT-066: unclear who is staring at whom
]);

const ACT_CARD_CATEGORY: Readonly<Record<string, PrototypeActCardCategory>> = {
  "ACT-001": "EMOTION_REVEAL",
  "ACT-002": "SOCIAL_AWKWARD",
  "ACT-003": "PHYSICAL_REACTION",
  "ACT-004": "SURPRISE_PANIC",
  "ACT-005": "PHYSICAL_REACTION",
  "ACT-006": "HIDDEN_EMOTION",
  "ACT-007": "PHYSICAL_REACTION",
  "ACT-009": "ACTION_POSE",
  "ACT-010": "SOCIAL_AWKWARD",
  "ACT-011": "SURPRISE_PANIC",
  "ACT-013": "HIDDEN_EMOTION",
  "ACT-015": "ACTION_POSE",
  "ACT-016": "EMOTION_REVEAL",
  "ACT-017": "SURPRISE_PANIC",
  "ACT-018": "HIDDEN_EMOTION",
  "ACT-019": "ACTION_POSE",
  "ACT-020": "HIDDEN_EMOTION",
  "ACT-022": "SOCIAL_AWKWARD",
  "ACT-023": "SOCIAL_AWKWARD",
  "ACT-025": "EMOTION_REVEAL",
  "ACT-027": "PHYSICAL_REACTION",
  "ACT-028": "ACTION_POSE",
  "ACT-029": "EMOTION_REVEAL",
  "ACT-030": "SOCIAL_AWKWARD",
  "ACT-031": "SURPRISE_PANIC",
  "ACT-034": "EMOTION_REVEAL",
  "ACT-035": "SURPRISE_PANIC",
  "ACT-036": "HIDDEN_EMOTION",
  "ACT-039": "HIDDEN_EMOTION",
  "ACT-040": "ACTION_POSE",
};

/**
 * Private-playtest ACT copy tuned for a single front-camera frame. The frozen
 * PRD remains untouched; IDs stay stable and only rewritten cards advance.
 */
const SELFIE_ACTING_REWRITES: Readonly<Record<
  string,
  { readonly version: number; readonly prompt: string }
>> = {
  "ACT-016": {
    version: 2,
    prompt: "기다리던 음식 냄새를 맡고 참지 못해 입맛을 다시는 순간",
  },
  "ACT-019": {
    version: 3,
    prompt: "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간",
  },
  "ACT-023": {
    version: 3,
    prompt: "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간",
  },
  "ACT-037": {
    version: 3,
    prompt: "신나게 어깨춤을 추다 문 열린 소리에 얼어붙은 순간",
  },
  "ACT-039": {
    version: 2,
    prompt: "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간",
  },
  "ACT-029": {
    version: 3,
    prompt: "승리 세리머니를 하다 아직 한 문제가 남았다는 걸 알고 그대로 얼어붙은 순간",
  },
};

const GENERATED_SELFIE_ACTING_CARDS = GENERATED_PROTOTYPE_ACT_CARDS
  .filter((card) => !EXCLUDED_ACT_CARD_IDS.has(card.id))
  .map((card) => {
    const primaryCategory = ACT_CARD_CATEGORY[card.id];
    if (primaryCategory === undefined) {
      throw new Error(`PROTOTYPE_ACT_CATEGORY_MISSING:${card.id}`);
    }
    const rewrite = SELFIE_ACTING_REWRITES[card.id];
    return {
      ...card,
      ...rewrite,
      primaryCategory,
    };
  });

const SELFIE_ACTING_ADDITIONS = [
  {
    id: "ACT-041",
    version: 1,
    prompt: "한 사람에게 보낼 말을 단체 채팅방에 올린 걸 확인한 순간",
    primaryCategory: "SURPRISE_PANIC",
  },
  {
    id: "ACT-042",
    version: 2,
    prompt: "취향과 정반대인 선물을 받고, 준 사람 앞에서 억지로 활짝 웃는 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-043",
    version: 1,
    prompt: "발가락을 세게 찧었지만 소리를 내면 안 돼서 참는 순간",
    primaryCategory: "PHYSICAL_REACTION",
  },
  {
    id: "ACT-044",
    version: 1,
    prompt: "모두가 웃는 농담을 혼자 이해하지 못했지만 따라 웃는 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-045",
    version: 1,
    prompt: "우연히 들린 대화에서 갑자기 내 이름이 나온 순간",
    primaryCategory: "SURPRISE_PANIC",
  },
  {
    id: "ACT-046",
    version: 1,
    prompt: "비밀번호를 마지막 기회까지 틀린 순간",
    primaryCategory: "EMOTION_REVEAL",
  },
  {
    id: "ACT-047",
    version: 1,
    prompt: "좋아하는 사람이 갑자기 바로 옆자리에 앉은 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-048",
    version: 1,
    prompt: "준비한 발표 파일이 첫 화면부터 완전히 다른 파일임을 알아챈 순간",
    primaryCategory: "SURPRISE_PANIC",
  },
  {
    id: "ACT-049",
    version: 1,
    prompt: "코앞에 앉은 모기를 놓치지 않으려고 노려보는 순간",
    primaryCategory: "ACTION_POSE",
  },
  {
    id: "ACT-050",
    version: 1,
    prompt: "아무것도 하지 않았는데 모두가 나를 범인으로 지목한 순간",
    primaryCategory: "EMOTION_REVEAL",
  },
  {
    id: "ACT-051",
    version: 1,
    prompt: "결정적인 말을 하다가 목소리가 갈라진 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-052",
    version: 1,
    prompt: "무서운 이야기를 비웃다가 바로 뒤에서 소리가 난 순간",
    primaryCategory: "SURPRISE_PANIC",
  },
  {
    id: "ACT-053",
    version: 1,
    prompt: "모르는 사람을 아는 척했는데 상대가 내 이름을 물은 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-054",
    version: 1,
    prompt: "내 실수 때문에 다른 사람이 혼나고 있어 말할지 고민하는 순간",
    primaryCategory: "EMOTION_REVEAL",
  },
  {
    id: "ACT-055",
    version: 1,
    prompt: "승부에서 졌는데 상대가 너무 신나서 쿨한 척 엄지척하는 순간",
    primaryCategory: "ACTION_POSE",
  },
  {
    id: "ACT-056",
    version: 1,
    prompt: "상대의 뻔한 거짓말을 이미 알고 모르는 척 듣는 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-057",
    version: 1,
    prompt: "축하해야 하지만 내가 원하던 상을 친구가 받은 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-058",
    version: 1,
    prompt: "나를 험담하던 사람이 내가 옆에 있음을 알아챈 뒤 아무 말 없이 빤히 보는 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-059",
    version: 1,
    prompt: "절대 안 울겠다고 버티는데 마지막 인사를 듣는 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-060",
    version: 1,
    prompt: "기다리던 답장 알림인 줄 알았는데 광고였던 순간",
    primaryCategory: "EMOTION_REVEAL",
  },
  {
    id: "ACT-061",
    version: 1,
    prompt: "이어폰이 연결된 줄 알고 크게 노래했는데 아니었던 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-062",
    version: 1,
    prompt: "친구가 내 아이디어를 자기 것처럼 자랑하는데 화난 티를 못 내고 웃는 순간",
    primaryCategory: "HIDDEN_EMOTION",
  },
  {
    id: "ACT-063",
    version: 1,
    prompt: "아무 준비 없이 건배사를 떠맡은 순간",
    primaryCategory: "SURPRISE_PANIC",
  },
  {
    id: "ACT-064",
    version: 1,
    prompt: "노래방에서 고음 직전에 음이탈을 직감한 순간",
    primaryCategory: "SOCIAL_AWKWARD",
  },
  {
    id: "ACT-065",
    version: 1,
    prompt: "숨 참기 대결에서 마지막 3초를 버티는 순간",
    primaryCategory: "PHYSICAL_REACTION",
  },
  {
    id: "ACT-066",
    version: 1,
    prompt: "처음 본 아기가 나를 보고 활짝 웃어 준 순간",
    primaryCategory: "EMOTION_REVEAL",
  },
] as const satisfies readonly {
  readonly id: string;
  readonly version: number;
  readonly prompt: string;
  readonly primaryCategory: PrototypeActCardCategory;
}[];

export const SELFIE_ACTING_CARDS = [
  ...GENERATED_SELFIE_ACTING_CARDS,
  ...SELFIE_ACTING_ADDITIONS.filter((card) => !EXCLUDED_ACT_CARD_IDS.has(card.id)),
] as const;
