import SwiftUI

struct NamingGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var answer = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · \(snapshot.gameId?.title ?? "작명대회")")
                        .font(.caption.bold())
                    Spacer()
                    DeadlineBadge(deadlineMs: snapshot.deadlineMs, serverClockOffsetMs: store.serverClockOffsetMs)
                }
                NamingPromptView(store: store, snapshot: snapshot)
                Text("20초 안에 엉뚱한 한 방! 설명 없이 이름이나 제목만 적어요.")
                    .foregroundStyle(.secondary)
                if snapshot.meRoundEligible != true {
                    ContentUnavailableView("다음 판부터 참가해요", systemImage: "eye")
                } else if snapshot.me?.submitted == true {
                    Label("제출을 잠갔어요", systemImage: "checkmark.circle.fill")
                    Text("다른 사람의 답은 결과에서 공개해요.")
                        .foregroundStyle(.secondary)
                } else {
                    TextField(snapshot.gameId == .picture ? "엉뚱한 제목 한 줄" : "성을 붙여 읽을 이름", text: $answer)
                        .textFieldStyle(.roundedBorder)
                        .submitLabel(.done)
                        .onSubmit(submitAnswer)
                        .onChange(of: answer) { _, value in
                            answer = String(value.prefix(40))
                        }
                    HStack {
                        Text("\(answer.count) / 40").font(.caption)
                        Spacer()
                        Button("이걸로 잠그기", action: submitAnswer)
                            .buttonStyle(.borderedProminent)
                            .disabled(store.isBusy || normalizedAnswer.isEmpty)
                    }
                }
                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: "작명 제출"
                )
                Text("전원 제출하면 바로 판정하고, 미제출이 있으면 20초 종료 후 진행해요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            .padding(20)
        }
        .onChange(of: snapshot.roundId) { _, _ in answer = "" }
    }

    private var normalizedAnswer: String {
        answer.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func submitAnswer() {
        guard !normalizedAnswer.isEmpty, !store.isBusy,
              snapshot.meRoundEligible == true, snapshot.me?.submitted != true else { return }
        let value = normalizedAnswer
        Task { await store.submitAnswer(value) }
    }
}

struct NamingPromptView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var imageAttempt = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if snapshot.gameId == .picture {
                if let url = store.pictureURL(path: snapshot.pictureUrl) {
                    AsyncImage(url: url) { phase in
                        switch phase {
                        case .success(let image):
                            image.resizable().scaledToFit()
                                .accessibilityLabel("모두에게 같은 작명대회 그림")
                        case .failure:
                            imageUnavailable
                        default:
                            ProgressView("공통 그림 불러오는 중")
                                .frame(maxWidth: .infinity, minHeight: 180)
                        }
                    }
                    .id("\(url.absoluteString):\(imageAttempt)")
                    .frame(maxHeight: 340)
                } else {
                    imageUnavailable
                }
            }
            Text(snapshot.prompt ?? "작명대회")
                .font(.title2.bold())
        }
    }

    private var imageUnavailable: some View {
        VStack(spacing: 12) {
            ContentUnavailableView(
                "그림을 불러오지 못했어요",
                systemImage: "photo",
                description: Text("연결을 확인한 뒤 다시 불러와주세요.")
            )
            Button("그림 다시 불러오기") { imageAttempt += 1 }
                .buttonStyle(.bordered)
        }
    }
}
