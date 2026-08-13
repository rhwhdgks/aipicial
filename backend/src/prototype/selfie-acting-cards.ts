import { GENERATED_PROTOTYPE_ACT_CARDS } from "./cards.generated";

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

export const SELFIE_ACTING_CARDS = GENERATED_PROTOTYPE_ACT_CARDS.map((card) => {
  const rewrite = SELFIE_ACTING_REWRITES[card.id];
  return rewrite === undefined ? card : { ...card, ...rewrite };
});
