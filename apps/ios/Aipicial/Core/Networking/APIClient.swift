import Foundation

enum APIClientError: LocalizedError, Equatable {
    case invalidResponse
    case server(code: String)

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            "서버 응답을 확인하지 못했어요."
        case let .server(code):
            Self.message(for: code)
        }
    }

    private static func message(for code: String) -> String {
        switch code {
        case "ROOM_NOT_FOUND": "방을 찾을 수 없어요. 코드를 다시 확인해주세요."
        case "ROOM_FULL": "이 방은 이미 \(PrototypeRoomLimits.maximumPlayers)명으로 가득 찼어요."
        case "ROOM_CLOSED": "이미 종료된 방이에요."
        case "PLAYTEST_CLOSED": "지금은 테스트 입장 시간이 아니에요."
        case "RATE_LIMITED": "요청이 너무 많아요. 잠시 뒤 다시 시도해주세요."
        case "PHOTO_GAMES_PAUSED": "사진 게임은 잠시 쉬고 있어요."
        case "AI_DISABLED": "AI 판정이 잠시 중단됐어요."
        case "BODY_TIMEOUT": "전송 시간이 초과됐어요. 다시 촬영해주세요."
        case "PAYLOAD_TOO_LARGE": "보낸 데이터가 너무 커요."
        case "INVALID_DISPLAY_NAME": "닉네임은 1~12자로 입력해주세요."
        case "MIN_PLAYERS": "이 게임을 시작할 인원이 부족해요."
        case "INVALID_GAME": "지원하지 않는 게임이에요."
        case "INVALID_CHOICE": "A 또는 B를 골라주세요."
        case "INVALID_VOTE": "투표할 항목을 다시 확인해 주세요."
        case "INVALID_ANSWER": "답변 내용을 확인하고 다시 제출해주세요."
        case "UNAUTHORIZED": "세션이 만료됐어요. 이름을 입력해 다시 들어가주세요."
        case "PLAYTEST_CONSENT_REQUIRED": "성인 확인과 Gemini 전송 동의가 모두 필요해요."
        case "NOT_READY": "모든 참가자가 리듬게임 준비를 눌러야 시작할 수 있어요."
        case "NOT_YOUR_TURN": "지금은 다른 사람 차례예요."
        case "PHOTO_CONSENT_REQUIRED": "사진 처리 동의가 먼저 필요해요."
        case "INVALID_PHOTO": "사진을 처리하지 못했어요. 다시 촬영해주세요."
        case "PHOTO_RETRY_PENDING": "이전 사진을 안전하게 지우는 중이에요. 잠시 뒤 다시 촬영해주세요."
        case "PHOTO_ATTEMPTS_EXHAUSTED": "이번 판의 사진 제출 기회를 모두 사용했어요."
        case "PHOTO_NOT_AVAILABLE": "사진 공개 시간이 끝났어요."
        case "DEADLINE_EXPIRED": "아쉽지만 입력 시간이 끝났어요."
        case "ALREADY_SUBMITTED": "이미 선택 또는 답변을 제출했어요."
        case "WAITING_FOR_ANSWERS": "아직 입력을 기다리는 참가자가 있어요."
        case "MIN_VALID_ANSWERS": "제출된 답변이 없어 이번 판을 판정할 수 없어요."
        case "STALE_TURN": "이미 지나간 차례의 입력이에요."
        case "NOT_HOST": "이 동작은 방장만 할 수 있어요."
        case "INVALID_STATE": "지금 단계에서는 할 수 없는 동작이에요."
        case "REQUEST_FAILED": "서버 요청에 실패했어요."
        case "NAME_NOT_ALLOWED": "닉네임에 쓸 수 없는 말이 있어요."
        case "ROOM_UNAVAILABLE": "이 방에는 들어갈 수 없어요."
        case "ACCESS_SUSPENDED": "지금은 이용할 수 없어요."
        case "REPORT_LIMIT": "신고가 너무 많아요. 잠시 뒤 다시 해주세요."
        case "INVALID_TARGET": "이미 나간 사람이에요."
        default: "요청을 처리하지 못했어요. (\(code))"
        }
    }
}

