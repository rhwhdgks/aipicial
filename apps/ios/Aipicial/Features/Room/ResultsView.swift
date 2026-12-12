import Foundation
import SwiftUI
import UIKit

/// Round results, laid out like the web: the countdown and staged reveal, then
/// the game header, the winner card, everyone else, and the host's next actions.
struct ResultsView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var resultCueAudio: ResultCueAudioEngine?
    @State private var revealNowMs: Int64 = 0
    @State private var lastRevealCue = ""
    @State private var safetyTarget: SafetyTarget?
    @State private var confirmsPhotoDelete = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ScrollView {
            if isResultRevealPending {
                resultRevealView
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, minHeight: 560)
            } else {
                VStack(alignment: .leading, spacing: 14) {
                    resultHeader
                    if snapshot.state == .results {
                        resultList
                        resultActions
                        if isHost {
                            Button("새 방 만들기") {
                                Task { await store.createNextRoom() }
                            }
                            .buttonStyle(UnderlineLinkStyle(size: 15))
                            .disabled(store.isBusy)
                            .frame(maxWidth: .infinity)
                        } else {
                            Text("방장이 다음 게임을 준비하고 있어요.")
                                .font(Theme.gameText(14))
                                .foregroundStyle(Theme.muted)
                                .frame(maxWidth: .infinity)
                        }
                    } else {
                        finalStandings
                        resultActions
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 24)
            }
        }
        .task(id: resultRevealCueTaskKey) {
            revealNowMs = store.serverNowMs()
            lastRevealCue = ""
            guard isRevealableRound else { return }
            let audio = ResultCueAudioEngine.isEnabled ? ResultCueAudioEngine() : nil
            resultCueAudio = audio
            while !Task.isCancelled && isResultRevealPending {
                revealNowMs = store.serverNowMs()
                let cue = resultRevealCue
                if cue != lastRevealCue {
                    lastRevealCue = cue
                    if !reduceMotion {
                        let finalCue = cue == "done"
                        audio?.scheduleBeat(
                            atServerMs: store.serverNowMs(),
                            serverClockOffsetMs: store.serverClockOffsetMs,
                            accent: finalCue
                        )
                        if finalCue {
                            UINotificationFeedbackGenerator().notificationOccurred(.success)
                        } else {
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        }
                    }
                }
                try? await Task.sleep(for: .milliseconds(100))
            }
            revealNowMs = store.serverNowMs()
            if lastRevealCue != "done", !reduceMotion {
                lastRevealCue = "done"
                audio?.scheduleBeat(
                    atServerMs: store.serverNowMs(),
                    serverClockOffsetMs: store.serverClockOffsetMs,
                    accent: true
                )
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            }
        }
        .task(id: resultRevealPollTaskKey) {
            guard let roundId = snapshot.roundId, isRevealableRound else { return }
            await store.pollResultReveal(roundId: roundId)
        }
        .onDisappear {
            resultCueAudio?.stop()
            resultCueAudio = nil
        }
        .sheet(item: $safetyTarget) { SafetySheet(store: store, target: $0) }
        .alert("사진을 지울까요?", isPresented: $confirmsPhotoDelete) {
            Button("취소", role: .cancel) {}
            Button("지우기", role: .destructive) {
                Task { await store.deleteMyPhoto() }
            }
        } message: {
            Text("모두의 화면에서 바로 사라져요.")
        }
        // The room's red tint would also colour the alert's 취소.
        .tint(Theme.ink)
    }

    private var isRevealableRound: Bool {
        guard snapshot.state == .results, snapshot.resultRevealAtMs != nil else { return false }
        if snapshot.resultRevealStepMs != nil,
           snapshot.resultRevealTotalCount != nil,
           snapshot.resultRevealComplete != nil {
            return true
        }
        if snapshot.gameId?.isPhoto == true { return snapshot.roundOutcome == "SCORED" }
        if snapshot.gameId == .balance {
            return ["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE", "BAL_UNANIMOUS"]
                .contains(snapshot.roundOutcome ?? "")
        }
        if snapshot.gameId == .cook { return snapshot.roundOutcome == "SCORED" }
        return false
    }

    private var revealRows: [GameResult] {
        if snapshot.resultRevealStepMs != nil {
            return snapshot.results
        }
        if snapshot.gameId == .cook || snapshot.gameId == .objectHunt {
            return snapshot.results
        }
        return snapshot.results
            .filter {
                $0.total != nil && $0.submitted != false && $0.excluded != true &&
                    $0.choiceSubmitted != false
            }
            .sorted {
                if ($0.total ?? 0) != ($1.total ?? 0) {
                    return ($0.total ?? 0) < ($1.total ?? 0)
                }
                return $0.participantId < $1.participantId
            }
    }

    private var resultRevealStepMs: Int64 {
        if let resultRevealStepMs = snapshot.resultRevealStepMs {
            return resultRevealStepMs
        }
        return 3_000
    }

    private var effectiveRevealNowMs: Int64 {
        revealNowMs == 0 ? store.serverNowMs() : revealNowMs
    }

    private var resultRevealIndex: Int {
        guard let revealAt = snapshot.resultRevealAtMs else { return Int.max }
        return Int(max(0, effectiveRevealNowMs - revealAt) / resultRevealStepMs)
    }

    private var isResultRevealPending: Bool {
        guard isRevealableRound, let revealAt = snapshot.resultRevealAtMs else { return false }
        if let resultRevealComplete = snapshot.resultRevealComplete {
            return !resultRevealComplete
        }
        if effectiveRevealNowMs < revealAt { return true }
        return resultRevealIndex < revealRows.count
    }

    private var resultRevealCue: String {
        guard isRevealableRound, let revealAt = snapshot.resultRevealAtMs else { return "done" }
        if effectiveRevealNowMs < revealAt {
            return "count:\(max(1, Int(ceil(Double(revealAt - effectiveRevealNowMs) / 1_000))))"
        }
        if let resultRevealComplete = snapshot.resultRevealComplete {
            if resultRevealComplete { return "done" }
            return revealRows.isEmpty ? "awaiting-first-row" : "rank:\(revealRows.count - 1)"
        }
        return resultRevealIndex < revealRows.count ? "rank:\(resultRevealIndex)" : "done"
    }

    private var resultRevealCueTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.resultRevealAtMs ?? 0):\(snapshot.results.count):\(snapshot.resultRevealComplete == true)"
    }

    private var resultRevealPollTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.resultRevealAtMs ?? 0):\(snapshot.resultRevealStepMs ?? 0)"
    }

    // MARK: Reveal

    @ViewBuilder
    private var resultRevealView: some View {
        VStack(spacing: 22) {
            Spacer(minLength: 24)
            revealContext
            if let revealAt = snapshot.resultRevealAtMs, effectiveRevealNowMs < revealAt {
                Text("\(max(1, Int(ceil(Double(revealAt - effectiveRevealNowMs) / 1_000))))")
                    .font(Theme.display(120))
                    .foregroundStyle(accent)
                    .contentTransition(.numericText())
                VStack(spacing: 10) {
                    Text(revealFooter)
                        .font(Theme.gameText(14))
                        .foregroundStyle(Theme.muted)
                    HStack(spacing: 8) {
                        Text("?")
                            .font(Theme.gameText(12))
                            .foregroundStyle(Theme.ink)
                            .frame(width: 26, height: 26)
                            .background(Theme.paper3, in: Circle())
                        Text("???")
                            .font(Theme.gameText(14))
                            .tracking(2.8)
                            .foregroundStyle(Theme.muted)
                    }
                    .padding(.leading, 4)
                    .padding(.trailing, 14)
                    .padding(.vertical, 4)
                    .background(Theme.paper2, in: Capsule())
                    .accessibilityHidden(true)
                }
                .padding(.top, 40)
            } else {
                let batch = currentRevealRows
                ForEach(batch) { result in
                    revealCard(makeRow(result), compact: batch.count > 1 || snapshot.gameId == .balance)
                }
            }
            Spacer(minLength: 24)
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var revealContext: some View {
        switch snapshot.gameId {
        case .balance:
            versusBoard
        case .cook:
            VStack(spacing: 8) {
                Text("오늘의 음식")
                    .font(Theme.gameText(14))
                    .foregroundStyle(accent)
                Text(snapshot.prompt ?? "")
                    .font(Theme.display(24))
                    .foregroundStyle(Theme.ink)
                if let forbidden = snapshot.cookForbiddenIngredient {
                    Text("금지 재료 \(forbidden)")
                        .font(Theme.gameText(12))
                        .foregroundStyle(Theme.accentText)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(Theme.accent.opacity(0.18), in: Capsule())
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity)
            .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        case .naming, .picture:
            NamingPromptView(store: store, snapshot: snapshot, showsInstruction: false)
        case .objectHunt:
            ObjectPromptTitle(text: snapshot.prompt ?? "")
        default:
            PromptTitle(text: snapshot.prompt ?? "", size: 20)
        }
    }

    private var revealFooter: String {
        let count = snapshot.resultRevealTotalCount ?? max(revealRows.count, 1)
        return isPassFailGame ? "\(count)명 판정을 하나씩 공개해요" : "\(count)명 중 누가 1위일까요"
    }

    private func revealCard(_ row: Row, compact: Bool) -> some View {
        VStack(spacing: compact ? 6 : 12) {
            HStack {
                Text(row.name)
                    .font(Theme.display(compact ? 21 : 28))
                    .foregroundStyle(Theme.ink)
                    .multilineTextAlignment(compact ? .leading : .center)
                if compact, let score = row.score {
                    Spacer(minLength: 8)
                    Text("\(score)")
                        .font(Theme.display(32))
                        .foregroundStyle(scoreColor(score))
                }
            }
            if let notice = row.notice {
                hiddenNotice(notice)
            }
            if let quote = row.quote {
                Text("“\(quote)”")
                    .font(Theme.gameText(18))
                    .foregroundStyle(Theme.ink)
                    .multilineTextAlignment(.center)
            }
            if let line = row.line, !line.isEmpty {
                Text(line)
                    .font(Theme.gameText(16))
                    .foregroundStyle(Theme.ink2)
                    .multilineTextAlignment(.center)
            }
            if !compact, let score = row.score {
                Text("\(score)")
                    .font(Theme.display(72))
                    .foregroundStyle(scoreColor(score))
            } else if let pill = row.pill {
                passPill(pill, passed: row.passed == true, large: true)
            }
        }
        .padding(compact ? 14 : 22)
        .frame(maxWidth: .infinity)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private var versusBoard: some View {
        VStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("A").font(Theme.display(32)).foregroundStyle(Self.sideA)
                Text(snapshot.optionA ?? "")
                    .font(Theme.gameText(15))
                    .foregroundStyle(Theme.ink)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 18)
            .background(Self.sideA.opacity(0.22))
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Spacer(minLength: 0)
                Text(snapshot.optionB ?? "")
                    .font(Theme.gameText(15))
                    .foregroundStyle(Theme.ink)
                    .multilineTextAlignment(.trailing)
                Text("B").font(Theme.display(32)).foregroundStyle(Self.sideB)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 18)
            .background(Self.sideB.opacity(0.22))
        }
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay {
            Text("VS")
                .font(Theme.display(19))
                .foregroundStyle(Theme.ink)
                .frame(width: 40, height: 40)
                .background(Theme.paper, in: Circle())
        }
    }

    private var currentRevealRows: [GameResult] {
        if snapshot.resultRevealStepMs != nil {
            return Array(revealRows.suffix(max(0, snapshot.resultRevealBatchSize ?? 1)))
        }
        guard resultRevealIndex < revealRows.count else { return [] }
        return [revealRows[resultRevealIndex]]
    }

    // MARK: Results

    @ViewBuilder
    private var resultHeader: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(snapshot.state == .finalResults ? "게임 끝" : (snapshot.gameId?.title ?? "결과"))
                .font(Theme.gameText(14))
                .tracking(1.1)
                .foregroundStyle(accent)
            if snapshot.state == .finalResults {
                PromptTitle(text: "최종 순위")
            } else {
                switch snapshot.gameId {
                case .balance:
                    VStack(alignment: .leading, spacing: 6) {
                        optionLine(.a, snapshot.optionA ?? "")
                        optionLine(.b, snapshot.optionB ?? "")
                    }
                case .naming, .picture:
                    NamingPromptView(store: store, snapshot: snapshot)
                case .who, .find:
                    NamingPromptView(store: store, snapshot: snapshot, showsInstruction: false)
                case .objectHunt:
                    ObjectPromptTitle(text: snapshot.prompt ?? "", size: 26)
                default:
                    PromptTitle(text: snapshot.prompt ?? "")
                }
                if let summary = passFailSummary {
                    Text(summary)
                        .font(Theme.display(20))
                        .foregroundStyle(accent)
                }
            }
        }
        .padding(.bottom, 6)
    }

    private func optionLine(_ side: BalanceSide, _ text: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(side.rawValue)
                .font(Theme.display(20))
                .foregroundStyle(side == .a ? Self.sideA : Self.sideB)
            Text(text)
                .font(Theme.gameText(16))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    @ViewBuilder
    private var resultList: some View {
        if let voidInfo {
            LockedPanel(title: voidInfo.title, text: voidInfo.text)
        }
        if snapshot.gameId?.isGuess == true {
            GuessResults(store: store, snapshot: snapshot, safetyTarget: $safetyTarget)
        } else {
            regularResults
        }
    }

    @ViewBuilder
    private var regularResults: some View {
        if snapshot.gameId?.isPhoto == true, snapshot.meRoundEligible == true, let expiry = snapshot.photoRevealDeadlineMs {
            PhotoDeletionCountdown(deadlineMs: expiry, serverClockOffsetMs: store.serverClockOffsetMs)
        }
        let all = orderedRows
        ForEach(Array(all.enumerated()), id: \.element.id) { index, row in
            if index == 0, row.rank == 1 {
                topCard(row)
            } else {
                rowCard(row)
            }
        }
    }

    private func topCard(_ row: Row) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 10) {
                // Rank and name share a line unless a side tag ("A 선택") sits under the rank, as on the web.
                if let tag = row.tag {
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            rankLabel(row)
                            Text(tag)
                                .font(Theme.gameText(13))
                                .foregroundStyle(Theme.muted)
                        }
                        winnerName(row)
                    }
                } else {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        rankLabel(row)
                        winnerName(row)
                    }
                }
                Spacer(minLength: 0)
                if let score = row.score {
                    HStack(alignment: .firstTextBaseline, spacing: 2) {
                        Text("\(score)")
                            .font(Theme.display(52))
                            .foregroundStyle(accent)
                        Text("/100")
                            .font(Theme.gameText(12))
                            .foregroundStyle(Theme.muted)
                    }
                }
                moreButton(row)
            }
            photo(row)
            if let notice = row.notice {
                hiddenNotice(notice)
            }
            if let quote = row.quote {
                Text("“\(quote)”")
                    .font(Theme.gameText(18))
                    .foregroundStyle(Theme.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            HStack(alignment: .bottom, spacing: 10) {
                if let line = row.line, !line.isEmpty {
                    aiLine(line)
                }
                Spacer(minLength: 0)
                Text("AI피셜 판정")
                    .font(Theme.display(15))
                    .foregroundStyle(accent)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(accent, lineWidth: 2))
                    .rotationEffect(.degrees(-10))
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 20)
        .padding(.bottom, 18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            ZStack {
                Theme.paper2
                LinearGradient(
                    colors: [accent.opacity(0.26), accent.opacity(0)],
                    startPoint: .topLeading,
                    endPoint: UnitPoint(x: 0.75, y: 0.8)
                )
            }
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        }
    }

    private func rankLabel(_ row: Row) -> some View {
        Text(row.rank.map { "\($0)위" } ?? "통과")
            .font(Theme.display(22))
            .foregroundStyle(accent)
    }

    private func winnerName(_ row: Row) -> some View {
        Text(row.name)
            .font(Theme.display(26))
            .foregroundStyle(Theme.ink)
            .lineLimit(2)
            .minimumScaleFactor(0.8)
    }

    private func rowCard(_ row: Row) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 8) {
                if row.score == nil, let pill = row.pill {
                    passPill(pill, passed: row.passed == true)
                } else if let rank = row.rank {
                    Text("\(rank)위")
                        .font(Theme.display(16))
                        .foregroundStyle(Theme.muted)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(row.name)
                        .font(Theme.display(16))
                        .foregroundStyle(Theme.ink)
                        .lineLimit(1)
                    if let tag = row.tag {
                        Text(tag)
                            .font(Theme.gameText(12))
                            .foregroundStyle(Theme.muted)
                    }
                }
                Spacer(minLength: 0)
                if let score = row.score {
                    Text("\(score)")
                        .font(Theme.display(26))
                        .foregroundStyle(scoreColor(score))
                }
                moreButton(row)
            }
            photo(row)
            if let notice = row.notice {
                hiddenNotice(notice)
            }
            if let quote = row.quote {
                Text("“\(quote)”")
                    .font(Theme.gameText(16))
                    .foregroundStyle(Theme.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let line = row.line, !line.isEmpty {
                aiLine(line)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    /// Someone else's card gets the ⋯ menu (report, remove).
    @ViewBuilder
    private func moreButton(_ row: Row) -> some View {
        if !row.isMine {
            MoreButton(name: row.name) {
                safetyTarget = SafetyTarget(participantId: row.participantId, name: row.name, context: .result)
            }
            .padding(.trailing, -8)
        }
    }

    /// The photo, and "내 사진 지우기" under my own.
    @ViewBuilder
    private func photo(_ row: Row) -> some View {
        if let photoId = row.photoId {
            PhotoResultImage(store: store, participantId: photoId, expiresAtMs: snapshot.photoRevealDeadlineMs)
                .id(photoId)
            if row.isMine {
                Button("내 사진 지우기") { confirmsPhotoDelete = true }
                    .buttonStyle(UnderlineLinkStyle(size: 14))
                    .disabled(store.isBusy)
                    .frame(maxWidth: .infinity)
            }
        }
    }

    private func hiddenNotice(_ text: String) -> some View {
        Text(text)
            .font(Theme.gameText(15))
            .foregroundStyle(Theme.muted)
    }

    private func aiLine(_ text: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text("AI")
                .font(Theme.gameText(11))
                .foregroundStyle(Theme.muted)
            Text(text)
                .font(Theme.gameText(14))
                .foregroundStyle(Theme.ink2)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func passPill(_ text: String, passed: Bool, large: Bool = false) -> some View {
        Text(text)
            .font(Theme.gameText(large ? 16 : 13))
            .foregroundStyle(passed ? Theme.paper : Theme.ink)
            .padding(.horizontal, large ? 14 : 8)
            .padding(.vertical, large ? 6 : 4)
            .background(passed ? Theme.positive : Theme.accent, in: Capsule())
    }

    private var finalStandings: some View {
        VStack(spacing: 8) {
            ForEach(snapshot.standings) { standing in
                HStack(spacing: 10) {
                    Text("\(standing.competitionRank)위")
                        .font(Theme.display(16))
                        .foregroundStyle(standing.competitionRank == 1 ? Theme.warning : Theme.muted)
                    Text(standing.displayName)
                        .font(Theme.gameText(15))
                        .foregroundStyle(Theme.ink)
                    Spacer()
                }
                .padding(14)
                .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
    }

    @ViewBuilder
    private var resultActions: some View {
        if snapshot.state == .finalResults {
            Button("새 게임 시작하기") {
                Task { await store.createNextRoom() }
            }
            .buttonStyle(PrimaryButtonStyle(height: 54))
            .disabled(store.isBusy)
            .padding(.vertical, 8)
        } else if isHost {
            HStack(spacing: 8) {
                if let game = snapshot.gameId, !game.isPhoto || snapshot.photoGamesPaused != true,
                   snapshot.participants.filter({ $0.connected && !$0.left }).count >= game.minimumPlayers {
                    Button("같은 게임 한 판 더") {
                        Task { await store.start(game) }
                    }
                    .buttonStyle(PrimaryButtonStyle(height: 48, fontSize: 14))
                }
                Button("다른 게임 고르기") {
                    Task { await store.returnToLobby() }
                }
                .buttonStyle(GhostButtonStyle(height: 48, radius: 18, expands: true))
            }
            .disabled(store.isBusy)
            .padding(.vertical, 8)
        }
    }

    // MARK: Row model

    /// One result line, whatever the game.
    private struct Row: Identifiable {
        let id: String
        let participantId: String
        let isMine: Bool
        let rank: Int?
        let name: String
        let tag: String?
        let score: Int?
        let passed: Bool?
        let pill: String?
        let quote: String?
        let line: String?
        let photoId: String?
        /// Shown instead of the answer, AI line and photo when they are hidden for this viewer.
        var notice: String? = nil
    }

    private var isHost: Bool { snapshot.me?.isHost == true }
    private var accent: Color { snapshot.gameId?.accent ?? Theme.rule2 }
    private var isPassFailGame: Bool { snapshot.gameId == .cook || snapshot.gameId == .objectHunt }
    private static let sideA = Color(hex: 0xfa6a59)
    private static let sideB = Color(hex: 0x6fb4ff)

    /// Pass first for pass/fail games; ranked rows first, then everyone without a score.
    private var orderedRows: [Row] {
        if isPassFailGame {
            let passed = snapshot.results.filter { $0.passed == true }
            let others = snapshot.results.filter { $0.passed != true }
            return (passed + others).map(makeRow)
        }
        let all = snapshot.results.map(makeRow)
        return all.filter { $0.score != nil } + all.filter { $0.score == nil }
    }

    /// Reported answers and answers hidden by the server show only a notice.
    private func makeRow(_ result: GameResult) -> Row {
        let row = baseRow(result)
        guard let notice = store.hiddenLabel(for: result.participantId)
            ?? (result.hidden == true ? "가려진 답이에요" : nil) else { return row }
        return Row(
            id: row.id, participantId: row.participantId, isMine: row.isMine,
            rank: row.rank, name: row.name, tag: row.tag, score: row.score,
            passed: row.passed, pill: row.pill, quote: nil, line: nil, photoId: nil,
            notice: notice
        )
    }

    private func baseRow(_ result: GameResult) -> Row {
        let isMine = result.participantId == snapshot.meParticipantId
        let name = result.participantId == snapshot.meParticipantId
            ? "\(result.displayName) (나)"
            : result.displayName
        let canSeePhoto = snapshot.meRoundEligible == true && result.photoAvailable == true
        switch snapshot.gameId {
        case .cook:
            let pill = result.submitted == false ? "미제출"
                : result.forbiddenIngredientRejected == true ? "금지 재료"
                : result.passed == true ? "통과" : "탈락"
            return Row(
                id: result.id, participantId: result.participantId, isMine: isMine, rank: nil, name: name, tag: nil, score: nil,
                passed: result.passed == true, pill: pill,
                quote: result.submitted == true ? result.ingredient : nil,
                line: result.reason, photoId: nil
            )
        case .objectHunt:
            return Row(
                id: result.id, participantId: result.participantId, isMine: isMine, rank: nil, name: name, tag: nil, score: nil,
                passed: result.passed == true,
                pill: result.passed == true ? "통과" : objectVerdict(result),
                quote: result.submitted == false ? nil : objectDisplayName(result),
                line: result.feedback,
                photoId: canSeePhoto ? result.participantId : nil
            )
        default:
            let score = displayedScore(result)
            let missing: String? = result.choiceSubmitted == false ? "선택 안 함"
                : result.submitted == false ? "미제출"
                : result.excluded == true ? (result.resultReason == "JUDGE_FAILED" ? "판정 실패" : "안전 기준 제외")
                : nil
            let rawQuote = snapshot.gameId == .balance ? result.argument
                : snapshot.gameId == .acting ? nil : result.answer
            let quote = rawQuote.flatMap { $0.isEmpty ? nil : $0 }
            let tag: String? = snapshot.gameId == .balance && result.choiceSubmitted != false
                ? result.side.map { "\($0.rawValue) 선택" }
                : nil
            return Row(
                id: result.id,
                participantId: result.participantId,
                isMine: isMine,
                rank: score == nil ? nil : result.competitionRank,
                name: name, tag: tag, score: score,
                passed: missing == nil ? nil : false,
                pill: missing, quote: quote, line: result.feedback,
                photoId: snapshot.gameId == .acting && canSeePhoto ? result.participantId : nil
            )
        }
    }

    private var passFailSummary: String? {
        guard isPassFailGame, snapshot.roundOutcome != "VOID_TEXT_AI_FAILURE" else { return nil }
        if snapshot.roundOutcome?.hasPrefix("VOID_") == true { return "이번 판 판정 없음" }
        guard snapshot.roundOutcome == "SCORED" else { return nil }
        let passed = snapshot.results.filter { $0.passed == true }.count
        let failed = snapshot.results.count - passed
        let parts = [passed > 0 ? "\(passed)명 통과" : nil, failed > 0 ? "\(failed)명 탈락" : nil].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    private var voidInfo: (title: String, text: String)? {
        if snapshot.gameId?.isGuess == true {
            if snapshot.roundOutcome == "VOID_TEXT_AI_FAILURE" {
                return ("AI가 답을 준비하지 못했어요", "이번 판은 점수에 반영되지 않아요.")
            }
            if snapshot.guess?.results.isEmpty != false || snapshot.roundOutcome == "VOID_MIN_VOTES" {
                return ("이번 판은 번외예요", "답이나 투표가 부족해 점수 없이 끝났어요.")
            }
        }
        if snapshot.roundOutcome == "VOID_TEXT_AI_FAILURE" {
            return ("번외 판", "심판이 지각했습니다. 이번 판은 번외로 갑니다.")
        }
        guard let outcome = snapshot.roundOutcome, outcome.hasPrefix("VOID_"), !isPassFailGame else { return nil }
        if snapshot.gameId == .acting {
            return (actVoidTitle, actVoidDescription)
        }
        switch outcome {
        case "VOID_AI_LIMIT_REACHED":
            return ("오늘의 AI 판정 한도 소진", "오늘 허용된 AI 판정 횟수를 모두 썼어요. 내일 다시 해 주세요.")
        case "VOID_MIN_CHOICES":
            return ("선택 부족", "A·B를 고른 사람이 없어 이번 판은 점수 없이 끝났어요.")
        case "VOID_MIN_ARGUMENTS", "VOID_MIN_ANSWERS":
            return ("답 부족", "제출된 답이 없어 이번 판은 점수 없이 끝났어요.")
        case "VOID_NAMING_AI_FAILURE":
            return ("판정 실패", "AI 판정을 마치지 못해 이번 판은 점수 없이 끝났어요.")
        default:
            return ("이번 판 결과 없음", "판정할 답이 모이지 않아 점수 없이 끝났어요.")
        }
    }

    private var actVoidTitle: String {
        switch snapshot.roundOutcome {
        case "VOID_MIN_PHOTOS": "사진 부족"
        case "VOID_PHOTO_SAFETY_BLOCK": "사진 안전 판정 제외"
        case "VOID_AI_LIMIT_REACHED": "오늘의 AI 판정 한도 소진"
        default: "사진 판정 실패"
        }
    }

    private var actVoidDescription: String {
        switch snapshot.roundOutcome {
        case "VOID_MIN_PHOTOS":
            "제출된 사진이 없어 모두 0점이에요."
        case "VOID_PHOTO_SAFETY_BLOCK":
            "제출 사진이 안전 기준에서 제외되어 0점이에요. 원본은 공개하지 않고 삭제해요."
        case "VOID_AI_LIMIT_REACHED":
            "사진 문제가 아니라 오늘 허용된 AI 판정 횟수를 모두 사용했어요. 원본은 공개하지 않고 삭제해요."
        default:
            "사진을 안전하게 판정하지 못해 공개하지 않고 모두 0점으로 끝냈어요."
        }
    }

    private func scoreColor(_ score: Int?) -> Color {
        guard let score else { return .secondary }
        // Same OKLCH endpoints as the web score colours, interpolated within five score bands.
        let palette: [(lightness: Double, chroma: Double, endLightness: Double, endChroma: Double, hue: Double)] = [
            (0.76, 0.09, 0.78, 0.125, 29),
            (0.76, 0.09, 0.81, 0.12, 55),
            (0.76, 0.08, 0.83, 0.09, 235),
            (0.76, 0.09, 0.83, 0.13, 162),
            (0.76, 0.10, 0.85, 0.14, 86),
        ]
        let value = min(100, max(0, score))
        let band = min(4, value / 20)
        let start = band * 20
        let end = band == 4 ? 100 : start + 19
        let progress = Double(value - start) / Double(end - start)
        let tone = palette[band]
        let lightness = tone.lightness + (tone.endLightness - tone.lightness) * progress
        let chroma = tone.chroma + (tone.endChroma - tone.chroma) * progress
        let angle = tone.hue * .pi / 180
        let a = chroma * cos(angle)
        let b = chroma * sin(angle)
        let l = pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3)
        let m = pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3)
        let s = pow(lightness - 0.0894841775 * a - 1.291485548 * b, 3)
        func encoded(_ linear: Double) -> Double {
            let channel = min(1, max(0, linear))
            return channel <= 0.0031308 ? 12.92 * channel : 1.055 * pow(channel, 1 / 2.4) - 0.055
        }
        return Color(
            .sRGB,
            red: encoded(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            green: encoded(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            blue: encoded(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
        )
    }

    private func displayedScore(_ result: GameResult) -> Int? {
        guard result.submitted != false, result.choiceSubmitted != false, result.excluded != true,
              snapshot.roundOutcome?.hasPrefix("VOID_") != true else { return nil }
        return result.total
    }

    private func objectDisplayName(_ result: GameResult) -> String {
        let name = result.objectName ?? "사물 확인 없음"
        let english = result.englishName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return english.isEmpty || english == name ? name : "\(name) (\(english))"
    }

    private func objectVerdict(_ result: GameResult) -> String {
        if result.submitted == false { return "미제출" }
        if result.excluded == true {
            return result.resultReason == "JUDGE_FAILED" ? "판정 실패" : "안전 기준 제외"
        }
        if let duplicateCount = result.duplicateCount, duplicateCount > 1 {
            return "\(result.objectKind ?? result.objectName ?? "같은 종류") — \(duplicateCount)명 중복"
        }
        return result.passed == true ? "통과" : result.matchesCondition == true ? "탈락" : "조건 불일치"
    }

}

private struct PhotoResultImage: View {
    @ObservedObject var store: SessionStore
    let participantId: String
    let expiresAtMs: Int64?

    @State private var loadState = PhotoLoadState.loading
    @State private var retryCount = 0
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        Group {
            switch loadState {
            case let .image(image):
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .privacySensitive()
            case .expired:
                Text("사진 공개 시간이 끝났어요.")
                    .font(Theme.gameText(14))
                    .frame(maxWidth: .infinity, minHeight: 120)
                    .foregroundStyle(Theme.muted)
            case .failed:
                VStack(spacing: 10) {
                    Text(
                        retryCount == 0
                            ? "사진을 불러오지 못했어요. 공개 시간 안에 한 번 더 시도할 수 있어요."
                            : "사진을 다시 불러오지 못했어요."
                    )
                    .font(Theme.gameText(14))
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Theme.muted)
                    if retryCount == 0, !hasExpired {
                        Button("한 번 더 불러오기") {
                            retryCount = 1
                            loadState = .loading
                        }
                        .buttonStyle(GhostButtonStyle(height: 40, radius: 12))
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 120)
            case .loading:
                ProgressView("사진 불러오는 중…")
                    .tint(Theme.ink)
                    .foregroundStyle(Theme.muted)
                    .frame(maxWidth: .infinity, minHeight: 120)
            }
        }
        .task(id: "\(participantId):\(expiresAtMs ?? 0):\(retryCount):\(scenePhase)") {
            guard scenePhase == .active else {
                loadState = .loading
                return
            }
            if hasExpired {
                loadState = .expired
                return
            }
            loadState = .loading
            do {
                let data = try await store.photoData(participantId: participantId)
                guard !Task.isCancelled else { return }
                // The response may have arrived after the reveal deadline. Never flash a
                // late image even for a single render pass.
                guard !hasExpired else {
                    loadState = .expired
                    return
                }
                guard let image = UIImage(data: data) else {
                    loadState = .failed
                    return
                }
                loadState = .image(image)
            } catch {
                guard !Task.isCancelled else { return }
                loadState = hasExpired ? .expired : .failed
            }
        }
        .task(id: expiresAtMs) {
            guard let expiresAtMs else { return }
            let remainingMs = max(0, expiresAtMs - store.serverNowMs() - Self.expirySafetyMarginMs)
            do {
                try await Task.sleep(for: .milliseconds(remainingMs))
            } catch {
                return
            }
            guard !Task.isCancelled else { return }
            loadState = .expired
        }
        .onChange(of: expiresAtMs) { _, _ in
            retryCount = 0
            loadState = .loading
        }
        .onChange(of: scenePhase) { _, phase in
            if phase != .active {
                // Drop decoded pixels immediately. Returning active starts a fresh task only
                // when the server reveal window remains open.
                loadState = .loading
            }
        }
        .onDisappear {
            retryCount = 0
            loadState = .loading
        }
    }

    private var hasExpired: Bool {
        guard let expiresAtMs else { return true }
        return expiresAtMs <= store.serverNowMs() + Self.expirySafetyMarginMs
    }

    private enum PhotoLoadState {
        case loading
        case image(UIImage)
        case failed
        case expired
    }

    private static let expirySafetyMarginMs: Int64 = 250
}

private struct PhotoDeletionCountdown: View {
    let deadlineMs: Int64
    let serverClockOffsetMs: Int64

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let serverNowMs = Int64(context.date.timeIntervalSince1970 * 1_000) +
                serverClockOffsetMs
            let remainingMs = max(0, deadlineMs - serverNowMs - 250)
            let remainingSeconds = Int(ceil(Double(remainingMs) / 1_000))
            Text("사진 공개 \(remainingSeconds)초 남음")
                .font(Theme.gameText(13).monospacedDigit())
                .foregroundStyle(remainingMs <= 5_000 ? Theme.accentText : Theme.muted)
        }
    }
}
