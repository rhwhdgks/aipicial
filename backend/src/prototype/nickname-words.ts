// Nickname word list. Based on badwords-ko (https://github.com/yoonheyjung/badwords-ko),
// trimmed of everyday words, memes and mild slang so playful nicknames still pass,
// with a few strong terms added. Entries are already normalized: letters only, lower case.
//
// The MIT License (MIT)
//
// Copyright (c) 2015 Michael Price
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of
// this software and associated documentation files (the "Software"), to deal in
// the Software without restriction, including without limitation the rights to
// use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
// the Software, and to permit persons to whom the Software is furnished to do so,
// subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
// FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
// COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
// IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
// CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

export const NICKNAME_BLOCKED_WORDS: readonly string[] = [
  "d쥐고", "d지고", "jonna", "jot같", "mi쳤", "tlqkf", "wlfkf", "같은새끼", "개새끼", "개같", "개나대", "개넷", "개년",
  "개념빠가", "개련", "개부랄", "개새기", "개섹", "풀발", "씹선", "개소리", "개쓰래기", "개저씨", "계새끼", "괘새끼", "구씹", "김치녀",
  "한녀", "된장녀", "앙기모띠", "소추", "보적보", "삼일한", "보슬아치", "보징어", "보픈카", "상폐녀", "누보햄", "자박꼼", "로린", "허벌",
  "껒여", "꺼지세요", "꺼져요", "로꺼져", "꼴갑", "꼴값", "꼴깝", "나빼썅", "나쁜새끼", "년놈", "노알라", "느금", "뇌텅", "눈깔파",
  "늬믜", "늬미", "니년", "니믜", "니미럴", "닝기리", "다꺼져", "닥쳐라", "닥치세", "대가리", "대갈", "도라이", "도랏", "도랐", "둄마",
  "뒈져", "디져라", "디졌", "디지고", "디질", "딴년", "또라이", "또라인", "똘아이", "뚫린입", "런년", "롬들", "명존", "믜칀", "믜친",
  "미놈", "미시친발", "미췬", "미칀", "미친새", "미친색", "미친ᄏ", "미틴", "및힌", "줘패", "꼬추", "미치ᄂ", "ᄉᄁ", "색퀴", "ᄉ끼",
  "흉자", "미친넘", "미핀놈", "샛기", "g랄", "세키", "미치누", "d져", "발놈", "별창", "병신", "보전깨", "븅신", "빠큐", "빡새끼",
  "뻐규", "뻐큐", "뻑유", "뻑큐", "뻨큐", "뼈큐", "ᄉᄇ", "ᄉ발", "ᄉᄁ네", "ᄉᄁ들", "친ᄉᄁ", "사새끼", "새키", "새ᅵ", "새끼라",
  "새끼야", "새퀴", "새킈", "색희", "색히", "샊기", "샊히", "샹년", "섀키", "성괴", "쉬발", "쉬펄", "슈발", "슈레기", "슈벌", "슈우벌",
  "슈ᅵ발", "스벌", "싑창", "시발", "시미발친", "시미친발", "시바라지", "시바류", "시바시바", "시바알", "시바앙", "시방새", "시벌탱", "시볼탱",
  "시부럴", "시부렬", "시부울", "시뷰럴", "시뷰렬", "시빨", "시새발끼", "시이발", "시친발미", "시팔", "시펄", "십창", "ᄊᆰ", "ᄊᄇ",
  "ᄊᄅᄀ", "싸가지없", "싸물어", "쌍년", "쌍놈", "쌔끼", "썌끼", "쒸펄", "쓰레기", "쓰래기같", "쓰레기새", "씝창", "씨발", "씨바라",
  "씨바알", "씨방새", "씨버럼", "씨벌", "씨벌탱", "씨볼탱", "씨부럴", "씨부렬", "씨뷰럴", "씨뷰렬", "씨빠빠", "씨빨", "씨뻘", "씨새발끼",
  "씨이발", "씨팔", "씹덕", "씹못", "씹뻐럴", "씹새끼", "씹쌔", "씹창", "씹치", "씹팔", "씹할", "아오ᄉᄇ", "아오시바", "애미", "앰창",
  "엠뷩신", "엠븽신", "엠빙신", "엠생", "엠창", "엿같", "엿이나", "옘병", "외퀴", "은년", "은새끼", "이새끼", "인간말종", "입털", "ᄌᄂ",
  "ᄌᄅ", "정신병자", "젖같", "젗같", "젼나", "젼낰", "졌같은", "졏같", "조낸", "조녜", "조온나", "족까", "존나", "존ᄂ나", "존낙",
  "존내", "조센징", "짱깨", "짱개", "짱꼴라", "짱골라", "종나", "좆팔", "후팔", "좆까", "좇같", "좆되네", "ᄌ되네", "죠낸", "죠온나",
  "죤나", "죤내", "죵나", "죽어버려", "죽여버리고", "죽여불고", "죽여뿌고", "줬같은", "쥐랄", "쥰나", "쥰내", "즤랄", "지랄", "지롤",
  "짱께", "쪼녜", "착짱죽짱", "섬숭이", "쪽본", "쪽바리", "쪽발", "쫓같", "찝째끼", "창년", "창녀", "창남", "창놈", "창넘", "처먹",
  "취좃", "친년", "한년", "친놈", "친구년", "친노마", "손놈", "남미새", "여미새", "호로새끼", "호로잡", "화낭년", "화냥년", "닥쳐",
  "등신", "뇌텅텅", "조ᄌ", "염병", "쌍판", "자살", "섹스", "보지", "자지", "강간", "야동", "포르노", "몰카", "fuck", "shit",
  "bitch", "nigger", "nigga", "rape", "porn", "한남충", "맘충", "틀딱", "애자", "장애인새끼", "개자식", "개좆", "후장",
  "딸딸이", "근친",
];

/** Everyday words that contain a blocked entry ("시발점", "보지 마", "자지 않아"). */
export const NICKNAME_ALLOWED_WORDS: readonly string[] = [
  "시발점", "시발역", "시발택시", "시바견", "시바이누", "보지마", "보지도", "보지않", "보지만", "보지못", "보지말", "자지않", "자지마", "자지도", "자지러", "대갈장군", "플로린", "세키로", "소추리", "창남매", "니미츠", "애자일",
];

/** Symbols checked on the raw text, since normalizing removes them. */
export const NICKNAME_BLOCKED_SYMBOLS: readonly string[] = ["🖕", "凸"];
