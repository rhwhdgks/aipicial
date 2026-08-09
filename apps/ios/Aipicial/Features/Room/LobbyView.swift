import SwiftUI

struct LobbyView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsEndParty = false

    private var activeParticipants: [Participant] {
        snapshot.participants.filter { !$0.left && $0.connected }
    }

    private var allRhythmReady: Bool {
        !activeParticipants.isEmpty && activeParticipants.allSatisfy(\.ready)
    }

    private var readyCount: Int {
        activeParticipants.filter(\.ready).count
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
                    Text("\(activeParticipants.count) / 8")
                        .font(.subheadline.bold().monospacedDigit())
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(.white.opacity(0.10), in: Capsule())
                }

                ProgressView(value: Double(activeParticipants.count), total: 8)
                    .tint(.pink)

                Text(
                    activeParticipants.count == 1
                        ? "혼자 테스트 중이에요. 한 명만 더 오면 실제 대결도 확인할 수 있어요."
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

                rhythmReadyPanel

                if snapshot.me?.isHost == true {
                    Text("게임 고르기").font(.title2.bold())
                    GameStartButton(
                        game: .acting,
                        icon: "camera.fill",
                        description: "같은 순간을 사진 한 장으로 연기하고 표현력을 겨뤄요."
                    ) { await store.start(.acting) }
                    GameStartButton(
                        game: .balance,
                        icon: "scale.3d",
                        description: "극단적인 선택을 한 문장으로 변론하고 AI 판정을 받아요."
                    ) { await store.start(.balance) }
                    GameStartButton(
                        game: .rhythm,
                        icon: "metronome.fill",
                        description: "모두 같은 박자를 보고 자기 차례에만 과일을 눌러요.",
                        disabled: !allRhythmReady
                    ) {
                        await store.start(.rhythm)
                    }

                    Button("게임 끝내고 최종 순위 보기", role: .destructive) {
                        confirmsEndParty = true
                    }
                    .buttonStyle(.bordered)
                    .disabled(store.isBusy)
                } else {
                    Text("방장이 게임을 고르면 모두 동시에 넘어가요.")
                        .foregroundStyle(.secondary)
                }

                DisclosureGroup("딸기당근수박참외메론 게임 방법") {
                    Text("딸기 → 당근 → 수박 → 참외 → 메론 순서를 기억하세요. 과일 위치는 게임 시작 때 한 번 섞이고 그 판이 끝날 때까지 유지됩니다. 첫 4박 뒤 바로 시작하며, 첫 실패자는 -1점입니다. 난이도 1→8→1을 완주할 때마다 100→110→120→130 BPM으로 빨라집니다.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .padding(.top, 8)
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
                Text(participant.connected ? "접속 중" : "재접속 대기")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            if participant.ready {
                Text("리듬 준비").font(.caption).foregroundStyle(.green)
            }
            if participant.isHost { Text("방장").font(.caption.bold()) }
        }
        .padding(12)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
    }

    private var rhythmReadyPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("리듬게임 준비 \(readyCount) / \(activeParticipants.count)")
                .font(.headline)
            Text("소리를 켠 뒤 준비해주세요. 모든 휴대전화가 같은 박자를 재생해요.")
                .font(.caption)
                .foregroundStyle(.secondary)
            Button(snapshot.me?.ready == true ? "준비 취소" : "리듬게임 준비") {
                Task { await store.setRhythmReady(!(snapshot.me?.ready ?? false)) }
            }
            .buttonStyle(.borderedProminent)
            .tint(snapshot.me?.ready == true ? .gray : .purple)
            .disabled(store.isBusy)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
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
        .tint(game == .rhythm ? .green : game == .balance ? .purple : .pink)
        .disabled(disabled)
    }
}
