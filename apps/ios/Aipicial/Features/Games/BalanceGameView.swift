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

                if snapshot.meRoundEligible != true {
                    ContentUnavailableView(
                        "다음 판부터 참가해요",
                        systemImage: "eye",
                        description: Text("진행 중 들어와 현재 라운드에는 참여하지 않아요. 다음 판부터 선택할 수 있어요.")
                    )
                } else if snapshot.state == .choosing {
                    choosingContent
                } else {
                    answeringContent
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: snapshot.state == .choosing ? "선택" : "답변"
                )

                let submitted = snapshot.participants.filter { !$0.left && $0.submitted }.count
                let complete = submitted >= snapshot.requiredSubmissionCount
                Text(
                    complete
                        ? snapshot.state == .choosing
                            ? "모든 선택이 도착해 답변 단계로 넘어가요."
                            : "모든 답변이 도착해 자동 판정을 시작해요."
                        : "전원 제출 시 바로 진행하고, 미제출이 있으면 제한시간 종료 후 진행해요."
                )
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            .padding(20)
        }
        .onChange(of: snapshot.roundId) { _, _ in answer = "" }
    }

    @ViewBuilder
    private var choosingContent: some View {
        Text("둘 중 더 나은 쪽을 골라라")
            .font(.largeTitle.bold())

        Text("선택은 변론이 끝날 때까지 비공개예요. 모두 고르거나 20초가 지나면 60초 변론을 시작해요.")
            .foregroundStyle(.secondary)

        if snapshot.canSkipCard == true {
            HStack {
                Text("아무도 고르기 전 · 이번 판 1회")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Spacer()
                Button("다른 카드") {
                    Task { await store.skipCard() }
                }
                .buttonStyle(.bordered)
                .disabled(store.isBusy)
            }
        }

        choiceButton(side: .a, text: snapshot.optionA ?? "A")
        choiceButton(side: .b, text: snapshot.optionB ?? "B")

        if let choice = snapshot.myChoice {
            Label("\(choice.rawValue) 선택을 잠갔어요", systemImage: "lock.fill")
                .foregroundStyle(.green)
            Text("A/B 인원과 모든 의견은 결과에서 공개해요.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    @ViewBuilder
    private var answeringContent: some View {
        if let side = snapshot.myChoice,
           let optionA = snapshot.optionA,
           let optionB = snapshot.optionB {
            Text("두 선택지를 비교해 한 줄로 밀어붙이세요")
                .font(.title.bold())

            VStack(spacing: 12) {
                balanceAnswerOption(side: .a, text: optionA, selected: side == .a)
                balanceAnswerOption(side: .b, text: optionB, selected: side == .b)
            }

            if snapshot.me?.submitted == true {
                Label("답변을 잠갔어요", systemImage: "checkmark.circle.fill")
                    .foregroundStyle(.green)
                Text("결과가 공개될 때까지 다른 사람의 답은 보이지 않아요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            } else {
                TextField(
                    "내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요. 50자 안에 핵심만.",
                    text: $answer,
                    axis: .vertical
                )
                .lineLimit(3...6)
                .textFieldStyle(.roundedBorder)
                .onChange(of: answer) { _, value in
                    answer = String(value.prefix(50))
                }

                HStack {
                    Text("\(answer.count) / 50")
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
                "다음 판부터 참가해요",
                systemImage: "eye",
                description: Text("선택 시간이 지나 다음 판부터 다시 참여할 수 있어요.")
            )
        }
    }

    private func balanceAnswerOption(side: BalanceSide, text: String, selected: Bool) -> some View {
        let tint: Color = side == .a ? .pink : .purple

        return HStack(alignment: .top, spacing: 12) {
            Text(side.rawValue)
                .font(.caption.bold())
                .foregroundStyle(tint)
                .frame(width: 32, height: 32)
                .overlay {
                    RoundedRectangle(cornerRadius: 8)
                        .stroke(tint, lineWidth: 1)
                }

            Text(text)
                .font(.headline)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)

            if selected {
                Text("내 선택")
                    .font(.caption2.bold())
                    .foregroundStyle(tint)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(tint.opacity(0.12))
                    .clipShape(Capsule())
            }
        }
        .padding(16)
        .background(tint.opacity(selected ? 0.12 : 0.04))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16)
                .stroke(tint.opacity(selected ? 1 : 0.25), lineWidth: selected ? 2 : 1)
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
