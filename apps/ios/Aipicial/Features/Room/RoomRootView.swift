import SwiftUI

struct RoomRootView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsLeave = false

    var body: some View {
        NavigationStack {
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
                    } else if snapshot.gameId?.isNaming == true {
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
                default:
                    NativeGamePlaceholderView(snapshot: snapshot)
                }
            }
            .navigationTitle("방 \(snapshot.roomCode)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    ConnectionStatusLabel(socket: store.roomSocket)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("나가기", role: .destructive) {
                        confirmsLeave = true
                    }
                }
            }
        }
        .tint(.pink)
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

    private var deadlineTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.state.rawValue):\(snapshot.deadlineMs ?? 0):\(snapshot.me?.isHost == true)"
    }
}

private struct ConnectionStatusLabel: View {
    @ObservedObject var socket: RoomSocket
    @State private var displayedState: DisplayedConnectionState = .connecting
    @State private var hasConnected = false

    var body: some View {
        Label(
            displayedState.title,
            systemImage: displayedState.systemImage
        )
        .font(.caption)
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
