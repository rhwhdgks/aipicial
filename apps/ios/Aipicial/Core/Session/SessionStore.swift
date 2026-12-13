import Foundation
import SwiftUI
import UIKit

@MainActor
final class SessionStore: ObservableObject {
    @Published private(set) var session: RoomSession?
    @Published private(set) var snapshot: RoomSnapshot?
    @Published var objectCameraUsesFront = false
    @Published private(set) var isBusy = false
    @Published private(set) var isPhotoUploadUncertain = false
    @Published private(set) var errorMessage: String?
    @Published private(set) var pendingInviteCode: String?
    /// A short confirmation at the bottom of the screen ("신고했어요").
    @Published private(set) var toastMessage: String?
    /// Players this viewer reported in the current room; their answers stay hidden here.
    @Published private(set) var reportedParticipantIds: Set<String> = []

    let roomSocket = RoomSocket()

    private let configuration: AppConfiguration
    private let apiClient: APIClient
    private let sessionVault: SessionVault
    private var reconnectTask: Task<Void, Never>?
    private var reconnectAttempt = 0
    private var autoAdvanceKey: String?
    private(set) var serverClockOffsetMs: Int64 = 0
    private var bestClockRoundTripMs: Int64?
    private var photoUploadUncertainRoundId: String?
    private var resultRevealPollRoundId: String?
    private var toastTask: Task<Void, Never>?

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
        roomSocket.onReplaced = { [weak self] in
            self?.errorMessage = "다른 기기에서 같은 세션으로 연결해 이 기기의 연결을 종료했어요."
            self?.clearSession()
        }
        roomSocket.onClosedByRoom = { [weak self] reason in
            self?.clearSession()
            self?.showToast(reason == "removed" ? "방에서 내보내졌어요." : "방에서 나왔어요.")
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
        guard let normalizedCode = RoomInvite.normalize(code) else {
            errorMessage = "4자리 방 코드를 확인해주세요."
            return
        }
        await joinFlow(displayName: displayName) {
            try await apiClient.joinRoom(
                code: normalizedCode,
                identity: identity(
                    displayName: displayName,
                    ageConfirmed: ageConfirmed,
                    aiConsentAccepted: aiConsentAccepted
                )
            )
        }
    }

    func receiveInvite(_ url: URL) {
        guard session == nil, let code = RoomInvite.code(from: url) else { return }
        pendingInviteCode = code
    }

    func consumePendingInviteCode() {
        pendingInviteCode = nil
    }

    func inviteURL(roomCode: String) -> URL? {
        configuration.inviteURL(roomCode: roomCode)
    }

    func legalURL(_ page: LegalPage) -> URL {
        configuration.legalURL(page)
    }

    // MARK: Report, remove, delete my photo

    /// Why a player's answer is hidden for this viewer, or nil when it is shown.
    func hiddenLabel(for participantId: String) -> String? {
        guard let snapshot, participantId != snapshot.meParticipantId else { return nil }
        if reportedParticipantIds.contains(participantId) { return "신고해서 가린 답이에요" }
        return nil
    }

