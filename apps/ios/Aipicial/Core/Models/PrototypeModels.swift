import Foundation

enum GameID: String, Codable, CaseIterable, Identifiable, Sendable {
    case sal = "SAL"
    case acting = "ACT"
    case liar = "LIAR"
    case balance = "BAL"
    case cook = "COOK"
    case rhythm = "RHY"
    case naming = "NAM"
    case picture = "PIC"

    var id: String { rawValue }

    static let activeCases: [GameID] = [.acting, .balance, .cook, .naming, .picture]

    var isNaming: Bool { self == .naming || self == .picture }

    var title: String {
        switch self {
        case .acting: "AI 연기대결"
        case .balance: "지옥의 밸런스게임"
        case .cook: "오늘은 내가 요리사"
        case .rhythm: "딸기당근수박참외메론"
        case .sal: "이걸 살리네"
        case .liar: "직업 라이어"
        case .naming: "작명대회 · 이름 짓기"
        case .picture: "작명대회 · 그림 제목"
        }
    }
}

enum GameState: String, Codable, Sendable {
    case lobby = "LOBBY"
    case preparing = "PREPARING"
    case choosing = "CHOOSING"
    case capturing = "CAPTURING"
    case discussing = "DISCUSSING"
    case voting = "VOTING"
    case runoff = "RUNOFF"
    case guessing = "GUESSING"
    case answering = "ANSWERING"
    case judging = "JUDGING"
    case playing = "PLAYING"
    case results = "RESULTS"
    case finalResults = "FINAL_RESULTS"
}

enum BalanceSide: String, Codable, Sendable {
    case a = "A"
    case b = "B"
}

enum RhythmFruit: String, Codable, CaseIterable, Identifiable, Sendable {
    case strawberry = "STRAWBERRY"
    case carrot = "CARROT"
    case watermelon = "WATERMELON"
    case koreanMelon = "KOREAN_MELON"
    case melon = "MELON"

    var id: String { rawValue }
}

struct Participant: Codable, Identifiable, Equatable, Sendable {
    let participantId: String
    let displayName: String
    let seatOrdinal: Int
    let isHost: Bool
    let left: Bool
    let connected: Bool
    let totalStars: Int
    let submitted: Bool
    // Optional while an older playtest Worker drains. New snapshots always emit this.
    let roundEligible: Bool?
    let ready: Bool

    var id: String { participantId }
}

struct Standing: Codable, Identifiable, Equatable, Sendable {
    let participantId: String
    let displayName: String
    let seatOrdinal: Int
    let totalStars: Int
    let competitionRank: Int
    let left: Bool

    var id: String { participantId }
}

struct RhythmState: Codable, Equatable, Sendable {
    let phase: String
    let turnId: String
    let turnNumber: Int
    let currentParticipantId: String
    let nextParticipantId: String
    let level: Int
    let direction: String
    let bpm: Int
    let turnStartAtMs: Int64
    let beatCount: Int
    let layout: [RhythmFruit]
    let acceptedBeatIndices: [Int]
    let nextSequenceNo: Int
    let completedTurns: Int
    let failedParticipantId: String?
    let failureReason: String?
    let reconnectParticipantId: String?
    let reconnectDeadlineMs: Int64?
}

struct GameResult: Codable, Identifiable, Equatable, Sendable {
    let gameId: GameID
    let participantId: String
    let displayName: String
    let answer: String?
    let argument: String?
    let choiceSubmitted: Bool?
    let submitted: Bool?
    let side: BalanceSide?
    let total: Int?
    let persuasive: Int?
    let hardToRebut: Int?
    let novelAngle: Int?
    let concisePoint: Int?
    let topicClear: Int?
    let expression: Int?
    let creativeFun: Int?
    let competitionRank: Int?
    let stars: Int
    let feedback: String?
    let photoAvailable: Bool?
    let excluded: Bool?
    let resultReason: String?
    let isRepresentative: Bool?
    let ingredient: String?
    let passed: Bool?
    let forbiddenIngredientRejected: Bool?
    let reason: String?

    var id: String { "\(gameId.rawValue):\(participantId)" }
}

struct RoomSnapshot: Codable, Equatable, Sendable {
    let prototype: Bool
    let judgeMode: String
    let roomCode: String
    let serverSeq: Int
    let serverNowMs: Int64
    let meParticipantId: String
    let state: GameState
    let gameId: GameID?
    let roundNumber: Int
    let roundId: String?
    // Optional only while an older playtest Worker drains. New snapshots always emit it.
    let meRoundEligible: Bool?
    let prompt: String?
    let pictureUrl: String?
    let cookForbiddenIngredient: String?
    let optionA: String?
    let optionB: String?
    let myChoice: BalanceSide?
    let balanceAverageScoreA: Double?
    let balanceAverageScoreB: Double?
    // Optional while older playtest Workers drain; the server always emits this in new snapshots.
    let balanceIsPractice: Bool?
    let balanceJudgeStage: String?
    // Optional while an older playtest Worker drains.
    let canSkipCard: Bool?
    let myPhotoConsentAccepted: Bool
    let photoRevealDeadlineMs: Int64?
    // Optional while an older playtest Worker drains.
    let resultRevealAtMs: Int64?
    let resultRevealStepMs: Int64?
    let resultRevealTotalCount: Int?
    let resultRevealComplete: Bool?
    let requiredSubmissionCount: Int
    let roundOutcome: String?
    let deadlineMs: Int64?
    // ACT-only hard end for uploading the frame captured at deadlineMs.
    let photoUploadDeadlineMs: Int64?
    let minimumPlayers: Int
    let minimumValidAnswers: Int
    let participants: [Participant]
    let standings: [Standing]
    let results: [GameResult]
    let rhythm: RhythmState?

    var me: Participant? {
        participants.first { $0.participantId == meParticipantId }
    }
}

struct JoinResponse: Codable, Sendable {
    let roomCode: String
    let participantId: String
    let token: String
    let snapshot: RoomSnapshot
}

struct RoomSession: Codable, Equatable, Sendable {
    let roomCode: String
    let participantId: String
    let token: String
}
