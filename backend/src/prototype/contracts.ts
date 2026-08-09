import type { RhythmFruit } from "./rhythm-engine";

export type PrototypeGameId = "SAL" | "ACT" | "LIAR" | "BAL" | "RHY";
export type PrototypeBalanceSide = "A" | "B";
export type PrototypeGameState =
  | "LOBBY"
  | "CHOOSING"
  | "CAPTURING"
  | "DISCUSSING"
  | "VOTING"
  | "RUNOFF"
  | "GUESSING"
  | "ANSWERING"
  | "JUDGING"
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
  readonly ready: boolean;
}

export type PrototypeRhythmFailureReason =
  | "WRONG_FRUIT"
  | "REST_INPUT"
  | "EARLY_OR_LATE"
  | "MISSING"
  | "EXTRA_INPUT"
  | "DISCONNECTED";

export interface PrototypeRhythmView {
  readonly phase: "PLAYING" | "PAUSED" | "RESULT";
  readonly turnId: string;
  readonly turnNumber: number;
  readonly currentParticipantId: string;
  readonly nextParticipantId: string;
  readonly level: number;
  readonly direction: "UP" | "DOWN";
  readonly bpm: number;
  readonly turnStartAtMs: number;
  readonly beatCount: number;
  readonly layout: readonly RhythmFruit[];
  readonly acceptedBeatIndices: readonly number[];
  readonly nextSequenceNo: number;
  readonly completedTurns: number;
  readonly failedParticipantId: string | null;
  readonly failureReason: PrototypeRhythmFailureReason | null;
  readonly reconnectParticipantId: string | null;
  readonly reconnectDeadlineMs: number | null;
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

export interface PrototypeLiarResultView {
  readonly gameId: "LIAR";
  readonly participantId: string;
  readonly displayName: string;
  readonly stars: number;
  readonly isLiar: boolean | null;
  readonly assignedJob: string | null;
  readonly effectiveVoteTargetId: string | null;
  readonly voteMissing: boolean;
  readonly photoAvailable: boolean;
}

export type PrototypeResultView =
  | PrototypeSalResultView
  | PrototypeActResultView
  | PrototypeLiarResultView
  | PrototypeBalanceResultView;

export type PrototypeRoundOutcome =
  | "SCORED"
  | "BAL_A_WINS"
  | "BAL_B_WINS"
  | "BAL_TIE"
  | "BAL_AI_CHALLENGE"
  | "BAL_UNANIMOUS"
  | "LIAR_SURVIVED"
  | "LIAR_RUNOFF_TIE"
  | "LIAR_CAUGHT_CORRECT"
  | "LIAR_CAUGHT_WRONG"
  | "LIAR_PHOTO_MISSING"
  | "VOID_MIN_VOTES"
  | "VOID_MIN_PHOTOS"
  | "VOID_PHOTO_AI_FAILURE"
  | "VOID_MIN_CHOICES"
  | "VOID_MIN_ARGUMENTS"
  | "RHY_FAILED"
  | "RHY_VOID_DISCONNECT";

export interface PrototypeSnapshot {
  readonly prototype: true;
  readonly judgeMode: PrototypeJudgeMode;
  readonly roomCode: string;
  readonly serverSeq: number;
  readonly serverNowMs: number;
  readonly meParticipantId: string;
  readonly state: PrototypeGameState;
  readonly gameId: PrototypeGameId | null;
  readonly roundNumber: number;
  readonly roundId: string | null;
  readonly prompt: string | null;
  readonly optionA: string | null;
  readonly optionB: string | null;
  readonly myLiarJob: string | null;
  readonly liarVoteCandidateIds: readonly string[];
  readonly myLiarVoteTargetId: string | null;
  readonly liarAccusedParticipantId: string | null;
  readonly liarGuess: string | null;
  readonly liarRolesRevealed: boolean;
  readonly myChoice: PrototypeBalanceSide | null;
  readonly myPhotoConsentAccepted: boolean;
  readonly photoRevealDeadlineMs: number | null;
  readonly requiredSubmissionCount: number;
  readonly roundOutcome: PrototypeRoundOutcome | null;
  readonly deadlineMs: number | null;
  readonly minimumPlayers: number;
  readonly minimumValidAnswers: 1;
  readonly participants: readonly PrototypeParticipantView[];
  readonly standings: readonly PrototypeStandingView[];
  readonly results: readonly PrototypeResultView[];
  readonly rhythm: PrototypeRhythmView | null;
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
        | "INVALID_PHOTO"
        | "INVALID_ANSWER"
        | "ALREADY_SUBMITTED"
        | "DEADLINE_EXPIRED"
        | "WAITING_FOR_ANSWERS"
        | "MIN_VALID_ANSWERS"
        | "NOT_READY"
        | "NOT_YOUR_TURN"
        | "STALE_TURN"
        | "INVALID_RHYTHM_INPUT";
    };
