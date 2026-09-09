import SwiftUI

struct NamingGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var answer = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · \(snapshot.gameId?.title ?? "이름 짓기")")
                        .font(.caption.bold())
                    Spacer()
                    DeadlineBadge(deadlineMs: snapshot.deadlineMs, serverClockOffsetMs: store.serverClockOffsetMs)
                }
                NamingPromptView(store: store, snapshot: snapshot)
                Text(snapshot.gameId == .picture
                     ? "40초 안에 공통 그림에 엉뚱한 제목을 붙여요. 설명 없이 제목만 40자 이내로 적어요."
                     : "30초 안에 주어진 성에 엉뚱한 이름을 붙여요. 성까지 포함해 12자 이내로 적어요.")
                    .foregroundStyle(.secondary)
                if snapshot.meRoundEligible != true {
                    ContentUnavailableView("다음 판부터 참가해요", systemImage: "eye")
                } else if snapshot.me?.submitted == true {
                    Label("제출을 잠갔어요", systemImage: "checkmark.circle.fill")
                    Text(snapshot.gameId == .picture
                         ? "다른 사람의 제목은 결과에서 공개해요."
                         : "다른 사람의 이름은 결과에서 공개해요.")
                        .foregroundStyle(.secondary)
                } else {
                    TextField(snapshot.gameId == .picture ? "엉뚱한 제목 한 줄" : "성까지 포함한 전체 이름", text: $answer)
                        .textFieldStyle(.roundedBorder)
                        .submitLabel(.done)
                        .onSubmit(submitAnswer)
                        .onChange(of: answer) { _, value in
                            answer = String(value.prefix(answerLimit))
                        }
                    HStack {
                        Text("\(answer.count) / \(answerLimit)").font(.caption)
                        Spacer()
                        Button("이걸로 잠그기", action: submitAnswer)
                            .buttonStyle(.borderedProminent)
                            .disabled(store.isBusy || normalizedAnswer.isEmpty)
                    }
                }
                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: snapshot.gameId == .picture ? "제목 제출" : "이름 제출"
                )
                Text("전원 제출하면 바로 판정하고, 미제출이 있으면 제한시간 종료 후 진행해요.")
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

    static func answerLimit(for gameId: GameID?) -> Int {
        gameId == .picture ? 40 : 12
    }

    private var answerLimit: Int {
        Self.answerLimit(for: snapshot.gameId)
    }

    private func submitAnswer() {
        guard !normalizedAnswer.isEmpty, normalizedAnswer.count <= answerLimit, !store.isBusy,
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
                                .accessibilityLabel("그림 제목 짓기의 공통 그림")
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
            if snapshot.gameId == .naming {
                if let surname = Self.surname(in: snapshot.prompt) {
                    Text("이번 성은 ‘\(surname)’")
                        .font(.title2.bold())
                    Text("붙여 읽으면 웃긴 이름을 지어주세요. 성까지 포함한 전체 이름을 적어요.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                } else {
                    Text("이름 짓기").font(.headline)
                    Text(snapshot.prompt ?? "성까지 포함한 전체 이름을 적어요.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            } else {
                Text(snapshot.prompt ?? "그림 제목 짓기")
                    .font(.headline)
            }
        }
    }

    static func surname(in prompt: String?) -> String? {
        guard let prompt, prompt.hasPrefix("성은 ‘"),
              let opening = prompt.firstIndex(of: "‘"),
              let closing = prompt[prompt.index(after: opening)...].firstIndex(of: "’") else {
            return nil
        }
        let surname = String(prompt[prompt.index(after: opening)..<closing])
        guard !surname.isEmpty, surname.count <= 10,
              !surname.contains(where: { $0.isWhitespace }) else { return nil }
        return surname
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
