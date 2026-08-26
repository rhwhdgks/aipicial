import SwiftUI

struct CookGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @State private var ingredient = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · 오늘은 내가 요리사")
                        .font(.caption.bold())
                        .foregroundStyle(.orange)
                    Spacer()
                    DeadlineBadge(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs
                    )
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text("오늘의 음식")
                        .font(.caption.bold())
                        .foregroundStyle(.secondary)
                    Text(snapshot.prompt ?? "음식")
                        .font(.largeTitle.bold())
                    if let forbiddenIngredient = snapshot.cookForbiddenIngredient {
                        Label("금지 재료 · \(forbiddenIngredient)", systemImage: "nosign")
                            .font(.headline)
                            .foregroundStyle(.red)
                        Text("제출은 되지만 결과에서 무조건 탈락해요.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Text("20초 안에 이 음식에 들어간다고 생각하는 재료를 딱 하나만 내세요.")
                        .foregroundStyle(.secondary)
                }

                if snapshot.meRoundEligible != true {
                    ContentUnavailableView(
                        "다음 판부터 참가해요",
                        systemImage: "eye",
                        description: Text("진행 중 들어와 현재 라운드에는 참여하지 않아요. 다음 판부터 재료를 낼 수 있어요.")
                    )
                } else if snapshot.me?.submitted == true {
                    Label("재료를 잠갔어요", systemImage: "checkmark.circle.fill")
                        .font(.headline)
                        .foregroundStyle(.green)
                    Text("결과가 공개될 때까지 다른 사람의 재료는 보이지 않아요.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                } else {
                    TextField("예: 김치", text: $ingredient)
                        .textFieldStyle(.roundedBorder)
                        .submitLabel(.done)
                        .onSubmit(submitIngredient)
                        .onChange(of: ingredient) { _, value in
                            ingredient = String(value.prefix(30))
                        }

                    HStack {
                        Text("\(ingredient.count) / 30")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Button("이 재료로 잠그기", action: submitIngredient)
                            .buttonStyle(.borderedProminent)
                            .tint(.orange)
                            .disabled(store.isBusy || normalizedIngredient.isEmpty)
                    }
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: "재료 제출"
                )

                let submitted = snapshot.participants.filter {
                    !$0.left && $0.roundEligible != false && $0.submitted
                }.count
                Text(
                    submitted >= snapshot.requiredSubmissionCount
                        ? "모든 재료가 도착해 자동 판정을 시작해요."
                        : "전원 제출 시 바로 판정하고, 미제출이 있으면 20초 종료 후 진행해요."
                )
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            .padding(20)
        }
        .onChange(of: snapshot.roundId) { _, _ in ingredient = "" }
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
