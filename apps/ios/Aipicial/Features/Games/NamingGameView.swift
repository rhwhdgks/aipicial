import SwiftUI

struct NamingGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var answer = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)
                NamingPromptView(store: store, snapshot: snapshot)
                if snapshot.meRoundEligible != true {
                    LockedPanel(title: "다음 판부터 참가해요", text: "이번 판은 구경하고 다음 판부터 같이 해요.")
                } else if snapshot.me?.submitted == true {
                    SubmittedNote(text: submittedNote)
                } else {
                    AnswerBox(
                        text: $answer,
                        placeholder: "\(answerLimit)자 이내",
                        limit: answerLimit,
                        onSubmit: submitAnswer
                    )
                    Button(submitLabel, action: submitAnswer)
                        .buttonStyle(PrimaryButtonStyle(height: 56))
                        .disabled(store.isBusy || normalizedAnswer.isEmpty)
                }
                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: submitLabel,
                    accent: snapshot.gameId?.accent ?? Theme.positive
                )
                .padding(.top, 4)
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 24)
        }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: snapshot.roundId) { _, _ in answer = "" }
    }

    private var submitLabel: String {
        if snapshot.gameId == .who { return "답변 제출" }
        return snapshot.gameId?.usesPicturePrompt == true ? "제목 제출" : "이름 제출"
    }

    private var submittedNote: String {
        switch snapshot.gameId {
        case .who: "답을 냈어요. 곧 누가 썼는지 맞혀요."
        case .find: "제목을 냈어요. 곧 AI의 제목을 찾아요."
        case .picture: "제목을 냈어요. 결과에서 다 같이 봐요."
        default: "이름을 냈어요. 결과에서 다 같이 봐요."
        }
    }

    private var normalizedAnswer: String {
        answer.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    static func answerLimit(for gameId: GameID?) -> Int {
        gameId?.isGuess == true || gameId == .picture ? 40 : 12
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
    /// Results reuse the prompt without the "write your answer" line.
    var showsInstruction = true
    @State private var imageAttempt = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if snapshot.gameId == .who {
                PromptTitle(text: snapshot.prompt ?? "")
                if showsInstruction {
                    Text("내 말투로 한마디! 친구들이 누가 썼는지 맞혀요.")
                        .font(Theme.gameText(16))
                        .foregroundStyle(Theme.ink2)
                }
            }
            if snapshot.gameId?.usesPicturePrompt == true {
                if showsInstruction {
                    Text(snapshot.gameId == .find ? "이 그림에 제목을 붙여요. 친구들이 내 제목을 AI로 착각하면 1점!" : "이 그림에 엉뚱한 제목을 붙여 주세요.")
                        .font(Theme.gameText(16))
                        .foregroundStyle(Theme.ink)
                }
                if let url = store.pictureURL(path: snapshot.pictureUrl) {
                    AsyncImage(url: url) { phase in
                        switch phase {
                        case .success(let image):
                            image.resizable().scaledToFit()
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                .accessibilityLabel("이번 판의 공통 그림")
                        case .failure:
                            imageUnavailable
                        default:
                            ProgressView("공통 그림 불러오는 중")
                                .frame(maxWidth: .infinity, minHeight: 180)
                        }
                    }
                    .id("\(url.absoluteString):\(imageAttempt)")
                    .frame(maxHeight: snapshot.gameId == .find && !showsInstruction ? 170 : 340)
                } else {
                    imageUnavailable
                }
            }
            if snapshot.gameId == .naming {
                // The web sets the surname in the bold body face, not the poster face.
                Text(Self.surname(in: snapshot.prompt).map { "성은 ‘\($0)’" } ?? (snapshot.prompt ?? "이름 짓기"))
                    .font(Theme.gameText(24))
                    .foregroundStyle(Theme.ink)
                if showsInstruction {
                    Text("성까지 붙여 웃긴 이름을 써 주세요.")
                        .font(Theme.gameText(16))
                        .foregroundStyle(Theme.ink2)
                }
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
            LockedPanel(title: "그림을 불러오지 못했어요", text: "연결을 확인한 뒤 다시 불러와 주세요.")
            Button("그림 다시 불러오기") { imageAttempt += 1 }
                .buttonStyle(GhostButtonStyle())
        }
    }
}