final class APIClient {
    private let configuration: AppConfiguration
    private let session: URLSession
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    init(configuration: AppConfiguration, session: URLSession? = nil) {
        self.configuration = configuration
        self.session = session ?? URLSession(configuration: .ephemeral)
    }

    func createRoom(identity: JoinIdentity) async throws -> JoinResponse {
        try await send(path: "dev/api/rooms", method: "POST", body: identity)
    }

    func joinRoom(code: String, identity: JoinIdentity) async throws -> JoinResponse {
        try await send(
            path: "dev/api/rooms/\(code.uppercased())/join",
            method: "POST",
            body: identity
        )
    }

    func snapshot(session roomSession: RoomSession) async throws -> RoomSnapshot {
        try await send(
            path: "dev/api/rooms/\(roomSession.roomCode)/snapshot",
            method: "GET",
            token: roomSession.token
        )
    }

    func start(game: GameID, session: RoomSession) async throws -> RoomSnapshot {
        try await action("start", body: StartBody(gameId: game), session: session)
    }


    func choose(_ side: BalanceSide, session: RoomSession) async throws -> RoomSnapshot {
        try await action("choice", body: ChoiceBody(side: side), session: session)
    }

    func answer(_ answer: String, session: RoomSession) async throws -> RoomSnapshot {
        try await action("answer", body: AnswerBody(answer: answer), session: session)
    }

    func vote(_ vote: GuessVote, session: RoomSession) async throws -> RoomSnapshot {
        try await action("vote", body: vote, session: session)
    }

    func choosePhotoParticipation(
        accepted: Bool,
        gameId: GameID,
        roundId: String,
        session: RoomSession
    ) async throws -> RoomSnapshot {
        try await action(
            "photo-consent",
            body: PhotoConsentBody(accepted: accepted, gameId: gameId.rawValue, roundId: roundId),
            session: session
        )
    }

    func uploadPhoto(_ jpeg: Data, session roomSession: RoomSession) async throws -> RoomSnapshot {
        var request = URLRequest(
            url: configuration.apiBaseURL.appending(
                path: "dev/api/rooms/\(roomSession.roomCode)/photo"
            )
        )
        request.httpMethod = "POST"
        request.setValue("Bearer \(roomSession.token)", forHTTPHeaderField: "Authorization")
        request.setValue("image/jpeg", forHTTPHeaderField: "Content-Type")
        request.setValue(String(jpeg.count), forHTTPHeaderField: "Content-Length")
        request.setValue(String(jpeg.count), forHTTPHeaderField: "X-Photo-Bytes")
        request.timeoutInterval = 7
        request.httpBody = jpeg
        // Photo submission is intentionally attempted once. An uncertain timeout must not
        // automatically send the same room photo a second time.
        return try await response(for: request)
    }

