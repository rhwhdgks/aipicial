import SwiftUI

/// New WHO rounds carry an anonymous board. Allow older rounds to finish.
struct GuessGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    let guess: GuessRound

    @State private var safetyTarget: SafetyTarget?
    private var isWho: Bool { snapshot.gameId == .who }
    private var revealing: Bool { isWho && snapshot.state == .playing }
    private var accent: Color { snapshot.gameId?.accent ?? Theme.ink }
    private var author: GuessRound.Option? {
        guard revealing, let authorId = guess.authorId else { return nil }
        return guess.options.first { $0.id == authorId }
    }

    var body: some View {
        VStack(spacing: 12) {
            RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)
                .padding(.horizontal, 16)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if isWho, let answers = guess.answers {
                        PromptTitle(text: snapshot.prompt ?? "", size: 20)
                        if revealing {
                            GuessResults(store: store, snapshot: snapshot, safetyTarget: $safetyTarget)
                        } else {
                            WhoBoard(store: store, snapshot: snapshot, guess: guess, answers: answers)
                        }
                    } else {
                        if isWho {
                            authorPrompt
                        } else {
                            NamingPromptView(store: store, snapshot: snapshot, showsInstruction: false)
                            PromptTitle(text: "AI가 쓴 제목은?", size: 22)
                        }
                        if !revealing {
                            Text(voteHint)
                                .font(.subheadline)
                                .foregroundStyle(accent)
                        }
                        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: isWho ? 2 : 1), spacing: 8) {
                            ForEach(guess.options) { option in
                                optionButton(option)
                            }
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
        }
        .padding(.top, 8)
        .sheet(item: $safetyTarget) { SafetySheet(store: store, target: $0) }
    }

    private var voteHint: String {
        if guess.myVote != nil { return "투표했어요. 다른 친구들을 기다려요." }
        if guess.isAuthor { return "내 답이에요. 누가 맞히는지 지켜봐요." }
        if !guess.canVote { return "이번 투표는 구경해요." }
        return isWho ? "이 답을 쓴 친구를 고르면 바로 투표돼요." : "내 제목을 빼고 하나를 고르면 바로 투표돼요."
    }

    private var authorPrompt: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("\(guess.turn) / \(guess.turnCount) · \(snapshot.prompt ?? "")")
                .font(.subheadline)
                .foregroundStyle(Theme.ink2)
            if let author {
                Text("작성자 · \(author.text)\(guess.myVote == author.id ? "  정답! +1점" : "")")
                    .font(Theme.display(22))
                    .foregroundStyle(accent)
            }
            if let author, let notice = store.hiddenLabel(for: author.id) {
                Text(notice).foregroundStyle(Theme.muted)
            } else {
                if let answer = guess.answer {
                    Text("“\(answer)”")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Theme.ink)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if revealing, let feedback = guess.feedback, !feedback.isEmpty {
                    Text(feedback)
                        .font(.callout)
                        .foregroundStyle(Theme.ink2)
                }
            }
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private func optionButton(_ option: GuessRound.Option) -> some View {
        let selected = guess.myVote == option.id
        let correct = author?.id == option.id
        let emphasized = revealing ? correct : selected
        return Button {
            Task { await store.vote(for: option.id, in: snapshot) }
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text(option.text)
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(emphasized ? accent : Theme.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                if option.mine || selected || revealing {
                    HStack(spacing: 6) {
                        if option.mine { Text(isWho ? "나" : "내 제목") }
                        if selected { Text("내 선택") }
                        if revealing, let votes = option.votes { Text("\(votes)표") }
                    }
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(selected || correct ? accent : Theme.muted)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .background(emphasized ? accent.opacity(0.14) : Theme.paper2, in: RoundedRectangle(cornerRadius: 14))
            .overlay {
                if emphasized {
                    RoundedRectangle(cornerRadius: 14).strokeBorder(accent, lineWidth: 1.5)
                }
            }
        }
        .buttonStyle(.plain)
        .disabled(store.isBusy || !snapshot.canVote(for: option.id))
        .accessibilityIdentifier("guess-option-\(option.id)")
    }
}

struct GuessResults: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @Binding var safetyTarget: SafetyTarget?

    var body: some View {
        ForEach(snapshot.guess?.results ?? []) { result in
            resultCard(result)
        }
    }

    private func resultCard(_ result: GuessRound.Result) -> some View {
        let matching = result.mistakenBy != nil
        let mine = result.participantId == snapshot.meParticipantId
        let accent = snapshot.gameId?.accent ?? Theme.ink
        return VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                if !matching, let rank = snapshot.guess?.rank(of: result) {
                    Text("\(rank)위")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(accent)
                        .fixedSize()
                }
                Text(result.participantId == nil ? "AI가 쓴 제목" : result.displayName + (mine ? " (나)" : ""))
                    .font(.callout.bold())
                    .foregroundStyle(Theme.ink)
                Spacer(minLength: 0)
                if let participantId = result.participantId {
                    Text(matching ? (result.submitted == false ? "미제출" : "\(result.stars)개 맞힘") : "+\(result.stars)점")
                        .font(Theme.display(20))
                        .foregroundStyle(accent)
                        .fixedSize()
                    if !mine {
                        MoreButton(name: result.displayName) {
                            safetyTarget = SafetyTarget(participantId: participantId, name: result.displayName, context: .result)
                        }
                    }
                }
            }
            if !matching {
                Text(voteSummary(result))
                    .font(.subheadline)
                    .foregroundStyle(accent)
            }
            if let participantId = result.participantId, let notice = store.hiddenLabel(for: participantId) {
                Text(notice).foregroundStyle(Theme.muted)
            } else {
                Text("“\(result.answer)”")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(Theme.ink)
                if let mistakes = result.mistakenBy {
                    ForEach(mistakes.indices, id: \.self) { i in
                        Text("\(mistakes[i].voter)의 선택은 \(mistakes[i].picked)")
                            .font(.callout)
                            .foregroundStyle(accent)
                    }
                    Text(result.votes > 0 ? "맞힌 친구 \(result.votes)명" : "맞힌 친구가 없어요.")
                        .font(.subheadline)
                        .foregroundStyle(Theme.muted)
                } else if !result.feedback.isEmpty {
                    Text(result.feedback)
                        .font(.callout)
                        .foregroundStyle(Theme.ink2)
                }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func voteSummary(_ result: GuessRound.Result) -> String {
        if snapshot.gameId == .who { return "\(result.stars)개 맞힘 · 이 답을 맞힌 사람 \(result.votes)명" }
        if result.participantId == nil { return "\(result.votes)명이 맞혔어요" }
        let bonus = result.votes > 0 ? "\(result.votes)명 속임 +\(result.votes)" : "속인 사람 없음"
        return (result.correct ? "AI 정답 +1" : "AI 못 맞힘") + " · " + bonus
    }
}
