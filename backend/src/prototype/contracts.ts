export type PrototypeGameId = "ACT" | "OBJ" | "BAL" | "COOK" | "NAM" | "PIC" | "WHO" | "FIND";
export type PrototypeBalanceSide = "A" | "B";
export const PROTOTYPE_MAX_PLAYERS = 8 as const;
export const PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES = 50;
export type PrototypeGameState =
  | "LOBBY"
  | "PREPARING"
  | "CHOOSING"
  | "CAPTURING"
  | "ANSWERING"
  | "JUDGING"
  | "VOTING"
  | "PLAYING"
  | "RESULTS"
  | "FINAL_RESULTS";
export type PrototypeJudgeMode =
  | "DETERMINISTIC_MOCK"
  | "GEMINI_PENDING"
  | "GEMINI_3_5_FLASH_LITE"
  | "DETERMINISTIC_MOCK_FALLBACK";

export interface PrototypeParticipantView {
  readonly participantId: string;
  readonly displayName: string;
  readonly seatOrdinal: number;
  readonly isHost: boolean;
  readonly left: boolean;
  readonly connected: boolean;
  readonly totalStars: number;
  readonly submitted: boolean;
  /** True in LOBBY; otherwise true only for members of the current round roster. */
  readonly roundEligible: boolean;
  readonly ready: boolean;
}

export interface PrototypeStandingView {
  readonly participantId: string;
  readonly displayName: string;
  readonly seatOrdinal: number;
  readonly totalStars: number;
  readonly competitionRank: number;
  readonly left: boolean;
}

export interface PrototypeSalResultView {
  readonly gameId: "NAM" | "PIC";
  readonly participantId: string;
  readonly displayName: string;
  readonly answer: string;
  readonly goalFlip: number;
  readonly wit: number;
  readonly surpriseFit: number;
  readonly concise: number;
  readonly total: number;
  readonly competitionRank: number | null;
  readonly stars: number;
  readonly feedback: string;
  /** The answer and its AI line are withheld because the answer is inappropriate. */
  readonly hidden?: boolean;
}

export interface PrototypeBalanceResultView {
  readonly gameId: "BAL";
  readonly participantId: string;
  readonly displayName: string;
  readonly side: PrototypeBalanceSide | null;
  /** Whether the participant submitted an A/B choice for this round. */
  readonly choiceSubmitted: boolean;
  readonly argument: string;
  /** Whether the participant submitted an argument after choosing. */
  readonly submitted: boolean;
  readonly persuasive: number;
  readonly hardToRebut: number;
  readonly novelAngle: number;
  readonly concisePoint: number;
  readonly total: number;
  /** Individual competition rank for SCORED rounds; null for omissions or legacy side verdicts. */
  readonly competitionRank: number | null;
  /** Legacy side-verdict field. New individual rounds always return false. */
  readonly isRepresentative: boolean;
  readonly stars: number;
  readonly feedback: string;
  readonly hidden?: boolean;
}

export interface PrototypeActResultView {
  readonly gameId: "ACT";
  readonly participantId: string;
  readonly displayName: string;
  readonly topicClear: number;
  readonly expression: number;
  readonly creativeFun: number;
  readonly total: number;
  readonly competitionRank: number | null;
  readonly stars: number;
  readonly feedback: string;
  readonly submitted: boolean;
  readonly photoAvailable: boolean;
  readonly excluded: boolean;
  readonly resultReason: "SCORED" | "SAFETY_EXCLUDED" | "JUDGE_FAILED" | "MISSING";
}

export interface PrototypeCookResultView {
  readonly gameId: "COOK";
  readonly participantId: string;
  readonly displayName: string;
  readonly ingredient: string;
  readonly submitted: boolean;
  readonly passed: boolean;
  readonly forbiddenIngredientRejected: boolean;
  readonly stars: number;
  readonly reason: string;
  readonly hidden?: boolean;
}

export interface PrototypeObjResultView extends Omit<PrototypeActResultView, "gameId" | "topicClear" | "expression" | "creativeFun" | "total" | "competitionRank"> {
  readonly gameId: "OBJ";
  readonly objectName: string | null;
  readonly englishName: string | null;
  readonly objectKind: string | null;
  readonly matchesCondition: boolean;
  readonly duplicateCount: number;
  readonly passed: boolean;
}

export type PrototypeResultView =
  | PrototypeObjResultView
  | PrototypeSalResultView
  | PrototypeActResultView
  | PrototypeBalanceResultView
  | PrototypeCookResultView;

export type PrototypeRoundOutcome =
  | "SCORED"
  | "BAL_A_WINS"
  | "BAL_B_WINS"
  | "BAL_TIE"
  | "BAL_UNANIMOUS"
  | "VOID_MIN_VOTES"
  | "VOID_MIN_PHOTOS"
  | "VOID_PHOTO_SAFETY_BLOCK"
  | "VOID_AI_LIMIT_REACHED"
  | "VOID_PHOTO_AI_FAILURE"
  | "VOID_MIN_CHOICES"
  | "VOID_MIN_ARGUMENTS"
  | "VOID_TEXT_AI_FAILURE"
  | "VOID_NAMING_AI_FAILURE";

