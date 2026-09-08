/**
 * Publicly enumerable Hangul surnames from KOSIS 2015 census table DT_1IN15SD.
 * Source: https://kosis.kr/statisticsList/mass/mass_list.jsp?org_id=101&tbl_id=DT_1IN15SD&process=statHtml
 * Download: POST https://kosis.kr/file_mass/file_down.jsp
 * Form: filename=101_DT_1IN15SD_F_2015&file_no=5837&file_type=ONE&tbl_id=DT_1IN15SD&org_id=101&down_cnt=1&use_no=0&page=kosis
 * ZIP member 101_DT_1IN15SD_F_2015.csv, CP949. Retain four-digit top-level
 * classification codes, excluding 0000 (national total) and 8888 (other).
 * Remove parenthesized Hanja and deduplicate Hangul: 532 entries -> 191 names.
 * Retrieved 2026-09-08. Compound and publicly listed naturalized surnames remain.
 * NOT every existing surname: this >=5-person public table aggregates others;
 * the census reports 5,582 surnames, including 4,075 without Hanja, not an
 * exhaustive publicly enumerated list. Do not market these 191 as all 5,582.
 */
export const PUBLIC_KOREAN_SURNAMES_2015 = [
  "가", "간", "갈", "감", "강", "견", "경", "계", "고", "곡", "공", "곽", "관", "교", "구", "국", "궁", "궉", "권", "근", "금", "기", "길", "김",
  "나", "난", "남", "남궁", "낭", "내", "노", "뇌", "다", "단", "담", "당", "대", "도", "독", "독고", "돈", "동", "동방", "두", "등", "등정",
  "라", "란", "랑", "려", "로", "뢰", "류", "리", "림", "마", "만", "망절", "매", "맹", "명", "모", "목", "묘", "무", "무본", "묵", "문", "미", "민",
  "박", "반", "방", "배", "백", "번", "범", "변", "보", "복", "봉", "부", "비", "빈", "빙", "사", "사공", "산", "삼", "상", "서", "서문", "석", "선", "선우", "설", "섭", "성", "소", "손", "송", "수", "순", "승", "시", "신", "심",
  "아", "안", "애", "야", "양", "어", "어금", "엄", "여", "연", "염", "엽", "영", "예", "오", "옥", "온", "옹", "완", "왕", "요", "용", "우", "운", "원", "위", "유", "육", "윤", "은", "음", "이", "인", "임",
  "자", "장", "전", "점", "정", "제", "제갈", "조", "종", "좌", "주", "증", "지", "진", "차", "창", "채", "천", "초", "총", "최", "추", "탁", "탄", "탕", "태", "판", "팽", "편", "평", "포", "표", "풍", "피", "필", "하", "학", "한", "함", "해", "허", "현", "형", "호", "홍", "화", "황", "황목", "황보", "후",
] as const;
