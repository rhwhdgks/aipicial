import type { GuessView, PrototypeGameId } from "./contracts";
import { selectPrototypeCard } from "./cards";
import { normalizePrototypeAnswer } from "./answer-normalization";
import { prototypeAnswerIsSevere } from "./content-filter";
import { GUESS_MAX_LENGTH } from "./game-config";

export const WHO_CARDS = [
  "약속에 두 시간 늦은 친구가 단톡방에 남긴 첫마디는?",
  "소개팅 상대가 내 배달 앱 리뷰를 전부 읽어 왔다. 첫마디는?",
  "교수님께 보낸 메일 끝에 ‘사랑해’가 붙었다. 수습 문자 한 줄은?",
  "친구가 새벽 네 시에 ‘자냐’고 했다. 뭐라고 답할까?",
  "단체 여행 첫날, 숙소 예약이 다음 달이다. 총무의 첫마디는?",
  "엄마가 내 방에서 처음 보는 고양이를 발견했다. 뭐라고 둘러댈까?",
  "전 애인이 우리 집 앞 와이파이 비밀번호를 물어봤다. 답장은?",
  "혼자 조별 과제를 다 했는데 조장이 소감을 묻는다. 한마디는?",
  "친구가 보낸 축의금이 4,900원이다. 뭐라고 답할까?",
  "동창회에 갔는데 나만 교복이다. 첫마디는?",
  "단톡방에서 내 생일 파티 얘기 중인데 날짜가 틀렸다. 뭐라고 할까?",
  "면접장에 들어갔더니 면접관이 어제 당근 거래한 사람이다. 첫마디는?",
  "내가 찍어준 사진을 본 친구가 휴대폰을 조용히 돌려줬다. 한마디는?",
  "같이 다이어트하던 친구가 치킨집에서 나를 발견했다. 첫마디는?",
  "택시 기사님이 목적지를 듣더니 ‘또요?’라고 하신다. 뭐라고 할까?",
  "밤새 만든 발표 자료가 한 장이다. 발표를 어떻게 시작할까?",
  "친구가 나를 저장한 이름이 ‘받지 마’다. 뭐라고 할까?",
  "회식 끝나고 보니 내 카드로 전부 결제했다. 단톡방에 뭐라고 쓸까?",
  "친구가 ‘솔직히 말해도 돼?’라고 물었다. 뭐라고 답할까?",
  "여행 가는 날 공항에서 여권 대신 통장을 꺼냈다. 첫마디는?",
  "알람을 스무 개 맞춘 룸메이트가 하나도 못 들었다. 쪽지에 뭐라고 쓸까?",
  "아무도 안 온 줄 알고 혼자 춤추는데 화상 회의가 시작됐다. 첫마디는?",
  "내가 몰래 준비한 깜짝 파티에 주인공이 먼저 와 있다. 뭐라고 할까?",
  "취중에 예약한 내일 아침 마라톤 참가 문자가 왔다. 친구에게 보낼 말은?",
].map((prompt, index) => ({ id: `WHO${String(index + 1).padStart(2, "0")}`, prompt }));

export type GuessGame = "WHO" | "FIND";
export function isGuessGame(id: PrototypeGameId | null): id is GuessGame {
  return id === "WHO" || id === "FIND";
}
export function guessMinimum(gameId: GuessGame): number {
  return gameId === "WHO" ? 3 : 2;
}

export interface GuessAuthor {
  participantId: string;
  displayName: string;
  answer: string;
}

export interface GuessContent {
  lines: { feedback: string; inappropriate: boolean }[];
  title?: string;
}

interface Entry {
  id: string;
  participantId: string | null;
  displayName: string;
  answer: string;
  feedback: string;
}

// Bounded by one room (eight participants). Only guessView() crosses the network.
export interface GuessRound {
  gameId: GuessGame;
  entries: Entry[];
  players: { id: string; text: string }[];
  // FIND and legacy WHO rounds keep their original ballots until they finish.
  votes: Record<string, string>[];
  matches?: Record<string, Record<string, string>>;
  revealGroup?: number;
}

export function createGuessRound(
  gameId: GuessGame, authors: GuessAuthor[], content: GuessContent,
): GuessRound | null {
  const players: GuessRound["players"] = [];
  const pool: Entry[] = [];
  if (content.lines.length !== authors.length) throw new Error("GUESS_INCOMPLETE");
  for (const [index, author] of authors.entries()) {
    const line = content.lines[index]!;
    if (line.inappropriate || prototypeAnswerIsSevere(author.answer)) continue;
    if (prototypeAnswerIsSevere(line.feedback)) throw new Error("GUESS_INVALID_FEEDBACK");
    players.push({ id: author.participantId, text: author.displayName });
    pool.push({ ...author, id: crypto.randomUUID(), feedback: line.feedback });
  }
  if (pool.length < guessMinimum(gameId)) return null;
  if (gameId === "FIND") {
    const title = normalizePrototypeAnswer(content.title ?? "", GUESS_MAX_LENGTH);
    if (!title || prototypeAnswerIsSevere(title) ||
        pool.some(item => item.answer.replaceAll(" ", "") === title.replaceAll(" ", ""))) {
      throw new Error("GUESS_INVALID_TITLE");
    }
    pool.push({ id: crypto.randomUUID(), participantId: null, displayName: "Gemini", answer: title, feedback: "" });
  }
  const entries: Entry[] = [];
  while (pool.length) {
    const chosen = selectPrototypeCard(pool, new Set());
    entries.push(chosen);
    pool.splice(pool.indexOf(chosen), 1);
  }
  return { gameId, entries, players, votes: [{}], ...(gameId === "WHO" ? { matches: {} } : {}) };
}