export interface GuessView {
  readonly turn: number; // 1-based vote or reveal group
  readonly turnCount: number;
  readonly answers?: { id: string; text: string }[]; // WHO, shuffled, viewer's own answer omitted
  readonly myMatches?: Record<string, string>;
  readonly matchCount?: number;
  readonly answer: string | null; // older WHO rounds
  readonly options: { id: string; text: string; mine: boolean; votes: number | null }[];
  readonly canVote: boolean;
  readonly myVote: string | null;
  readonly isAuthor: boolean;
  readonly authorId: string | null; // WHO, only during the individual reveal
  readonly feedback: string | null;
  readonly results: {
    participantId: string | null; // null for Gemini
    displayName: string;
    answer: string;
    feedback: string;
    votes: number;
    correct: boolean; // FIND
    stars: number;
    submitted?: boolean;
    missedAuthors?: string[]; // WHO final only, in player order
  }[];
}

export interface PrototypeSnapshot {
  readonly guess?: GuessView;
  readonly prototype: true;
  readonly judgeMode: PrototypeJudgeMode;
  readonly roomCode: string;
  readonly serverSeq: number;
  readonly serverNowMs: number;
  readonly meParticipantId: string;
  /** True in LOBBY; otherwise true only when this participant is in the current round roster. */
  readonly meRoundEligible: boolean;
  readonly state: PrototypeGameState;
  readonly gameId: PrototypeGameId | null;
  readonly roundNumber: number;
  readonly roundId: string | null;
  readonly prompt: string | null;
  readonly pictureUrl: string | null;
  /** COOK-only public twist. Submitting it is allowed but always receives FAIL. */
  readonly cookForbiddenIngredient: string | null;
  readonly optionA: string | null;
  readonly optionB: string | null;
  readonly myChoice: PrototypeBalanceSide | null;
  /** Mean across all valid choosers on each side; an omitted argument contributes 0. */
  readonly balanceAverageScoreA: number | null;
  readonly balanceAverageScoreB: number | null;
  /** Solo BAL rounds are flow practice and never change cumulative scores. */
  readonly balanceIsPractice: boolean;
  readonly balanceJudgeStage: "VERDICT" | null;
  readonly photoGamesPaused: boolean;
  readonly photoReviewRequired: boolean;
  readonly myPhotoConsentAccepted: boolean;
  /** Photo games explicitly accepted at camera opening in this room. */
  readonly myPhotoConsentGames: readonly string[];
  readonly photoRevealDeadlineMs: number | null;
  /** Shared 3-2-1 reveal boundary. Result payloads remain hidden in clients before this time. */
  readonly resultRevealAtMs: number | null;
  /** Server-authoritative dwell length for sequential result disclosure. */
  readonly resultRevealStepMs: number | null;
  /** Number of individual submissions disclosed before the final full result projection. */
  readonly resultRevealTotalCount: number | null;
  /** Number of newly revealed rows at the end of the public prefix. */
  readonly resultRevealBatchSize: number | null;
  /** Next server boundary including countdown and grouped reveals. */
  readonly resultRevealNextAtMs: number | null;
  /** True only after every sequential row has received its full dwell. */
  readonly resultRevealComplete: boolean | null;
  readonly requiredSubmissionCount: number;
  readonly roundOutcome: PrototypeRoundOutcome | null;
  /** Visible capture deadline. ACT may keep an upload-only grace after this instant. */
  readonly deadlineMs: number | null;
  /** ACT-only hard end for a frame captured by deadlineMs to finish uploading. */
  readonly photoUploadDeadlineMs: number | null;
  readonly minimumPlayers: number;
  readonly minimumValidAnswers: number;
  readonly participants: readonly PrototypeParticipantView[];
  readonly standings: readonly PrototypeStandingView[];
  readonly results: readonly PrototypeResultView[];
}

export type PrototypeActionResult =
  | { readonly status: "OK"; readonly snapshot: PrototypeSnapshot }
  | { readonly status: "LEFT" }
  | {
      readonly status:
        | "NOT_VISIBLE"
        | "NOT_HOST"
        | "INVALID_STATE"
        | "MIN_PLAYERS"
        | "INVALID_GAME"
        | "INVALID_CHOICE"
        | "INVALID_VOTE"
        | "PHOTO_CONSENT_REQUIRED"
        | "PHOTO_GAMES_PAUSED"
        | "PHOTO_REVIEW_REQUIRED"
        | "INVALID_PHOTO"
        | "PHOTO_RETRY_PENDING"
        | "PHOTO_ATTEMPTS_EXHAUSTED"
        | "INVALID_ANSWER"
        | "ALREADY_SUBMITTED"
        | "DEADLINE_EXPIRED"
        | "WAITING_FOR_ANSWERS"
        | "MIN_VALID_ANSWERS"
        | "NOT_READY"
        | "NOT_YOUR_TURN"
        | "STALE_TURN";
    };
