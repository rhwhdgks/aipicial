import SwiftUI

struct BalanceGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @State private var answer = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · 지옥의 밸런스게임")
                        .font(.caption.bold())
                        .foregroundStyle(.pink)
                    Spacer()
                    DeadlineBadge(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs
                    )
                }

                if snapshot.state == .choosing {
                    choosingContent
                } else {
                    answeringContent
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: snapshot.state == .choosing ? "선택" : "답변"
                )

                if snapshot.me?.isHost == true {
                    let submitted = snapshot.participants.filter { !$0.left && $0.submitted }.count
                    Button(snapshot.state == .choosing ? "다음 단계로" : "AI피셜 결과 공개") {
                        Task { await store.judge() }
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(store.isBusy || submitted < snapshot.requiredSubmissionCount)
                }
            }
            .padding(20)
        }
    }

    @ViewBuilder
    private var choosingContent: some View {
        Text("둘 중 하나를 골라라")
            .font(.largeTitle.bold())

        choiceButton(side: .a, text: snapshot.optionA ?? "A")
        choiceButton(side: .b, text: snapshot.optionB ?? "B")

        if let choice = snapshot.myChoice {
            Label("\(choice.rawValue) 선택을 잠갔어요", systemImage: "lock.fill")
                .foregroundStyle(.green)
        }
    }

    @ViewBuilder
    private var answeringContent: some View {
        let selected = snapshot.myChoice == .a ? snapshot.optionA : snapshot.optionB

        if let side = snapshot.myChoice, let selected {
            Text("\(side.rawValue) · \(selected)")
                .font(.title.bold())

            if let opponent = snapshot.prompt {
                VStack(alignment: .leading, spacing: 8) {
                    Text("AI 상대편 주장").font(.caption.bold()).foregroundStyle(.pink)
                    Text("“\(opponent)”")
                }
                .padding(16)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
            }

            if snapshot.me?.submitted == true {
                Label("답변을 잠갔어요", systemImage: "checkmark.circle.fill")
                    .foregroundStyle(.green)
            } else {
                TextField(
                    snapshot.prompt == nil ? "내 선택을 지킬 한 문장" : "AI 주장을 꺾을 한 문장",
                    text: $answer,
                    axis: .vertical
                )
                .lineLimit(3...6)
                .textFieldStyle(.roundedBorder)
                .onChange(of: answer) { _, value in
                    answer = String(value.prefix(60))
                }

                HStack {
                    Text("\(answer.count) / 60")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Button("답변 잠그기") {
                        let value = answer.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !value.isEmpty else { return }
                        Task { await store.submitAnswer(value) }
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(
                        store.isBusy ||
                            answer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    )
                }
            }
        } else {
            ContentUnavailableView(
                "이번 판은 관전해요",
                systemImage: "eye",
                description: Text("선택 시간이 지나 다음 판부터 다시 참여할 수 있어요.")
            )
        }
    }

    private func choiceButton(side: BalanceSide, text: String) -> some View {
        Button {
            Task { await store.choose(side) }
        } label: {
            HStack(spacing: 16) {
                Text(side.rawValue).font(.title.bold())
                Text(text).font(.title3.bold()).multilineTextAlignment(.leading)
                Spacer()
            }
            .frame(maxWidth: .infinity)
            .padding(18)
        }
        .buttonStyle(.borderedProminent)
        .tint(side == .a ? .pink : .purple)
        .disabled(store.isBusy || snapshot.myChoice != nil)
    }
}
