import Foundation
import SwiftUI

@MainActor
final class SessionStore: ObservableObject {
    @Published private(set) var session: RoomSession?
    @Published private(set) var snapshot: RoomSnapshot?
    @Published private(set) var isBusy = false
    @Published private(set) var errorMessage: String?

    let roomSocket = RoomSocket()

    private let configuration: AppConfiguration
    private let apiClient: APIClient
    private let sessionVault: SessionVault
    private var reconnectTask: Task<Void, Never>?
    private var reconnectAttempt = 0
    private(set) var serverClockOffsetMs: Int64 = 0

    var isShowingError: Binding<Bool> {
        Binding(
            get: { self.errorMessage != nil },
            set: { if !$0 { self.errorMessage = nil } }
        )
    }

    init(
        configuration: AppConfiguration,
        apiClient: APIClient,
        sessionVault: SessionVault
    ) {
        self.configuration = configuration
        self.apiClient = apiClient
        self.sessionVault = sessionVault
        session = sessionVault.loadSession()

        roomSocket.onSnapshot = { [weak self] snapshot in
            self?.accept(snapshot)
        }
        roomSocket.onDisconnect = { [weak self] in
            self?.scheduleReconnect()
        }

        if session != nil {
            Task { await refreshAndConnect() }
        }
    }

    func createRoom(displayName: String, ageConfirmed: Bool, aiConsentAccepted: Bool) async {
        await joinFlow(displayName: displayName) {
            try await apiClient.createRoom(
                identity: identity(
                    displayName: displayName,
                    ageConfirmed: ageConfirmed,
                    aiConsentAccepted: aiConsentAccepted
                )
            )
        }
    }

    func joinRoom(
        code: String,
        displayName: String,
        ageConfirmed: Bool,
        aiConsentAccepted: Bool
    ) async {
        await joinFlow(displayName: displayName) {
            try await apiClient.joinRoom(
                code: code,
                identity: identity(
                    displayName: displayName,
                    ageConfirmed: ageConfirmed,
                    aiConsentAccepted: aiConsentAccepted
                )
            )
        }
    }

    func setRhythmReady(_ ready: Bool) async {
        await mutate { try await apiClient.setRhythmReady(ready, session: $0) }
    }

    func start(_ game: GameID) async {
        await mutate { try await apiClient.start(game: game, session: $0) }
    }

    func choose(_ side: BalanceSide) async {
        await mutate { try await apiClient.choose(side, session: $0) }
    }

    func submitAnswer(_ answer: String) async {
        await mutate { try await apiClient.answer(answer, session: $0) }
    }

    func judge() async {
        await mutate { try await apiClient.judge(session: $0) }
    }

    func acceptPhotoConsent() async {
        await mutate { try await apiClient.acceptPhotoConsent(session: $0) }
    }

    func uploadPhoto(_ jpeg: Data) async -> Bool {
        guard jpeg.count <= 512_000 else {
            errorMessage = "사진 용량이 500KB를 넘었어요."
            return false
        }
        var succeeded = false
        await mutate {
            let snapshot = try await apiClient.uploadPhoto(jpeg, session: $0)
            succeeded = true
            return snapshot
        }
        return succeeded
    }

    func rhythmTap(
        turnId: String,
        fruit: RhythmFruit,
        sequenceNo: Int,
        inputAtMs: Int64
    ) async {
        guard let session else { return }
        do {
            accept(
                try await apiClient.rhythmTap(
                    turnId: turnId,
                    fruit: fruit,
                    sequenceNo: sequenceNo,
                    inputAtMs: inputAtMs,
                    session: session
                )
            )
        } catch let APIClientError.server(code) where code == "STALE_TURN" {
            await refreshAndConnect()
        } catch {
            present(error)
        }
    }

    func photoData(participantId: String) async throws -> Data {
        guard let session else { throw APIClientError.server(code: "UNAUTHORIZED") }
        return try await apiClient.photoData(participantId: participantId, session: session)
    }

    func serverNowMs() -> Int64 {
        Int64(Date().timeIntervalSince1970 * 1_000) + serverClockOffsetMs
    }

    func returnToLobby() async {
        await mutate { try await apiClient.returnToLobby(session: $0) }
    }

    func endParty() async {
        await mutate { try await apiClient.endParty(session: $0) }
    }

