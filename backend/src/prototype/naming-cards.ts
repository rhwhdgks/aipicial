import type { PrototypeCard } from "./cards";
import { PUBLIC_KOREAN_SURNAMES_2015 } from "./korean-surnames";

export interface PrototypeNamingCard extends PrototypeCard {
  readonly surname?: string;
  readonly imageUrl?: string;
  /** Curated literal description of the common image, never a suggested joke. */
  readonly sceneDescription?: string;
}

// Preserve the initial IDs so an in-flight NAM01..NAM20 keeps its surname.
const legacySurnames = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "고", "방"] as const;
const legacySurnameSet = new Set<string>(legacySurnames);
const surnames = [...legacySurnames, ...PUBLIC_KOREAN_SURNAMES_2015.filter((surname) => !legacySurnameSet.has(surname))];

export const PROTOTYPE_NAM_CARDS: readonly PrototypeNamingCard[] = surnames.map((surname, index) => ({
  id: `NAM${String(index + 1).padStart(2, "0")}`,
  version: 1,
  surname,
  prompt: `성은 ‘${surname}’. 붙여 읽으면 빵 터질 이름을 지어주세요. 성까지 포함한 전체 이름을 써 주세요!`,
}));

export const PROTOTYPE_PIC_CARDS: readonly PrototypeNamingCard[] = [
  {
    id: "PIC01", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC01.png",
    sceneDescription: "남극 빙산이 보이는 사무실. 넥타이를 맨 펭귄 한 마리가 회의 테이블 앞에 서 있고, 세 펭귄이 심각한 표정으로 앉아 있다. 테이블 가운데 흰 접시에는 작은 생선 한 마리만 놓여 있다. 노트와 커피잔이 보인다.",
  },
  {
    id: "PIC02", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC02.png",
    sceneDescription: "왕관과 붉은 망토를 걸친 개구리가 평범한 부엌 식탁에서 턱을 괴고 지친 표정을 짓고 있다. 앞에는 빈 그릇과 숟가락이 있고 꽃병의 꽃은 시들어 있다. 냉장고 옆에는 아무도 앉지 않은 화려한 금빛 왕좌가 있다.",
  },
  {
    id: "PIC03", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC03.png",
    sceneDescription: "큰 사무실 유리 자동문 앞에 작은 주황 고양이가 경비 모자와 넥타이를 하고 진지하게 앉아 있다. 문밖의 키 큰 기린은 작은 서류 가방을 들고 목을 숙여 고양이를 내려다보고 있다. 두 동물이 서로를 바라보며 멈춰 있다.",
  },
];
