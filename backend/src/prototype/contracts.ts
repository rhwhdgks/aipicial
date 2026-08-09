export type PrototypeGameId = "SAL" | "ACT" | "BAL";
export type PrototypeBalanceSide = "A" | "B";
export type PrototypeGameState =
  | "LOBBY"
  | "CHOOSING"
  | "CAPTURING"
  | "ANSWERING"
  | "JUDGING"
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
  readonly gameId: "SAL";
  readonly participantId: string;
  readonly displayName: string;
  readonly answer: string;
  readonly goalFlip: number;
  readonly wit: number;
  readonly surpriseFit: number;
  readonly concise: number;
  readonly total: number;
  readonly competitionRank: number;
  readonly stars: number;
  readonly feedback: string;
}

export interface PrototypeBalanceResultView {
  readonly gameId: "BAL";
  readonly participantId: string;
  readonly displayName: string;
  readonly side: PrototypeBalanceSide;
  readonly argument: string;
  readonly persuasive: number;
  readonly hardToRebut: number;
  readonly novelAngle: number;
  readonly concisePoint: number;
  readonly total: number;
  readonly isRepresentative: boolean;
  readonly stars: number;
  readonly feedback: string;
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
  readonly photoAvailable: boolean;
  readonly excluded: boolean;
}

export type PrototypeResultView =
  | PrototypeSalResultView
  | PrototypeActResultView
  | PrototypeBalanceResultView;

export type PrototypeRoundOutcome =
  | "SCORED"
  | "BAL_A_WINS"
  | "BAL_B_WINS"
  | "BAL_TIE"
  | "BAL_UNANIMOUS"
  | "VOID_MIN_PHOTOS"
  | "VOID_PHOTO_AI_FAILURE"
  | "VOID_MIN_CHOICES"
  | "VOID_MIN_ARGUMENTS";

export interface PrototypeSnapshot {
  readonly prototype: true;
  readonly judgeMode: PrototypeJudgeMode;
  readonly roomCode: string;
  readonly serverSeq: number;
  readonly meParticipantId: string;
  readonly state: PrototypeGameState;
  readonly gameId: PrototypeGameId | null;
  readonly roundNumber: number;
  readonly roundId: string | null;
  readonly prompt: string | null;
  readonly optionA: string | null;
  readonly optionB: string | null;
  readonly myChoice: PrototypeBalanceSide | null;
  readonly myPhotoConsentAccepted: boolean;
  readonly photoRevealDeadlineMs: number | null;
  readonly requiredSubmissionCount: number;
  readonly roundOutcome: PrototypeRoundOutcome | null;
  readonly deadlineMs: number | null;
  readonly minimumPlayers: 3;
  readonly minimumValidAnswers: 1;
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
        | "PHOTO_CONSENT_REQUIRED"
        | "INVALID_PHOTO"
        | "INVALID_ANSWER"
        | "ALREADY_SUBMITTED"
        | "DEADLINE_EXPIRED"
        | "WAITING_FOR_ANSWERS"
        | "MIN_VALID_ANSWERS";
    };
