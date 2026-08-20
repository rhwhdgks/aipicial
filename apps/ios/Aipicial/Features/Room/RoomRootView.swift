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
                    } else {
                        BalanceGameView(store: store, snapshot: snapshot)
                    }
                case .playing:
                    RhythmGameView(store: store, snapshot: snapshot)
                case .preparing, .capturing:
                    ActingGameView(store: store, snapshot: snapshot)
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

    var body: some View {
        Label(
            socket.state == .connected ? "실시간 연결" : "재연결 중",
            systemImage: socket.state == .connected ? "wifi" : "wifi.exclamationmark"
        )
        .font(.caption)
    }
}
