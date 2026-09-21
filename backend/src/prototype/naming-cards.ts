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

// Almost no Korean word starts with these, so every player stalls. Filtered
// after numbering so the remaining IDs keep their surnames.
export const PROTOTYPE_NAM_EXCLUDED_SURNAMES: ReadonlySet<string> = new Set([
  "궉", "망절", "무본", "황목", "등정", "뢰", "려", "란", "랑",
]);

export const PROTOTYPE_NAM_CARDS: readonly PrototypeNamingCard[] = surnames.map((surname, index) => ({
  id: `NAM${String(index + 1).padStart(2, "0")}`,
  version: 1,
  surname,
  prompt: `성은 ‘${surname}’. 붙여 읽으면 빵 터질 이름을 지어주세요. 성까지 포함한 전체 이름을 써 주세요!`,
})).filter((card) => !PROTOTYPE_NAM_EXCLUDED_SURNAMES.has(card.surname));

export const PROTOTYPE_PIC_CANDIDATES: readonly PrototypeNamingCard[] = [
  {
    id: "PIC01", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC01.webp",
    sceneDescription: "남극 빙산이 보이는 사무실. 넥타이를 맨 펭귄 한 마리가 회의 테이블 앞에 서 있고, 세 펭귄이 심각한 표정으로 앉아 있다. 테이블 가운데 흰 접시에는 작은 생선 한 마리만 놓여 있다. 노트와 커피잔이 보인다.",
  },
  {
    id: "PIC02", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC02.webp",
    sceneDescription: "왕관과 붉은 망토를 걸친 개구리가 평범한 부엌 식탁에서 턱을 괴고 지친 표정을 짓고 있다. 앞에는 빈 그릇과 숟가락이 있고 꽃병의 꽃은 시들어 있다. 냉장고 옆에는 아무도 앉지 않은 화려한 금빛 왕좌가 있다.",
  },
  {
    id: "PIC03", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC03.webp",
    sceneDescription: "큰 사무실 유리 자동문 앞에 작은 주황 고양이가 경비 모자와 넥타이를 하고 진지하게 앉아 있다. 문밖의 키 큰 기린은 작은 서류 가방을 들고 목을 숙여 고양이를 내려다보고 있다. 두 동물이 서로를 바라보며 멈춰 있다.",
  },
  { id: "PIC04", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC04.webp", sceneDescription: "비 오는 거리의 빨래방. 우주복을 입은 우주인이 앉아서 세탁기 안의 다른 우주 헬멧을 바라본다. 옆에 빨래 바구니와 슬리퍼가 있다." },
  { id: "PIC05", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC05.webp", sceneDescription: "헬스장에서 운동복 차림의 건장한 성인이 작은 분홍색 바벨을 들려고 심각하게 준비한다. 뒤의 두 성인이 걱정스러운 표정으로 지켜본다." },
  { id: "PIC06", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC06.webp", sceneDescription: "교실의 작은 책상에 앉은 커다란 곰이 앞발을 들고 있다. 토끼 선생님이 빈 칠판 앞에서 분필을 들고 있으며 책상 아래에는 꿀병이 있다." },
  { id: "PIC07", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC07.webp", sceneDescription: "비 오는 거리에서 정장 차림의 두 성인이 작은 선인장 화분 위로 우산을 받치고 웅크려 있다. 두 사람의 옷에는 빗물이 묻어 있으며 벽 옆에 접힌 우산이 있다." },
  { id: "PIC08", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC08.webp", sceneDescription: "흰 요리사 모자를 쓴 주황색 문어가 주방에서 돋보기와 여러 팔로 컵라면 하나를 살핀다. 옆에는 빈 접시와 주방 타이머가 있다." },
  { id: "PIC09", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC09.webp", sceneDescription: "잠옷 차림의 성인 남성이 도로 위 침대에 앉아 운전대를 잡고 있다. 빨간 신호등 앞에서 옆의 자전거 운전자가 놀란 표정으로 바라본다." },
  { id: "PIC10", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC10.webp", sceneDescription: "회의실에서 정장 차림 발표자가 빈 스크린을 가리키고, 의자에 비둘기 세 마리가 앉아 있다. 테이블에 노트북, 컵, 노트와 빵 부스러기가 있다." },
  { id: "PIC11", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC11.webp", sceneDescription: "결혼식장에서 신랑과 신부가 꽃으로 장식된 거대한 전기밥솥에 손을 올린 채 서 있다. 신부는 꽃다발을 들고 있다." },
  { id: "PIC12", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC12.webp", sceneDescription: "갑옷과 투구를 쓴 기사가 마트 계산대에서 대파를 들고 있으며 계산원이 바라본다. 허리에 칼집이 보인다." },
  { id: "PIC13", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC13.webp", sceneDescription: "넥타이를 맨 작은 개가 큰 가죽 사무용 의자에 앉아 있고, 서류를 든 정장 차림 두 사람이 책상 앞에 서 있다." },
  { id: "PIC14", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC14.webp", sceneDescription: "땀 흘리는 달리기 선수가 육상 트랙의 빨간 결승선을 향한다. 양쪽 달팽이 두 마리가 결승선을 받치고 있다." },
  { id: "PIC15", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC15.webp", sceneDescription: "호수 위 작은 배에서 낚시복 차림 사람이 낚싯대를 들고 있다. 낚싯바늘에는 물고기 대신 줄무늬 넥타이가 걸려 있고, 배에는 보온병과 상자가 있다." },
  { id: "PIC16", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC16.webp", sceneDescription: "미술관에서 경비원이 턱을 괴고 안쪽이 텅 빈 금빛 액자를 바라본다. 옆 바닥에는 흰 오리 한 마리가 서 있다." },
  { id: "PIC17", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC17.webp", sceneDescription: "장 본 사람들이 탄 엘리베이터 중앙에서 발레복 입은 사람이 한 다리를 옆으로 뻗고 발끝으로 서 있다. 주변 사람들은 식료품 봉투와 가방을 들고 있다." },
  { id: "PIC18", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC18.webp", sceneDescription: "아파트 발코니에서 큰 공룡이 작은 물뿌리개로 화분의 흰 꽃에 물을 준다. 실내 문틈에서 컵을 든 사람이 바라보고, 밖에는 해 질 녘 아파트들이 보인다." },
  { id: "PIC19", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC19.webp", sceneDescription: "달 표면에서 우주복 차림 두 사람이 나무 의자를 조립한다. 바닥에 그림 설명서, 나무 부품, 나사와 상자가 있고 하늘에 지구가 보인다." },
  { id: "PIC20", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC20.webp", sceneDescription: "고급 식당에서 요리사가 완두콩 한 알만 놓인 거대한 은쟁반을 내밀고, 손님이 놀란 표정을 짓는다. 식탁에 촛불과 식기가 놓여 있다." },
  { id: "PIC21", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC21.webp", sceneDescription: "사무실 책상과 의자가 물 찬 파란 유아용 풀 안에 있고, 직원이 바지를 걷고 발을 담근 채 컴퓨터로 일한다. 동료들이 쳐다본다. 풀 밖에 구두가 놓여 있다." },
  { id: "PIC22", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC22.webp", sceneDescription: "야외 카페에서 지친 표정의 로봇이 턱을 괴고 컵 속 금속 너트들을 숟가락으로 젓는다. 의자에는 충전선이 걸린 가방이 있고 맞은편 의자는 비어 있다." },
  { id: "PIC23", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC23.webp", sceneDescription: "공연장 무대에서 연미복 차림 지휘자가 지휘봉을 들고 드럼 세탁기 세 대를 향해 서 있다. 세탁기 안에 빨래가 돌아가고 각 세탁기 위에는 악보대가 있다." },
  { id: "PIC24", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC24.webp", sceneDescription: "버스에서 지친 표정의 정장 차림 사람이 화분을 안고 앉아 있고, 큰 잎이 무성한 식물이 옆 좌석까지 차지한다. 잎 앞을 안전벨트 같은 검은 띠가 가로지른다." },
  { id: "PIC25", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC25.webp", sceneDescription: "관객이 보는 무대에서 마술사가 모자 위로 튀어나온 프린터를 보고 놀란 표정을 짓는다. 프린터에서는 종이가 나오고 주변에도 종이가 흩날린다." },
  { id: "PIC26", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC26.webp", sceneDescription: "공원에서 기린이 작은 덤불 뒤에 앉아 있지만 긴 목과 머리가 훤히 드러나 있다. 앞에는 작은 토끼가 기린을 올려다본다." },
  { id: "PIC27", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC27.webp", sceneDescription: "공사장에서 안전모와 조끼를 입은 작업자가 큰 흙더미 앞에 쪼그려 앉아 작은 숟가락으로 흙을 뜬다. 옆에 양동이가 있고 뒤에는 굴착기가 서 있다." },
  { id: "PIC28", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC28.webp", sceneDescription: "부엌에서 앞치마를 두른 북극곰이 식탁 위 접시에 놓인 얼음 한 덩이를 바라본다. 작은 선풍기가 얼음 쪽으로 바람을 보내고, 창밖에 눈 덮인 산이 보인다." },
  { id: "PIC29", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC29.webp", sceneDescription: "테니스장에서 운동복을 입은 선수가 라켓을 양손으로 잡고 타격 자세를 취한다. 앞쪽 공중에는 공 대신 거대한 비눗방울이 떠 있다." },
  { id: "PIC30", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC30.webp", sceneDescription: "도서관 책장 사이에서 양이 의자에 앉아 긴 붉은 목도리를 뜨개질하고 있다. 옆에는 흰 털이 든 바구니가 있고, 책을 든 사람이 바라본다." },
  { id: "PIC31", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC31.webp", sceneDescription: "식당에서 셔츠와 넥타이를 맨 사람이 돋보기로 햄버거 빵 위의 참깨를 자세히 들여다본다. 옆에는 감자튀김과 음료가 있다." },
  { id: "PIC32", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC32.webp", sceneDescription: "아파트 현관 앞에 배달 가방을 멘 거북이가 서 있고, 실내에 있는 사람이 달력을 들어 보이며 거북이를 바라본다." },
  { id: "PIC33", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC33.webp", sceneDescription: "그랜드피아노 건반 위에 고양이가 길게 누워 잠들어 있고, 정장 차림 피아니스트가 턱을 괸 채 고양이를 바라본다." },
  { id: "PIC34", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC34.webp", sceneDescription: "배낭과 등산복을 갖춘 세 사람이 공원 어린이용 미끄럼틀 꼭대기에 나란히 서 있다. 등산 스틱을 들고 먼 곳을 바라본다." },
  { id: "PIC35", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC35.webp", sceneDescription: "욕실에서 목욕가운을 입은 사람이 칫솔로 커다란 악어의 이를 닦아 준다. 악어는 욕실 매트 위에 앉아 입을 크게 벌리고 있다." },
  { id: "PIC36", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC36.webp", sceneDescription: "부엌에서 라쿤이 오븐 장갑을 끼고 열린 오븐 앞에서 금빛 트로피를 들고 있다. 문간에서는 컵을 든 사람이 바라본다." },
  { id: "PIC37", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC37.webp", sceneDescription: "방화복과 헬멧을 갖춘 소방관이 작은 물뿌리개로 생일 케이크의 촛불에 물을 붓는다. 식탁 맞은편 사람은 턱을 괴고 바라본다." },
  { id: "PIC38", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC38.webp", sceneDescription: "버스 정류장에서 접이식 의자에 앉은 사람이 길바닥 물웅덩이에 낚싯줄을 드리우고 있다. 주변의 출근길 사람들이 물 위의 찌를 내려다보고 있으며 뒤에는 버스가 있다." },
  { id: "PIC39", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC39.webp", sceneDescription: "왕관과 붉은 망토를 두른 왕이 왕좌 옆 탁자에서 흰 티셔츠를 들고 빨래를 개고 있다. 탁자에는 접은 옷이 쌓여 있고 아래에는 빨래 바구니가 있다." },
  { id: "PIC40", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC40.webp", sceneDescription: "공항 보안검색대에서 제복을 입은 직원이 검색 트레이 위의 거대한 바나나를 휴대용 탐지기로 검사한다. 뒤에는 승객들과 비행기가 보인다." },
  { id: "PIC41", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC41.webp", sceneDescription: "늦은 밤 대학 공부방에서 한 성인이 노트북을 켜고 혼자 앉아 있다. 맞은편 세 의자에는 접어 세운 재킷이 사람처럼 놓여 있고 각 재킷 앞에 종이컵이 하나씩 있다." },
  { id: "PIC42", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC42.webp", sceneDescription: "밤의 작은 편의점에서 성인 직원이 삼각김밥 하나를 쟁반에 올려 두 손으로 공손히 내밀고, 정장을 입은 성인 손님이 엄숙하게 받아 들고 있다. 주변 진열대는 거의 비어 있다." },
  { id: "PIC43", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC43.webp", sceneDescription: "좁은 원룸에서 접이식 빨래건조대 위에 밥과 반찬이 차려져 있고, 성인이 그 앞에 정식으로 무릎을 꿇고 있다. 창가에는 빨래가 걸려 있다." },
  { id: "PIC44", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC44.webp", sceneDescription: "시골 펜션 거실에서 성인 대학생 다섯 명이 색 칸과 말이 놓인 보드게임을 가운데 두고 모여 있다. 한 사람은 쿠션 위에서 진지하게 레크리에이션 동작을 하고, 주변에 종이컵과 병, 침낭, 배낭과 슬리퍼가 흩어져 있다." },
  { id: "PIC45", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC45.webp", sceneDescription: "붐비는 지하철 안에서 서 있는 성인들이 손잡이를 잡고 무표정하게 서 있다. 한 성인은 천장 봉에 다리를 걸고 거꾸로 매달린 채 배낭을 들고 있다." },
  { id: "PIC46", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC46.webp", sceneDescription: "헬스장에 빈 러닝머신 여섯 대가 나란히 작동하고 있고, 한 성인이 그 옆 바닥에서 작은 아령 하나를 들고 차분하게 스트레칭하고 있다." },
  { id: "PIC47", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC47.webp", sceneDescription: "조용한 도서관 열람실에서 책 더미 사이에 앉은 성인이 펼친 큰 베개를 책처럼 들고 형광펜을 쥐고 있다." },
  { id: "PIC48", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC48.webp", sceneDescription: "작은 노래방에서 성인 두 명이 리모컨과 탬버린을 마이크처럼 들고 서로 마주 보며 진지하게 노래하고 있다. 빈 화면과 소파 위의 사용하지 않은 마이크 두 개가 보인다." },
  { id: "PIC49", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC49.webp", sceneDescription: "저녁 횡단보도에서 헬멧을 쓴 성인 배달원이 오토바이 대신 장바구니 카트에 보온 배달가방을 싣고 손잡이를 잡은 채 기다리고 있다. 주변 보행자들은 무심하게 지나간다." },
  { id: "PIC50", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC50.webp", sceneDescription: "카페에서 앞치마를 입은 성인 바리스타가 발판 위에 올라 작은 주전자로 사람 키만 한 텀블러에 음료를 붓고 있다. 카운터에는 보통 크기의 컵들이 그대로 놓여 있다." },
  { id: "PIC51", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC51.webp", sceneDescription: "화강암 바위와 숲이 있는 서울의 도시 산길에서 성인 등산객이 맨발로 바위를 오르고 있다. 배낭에는 등산화가 매달려 있고 손에는 접은 등산 스틱이 있으며 멀리 도시 전경이 보인다." },
  { id: "PIC52", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC52.webp", sceneDescription: "영업을 마친 가게의 닫힌 셔터 앞 인도에 성인이 대자로 누워 잠들어 있고, 앞치마를 입은 가게 주인이 빗자루로 깨우려 한다. 문 옆에는 쌓인 의자와 종이컵, 빈 병이 놓여 있다." },
];

// Editorial screening, not an AI score or a claim of measured player preference.
export const PROTOTYPE_PIC_EXCLUSIONS: Readonly<Record<string, string>> = {
  PIC01: "사무실 회의 장면이라 20대 초중반의 일상 배경과 거리가 있음",
  PIC03: "회사 출입과 서류가방이 중심인 사무실 장면",
  PIC10: "회의실 발표 장면이라 회사·발표 소재가 겹침",
  PIC13: "상사와 결재를 연상시키는 회사 장면",
  PIC15: "넥타이라는 회사 소재가 제목 방향을 강하게 선점함",
  PIC21: "사무실 책상이 중심인 회사 배경",
  PIC11: "결혼식과 전기밥솥이라는 농담이 그림 안에서 이미 완결됨",
  PIC25: "마술 모자에서 프린터가 나오는 장면이 제목 방향을 선점함",
  PIC33: "피아노 위에 누운 고양이라는 단순 묘사로 답이 수렴하기 쉬움",
  PIC40: "공항에서 바나나를 검사하는 상황이 의심 농담으로 좁혀짐",
  PIC05: "작은 바벨이라는 농담이 이미 완결되어 답변이 수렴하기 쉬움",
  PIC14: "달팽이와 달리기의 속도 대비가 단일 농담을 강하게 유도",
  PIC20: "비싼 식당의 적은 양이라는 익숙한 농담에 수렴",
  PIC24: "식물과 화분 연결이 불분명하여 시각 단서가 혼란스러움",
  PIC26: "숨지 못한 기린이라는 상황 설명이 곧 답이 되기 쉬움",
  PIC30: "양털 뜨개질이라는 소재가 농담을 선점하고 실 연결도 모호함",
  PIC32: "느린 거북이 배달이라는 예상 답을 달력까지 강조",
  PIC36: "트로피와 오븐의 관계를 짧은 시간에 설명해야 해 진입이 어려움",
};

export const PROTOTYPE_PIC_CARDS: readonly PrototypeNamingCard[] =
  PROTOTYPE_PIC_CANDIDATES.filter((card) => !Object.hasOwn(PROTOTYPE_PIC_EXCLUSIONS, card.id));
