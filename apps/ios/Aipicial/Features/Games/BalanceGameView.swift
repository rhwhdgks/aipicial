import SwiftUI

/// Balance game: pick A or B, then argue for it in one line (web CHOOSING / ANSWERING).
struct BalanceGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @State private var answer = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)

                if snapshot.state == .choosing {
                    choosingContent
                } else {
                    answeringContent
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: snapshot.state == .choosing ? "선택" : "답변",
                    accent: GameID.balance.accent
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

    @ViewBuilder
    private var choosingContent: some View {
        PromptTitle(text: "더 나은 쪽은?")

        if snapshot.meRoundEligible != true {
            LockedPanel(title: "다음 판부터 참가해요", text: "이번 판은 구경하고 다음 판부터 같이 해요.")
        } else {
            VStack(spacing: 8) {
                choiceRow(side: .a, text: snapshot.optionA ?? "A")
                choiceRow(side: .b, text: snapshot.optionB ?? "B")
            }
        }

        if snapshot.canSkipCard == true {
            HStack {
                Spacer()
                Button("다른 카드") { Task { await store.skipCard() } }
                    .buttonStyle(GhostButtonStyle(height: 36, radius: 12))
                    .disabled(store.isBusy)
            }
        }

        RuleStrip(text: "20초 안에 고르면 60초 동안 이유를 써요. 누가 뭘 골랐는지는 결과에서 공개돼요.")
    }

    @ViewBuilder
    private var answeringContent: some View {
        PromptTitle(text: "내 선택이 더 나은 이유는?")

        if let side = snapshot.myChoice {
            VStack(spacing: 8) {
                optionRow(side: .a, text: snapshot.optionA ?? "A", selected: side == .a)
                optionRow(side: .b, text: snapshot.optionB ?? "B", selected: side == .b)
            }

            if snapshot.me?.submitted == true {
                SubmittedNote(text: "답변을 냈어요. 결과에서 다 같이 봐요.")
            } else {
                AnswerBox(text: $answer, placeholder: "50자 이내", limit: 50, multiline: true)
                Button("답변 제출") { submit() }
                    .buttonStyle(PrimaryButtonStyle(height: 56))
                    .disabled(store.isBusy || trimmedAnswer.isEmpty)
            }
        } else {
            LockedPanel(title: "다음 판부터 참가해요", text: "선택 시간이 지나 이번 판은 구경해요.")
        }
    }

    private var trimmedAnswer: String {
        answer.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func submit() {
        let value = trimmedAnswer
        guard !value.isEmpty, !store.isBusy else { return }
        Task { await store.submitAnswer(value) }
    }

    private static func sideColor(_ side: BalanceSide) -> Color {
        side == .a ? Color(hex: 0xfa6a59) : Color(hex: 0x6fb4ff)
    }

    /// A/B row as a button while choosing (web .balance-option).
    private func choiceRow(side: BalanceSide, text: String) -> some View {
        Button {
            Task { await store.choose(side) }
        } label: {
            optionRow(side: side, text: text, selected: snapshot.myChoice == side)
        }
        .buttonStyle(.plain)
        .disabled(store.isBusy || snapshot.myChoice != nil)
    }

    private func optionRow(side: BalanceSide, text: String, selected: Bool) -> some View {
        let tint = Self.sideColor(side)
        return HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text(side.rawValue)
                .font(Theme.display(17))
                .foregroundStyle(tint)
            Text(text)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 13)
        .background(
            selected ? tint.opacity(0.22) : Theme.paper2,
            in: RoundedRectangle(cornerRadius: 14, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(tint.opacity(selected ? 1 : 0.55), lineWidth: selected ? 2 : 1)
        )
    }
}
