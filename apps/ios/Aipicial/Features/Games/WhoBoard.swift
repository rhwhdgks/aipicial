import SwiftUI

/// Each answer and its selected name share a number and a colour.
struct WhoBoard: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    let guess: GuessRound
    let answers: [GuessRound.Answer]

    @State private var draft = [String: String]()
    @State private var selected: String?

    private var picks: [String: String] { guess.myMatches ?? draft }
    private var active: String? { selected ?? answers.first { picks[$0.id] == nil }?.id }
    private var locked: Bool { !guess.canVote || store.isBusy }
    private let colors = [
        Color(hex: 0x8ed8ff), Color(hex: 0x85e4be), Color(hex: 0xffa5be),
        Color(hex: 0xffb880), Color(hex: 0xbca2ff), Color(hex: 0x84ecf4), Color(hex: 0xe1eb90)
    ]

    var body: some View {
        if answers.isEmpty {
            Text("친구들이 답을 맞히는 중이에요. 잠시 후 함께 확인해요.")
                .foregroundStyle(Theme.muted)
        } else {
            Text(guess.myMatches == nil
                 ? "답변과 이름을 눌러 연결해요. 선택은 모두에게 공개돼요."
                 : "선택 완료! \(guess.matchCount ?? 0) / \(answers.count + 1)명 확정")
                .font(.subheadline)
                .foregroundStyle(Theme.ink2)
            VStack(spacing: 8) {
                ForEach(answers.indices, id: \.self) { index in
                    if guess.options.indices.contains(index) {
                        row(answers[index], index)
                    }
                }
            }
            .disabled(locked)
            if guess.canVote {
                HStack {
                    Text("\(picks.count) / \(answers.count)")
                        .foregroundStyle(GameID.who.accent)
                    Text(picks.count == answers.count ? "눌러서 바꿀 수 있어요" : "마지막 쌍은 자동 연결돼요")
                    Spacer()
                    Button("초기화") {
                        draft.removeAll()
                        selected = nil
                    }
                    .disabled(draft.isEmpty || locked)
                    .frame(minHeight: 44)
                }
                .font(.footnote)
                .foregroundStyle(Theme.muted)
                Button("선택 확정") {
                    let ballot = draft
                    Task { await store.submitMatches(ballot, in: snapshot) }
                }
                .buttonStyle(PrimaryButtonStyle(height: 50))
                .disabled(locked || !snapshot.canSubmitMatches(draft))
            }
        }
    }

    private func row(_ answer: GuessRound.Answer, _ index: Int) -> some View {
        let person = guess.options[index]
        let pick = guess.options.firstIndex { $0.id == picks[answer.id] }
        let color = pick.map { colors[$0 % colors.count] } ?? Theme.rule2
        let selectedAnswer = active == answer.id
        return HStack(spacing: 14) {
            Button {
                selected = answer.id
            } label: {
                HStack {
                    Text(answer.text)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 2)
                    if let pick { badge(pick) }
                }
                .padding(9)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 12))
                .overlay {
                    RoundedRectangle(cornerRadius: 12)
                        .strokeBorder(selectedAnswer ? GameID.who.accent : color, lineWidth: selectedAnswer ? 2 : 1)
                }
            }
            .accessibilityValue(pick.map { guess.options[$0].text } ?? "연결 안 됨")
            Button {
                connect(person.id)
            } label: {
                HStack(spacing: 6) {
                    badge(index)
                    Text(person.text).fixedSize(horizontal: false, vertical: true)
                }
                .padding(6)
                .frame(width: 112)
                .frame(minHeight: 48)
                .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 12))
                .overlay {
                    RoundedRectangle(cornerRadius: 12)
                        .strokeBorder(picks.values.contains(person.id) ? colors[index % colors.count] : Theme.rule2)
                }
            }
        }
        .buttonStyle(.plain)
        .font(.callout.weight(.semibold))
        .foregroundStyle(Theme.ink)
    }

    private func badge(_ index: Int) -> some View {
        Text("\(index + 1)")
            .font(.caption.bold())
            .foregroundStyle(Theme.paper)
            .frame(width: 22, height: 22)
            .background(colors[index % colors.count], in: Circle())
    }

    private func connect(_ person: String) {
        let previous = draft.first { $0.value == person }?.key
        guard let answer = active else {
            selected = previous
            return
        }
        if let previous { draft[previous] = draft[answer] }
        draft[answer] = person
        if draft.count == answers.count - 1,
           let last = answers.first(where: { draft[$0.id] == nil }),
           let remaining = guess.options.first(where: { !draft.values.contains($0.id) }) {
            draft[last.id] = remaining.id
        }
        selected = nil
    }
}
