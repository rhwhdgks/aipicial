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

const OVERLAPPING_ACT_CARD_IDS = new Set<string>([
  "ACT-008", // spicy/hot-food facial reaction overlap
  "ACT-012", // broad surprise overlap
  "ACT-014", // camera-meta overlap and weak present-moment expression
  "ACT-021", // hidden-positive-emotion overlap
  "ACT-024", // camera-meta/caught overlap
  "ACT-026", // spicy/hot-food facial reaction overlap
  "ACT-032", // bodily-reflex suppression overlap
  "ACT-033", // caught-hiding-something overlap
  "ACT-037", // near-duplicate of ACT-023
  "ACT-038", // public-awkwardness overlap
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
  "ACT-009": {
    version: 3,
    prompt: "닫히는 문을 두 손으로 필사적으로 붙잡은 순간",
  },
  "ACT-015": {
    version: 3,
    prompt: "앞을 보다가 어깨 너머로 급히 뒤를 돌아본 순간",
  },
  "ACT-017": {
    version: 3,
    prompt: "계산 직전 지갑이 없다는 걸 알고 두 손을 들어 보인 순간",
  },
  "ACT-018": {
    version: 3,
    prompt: "가격을 보고 뻗었던 손을 슬쩍 거두는 순간",
  },
  "ACT-019": {
    version: 3,
    prompt: "강풍에 눈을 찡그리고 한 손으로 얼굴을 가린 순간",
  },
  "ACT-023": {
    version: 3,
    prompt: "신나게 어깨춤을 추다 누군가와 눈이 마주친 순간",
  },
  "ACT-028": {
    version: 3,
    prompt: "얼굴 쪽으로 날아온 무언가를 두 손으로 막으려는 순간",
  },
  "ACT-037": {
    version: 3,
    prompt: "신나게 어깨춤을 추다 문 열린 소리에 얼어붙은 순간",
  },
  "ACT-039": {
    version: 2,
    prompt: "넘어진 직후 옷을 털며 아무렇지 않은 표정을 짓는 순간",
  },
  "ACT-040": {
    version: 2,
    prompt: "멀리 있는 친구를 발견해 두 팔을 크게 흔드는 순간",
  },
};

export const SELFIE_ACTING_CARDS = GENERATED_PROTOTYPE_ACT_CARDS
  .filter((card) => !OVERLAPPING_ACT_CARD_IDS.has(card.id))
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
