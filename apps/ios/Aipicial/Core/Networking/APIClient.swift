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
        case "ROOM_NOT_FOUND": "방을 찾을 수 없어요."
        case "ROOM_FULL": "방이 가득 찼어요."
        case "ROOM_CLOSED": "이미 종료된 방이에요."
        case "UNAUTHORIZED": "세션이 만료됐어요."
        case "PLAYTEST_CONSENT_REQUIRED": "성인 확인과 AI 전송 동의가 필요해요."
        case "NOT_READY": "모든 참가자가 리듬게임 준비를 눌러야 해요."
        case "NOT_YOUR_TURN": "지금은 다른 참가자의 차례예요."
        case "PHOTO_CONSENT_REQUIRED": "이 판의 사진 처리 동의가 필요해요."
        case "INVALID_PHOTO": "사진을 처리하지 못했어요. 다시 촬영해주세요."
        case "PHOTO_NOT_AVAILABLE": "사진 공개 시간이 끝났어요."
        case "DEADLINE_EXPIRED": "제출 시간이 끝났어요."
        case "ALREADY_SUBMITTED": "이미 이번 판의 입력을 제출했어요."
        case "INVALID_RHYTHM_INPUT": "박자 입력을 확인하지 못했어요."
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

    func setRhythmReady(_ ready: Bool, session: RoomSession) async throws -> RoomSnapshot {
        try await action("rhythm-ready", body: ReadyBody(ready: ready), session: session)
    }

    func choose(_ side: BalanceSide, session: RoomSession) async throws -> RoomSnapshot {
        try await action("choice", body: ChoiceBody(side: side), session: session)
    }

    func answer(_ answer: String, session: RoomSession) async throws -> RoomSnapshot {
        try await action("answer", body: AnswerBody(answer: answer), session: session)
    }

    func acceptPhotoConsent(session: RoomSession) async throws -> RoomSnapshot {
        try await action(
            "photo-consent",
            body: PhotoConsentBody(accepted: true),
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
        request.httpBody = jpeg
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

    func rhythmTap(
        turnId: String,
        fruit: RhythmFruit,
        sequenceNo: Int,
        inputAtMs: Int64,
        session: RoomSession
    ) async throws -> RoomSnapshot {
        try await action(
            "rhythm-tap",
            body: RhythmTapBody(
                turnId: turnId,
                fruit: fruit,
                sequenceNo: sequenceNo,
                inputAtMs: inputAtMs
            ),
            session: session
        )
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
private struct PhotoConsentBody: Encodable { let accepted: Bool }
private struct AnswerBody: Encodable { let answer: String }
private struct RhythmTapBody: Encodable {
    let turnId: String
    let fruit: RhythmFruit
    let sequenceNo: Int
    let inputAtMs: Int64
}
private struct EmptyBody: Encodable {}
private struct ErrorPayload: Decodable { let error: String }
private struct LeftResponse: Decodable { let left: Bool }