// Check the entire bijection before storing anything. No partial votes or feedback.
export function validMatches(round: GuessRound, viewer: string, matches: Record<string, string>): boolean {
  const remaining = new Set(round.players.map(p => p.id));
  if (!remaining.delete(viewer) || Object.keys(matches).length !== remaining.size) return false;
  return round.entries.every(entry => entry.participantId === viewer ||
    (Object.hasOwn(matches, entry.id) && remaining.delete(matches[entry.id]!))) && remaining.size === 0;
}

export function scoreGroups(scores: GuessView["results"]): number[] {
  return [...new Set(scores.map(r => r.stars))].sort((a, b) => a - b);
}

// Keep the per-answer picks private, even after all score groups have been revealed.
function matchResults(round: GuessRound, scores: GuessView["results"]): GuessView["results"] {
  const entryIds = new Map(round.entries.map(e => [e.participantId, e.id]));
  return scores.map(row => {
    const ballot = round.matches![row.participantId!];
    if (!ballot) return row;
    const missedAuthors = round.players
      .filter(p => p.id !== row.participantId && ballot[entryIds.get(p.id)!] !== p.id)
      .map(p => p.text);
    return { ...row, missedAuthors };
  }).sort((a, b) => Number(b.submitted) - Number(a.submitted) || b.stars - a.stars);
}

function matchView(round: GuessRound, viewer: string, state: string): GuessView {
  const ballots = round.matches!;
  const voting = state === "VOTING";
  const playing = state === "PLAYING";
  const participant = round.players.some(p => p.id === viewer);
  const mine = ballots[viewer];
  const scores = voting ? [] : guessScores(round);
  const groups = scoreGroups(scores);
  const group = round.revealGroup ?? 0;
  return {
    turn: playing ? group + 1 : 1, turnCount: playing ? groups.length : 1,
    answer: null, isAuthor: false, authorId: null, feedback: null, myVote: null,
    canVote: voting && participant && !mine,
    matchCount: Object.keys(ballots).length,
    ...(voting && mine ? { myMatches: mine } : {}),
    answers: voting && participant ? round.entries.filter(e => e.participantId !== viewer)
      .map(e => ({ id: e.id, text: e.answer })) : [],
    options: voting && participant ? round.players.filter(p => p.id !== viewer)
      .map(p => ({ ...p, mine: false, votes: null })) : [],
    results: playing ? scores.filter(r => r.stars === groups[group])
      : state === "RESULTS" ? matchResults(round, scores) : [],
  };
}

export function guessView(round: GuessRound, viewer: string, state: string): GuessView {
  if (round.matches) return matchView(round, viewer, state);
  const who = round.gameId === "WHO";
  const turn = round.votes.length;
  const item = round.entries[turn - 1]!;
  const author = who && item.participantId === viewer;
  const revealed = who && state === "PLAYING";
  const finished = state === "RESULTS";
  const votes = round.votes[turn - 1]!;
  const count = (id: string) => Object.values(votes).filter(vote => vote === id).length;
  const options = who ? round.players : round.entries.map(entry => ({ id: entry.id, text: entry.answer }));
  return {
    turn, turnCount: who ? round.entries.length : 1,
    answer: who && !finished ? item.answer : null,
    isAuthor: author && !finished,
    authorId: revealed ? item.participantId : null,
    feedback: revealed ? item.feedback : null,
    canVote: state === "VOTING" && !author && !votes[viewer] && round.players.some(p => p.id === viewer),
    myVote: finished ? null : votes[viewer] ?? null,
    options: finished ? [] : options.map(option => ({
      ...option,
      mine: who ? option.id === viewer : round.entries.some(e => e.id === option.id && e.participantId === viewer),
      votes: revealed ? count(option.id) : null,
    })),
    results: finished ? guessScores(round) : [],
  };
}

export function guessScores(round: GuessRound): GuessView["results"] {
  const matches = round.matches;
  if (matches) {
    return round.entries.map(({ id, participantId, displayName, answer }) => {
      const ballot = matches[participantId!];
      const stars = round.entries.filter(e => ballot?.[e.id] === e.participantId).length;
      const votes = Object.values(matches).filter(picks => picks[id] === participantId).length;
      return { participantId, displayName, answer, feedback: "", votes, correct: false,
        stars, submitted: !!ballot };
    });
  }
  const who = round.gameId === "WHO";
  const ai = round.entries.find(entry => entry.participantId === null);
  const results = round.entries.map(({ participantId, displayName, answer, feedback, id }, index) => {
    const ballots = round.votes[who ? index : 0]!;
    const votes = Object.values(ballots).filter(vote => vote === (who ? participantId : id)).length;
    const correct = !!participantId && !!ai && ballots[participantId] === ai.id;
    const stars = participantId === null ? 0 : who
      ? round.votes.filter((ballot, i) => ballot[participantId] === round.entries[i]!.participantId).length
      : votes + Number(correct);
    return { participantId, displayName, answer, feedback, votes, correct, stars };
  });
  return results.sort((a, b) => Number(a.participantId !== null) - Number(b.participantId !== null) || b.stars - a.stars);
}