    func report(participantId: String, reason: ReportReason) async -> Bool {
        guard let session, !isBusy else { return false }
        isBusy = true
        defer { isBusy = false }
        do {
            try await apiClient.report(targetParticipantId: participantId, reason: reason, session: session)
            reportedParticipantIds.insert(participantId)
            showToast("신고했어요")
            return true
        } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
            clearSession()
        } catch {
            present(error)
        }
        return false
    }

    func kick(participantId: String) async {
        await mutate { try await apiClient.kick(targetParticipantId: participantId, session: $0) }
    }

    func deleteMyPhoto() async {
        if await mutate(operation: { try await apiClient.deleteMyPhoto(session: $0) }) {
            showToast("사진을 지웠어요")
        }
    }

    func showToast(_ message: String) {
        toastTask?.cancel()
        toastMessage = message
        UIAccessibility.post(notification: .announcement, argument: message)
        toastTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(2_400))
            guard !Task.isCancelled else { return }
            self?.toastMessage = nil
        }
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

    func submitMatches(_ picks: [String: String], in round: RoomSnapshot) async {
        guard let current = snapshot, let roundId = round.roundId, let turn = round.guess?.turn,
              current.roomCode == round.roomCode, current.roundId == roundId,
              let deadline = current.deadlineMs, serverNowMs() < deadline,
              current.guess?.turn == turn, current.canSubmitMatches(picks) else { return }
        let vote = GuessVote(roundId: roundId, turn: turn, matches: picks)
        await mutate(recoverInvalidState: true) { try await apiClient.vote(vote, session: $0) }
    }

    func vote(for optionId: String, in round: RoomSnapshot) async {
        guard let current = snapshot, let roundId = round.roundId, let turn = round.guess?.turn,
              current.roomCode == round.roomCode, current.roundId == roundId,
              let deadline = current.deadlineMs, serverNowMs() < deadline,
              current.guess?.turn == turn, current.canVote(for: optionId) else { return }
        let vote = GuessVote(roundId: roundId, turn: turn, optionId: optionId)
        await mutate(recoverInvalidState: true) { try await apiClient.vote(vote, session: $0) }
    }

    func pictureURL(path: String?) -> URL? {
        guard let path, !path.isEmpty,
              let url = URL(string: path, relativeTo: configuration.apiBaseURL)?.absoluteURL,
              url.scheme == configuration.apiBaseURL.scheme,
              url.host == configuration.apiBaseURL.host,
              url.port == configuration.apiBaseURL.port else { return nil }
        return url
    }

    func judge() async {
        await mutate(
            recoverInvalidState: true,
            operation: { try await apiClient.judge(session: $0) }
        )
    }

    func canUsePhotoCamera(for round: RoomSnapshot) -> Bool {
        guard let snapshot else { return false }
        return snapshot.matchesPhotoRound(round) && snapshot.canUsePhotoCamera && !isPhotoUploadUncertain
    }

    @discardableResult
    func choosePhotoParticipation(_ accepted: Bool, for round: RoomSnapshot) async -> Bool {
        guard let snapshot, snapshot.matchesPhotoRound(round), snapshot.canChoosePhotoParticipation,
              !isPhotoUploadUncertain, let deadline = snapshot.deadlineMs, deadline > serverNowMs(),
              !accepted || snapshot.photoGamesPaused != true,
              let game = round.gameId, let roundId = round.roundId else {
            return false
        }
        return await mutate(recoverInvalidState: true) { session in
            try await apiClient.choosePhotoParticipation(
                accepted: accepted, gameId: game, roundId: roundId, session: session
            )
        }
    }

    func uploadPhoto(_ jpeg: Data) async -> Bool {
        guard jpeg.count <= 512_000 else {
            errorMessage = "사진 용량이 500KB를 넘었어요."
            return false
        }
        guard let session, !isBusy, !isPhotoUploadUncertain else { return false }
        let uploadRoundId = snapshot?.roundId
        isBusy = true
        isPhotoUploadUncertain = false
        photoUploadUncertainRoundId = nil
        defer { isBusy = false }
        do {
            let requestStartedAtMs = localNowMs()
            let incoming = try await apiClient.uploadPhoto(jpeg, session: session)
            let responseReceivedAtMs = localNowMs()
            accept(
                incoming,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2,
                clockRoundTripMs: responseReceivedAtMs - requestStartedAtMs
            )
            return true
        } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
            clearSession()
        } catch let error as APIClientError {
            switch error {
            case .server(let code) where code != "REQUEST_FAILED":
                // A server error is a definitive response. The server may allow the documented
                // second claim after its prior object deletion completes.
                present(error)
            case .server, .invalidResponse:
                // An unreadable response or a generic request failure cannot prove whether the
                // server stored the body. Fence the round that actually initiated this upload,
                // even if a newer snapshot arrived while the request was in flight.
                isPhotoUploadUncertain = true
                photoUploadUncertainRoundId = uploadRoundId
                errorMessage = "사진 접수 결과가 불확실해 같은 사진은 다시 보내지 않습니다. 서버 상태를 확인합니다."
            }
            await refreshAndConnect()
        } catch {
            // A transport timeout cannot prove whether the server stored the body. Keep this
            // round locked and refresh only; never resend the same private photo automatically.
            isPhotoUploadUncertain = true
            photoUploadUncertainRoundId = uploadRoundId
            errorMessage = "사진 접수 결과가 불확실해 같은 사진은 다시 보내지 않습니다. 서버 상태를 확인합니다."
            await refreshAndConnect()
        }
        return false
    }


    func photoData(participantId: String) async throws -> Data {
        guard let session else { throw APIClientError.server(code: "UNAUTHORIZED") }
        return try await apiClient.photoData(participantId: participantId, session: session)
    }

    func serverNowMs() -> Int64 {
        Int64(Date().timeIntervalSince1970 * 1_000) + serverClockOffsetMs
    }

    func pollResultReveal(roundId: String) async {
        guard resultRevealPollRoundId != roundId else { return }
        resultRevealPollRoundId = roundId
        defer {
            if resultRevealPollRoundId == roundId {
                resultRevealPollRoundId = nil
            }
        }
        while !Task.isCancelled {
            guard let current = snapshot,
                  current.roundId == roundId,
                  current.state == .results,
                  current.resultRevealComplete != true,
                  let revealAtMs = current.resultRevealAtMs,
                  let stepMs = current.resultRevealStepMs,
                  let totalCount = current.resultRevealTotalCount,
                  let session else {
                return
            }
            let visibleCount = min(current.results.count, totalCount)
            let nextBoundaryMs = current.resultRevealNextAtMs ?? (revealAtMs + Int64(visibleCount) * stepMs)
            let waitMs = max(0, nextBoundaryMs - serverNowMs()) + 75
            if waitMs > 0 {
                do {
                    try await Task.sleep(for: .milliseconds(waitMs))
                } catch {
                    return
                }
            }
            guard !Task.isCancelled,
                  snapshot?.roundId == roundId,
                  snapshot?.state == .results else {
                return
            }
            do {
                let requestStartedAtMs = localNowMs()
                let incoming = try await apiClient.snapshot(session: session)
                let responseReceivedAtMs = localNowMs()
                accept(
                    incoming,
                    clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2,
                    clockRoundTripMs: responseReceivedAtMs - requestStartedAtMs
                )
            } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
                clearSession()
                return
            } catch {
                do {
                    try await Task.sleep(for: .milliseconds(500))
                } catch {
                    return
                }
            }
        }
    }

    func returnToLobby() async {
        await mutate { try await apiClient.returnToLobby(session: $0) }
    }

    func endParty() async {
        await mutate { try await apiClient.endParty(session: $0) }
    }

    func createNextRoom() async {
        guard let displayName = snapshot?.me?.displayName else { return }
        let previousSession = session
        await joinFlow(displayName: displayName) {
            try await apiClient.createRoom(
                identity: identity(
                    displayName: displayName,
                    ageConfirmed: true,
                    aiConsentAccepted: true
                )
            )
        }
        // Like the web, close the old room once the new one is open so its photos are cleaned up.
        if let previousSession, session != nil, session != previousSession {
            _ = try? await apiClient.endParty(session: previousSession)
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

    func advanceWhenDeadlineExpires(snapshot expected: RoomSnapshot) async {
        if expected.gameId?.isGuess == true, [.answering, .judging, .voting, .playing].contains(expected.state) {
            await refreshGuessAfterDeadline(expected)
            return
        }
        guard expected.me?.isHost == true,
              let visibleDeadlineMs = expected.deadlineMs,
              let roundId = expected.roundId,
              [.choosing, .capturing, .answering].contains(expected.state) else {
            return
        }
        let deadlineMs = expected.state == .capturing && expected.gameId == .acting
            ? expected.photoUploadDeadlineMs ?? visibleDeadlineMs
            : visibleDeadlineMs
        let key = "\(roundId):\(expected.state.rawValue)"
        guard autoAdvanceKey != key else { return }
        let waitMs = max(0, deadlineMs - serverNowMs()) + 150
        if waitMs > 0 {
            try? await Task.sleep(for: .milliseconds(waitMs))
        }
        guard !Task.isCancelled,
              snapshot?.roundId == roundId,
              snapshot?.state == expected.state else {
            return
        }
        guard autoAdvanceKey != key else { return }
        autoAdvanceKey = key
        await mutate(
            recoverInvalidState: true,
            operation: { try await apiClient.judge(session: $0) }
        )
    }

    /// The server advances the ballot. Refresh if we missed its WebSocket update.
    private func refreshGuessAfterDeadline(_ expected: RoomSnapshot) async {
        guard let deadline = expected.deadlineMs, let session else { return }
        var waitMs = max(0, deadline - serverNowMs()) + 150
        while !Task.isCancelled {
            do {
                try await Task.sleep(for: .milliseconds(waitMs))
                guard snapshot?.roomCode == expected.roomCode, snapshot?.roundId == expected.roundId,
                      snapshot?.state == expected.state, snapshot?.deadlineMs == deadline else { return }
                let incoming = try await apiClient.snapshot(session: session)
                guard !Task.isCancelled, self.session == session else { return }
                accept(incoming)
            } catch let APIClientError.server(code) where code == "UNAUTHORIZED" || code == "NOT_FOUND" {
                if !Task.isCancelled, self.session == session { clearSession() }
                return
            } catch {
                if Task.isCancelled { return }
            }
            waitMs = 1_000
        }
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
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2,
                clockRoundTripMs: responseReceivedAtMs - requestStartedAtMs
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

    @discardableResult
    private func mutate(
        recoverInvalidState: Bool = false,
        operation: (RoomSession) async throws -> RoomSnapshot
    ) async -> Bool {
        guard let session, !isBusy else { return false }
        isBusy = true
        defer { isBusy = false }
        do {
            let requestStartedAtMs = localNowMs()
            let incoming = try await operation(session)
            let responseReceivedAtMs = localNowMs()
            accept(
                incoming,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2,
                clockRoundTripMs: responseReceivedAtMs - requestStartedAtMs
            )
            return true
        } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
            clearSession()
        } catch let APIClientError.server(code) where recoverInvalidState && code == "INVALID_STATE" {
            await refreshAndConnect()
        } catch {
            present(error)
        }
        return false
    }

    private func refreshAndConnect() async {
        guard let session else { return }
        do {
            let requestStartedAtMs = localNowMs()
            let incoming = try await apiClient.snapshot(session: session)
            let responseReceivedAtMs = localNowMs()
            accept(
                incoming,
                clockReferenceMs: (requestStartedAtMs + responseReceivedAtMs) / 2,
                clockRoundTripMs: responseReceivedAtMs - requestStartedAtMs
            )
            reconnectAttempt = 0
            connectSocket()
        } catch let APIClientError.server(code) where code == "UNAUTHORIZED" {
            clearSession()
        } catch let APIClientError.server(code) where code == "NOT_FOUND" {
            clearSession()
            showToast("방에서 나왔어요.")
        } catch {
            present(error)
            scheduleReconnect()
        }
    }

    private func accept(
        _ incoming: RoomSnapshot,
        clockReferenceMs: Int64? = nil,
        clockRoundTripMs: Int64? = nil
    ) {
        guard incoming.prototype else { return }
        if let snapshot, snapshot.roomCode == incoming.roomCode,
           incoming.serverSeq < snapshot.serverSeq {
            return
        }
        if let clockReferenceMs, let clockRoundTripMs,
           bestClockRoundTripMs == nil || clockRoundTripMs <= bestClockRoundTripMs! {
            serverClockOffsetMs = incoming.serverNowMs - clockReferenceMs
            bestClockRoundTripMs = clockRoundTripMs
        }
        if snapshot?.gameId != incoming.gameId { objectCameraUsesFront = false }
        if snapshot?.roomCode != incoming.roomCode { reportedParticipantIds = [] }
        snapshot = incoming
        if incoming.state != .capturing || incoming.me?.submitted == true ||
            incoming.roundId != photoUploadUncertainRoundId {
            isPhotoUploadUncertain = false
            photoUploadUncertainRoundId = nil
        }
        if incoming.state == .lobby || incoming.state == .results || incoming.state == .finalResults {
            autoAdvanceKey = nil
        }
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
        objectCameraUsesFront = false
        reconnectAttempt = 0
        autoAdvanceKey = nil
        isPhotoUploadUncertain = false
        photoUploadUncertainRoundId = nil
        bestClockRoundTripMs = nil
        resultRevealPollRoundId = nil
        reportedParticipantIds = []
    }

    private func present(_ error: Error) {
        // A request cut short because the screen moved on is not an error to show.
        if error is CancellationError { return }
        if (error as? URLError)?.code == .cancelled { return }
        errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
    }
}
