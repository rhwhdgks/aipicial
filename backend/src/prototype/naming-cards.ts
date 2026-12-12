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
    sceneDescription: "왕관과 붉은 망토를 걸친 개구리가 부엌의 나무 의자에 앉아 두 손으로 턱을 괸 채 눈을 반쯤 감고 있다. 식탁에는 빈 그릇과 숟가락, 줄무늬 행주와 시든 꽃이 있다. 냉장고에는 고양이 사진이 붙어 있고 그 옆에는 사자 머리 장식이 달린 금빛 왕좌가 비어 있다.",
  },
  {
    id: "PIC03", version: 1,
    prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.",
    imageUrl: "/dev/assets/naming/PIC03.webp",
    sceneDescription: "큰 사무실 유리 자동문 앞에 작은 주황 고양이가 경비 모자와 넥타이를 하고 진지하게 앉아 있다. 문밖의 키 큰 기린은 작은 서류 가방을 들고 목을 숙여 고양이를 내려다보고 있다. 두 동물이 서로를 바라보며 멈춰 있다.",
  },
  { id: "PIC04", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC04.webp", sceneDescription: "비가 내리는 저녁, 빨래방 벤치에 흰 우주복을 입고 헬멧을 쓴 우주인이 두 손을 모으고 고개를 숙여 앉아 있다. 맞은편 드럼 세탁기 안에는 거품 사이로 똑같은 헬멧이 하나 더 보인다. 우주인은 부츠를 신고 있고 바닥에는 검은 슬리퍼 한 켤레와 빨래 바구니가 있다." },
  { id: "PIC05", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC05.webp", sceneDescription: "헬스장에서 운동복 차림의 건장한 성인이 작은 분홍색 바벨을 들려고 심각하게 준비한다. 뒤의 두 성인이 걱정스러운 표정으로 지켜본다." },
  { id: "PIC06", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC06.webp", sceneDescription: "창가의 작은 책상에 앉은 커다란 갈색 곰이 앞발을 번쩍 들고 있다. 책상 위에는 펼친 공책이, 발 옆에는 뚜껑을 덮은 꿀병이 있다. 토끼 선생님은 책과 분필을 들고 빈 칠판 앞에 서 있다. 뒤쪽 책장 위에는 지구본이 있다." },
  { id: "PIC07", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC07.webp", sceneDescription: "폭우가 내리는 거리에서 흠뻑 젖은 정장 차림의 두 사람이 작은 선인장 화분을 사이에 두고 쪼그려 앉아 있다. 남자는 활짝 편 검은 우산을 화분 위로 받치고 여자는 무릎 위에 양손을 모은 채 화분을 내려다본다. 옆 벽에는 서류 가방과 접힌 우산이 있다." },
  { id: "PIC08", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC08.webp", sceneDescription: "흰 요리사 모자를 쓴 주황색 문어가 눈살을 찌푸리고 뚜껑이 반쯤 열린 빨간 컵라면을 돋보기로 들여다본다. 다른 팔에는 메모판과 작은 집게를 들고 있다. 주방 조리대에는 빨간 다이얼이 달린 타이머와 여러 모양의 빈 접시, 잎 한 줄기만 놓인 작은 접시가 있다." },
  { id: "PIC09", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC09.webp", sceneDescription: "빨간 신호등 앞 정지선에 바퀴가 달린 나무 침대가 서 있다. 헝클어진 머리에 줄무늬 잠옷을 입은 남자가 체크무늬 이불을 덮고 운전대를 잡은 채 졸린 눈으로 옆을 본다. 옆에서 자전거에 탄 사람이 입을 벌리고 쳐다본다. 뒤쪽에 자동차들과 산 위의 탑이 보인다." },
  { id: "PIC10", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC10.webp", sceneDescription: "회의실에서 정장 차림 발표자가 빈 스크린을 가리키고, 의자에 비둘기 세 마리가 앉아 있다. 테이블에 노트북, 컵, 노트와 빵 부스러기가 있다." },
  { id: "PIC11", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC11.webp", sceneDescription: "결혼식장에서 신랑과 신부가 꽃으로 장식된 거대한 전기밥솥에 손을 올린 채 서 있다. 신부는 꽃다발을 들고 있다." },
  { id: "PIC12", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC12.webp", sceneDescription: "붉은 깃털 투구와 망토, 금속 갑옷을 갖춘 기사가 마트 계산대 앞에서 대파 한 줄기를 세워 들고 있다. 허리에는 칼이 있고 계산대 벨트는 비어 있다. 녹색 앞치마를 두른 계산원은 눈을 반쯤 뜨고 기사를 바라본다. 뒤에는 과일 매대와 다른 손님들이 보인다." },
  { id: "PIC13", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC13.webp", sceneDescription: "넥타이를 맨 작은 개가 큰 가죽 사무용 의자에 앉아 있고, 서류를 든 정장 차림 두 사람이 책상 앞에 서 있다." },
  { id: "PIC14", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC14.webp", sceneDescription: "땀 흘리는 달리기 선수가 육상 트랙의 빨간 결승선을 향한다. 양쪽 달팽이 두 마리가 결승선을 받치고 있다." },
  { id: "PIC15", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC15.webp", sceneDescription: "호수 위 작은 배에서 낚시복 차림 사람이 낚싯대를 들고 있다. 낚싯바늘에는 물고기 대신 줄무늬 넥타이가 걸려 있고, 배에는 보온병과 상자가 있다." },
  { id: "PIC16", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC16.webp", sceneDescription: "미술관 벽의 화려한 금빛 액자 안이 텅 비어 있고 조명이 그 위를 비춘다. 무전기를 찬 경비원은 한쪽 팔을 접고 다른 손으로 턱을 괸 채 서 있다. 액자 앞에는 관람용 줄이 쳐져 있고 줄 오른쪽의 흰 오리 한 마리가 고개를 들고 있다. 뒤쪽에 조각상과 다른 그림이 보인다." },
  { id: "PIC17", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC17.webp", sceneDescription: "닫힌 엘리베이터 한가운데 분홍색 발레복을 입은 사람이 한쪽 발끝으로 서서 다른 다리를 옆으로 쭉 뻗고 한 팔을 높이 들고 있다. 양쪽에 세 명씩 여섯 명이 코트 차림으로 빵과 채소가 든 장바구니를 안고 곁눈질한다. 뻗은 발끝은 한 사람의 몸 바로 앞에 있다." },
  { id: "PIC18", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC18.webp", sceneDescription: "해 질 녘 아파트 발코니에 커다란 공룡이 고개를 숙인 채 짧은 앞발로 작은 하늘색 물뿌리개를 들고 있다. 화분에 핀 흰 꽃 한 송이 위로 물방울이 떨어진다. 공룡 꼬리는 거실까지 뻗어 있고 안쪽에서 머그잔을 든 사람이 커튼 옆으로 고개를 내밀고 있다." },
  { id: "PIC19", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC19.webp", sceneDescription: "달 표면에서 우주복 차림 두 사람이 무릎을 꿇고 나무 의자를 조립한다. 한 사람은 네 다리가 달린 의자 위에서 드라이버를 돌리고, 다른 사람은 구멍이 뚫린 나무 부품을 들여다본다. 바닥에 그림 설명서, 남은 나무판과 나사, 빈 상자 두 개가 있고 하늘에 지구가 보인다." },
  { id: "PIC20", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC20.webp", sceneDescription: "고급 식당에서 요리사가 완두콩 한 알만 놓인 거대한 은쟁반을 내밀고, 손님이 놀란 표정을 짓는다. 식탁에 촛불과 식기가 놓여 있다." },
  { id: "PIC21", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC21.webp", sceneDescription: "사무실 책상과 의자가 물 찬 파란 유아용 풀 안에 있고, 직원이 바지를 걷고 발을 담근 채 컴퓨터로 일한다. 동료들이 쳐다본다. 풀 밖에 구두가 놓여 있다." },
  { id: "PIC22", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC22.webp", sceneDescription: "강변 야외 카페에서 머리에 안테나가 달린 로봇이 눈을 내리깔고 한 손으로 턱을 괸 채 컵 가득 담긴 금속 너트를 숟가락으로 젓는다. 의자에 걸린 가방 밖으로 충전선 양 끝이 늘어져 있다. 둥근 탁자에는 흰 꽃이 든 작은 병이 있고 맞은편 의자는 비어 있다." },
  { id: "PIC23", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC23.webp", sceneDescription: "붉은 커튼이 드리운 공연장에서 연미복 차림 지휘자가 악보 앞에 서서 지휘봉과 왼손을 높이 들고 있다. 맞은편에는 흰색 드럼 세탁기 세 대가 나란히 있고 각 세탁기 위에도 악보대가 있다. 세 대 모두 빨래가 돌아가고, 가운데 세탁기에만 빨간색과 파란색 옷이 눈에 띈다." },
  { id: "PIC24", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC24.webp", sceneDescription: "버스에서 지친 표정의 정장 차림 사람이 화분을 안고 앉아 있고, 큰 잎이 무성한 식물이 옆 좌석까지 차지한다. 잎 앞을 안전벨트 같은 검은 띠가 가로지른다." },
  { id: "PIC25", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC25.webp", sceneDescription: "관객이 보는 무대에서 마술사가 모자 위로 튀어나온 프린터를 보고 놀란 표정을 짓는다. 프린터에서는 종이가 나오고 주변에도 종이가 흩날린다." },
  { id: "PIC26", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC26.webp", sceneDescription: "공원에서 기린이 작은 덤불 뒤에 앉아 있지만 긴 목과 머리가 훤히 드러나 있다. 앞에는 작은 토끼가 기린을 올려다본다." },
  { id: "PIC27", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC27.webp", sceneDescription: "흰 안전모와 반사 조끼를 입은 작업자가 큰 흙더미 앞에서 한쪽 무릎을 꿇고 눈을 반쯤 뜬 채 작은 숟가락으로 흙을 한 술 뜬다. 무릎 옆에는 금속 양동이가 있다. 뒤에는 노란 굴착기가 삽을 바닥에 내린 채 멈춰 있고 콘크리트 관이 쌓여 있다." },
  { id: "PIC28", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC28.webp", sceneDescription: "부엌에서 줄무늬 앞치마를 두른 북극곰이 두 앞발을 허리에 얹고 식탁 위를 내려다본다. 접시 위에는 각얼음 하나가 있고 그 밑에 물이 고여 있다. 작은 초록색 선풍기가 얼음 바로 옆에서 바람을 보낸다. 뒤쪽에 냉장고가 있고 창밖에는 눈 덮인 산이 보인다." },
  { id: "PIC29", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC29.webp", sceneDescription: "야외 테니스장 네트 건너편에서 흰 머리띠와 손목 보호대를 한 선수가 다리를 넓게 벌리고 라켓을 양손으로 잡고 있다. 선수는 눈썹을 찌푸리고 옆을 노려본다. 그 시선 끝에 라켓보다 훨씬 크고 무지갯빛이 도는 투명한 비눗방울 하나가 떠 있다." },
  { id: "PIC30", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC30.webp", sceneDescription: "도서관 책장 사이에서 양이 의자에 앉아 긴 붉은 목도리를 뜨개질하고 있다. 옆에는 흰 털이 든 바구니가 있고, 책을 든 사람이 바라본다." },
  { id: "PIC31", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC31.webp", sceneDescription: "흰 셔츠와 넥타이를 맨 사람이 식당에서 몸을 바짝 숙이고 미간을 찌푸린 채 검은 테의 돋보기로 햄버거를 살핀다. 빵 위에 참깨가 빼곡하고 돋보기 안에는 딱 한 알이 크게 보인다. 쟁반 양옆에는 감자튀김과 빨대 꽂힌 음료가 있고 다른 손님들이 뒤에 앉아 있다." },
  { id: "PIC32", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC32.webp", sceneDescription: "아파트 현관 앞에 배달 가방을 멘 거북이가 서 있고, 실내에 있는 사람이 달력을 들어 보이며 거북이를 바라본다." },
  { id: "PIC33", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC33.webp", sceneDescription: "그랜드피아노 건반 위에 고양이가 길게 누워 잠들어 있고, 정장 차림 피아니스트가 턱을 괸 채 고양이를 바라본다." },
  { id: "PIC34", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC34.webp", sceneDescription: "등산모와 커다란 배낭을 갖춘 세 사람이 공원 놀이터의 낮은 빨간 미끄럼틀 꼭대기에 나란히 서서 고개를 들고 먼 곳을 본다. 두 사람은 등산 스틱을 짚고 선글라스를 쓴 사람은 한 손을 허리에 얹었다. 바닥은 모래밭이고 뒤에는 벤치와 아파트가 보인다." },
  { id: "PIC35", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC35.webp", sceneDescription: "머리를 올려 묶고 목욕가운을 입고 털 슬리퍼를 신은 사람이 졸린 눈으로 몸을 숙여 파란 칫솔로 악어의 이를 닦아 준다. 커다란 악어는 욕실 매트에 앉아 눈을 감고 입을 활짝 벌린 채 꼬리를 둥글게 말고 있다. 세면대에는 다른 칫솔 두 개가 있고 뒤에는 줄무늬 샤워 커튼이 있다." },
  { id: "PIC36", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC36.webp", sceneDescription: "부엌에서 라쿤이 오븐 장갑을 끼고 열린 오븐 앞에서 금빛 트로피를 들고 있다. 문간에서는 컵을 든 사람이 바라본다." },
  { id: "PIC37", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC37.webp", sceneDescription: "집 안 식탁에서 노란 헬멧과 방화복을 입고 등에 공기통을 멘 소방관이 초록색 물뿌리개로 작은 딸기 케이크에 물을 뿌린다. 케이크에는 줄무늬 초가 하나 꽂혀 있고 불이 아직 켜져 있다. 옆에 앉은 사람은 머그잔 앞에서 한 손으로 턱을 괴고 무표정하게 바라본다." },
  { id: "PIC38", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC38.webp", sceneDescription: "버스 정류장에서 모자를 쓰고 배낭을 멘 사람이 접이식 의자에 앉아 인도 물웅덩이에 낚싯줄을 드리웠다. 붉은 찌 주변으로 동그랗게 물결이 번진다. 외투 차림 다섯 명이 모두 허리를 굽혀 물을 내려다보고 있다. 바로 뒤에 파란 버스가 보인다." },
  { id: "PIC39", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC39.webp", sceneDescription: "석조 궁전에서 왕관과 털 장식 달린 붉은 망토를 두른 왕이 눈을 반쯤 뜨고 흰 티셔츠를 두 손으로 펼쳐 들고 있다. 탁자 위에는 개어 놓은 옷이 세 무더기 있고 아래에는 빨랫감이 가득 찬 바구니가 있다. 붉은 카펫 끝의 사자 장식 금빛 왕좌는 비어 있다." },
  { id: "PIC40", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC40.webp", sceneDescription: "공항 보안검색대에서 제복을 입은 직원이 검색 트레이 위의 거대한 바나나를 휴대용 탐지기로 검사한다. 뒤에는 승객들과 비행기가 보인다." },
  { id: "PIC41", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC41.webp", sceneDescription: "늦은 밤 대학 공부방에서 머리를 묶은 성인이 턱을 괸 채 혼자 노트북을 보고 있다. 건너편과 옆의 빈 의자 세 개에는 회색 후드와 짙은 남색 재킷, 카키색 외투가 사람처럼 걸쳐져 있다. 각 옷 앞에 종이컵이 한 개씩 있고 노트북 앞 사람 자리에는 컵이 없다. 창밖에 건물 불빛이 보인다." },
  { id: "PIC42", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC42.webp", sceneDescription: "밤의 편의점에서 조끼를 입은 직원이 계산대 너머로 허리를 깊이 숙이고 검은 쟁반을 두 손으로 내민다. 쟁반 한가운데에는 삼각김밥 하나만 있다. 검은 정장 차림의 손님이 굳은 표정으로 내려다보며 두 손으로 받는다. 양옆의 진열대와 뒤의 냉장고는 비어 있다." },
  { id: "PIC43", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC43.webp", sceneDescription: "밤의 좁은 원룸에서 회색 옷을 입은 성인이 양손을 무릎에 올리고 무릎을 꿇은 채 무표정하게 앉아 있다. 앞에는 접이식 빨래건조대가 있고 그 살 위에 밥과 국, 반찬 여러 접시와 수저, 머그잔이 놓여 있다. 창문 앞 빨랫줄에는 티셔츠 두 장과 검은 양말 한 켤레, 수건이 걸려 있다." },
  { id: "PIC44", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC44.webp", sceneDescription: "밤의 MT 펜션 거실에서 다섯 명 중 한 사람이 방석 위에 한 발로 서서 한쪽 무릎을 높이 들고 두 팔을 벌린 채 진지한 표정을 짓는다. 세 명은 박수를 치고 한 명은 턱을 괴고 본다. 낮은 상에는 색색의 말과 보드판, 큰 주사위 두 개, 카드 더미와 술병, 종이컵이 있다. 주변에 스피커와 배낭, 침낭, 슬리퍼가 흩어져 있다." },
  { id: "PIC45", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC45.webp", sceneDescription: "붐비는 지하철 한가운데에서 흰 셔츠와 넥타이 차림의 성인이 천장 봉에 두 무릎을 걸고 거꾸로 매달려 한 손으로 검은 배낭을 들고 있다. 매달린 사람도 주변에서 손잡이를 잡고 선 사람들도 눈을 반쯤 뜬 무표정이다. 뒤쪽 지하철 문은 닫혀 있다." },
  { id: "PIC46", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC46.webp", sceneDescription: "통유리창이 있는 헬스장에 빈 러닝머신 여섯 대가 검은 화면을 드러내고 나란히 놓여 있다. 흰 티셔츠 차림의 성인 한 명이 바닥 매트에 앉아 한쪽 다리를 뻗고 한 팔은 머리 위로 올린 채 다른 손에는 작은 분홍색 아령을 들고 있다. 옆에 수건과 물병, 뒤에 큰 검은 아령들과 짐볼이 있다." },
  { id: "PIC47", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC47.webp", sceneDescription: "도서관 열람실에서 검은 뿔테 안경을 쓴 성인이 커다란 흰 베개를 책처럼 펼쳐 들고 진지하게 내려다본다. 한 손에는 노란 형광펜을 쥐었다. 책상에는 높이 쌓인 책들과 펼친 빈 스프링 노트, 검은 텀블러가 있고 주변 사람들은 책상에 고개를 숙이고 있다." },
  { id: "PIC48", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC48.webp", sceneDescription: "색색의 조명이 켜진 노래방에서 두 사람이 서로 몸을 기울이고 한 손씩 가슴에 얹었다. 넥타이를 느슨하게 맨 사람은 리모컨을 입에 대고 맞은편 사람은 눈을 감고 탬버린을 마이크처럼 들었다. 화면에는 가사가 없고 진짜 마이크 두 개는 빨간 소파 위에 나란히 놓여 있다. 탁자에는 술잔과 안주가 있다." },
  { id: "PIC49", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC49.webp", sceneDescription: "해 질 녘 횡단보도에 흰 헬멧과 검은 배달복을 갖춘 배달원이 한 손을 주머니에 넣고 서 있다. 다른 손으로는 초록색 보온 배달 가방을 실은 마트 장바구니 카트를 잡고 있다. 보행자 신호는 빨간불이고 주변 사람들은 고개를 숙이거나 휴대폰을 보며 지나간다." },
  { id: "PIC50", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC50.webp", sceneDescription: "카페에서 앞치마를 두른 바리스타가 접이식 사다리 맨 위에 올라가 작은 은색 주전자를 높이 들어 음료를 붓는다. 짙은 녹색 텀블러는 바닥에서 바리스타 얼굴 높이까지 솟아 있고 윗부분까지 음료가 차 있다. 카운터에는 보통 크기의 흰 머그잔들이 있고 옆에는 빵 진열장이 있다." },
  { id: "PIC51", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC51.webp", sceneDescription: "화강암 바위와 소나무가 있는 산길에서 성인 등산객이 바짓단을 걷고 맨발로 바위를 오르고 있다. 배낭 옆에는 등산화 한 켤레가 매달려 있고 한 손에 접은 등산 스틱을 들었다. 뒤에는 뾰족한 바위 봉우리와 서울 시내 아파트, 강과 다리, 멀리 산 위의 탑이 보인다." },
  { id: "PIC52", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC52.webp", sceneDescription: "밤에 셔터를 내린 술집 앞 인도에 정장 차림의 성인이 넥타이를 느슨하게 맨 채 팔다리를 대자로 벌리고 누워 있다. 앞치마를 두른 가게 주인이 허리를 숙이고 긴 빗자루 끝으로 어깨를 건드린다. 불이 켜진 출입문 옆에 의자가 쌓여 있고 바닥에는 빈 병과 쓰러진 종이컵이 있다." },
  { id: "PIC53", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC53.webp", sceneDescription: "밤의 셀프 빨래방. 회색 운동복을 입은 성인이 분홍색 낮은 의자에 앉아 드럼 세탁기 유리문 안에 앉은 갈색 곰 인형을 바라보며 촛불 하나를 켠 작은 케이크를 내민다. 줄무늬 옷을 입은 친구가 휴대폰을 세워 찍고 있다. 바닥에는 빨래 바구니와 양말 한 짝이 있다." },
  { id: "PIC54", version: 1, prompt: "이 그림에 가장 엉뚱한 제목을 붙여주세요.", imageUrl: "/dev/assets/naming/PIC54.webp", sceneDescription: "밤의 원룸 현관. 연두색 헬멧을 쓴 무표정한 배달원이 뿌리 달린 대파 수십 줄기를 분홍색 종이에 싸고 빨간 리본을 맨 커다란 꽃다발을 들고 있다. 체크 잠옷 바지를 입은 성인이 한 손에 라면 냄비를 들고 눈을 크게 뜬 채 다른 손으로 입을 가린다. 뒤에는 침대와 노트북이 보인다." },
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