    func photoData(participantId: String, session roomSession: RoomSession) async throws -> Data {
        var request = URLRequest(
            url: configuration.apiBaseURL.appending(
                path: "dev/api/rooms/\(roomSession.roomCode)/photos/\(participantId)"
            )
        )
        request.httpMethod = "GET"
        request.setValue("Bearer \(roomSession.token)", forHTTPHeaderField: "Authorization")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIClientError.invalidResponse
        }
        guard (200..<300).contains(http.statusCode), !data.isEmpty else {
            throw APIClientError.server(code: "PHOTO_NOT_AVAILABLE")
        }
        return data
    }


    func report(
        targetParticipantId: String,
        reason: ReportReason,
        session roomSession: RoomSession
    ) async throws {
        let _: ReportResponse = try await send(
            path: "dev/api/rooms/\(roomSession.roomCode)/report",
            method: "POST",
            token: roomSession.token,
            body: ReportBody(targetParticipantId: targetParticipantId, reason: reason.rawValue)
        )
    }

    func kick(targetParticipantId: String, session: RoomSession) async throws -> RoomSnapshot {
        try await action("kick", body: TargetBody(targetParticipantId: targetParticipantId), session: session)
    }

    func deleteMyPhoto(session: RoomSession) async throws -> RoomSnapshot {
        try await action("photo-delete", body: EmptyBody(), session: session)
    }

    func judge(session: RoomSession) async throws -> RoomSnapshot {
        try await action("judge", body: EmptyBody(), session: session)
    }

    func returnToLobby(session: RoomSession) async throws -> RoomSnapshot {
        try await action("lobby", body: EmptyBody(), session: session)
    }

    func endParty(session: RoomSession) async throws -> RoomSnapshot {
        try await action("end", body: EmptyBody(), session: session)
    }

    func leave(session: RoomSession) async throws {
        let _: LeftResponse = try await send(
            path: "dev/api/rooms/\(session.roomCode)/leave",
            method: "POST",
            token: session.token,
            body: EmptyBody()
        )
    }

    private func action<Body: Encodable>(
        _ action: String,
        body: Body,
        session roomSession: RoomSession
    ) async throws -> RoomSnapshot {
        try await send(
            path: "dev/api/rooms/\(roomSession.roomCode)/\(action)",
            method: "POST",
            token: roomSession.token,
            body: body
        )
    }

    private func send<Response: Decodable>(
        path: String,
        method: String,
        token: String? = nil
    ) async throws -> Response {
        try await send(path: path, method: method, token: token, body: Optional<EmptyBody>.none)
    }

    private func send<Response: Decodable, Body: Encodable>(
        path: String,
        method: String,
        token: String? = nil,
        body: Body?
    ) async throws -> Response {
        var request = URLRequest(url: configuration.apiBaseURL.appending(path: path))
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            request.httpBody = try encoder.encode(body)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        return try await response(for: request)
    }

    private func response<Response: Decodable>(for request: URLRequest) async throws -> Response {
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIClientError.invalidResponse
        }
        guard (200..<300).contains(http.statusCode) else {
            let payload = try? decoder.decode(ErrorPayload.self, from: data)
            throw APIClientError.server(code: payload?.error ?? "REQUEST_FAILED")
        }
        do {
            return try decoder.decode(Response.self, from: data)
        } catch {
            throw APIClientError.invalidResponse
        }
    }
}

struct JoinIdentity: Codable, Sendable {
    let displayName: String
    let installId: String
    let ageConfirmed: Bool
    let aiConsentAccepted: Bool
}

private struct StartBody: Encodable { let gameId: GameID }
private struct ReadyBody: Encodable { let ready: Bool }
private struct ChoiceBody: Encodable { let side: BalanceSide }
private struct PhotoConsentBody: Encodable {
    let accepted: Bool
    let gameId: String
    let roundId: String
}
private struct AnswerBody: Encodable { let answer: String }
struct GuessVote: Encodable, Sendable {
    let roundId: String
    let turn: Int
    let optionId: String?
    let matches: [String: String]?

    init(roundId: String, turn: Int, optionId: String? = nil, matches: [String: String]? = nil) {
        self.roundId = roundId
        self.turn = turn
        self.optionId = optionId
        self.matches = matches
    }
}
private struct EmptyBody: Encodable {}
private struct ErrorPayload: Decodable { let error: String }
private struct LeftResponse: Decodable { let left: Bool }
private struct TargetBody: Encodable { let targetParticipantId: String }
private struct ReportBody: Encodable { let targetParticipantId: String; let reason: String }
private struct ReportResponse: Decodable { let reported: Bool }

/// Report reasons, in the order the report sheet lists them.
enum ReportReason: String, CaseIterable, Identifiable, Sendable {
    case abuse = "ABUSE"
    case sexual = "SEXUAL"
    case privacy = "PRIVACY"
    case harassment = "HARASSMENT"
    case aiFeedback = "AI_FEEDBACK"
    case other = "OTHER"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .abuse: "욕설·혐오 표현"
        case .sexual: "성적인 내용"
        case .privacy: "개인정보가 보여요"
        case .harassment: "괴롭힘·따돌림"
        case .aiFeedback: "AI 한마디가 부적절해요"
        case .other: "기타"
        }
    }
}
