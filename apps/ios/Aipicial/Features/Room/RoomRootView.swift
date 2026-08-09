import SwiftUI

struct RoomRootView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    var body: some View {
        NavigationStack {
            Group {
                switch snapshot.state {
                case .lobby:
                    LobbyView(store: store, snapshot: snapshot)
                case .results, .finalResults:
                    ResultsView(store: store, snapshot: snapshot)
                case .choosing, .answering:
                    BalanceGameView(store: store, snapshot: snapshot)
                case .playing:
                    RhythmGameView(store: store, snapshot: snapshot)
                case .capturing:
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
                        Task { await store.leaveRoom() }
                    }
                }
            }
        }
        .tint(.pink)
    }
}

private struct ConnectionStatusLabel: View {
    @ObservedObject var socket: RoomSocket

    var body: some View {
        Label(
            socket.state == .connected ? "연결됨" : "재연결 중",
            systemImage: socket.state == .connected ? "wifi" : "wifi.exclamationmark"
        )
        .font(.caption)
    }
}
