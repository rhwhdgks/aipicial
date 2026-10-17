import SwiftUI

struct LobbyView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsEndParty = false

    private var activeParticipants: [Participant] {
        snapshot.participants.filter { !$0.left && $0.connected }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack(alignment: .firstTextBaseline) {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("LOBBY").font(.caption.bold()).foregroundStyle(.pink)
                        Text("\(activeParticipants.count)명이 모였어요")
                            .font(.largeTitle.bold())
                    }
                    Spacer()
                    Text("\(activeParticipants.count) / \(PrototypeRoomLimits.maximumPlayers)")
                        .font(.subheadline.bold().monospacedDigit())
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(.white.opacity(0.10), in: Capsule())
                }

                ProgressView(value: Double(activeParticipants.count), total: Double(PrototypeRoomLimits.maximumPlayers))
                    .tint(.pink)

                Text(
                    activeParticipants.count == 1
                        ? "혼자 연습해도 좋아요. 친구가 오면 함께 대결해요."
                        : "플레이할 게임을 직접 골라주세요. 게임은 자동으로 섞지 않아요."
                )
                .foregroundStyle(.secondary)

                if let inviteURL = store.inviteURL(roomCode: snapshot.roomCode) {
                    ShareLink(
                        item: inviteURL,
                        subject: Text("AI피셜 초대"),
                        message: Text("AI피셜 방 \(snapshot.roomCode)에 들어와!")
                    ) {
                        Label(
                            "초대 링크 공유 · \(snapshot.roomCode)",
                            systemImage: "square.and.arrow.up"
                        )
                    }
                    .buttonStyle(.bordered)
                } else {
                    Text("방 코드 \(snapshot.roomCode)").font(.headline.monospaced())
                }

                VStack(spacing: 10) {
                    ForEach(snapshot.participants.filter { !$0.left }) { participant in
                        participantRow(participant)
                    }
                }

                if snapshot.me?.isHost == true {
                    Text("게임 고르기").font(.title2.bold())
                    GameStartButton(
                        game: .acting,
                        icon: "camera.fill",
                        description: "같은 순간을 사진 한 장으로 연기하고 표현력을 겨뤄요."
                    ) { await store.start(.acting) }
                    GameStartButton(
                        game: .objectHunt,
                        icon: "camera.metering.spot",
                        description: "초성·색·모양·상태 조건에 맞는 사물 찾기. 45초 안에 찍고, 같은 종류가 겹치면 모두 0점이에요."
                    ) { await store.start(.objectHunt) }
                    GameStartButton(
                        game: .balance,
                        icon: "scale.3d",
                        description: "극단적인 선택을 한 문장으로 변론하고 AI 판정을 받아요."
                    ) { await store.start(.balance) }
                    GameStartButton(
                        game: .cook,
                        icon: "fork.knife",
                        description: "음식에 들어갈 재료 하나를 내세요. 판정 기준은 끝까지 비밀이에요."
                    ) { await store.start(.cook) }
                    GameStartButton(
                        game: .naming,
                        icon: "textformat.abc",
                        description: "주어진 성에 엉뚱한 이름을 붙여요. 합쳐 읽었을 때 터지는 한 방!"
                    ) { await store.start(.naming) }
                    GameStartButton(
                        game: .picture,
                        icon: "photo",
                        description: "모두 같은 그림에 전혀 예상 못 한 제목을 붙여요."
                    ) { await store.start(.picture) }
                    Button("게임 끝내고 최종 순위 보기", role: .destructive) {
                        confirmsEndParty = true
                    }
                    .buttonStyle(.bordered)
                    .disabled(store.isBusy)
                } else {
                    Text("방장이 게임을 고르면 모두 동시에 넘어가요.")
                        .foregroundStyle(.secondary)
                }
            }
            .padding(20)
        }
        .confirmationDialog(
            "지금 게임을 끝내고 최종 순위를 확정할까요?",
            isPresented: $confirmsEndParty,
            titleVisibility: .visible
        ) {
            Button("최종 순위 확정", role: .destructive) {
                Task { await store.endParty() }
            }
            Button("취소", role: .cancel) {}
        }
    }

    private func participantRow(_ participant: Participant) -> some View {
        HStack {
            Text("\(participant.seatOrdinal)")
                .font(.caption.bold())
                .frame(width: 28, height: 28)
                .background(.pink.opacity(0.25), in: Circle())
            VStack(alignment: .leading) {
                Text(participant.displayName).font(.headline)
                Text(participant.connected ? "입장 완료" : "재접속 대기")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            if participant.isHost { Text("방장").font(.caption.bold()) }
        }
        .padding(12)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
    }

}

private struct GameStartButton: View {
    let game: GameID
    let icon: String
    let description: String
    var disabled = false
    let action: () async -> Void

    var body: some View {
        Button {
            Task { await action() }
        } label: {
            HStack(spacing: 15) {
                Image(systemName: icon)
                    .font(.title2.bold())
                    .frame(width: 34)
                VStack(alignment: .leading, spacing: 4) {
                    Text(game.title).font(.headline)
                    Text(description)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.leading)
                }
                Spacer()
                Image(systemName: "arrow.right")
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
        }
        .buttonStyle(.borderedProminent)
        .tint(buttonTint)
        .disabled(disabled)
    }

    private var buttonTint: Color {
        switch game {
        case .balance: .purple
        case .cook: .orange
        default: .pink
        }
    }
}
