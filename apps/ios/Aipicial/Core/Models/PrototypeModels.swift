import Foundation

enum PrototypeRoomLimits {
    static let maximumPlayers = 8
}

enum GameID: String, Codable, CaseIterable, Identifiable, Sendable {
    case acting = "ACT"
    case objectHunt = "OBJ"
    case balance = "BAL"
    case cook = "COOK"
    case naming = "NAM"
    case picture = "PIC"
    case who = "WHO"
    case find = "FIND"

    var id: String { rawValue }

    static let activeCases: [GameID] = [.acting, .objectHunt, .balance, .cook, .naming, .picture, .who, .find]

    var isPhoto: Bool { self == .acting || self == .objectHunt }

    var isNaming: Bool { self == .naming || self == .picture }
    var isGuess: Bool { self == .who || self == .find }
    var usesPicturePrompt: Bool { self == .picture || self == .find }
    var minimumPlayers: Int { self == .who ? 3 : self == .find ? 2 : 1 }

    var title: String {
        switch self {
        case .acting: "AI 연기대결"
        case .objectHunt: "그거 찍어와"
        case .balance: "지옥의 밸런스게임"
        case .cook: "오늘은 내가 요리사"
        case .naming: "이름 짓기"
        case .picture: "그림 제목 짓기"
        case .who: "이거 누가 씀?"
        case .find: "AI를 찾아라"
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
    let objectName: String?
    let englishName: String?
    let objectKind: String?
    let matchesCondition: Bool?
    let duplicateCount: Int?
    let passed: Bool?
    let forbiddenIngredientRejected: Bool?
    let reason: String?
    /// The server hid this answer and its AI line (a severe word or the judge's flag).
    let hidden: Bool?

    var id: String { "\(gameId.rawValue):\(participantId)" }
}

struct GuessRound: Codable, Equatable, Sendable {
    struct Option: Codable, Equatable, Identifiable, Sendable {
        let id: String
        let text: String
        let mine: Bool
        let votes: Int?
    }

    struct Answer: Codable, Equatable, Identifiable, Sendable {
        let id: String
        let text: String
    }

    struct Result: Codable, Equatable, Identifiable, Sendable {
        let participantId: String?
        let displayName: String
        let answer: String
        let feedback: String
        let votes: Int
        let correct: Bool
        let stars: Int
        let submitted: Bool?
        let missedAuthors: [String]?

        // FIND includes exactly one AI title with no participant ID.
        var id: String? { participantId }
    }

    let turn: Int
    let turnCount: Int
    let answers: [Answer]?
    let matchCount: Int?
    let myMatches: [String: String]?
    let answer: String?
    let options: [Option]
    let canVote: Bool
    let myVote: String?
    let isAuthor: Bool
    let authorId: String?
    let feedback: String?
    let results: [Result]

    func rank(of result: Result) -> Int? {
        guard result.participantId != nil, result.submitted != false else { return nil }
        return 1 + results.filter { $0.participantId != nil && $0.submitted != false && $0.stars > result.stars }.count
    }

    func sharesRank(_ result: Result) -> Bool {
        guard result.participantId != nil, result.submitted != false else { return false }
        return results.contains {
            $0.participantId != nil && $0.participantId != result.participantId &&
            $0.submitted != false && $0.stars == result.stars
        }
    }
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
    let photoGamesPaused: Bool?
    let myPhotoConsentAccepted: Bool
    let photoRevealDeadlineMs: Int64?
    // Optional while an older playtest Worker drains.
    let resultRevealAtMs: Int64?
    let resultRevealStepMs: Int64?
    let resultRevealTotalCount: Int?
    let resultRevealBatchSize: Int?
    let resultRevealNextAtMs: Int64?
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
    let guess: GuessRound?

    func canSubmitMatches(_ picks: [String: String]) -> Bool {
        guard state == .voting, gameId == .who, let guess, guess.canVote,
              guess.myMatches == nil, let answers = guess.answers, !answers.isEmpty,
              answers.count == picks.count, Set(answers.map(\.id)) == Set(picks.keys),
              Set(picks.values).count == picks.count else { return false }
        return Set(guess.options.map(\.id)) == Set(picks.values) && !picks.values.contains(meParticipantId)
    }

    func canVote(for optionId: String) -> Bool {
        guard state == .voting, gameId?.isGuess == true, let guess,
              guess.answers == nil, guess.canVote, guess.myVote == nil, gameId != .who || !guess.isAuthor else { return false }
        return guess.options.contains { $0.id == optionId && !$0.mine }
    }

    var canChoosePhotoParticipation: Bool {
        state == .capturing && gameId?.isPhoto == true && roundId != nil &&
            meRoundEligible == true && me?.submitted == false
    }

    var canUsePhotoCamera: Bool {
        canChoosePhotoParticipation && myPhotoConsentAccepted && photoGamesPaused != true
    }

    func matchesPhotoRound(_ expected: RoomSnapshot) -> Bool {
        roomCode == expected.roomCode && meParticipantId == expected.meParticipantId &&
            gameId == expected.gameId && roundId != nil && roundId == expected.roundId
    }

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