    func createNextRoom() async {
        guard let displayName = snapshot?.me?.displayName else { return }
        await joinFlow(displayName: displayName) {
            try await apiClient.createRoom(
                identity: identity(
                    displayName: displayName,
                    ageConfirmed: true,
                    aiConsentAccepted: true
                )
            )
        }
    }

    func leaveRoom() async {
        guard let session else { return }
        isBusy = true
        defer { isBusy = false }
        do {
            try await apiClient.leave(session: session)
        } catch {
            // Local credentials are still removed so an expired room cannot trap the UI.
        }
        clearSession()
    }

    func clearError() {
        errorMessage = nil
    }

    func handleScenePhase(_ phase: ScenePhase) {
        switch phase {
        case .active:
            Task { await refreshAndConnect() }
        case .inactive, .background:
            reconnectTask?.cancel()
            roomSocket.disconnect()
        @unknown default:
            break
        }
    }

    private func joinFlow(
        displayName: String,
        operation: () async throws -> JoinResponse
    ) async {
        guard !isBusy else { return }
        let trimmedName = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else {
            errorMessage = "닉네임을 입력해주세요."
            return
        }
        isBusy = true
        defer { isBusy = false }
        do {
            let requestStartedAtMs = localNowMs()
            let response = try await operation()
            let responseReceivedAtMs = localNowMs()
            let nextSession = RoomSession(
                roomCode: response.roomCode,
                participantId: response.participantId,
                token: response.token
            )
            try sessionVault.saveSession(nextSession)
            UserDefaults.standard.set(trimmedName, forKey: "display-name")
            session = nextSession
            accept(
                response.snapshot,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2
            )
            connectSocket()
        } catch {
            present(error)
        }
    }

    private func identity(
        displayName: String,
        ageConfirmed: Bool,
        aiConsentAccepted: Bool
    ) -> JoinIdentity {
        JoinIdentity(
            displayName: displayName.trimmingCharacters(in: .whitespacesAndNewlines),
            installId: sessionVault.installId(),
            ageConfirmed: ageConfirmed,
            aiConsentAccepted: aiConsentAccepted
        )
    }

    private func mutate(_ operation: (RoomSession) async throws -> RoomSnapshot) async {
        guard let session, !isBusy else { return }
        isBusy = true
        defer { isBusy = false }
        do {
            let requestStartedAtMs = localNowMs()
            let incoming = try await operation(session)
            let responseReceivedAtMs = localNowMs()
            accept(
                incoming,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2
            )
        } catch {
            present(error)
        }
    }

    private func refreshAndConnect() async {
        guard let session else { return }
        do {
            let requestStartedAtMs = localNowMs()
            let incoming = try await apiClient.snapshot(session: session)
            let responseReceivedAtMs = localNowMs()
            accept(
                incoming,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2
            )
            reconnectAttempt = 0
            connectSocket()
        } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
            clearSession()
        } catch {
            present(error)
            scheduleReconnect()
        }
    }

    private func accept(_ incoming: RoomSnapshot, clockReferenceMs: Int64? = nil) {
        guard incoming.prototype else { return }
        if let snapshot, snapshot.roomCode == incoming.roomCode,
           incoming.serverSeq < snapshot.serverSeq {
            return
        }
        if let clockReferenceMs {
            serverClockOffsetMs = incoming.serverNowMs - clockReferenceMs
        }
        snapshot = incoming
    }

    private func localNowMs() -> Int64 {
        Int64(Date().timeIntervalSince1970 * 1_000)
    }

    private func connectSocket() {
        guard let session,
              let url = configuration.webSocketURL(
                roomCode: session.roomCode,
                token: session.token
              ) else { return }
        reconnectTask?.cancel()
        roomSocket.connect(url: url)
    }

    private func scheduleReconnect() {
        guard session != nil, reconnectTask == nil else { return }
        let delay = min(10.0, 0.8 * pow(2.0, Double(reconnectAttempt)))
        reconnectAttempt += 1
        reconnectTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(delay))
            guard !Task.isCancelled else { return }
            self?.reconnectTask = nil
            await self?.refreshAndConnect()
        }
    }

    private func clearSession() {
        reconnectTask?.cancel()
        reconnectTask = nil
        roomSocket.disconnect()
        sessionVault.clearSession()
        session = nil
        snapshot = nil
        reconnectAttempt = 0
    }

    private func present(_ error: Error) {
        errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
    }
}
