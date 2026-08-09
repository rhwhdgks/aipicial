import SwiftUI

struct LobbyView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    private var activeParticipants: [Participant] {
        snapshot.participants.filter { !$0.left && $0.connected }
    }

    private var allRhythmReady: Bool {
        !activeParticipants.isEmpty && activeParticipants.allSatisfy(\.ready)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("\(activeParticipants.count)명이 모였어요")
                    .font(.largeTitle.bold())

                ShareLink(item: "AI피셜 방 코드: \(snapshot.roomCode)") {
                    Label("방 코드 공유", systemImage: "square.and.arrow.up")
                }
                .buttonStyle(.bordered)

                ForEach(snapshot.participants.filter { !$0.left }) { participant in
                    HStack {
                        Text("\(participant.seatOrdinal)")
                            .font(.caption.bold())
                            .frame(width: 28, height: 28)
                            .background(.pink.opacity(0.25), in: Circle())
                        VStack(alignment: .leading) {
                            Text(participant.displayName)
                                .font(.headline)
                            Text(participant.connected ? "접속 중" : "재접속 대기")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        Spacer()
                        if participant.ready { Text("리듬 준비").font(.caption).foregroundStyle(.green) }
                        if participant.isHost { Text("방장").font(.caption.bold()) }
                    }
                    .padding(12)
                    .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
                }

                Button(snapshot.me?.ready == true ? "리듬 준비 취소" : "리듬게임 준비") {
                    Task { await store.setRhythmReady(!(snapshot.me?.ready ?? false)) }
                }
                .buttonStyle(.bordered)
                .disabled(store.isBusy)

                if snapshot.me?.isHost == true {
                    GameStartButton(game: .acting) { await store.start(.acting) }
                    GameStartButton(game: .balance) { await store.start(.balance) }
                    GameStartButton(game: .rhythm, disabled: !allRhythmReady) {
                        await store.start(.rhythm)
                    }
                } else {
                    Text("방장이 게임을 고르면 함께 시작해요.")
                        .foregroundStyle(.secondary)
                }
            }
            .padding(20)
        }
    }
}

private struct GameStartButton: View {
    let game: GameID
    var disabled = false
    let action: () async -> Void

    var body: some View {
        Button {
            Task { await action() }
        } label: {
            HStack {
                Text(game.title).font(.headline)
                Spacer()
                Image(systemName: "arrow.right")
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
        }
        .buttonStyle(.borderedProminent)
        .tint(game == .rhythm ? .green : .pink)
        .disabled(disabled)
    }
}
