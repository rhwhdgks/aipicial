import SwiftUI

/// Cook game: today's dish, the banned ingredient, and one ingredient to submit.
struct CookGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @State private var ingredient = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)

                VStack(alignment: .leading, spacing: 6) {
                    Text("오늘의 음식")
                        .font(.system(size: 13, weight: .bold))
                        .tracking(1)
                        .foregroundStyle(Theme.muted)
                    PromptTitle(text: snapshot.prompt ?? "음식")
                }

                if let forbidden = snapshot.cookForbiddenIngredient {
                    forbiddenBox(forbidden)
                } else {
                    HStack(alignment: .firstTextBaseline) {
                        Text("재료 하나만 제출")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(Theme.ink)
                        Spacer()
                        Text("통과 또는 탈락")
                            .font(.system(size: 12, weight: .heavy))
                            .foregroundStyle(GameID.cook.accent)
                    }
                    .padding(14)
                    .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }

                RuleStrip(text: "들어갈 재료를 하나만 써요. 다른 사람과 겹쳐도 되고, 금지 재료를 쓰면 탈락이에요.")

                if snapshot.meRoundEligible != true {
                    LockedPanel(title: "다음 판부터 참가해요", text: "이번 판은 구경하고 다음 판부터 같이 해요.")
                } else if snapshot.me?.submitted == true {
                    SubmittedNote(text: "재료를 냈어요. 결과에서 다 같이 봐요.")
                } else {
                    AnswerBox(text: $ingredient, placeholder: "예: 김치", limit: 30, onSubmit: submitIngredient)
                    Button("재료 제출", action: submitIngredient)
                        .buttonStyle(PrimaryButtonStyle(height: 56))
                        .disabled(store.isBusy || normalizedIngredient.isEmpty)
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: "재료 제출",
                    accent: GameID.cook.accent
                )
                .padding(.top, 4)
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 24)
        }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: snapshot.roundId) { _, _ in ingredient = "" }
    }

    /// Red box with the banned ingredient (web .cook-forbidden).
    private func forbiddenBox(_ forbidden: String) -> some View {
        HStack(alignment: .center, spacing: 12) {
            Text("금지 재료")
                .font(.system(size: 12, weight: .bold))
                .foregroundStyle(Theme.accentText)
            VStack(alignment: .leading, spacing: 4) {
                Text(forbidden)
                    .font(Theme.display(22))
                    .foregroundStyle(Theme.accentText)
                Text("다른 이름·부위도 포함 · 제출은 되지만 무조건 탈락")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Theme.ink2)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.accent.opacity(0.16), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private var normalizedIngredient: String {
        ingredient.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func submitIngredient() {
        let value = normalizedIngredient
        guard !value.isEmpty, !store.isBusy, snapshot.me?.submitted != true else { return }
        Task { await store.submitAnswer(value) }
    }
}
