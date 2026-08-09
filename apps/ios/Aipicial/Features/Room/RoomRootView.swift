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
                default:
                    NativeGamePlaceholderView(snapshot: snapshot)
                }
            }
            .navigationTitle("방 \(snapshot.roomCode)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Label(
                        store.roomSocket.state == .connected ? "연결됨" : "재연결 중",
                        systemImage: store.roomSocket.state == .connected
                            ? "wifi" : "wifi.exclamationmark"
                    )
                    .font(.caption)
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

