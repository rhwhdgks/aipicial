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
                        "이번 판은 관전해요",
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

                if snapshot.meRoundEligible == true, snapshot.me?.isHost == true {
                    let submitted = snapshot.participants.filter { !$0.left && $0.submitted }.count
                    let complete = submitted >= snapshot.requiredSubmissionCount
                    VStack(alignment: .leading, spacing: 8) {
                        Text(
                            complete
                                ? snapshot.state == .choosing
                                    ? "모든 선택이 도착했어요."
                                    : "모든 답변이 도착했어요."
                                : "전원 제출 또는 제한시간 종료 후 자동으로 진행해요."
                        )
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        Button(
                            snapshot.state == .choosing
                                ? "다음 단계로"
                                : (snapshot.balanceIsPractice == true ? "연습 결과 보기" : "AI피셜 결과 공개")
                        ) {
                            Task { await store.judge() }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(store.isBusy || !complete)
                    }
                }
            }
            .padding(20)
        }
        .onChange(of: snapshot.roundId) { _, _ in answer = "" }
    }

    @ViewBuilder
    private var choosingContent: some View {
        Text("둘 중 하나를 골라라")
            .font(.largeTitle.bold())

        Text(
            snapshot.balanceIsPractice == true
                ? "혼자 연습에서는 선택을 잠그면 AI가 반대 선택을 맡아요."
                : "선택은 변론이 끝날 때까지 비공개예요. 유효 선택이 모두 같은 쪽이면 AI가 반대편을 맡습니다."
        )
            .foregroundStyle(.secondary)

        choiceButton(side: .a, text: snapshot.optionA ?? "A")
        choiceButton(side: .b, text: snapshot.optionB ?? "B")

        if let choice = snapshot.myChoice {
            Label("\(choice.rawValue) 선택을 잠갔어요", systemImage: "lock.fill")
                .foregroundStyle(.green)
            Text(
                snapshot.balanceIsPractice == true
                    ? "AI가 반대 선택의 주장을 준비해요."
                    : "A/B 인원은 결과에서 공개해요."
            )
                .font(.caption)
                .foregroundStyle(.secondary)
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
                    Text(snapshot.balanceIsPractice == true ? "혼자 연습 · AI 상대" : "의견 일치 · AI 상대")
                        .font(.caption.bold())
                        .foregroundStyle(.pink)
                    if let opposingChoice {
                        Text("AI는 \(opposingChoice.side.rawValue) · \(opposingChoice.text)을 맡았어요")
                            .font(.headline)
                    }
                    Text("AI 주장").font(.caption.bold()).foregroundStyle(.secondary)
                    Text("“\(opponent)”")
                }
                .padding(16)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
            }

            if snapshot.me?.submitted == true {
                Label("답변을 잠갔어요", systemImage: "checkmark.circle.fill")
                    .foregroundStyle(.green)
                Text("결과가 공개될 때까지 다른 사람의 답은 보이지 않아요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            } else {
                TextField(
                    snapshot.prompt == nil ? "내 선택을 지킬 한 문장" : "AI 주장에 맞설 한 문장",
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

    private var opposingChoice: (side: BalanceSide, text: String)? {
        switch snapshot.myChoice {
        case .a:
            guard let optionB = snapshot.optionB else { return nil }
            return (.b, optionB)
        case .b:
            guard let optionA = snapshot.optionA else { return nil }
            return (.a, optionA)
        case nil:
            return nil
        }
    }
}
