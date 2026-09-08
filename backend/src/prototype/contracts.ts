import type { RhythmFruit } from "./rhythm-engine";

export type PrototypeGameId = "SAL" | "ACT" | "LIAR" | "BAL" | "COOK" | "RHY" | "NAM" | "PIC";
export type PrototypeBalanceSide = "A" | "B";
export const PROTOTYPE_MAX_PLAYERS = 12 as const;
export const PROTOTYPE_BAL_ANSWER_MAX_GRAPHEMES = 50;
export type PrototypeGameState =
  | "LOBBY"
  | "PREPARING"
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
  /** True in LOBBY; otherwise true only for members of the current round roster. */
  readonly roundEligible: boolean;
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
  readonly gameId: "SAL" | "NAM" | "PIC";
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
  /** Personal opinion rank for BAL_UNANIMOUS; null for side verdicts and omissions. */
  readonly competitionRank: number | null;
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
  readonly submitted: boolean;
  readonly photoAvailable: boolean;
  readonly excluded: boolean;
  readonly resultReason: "SCORED" | "SAFETY_EXCLUDED" | "JUDGE_FAILED" | "MISSING";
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
}

export type PrototypeResultView =
  | PrototypeSalResultView
  | PrototypeActResultView
  | PrototypeLiarResultView
  | PrototypeBalanceResultView
  | PrototypeCookResultView;

export type PrototypeRoundOutcome =
  | "SCORED"
  | "BAL_A_WINS"
  | "BAL_B_WINS"
  | "BAL_TIE"
  | "BAL_UNANIMOUS"
  | "LIAR_SURVIVED"
  | "LIAR_RUNOFF_TIE"
  | "LIAR_CAUGHT_CORRECT"
  | "LIAR_CAUGHT_WRONG"
  | "LIAR_PHOTO_MISSING"
  | "VOID_MIN_VOTES"
  | "VOID_MIN_PHOTOS"
  | "VOID_PHOTO_SAFETY_BLOCK"
  | "VOID_AI_LIMIT_REACHED"
  | "VOID_PHOTO_AI_FAILURE"
  | "VOID_MIN_CHOICES"
  | "VOID_MIN_ARGUMENTS"
  | "VOID_NAMING_AI_FAILURE"
  | "RHY_FAILED"
  | "RHY_VOID_DISCONNECT";

export interface PrototypeSnapshot {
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
  readonly myLiarJob: string | null;
  readonly liarVoteCandidateIds: readonly string[];
  readonly myLiarVoteTargetId: string | null;
  readonly liarAccusedParticipantId: string | null;
  readonly liarGuess: string | null;
  readonly liarRolesRevealed: boolean;
  readonly myChoice: PrototypeBalanceSide | null;
  /** Mean across all valid choosers on each side; an omitted argument contributes 0. */
  readonly balanceAverageScoreA: number | null;
  readonly balanceAverageScoreB: number | null;
  /** Solo BAL rounds are flow practice and never change cumulative scores. */
  readonly balanceIsPractice: boolean;
  readonly balanceJudgeStage: "VERDICT" | null;
  /** Host-only, one-use card replacement before any round input is accepted. */
  readonly canSkipCard: boolean;
  readonly myPhotoConsentAccepted: boolean;
  readonly photoRevealDeadlineMs: number | null;
  /** Shared 3-2-1 reveal boundary. Result payloads remain hidden in clients before this time. */
  readonly resultRevealAtMs: number | null;
  /** Server-authoritative dwell length for sequential result disclosure. */
  readonly resultRevealStepMs: number | null;
  /** Number of rows disclosed one at a time before the final full result projection. */
  readonly resultRevealTotalCount: number | null;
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
        | "CARD_SKIP_UNAVAILABLE"
        | "INVALID_CHOICE"
        | "INVALID_VOTE"
        | "PHOTO_CONSENT_REQUIRED"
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
        | "STALE_TURN"
        | "INVALID_RHYTHM_INPUT";
    };
