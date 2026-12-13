import SwiftUI

struct RoomRootView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsLeave = false

    var body: some View {
        VStack(spacing: 0) {
            roomHeader
            Group {
                switch snapshot.state {
                case .lobby:
                    LobbyView(store: store, snapshot: snapshot)
                case .results, .finalResults:
                    ResultsView(store: store, snapshot: snapshot)
                case .choosing:
                    BalanceGameView(store: store, snapshot: snapshot)
                case .answering:
                    if snapshot.gameId == .cook {
                        CookGameView(store: store, snapshot: snapshot)
                    } else if snapshot.gameId?.isNaming == true || snapshot.gameId?.isGuess == true {
                        NamingGameView(store: store, snapshot: snapshot)
                    } else {
                        BalanceGameView(store: store, snapshot: snapshot)
                    }
                case .preparing, .capturing:
                    if snapshot.gameId == .objectHunt {
                        ObjectHuntGameView(store: store, snapshot: snapshot)
                    } else {
                        ActingGameView(store: store, snapshot: snapshot)
                    }
                case .judging:
                    JudgingView(snapshot: snapshot)
                case .voting, .playing:
                    if snapshot.gameId?.isGuess == true, let guess = snapshot.guess {
                        GuessGameView(store: store, snapshot: snapshot, guess: guess)
                            .id("\(snapshot.roundId ?? "")-\(snapshot.state.rawValue)-\(guess.turn)")
                    } else {
                        NativeGamePlaceholderView(snapshot: snapshot)
                    }
                default:
                    NativeGamePlaceholderView(snapshot: snapshot)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .tint(Theme.accentText)
        .confirmationDialog(
            "이 방에서 나갈까요?",
            isPresented: $confirmsLeave,
            titleVisibility: .visible
        ) {
            Button("방에서 나가기", role: .destructive) {
                Task { await store.leaveRoom() }
            }
            Button("취소", role: .cancel) {}
        }
        .task(id: deadlineTaskKey) {
            await store.advanceWhenDeadlineExpires(snapshot: snapshot)
        }
    }

    /// Web room head: the room code in the lobby, connection dot and leave button.
    private var roomHeader: some View {
        HStack(spacing: 8) {
            if snapshot.state == .lobby {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text("방")
                        .font(.subheadline)
                        .foregroundStyle(Theme.muted)
                    Text(snapshot.roomCode)
                        .font(.title.bold().monospacedDigit())
                        .tracking(1.5)
                        .foregroundStyle(Theme.ink)
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel("방 \(snapshot.roomCode)")
                .accessibilityIdentifier("roomCode")

                if let inviteURL = store.inviteURL(roomCode: snapshot.roomCode) {
                    ShareLink(
                        item: inviteURL,
                        subject: Text("AI피셜 초대"),
                        message: Text("AI피셜 방 \(snapshot.roomCode)에 들어와!")
                    ) {
                        Text("초대")
                    }
                    .buttonStyle(GhostButtonStyle())
                    .accessibilityLabel("초대 링크 보내기")
                }
            }
            Spacer()
            ConnectionStatusLabel(socket: store.roomSocket)
            Button("나가기") { confirmsLeave = true }
                .buttonStyle(GhostButtonStyle())
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
        .padding(.bottom, 8)
        .frame(minHeight: 52)
    }

    private var deadlineTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.state.rawValue):\(snapshot.deadlineMs ?? 0):\(snapshot.me?.isHost == true)"
    }
}

private struct ConnectionStatusLabel: View {
    @ObservedObject var socket: RoomSocket
    @State private var displayedState: DisplayedConnectionState = .connecting
    @State private var hasConnected = false

    var body: some View {
        Circle()
            .fill(displayedState == .connected ? Theme.positive : Theme.warning)
            .frame(width: 8, height: 8)
            .accessibilityLabel(displayedState.title)
        .task(id: socket.state) {
            await updateDisplayedState()
        }
    }

    private func updateDisplayedState() async {
        if socket.state == .connected {
            hasConnected = true
            displayedState = .connected
            return
        }
        guard hasConnected else {
            displayedState = .connecting
            return
        }

        // Keep a healthy-looking label through brief mobile network handoffs.
        displayedState = .connected
        try? await Task.sleep(for: .milliseconds(1_800))
        guard !Task.isCancelled, socket.state != .connected else { return }
        displayedState = .reconnecting
    }

    private enum DisplayedConnectionState: Equatable {
        case connecting
        case connected
        case reconnecting

        var title: String {
            switch self {
            case .connecting: "연결 중"
            case .connected: "실시간 연결"
            case .reconnecting: "재연결 중"
            }
        }

        var systemImage: String {
            self == .connected ? "wifi" : "wifi.exclamationmark"
        }
    }
}
