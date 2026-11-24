import Foundation
import SwiftUI
import UIKit

struct ResultsView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsEndParty = false
    @State private var resultCueAudio: ResultCueAudioEngine?
    @State private var revealNowMs: Int64 = 0
    @State private var lastRevealCue = ""
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ScrollView {
            if isResultRevealPending {
                resultRevealView
                    .padding(20)
                    .frame(maxWidth: .infinity, minHeight: 520)
            } else {
                VStack(alignment: .leading, spacing: 18) {
                    resultHeader

                    if snapshot.gameId != .cook,
                       snapshot.state == .results {
                        JudgeModeBadge(mode: snapshot.judgeMode, roundOutcome: snapshot.roundOutcome)
                    }

                    if snapshot.state == .results {
                        roundResults
                    }

                    if isPracticeRound {
                        Label("연습판은 누적 점수에 반영되지 않아요.", systemImage: "figure.play")
                            .font(.headline)
                            .foregroundStyle(.secondary)
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
                    } else {
                        Text(snapshot.state == .finalResults ? "최종 순위" : "누적 순위")
                            .font(.title2.bold())
                        standings
                    }

                    if snapshot.state == .finalResults {
                        Button("새 게임 시작하기") {
                            Task { await store.createNextRoom() }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(store.isBusy)
                    } else if snapshot.me?.isHost == true {
                        if let game = snapshot.gameId, GameID.activeCases.contains(game) {
                            Button("같은 게임 한 판 더") {
                                Task { await store.start(game) }
                            }
                            .buttonStyle(.borderedProminent)
                        }
                        Button("다른 게임 고르기") {
                            Task { await store.returnToLobby() }
                        }
                        .buttonStyle(.bordered)
                        Button("게임 끝내기") {
                            confirmsEndParty = true
                        }
                        .buttonStyle(.bordered)
                        .tint(.red)
                    } else if snapshot.state == .results {
                        Text("방장이 다음 게임을 준비하고 있어요.")
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(20)
            }
        }
        .confirmationDialog(
            "지금 게임을 끝내고 최종 순위를 확정할까요?",
            isPresented: $confirmsEndParty,
            titleVisibility: .visible
        ) {
            Button("최종 순위 확정", role: .destructive) {
                Task { await store.endParty() }
            }
            Button("취소", role: .cancel) {}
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

    @ViewBuilder
    private var resultRevealView: some View {
        VStack(spacing: 18) {
            if snapshot.gameId?.isNaming == true {
                NamingPromptView(store: store, snapshot: snapshot)
            }
            if let revealAt = snapshot.resultRevealAtMs, effectiveRevealNowMs < revealAt {
                Text(snapshot.gameId?.isNaming == true
                     ? "\(snapshot.gameId?.title ?? "") 결과 공개"
                     : "AI피셜 결과 공개")
                    .font(.caption.bold())
                    .foregroundStyle(.secondary)
                Text("\(max(1, Int(ceil(Double(revealAt - effectiveRevealNowMs) / 1_000))))")
                    .font(.system(size: 112, weight: .black, design: .rounded))
                    .foregroundStyle(.pink)
                    .contentTransition(.numericText())
                Text("모두 같은 순간에 결과를 봅니다.")
                    .foregroundStyle(.secondary)
            } else if let row = currentRevealRow {
                Text(snapshot.gameId == .picture ? "한 명씩 그림 제목 공개"
                     : snapshot.gameId == .naming ? "한 명씩 이름 공개"
                     : snapshot.gameId == .objectHunt ? "한 명씩 사물 판정 공개"
                     : snapshot.gameId == .cook ? "한 명씩 재료 판정 공개"
                     : "낮은 점수부터 한 명씩 공개")
                    .font(.caption.bold())
                    .foregroundStyle(.secondary)
                Text(row.displayName)
                    .font(.largeTitle.bold())
                    .multilineTextAlignment(.center)
                if snapshot.gameId == .objectHunt {
                    Text(objectDisplayName(row)).font(.title2.bold())
                    Text(objectVerdict(row)).font(.headline)
                    Text(row.feedback ?? "").foregroundStyle(.secondary)
                } else if snapshot.gameId == .acting {
                    Text(row.feedback ?? "평가를 준비하지 못했어요.")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                } else if snapshot.gameId?.isNaming == true {
                    Text("“\(row.answer ?? "미제출")”")
                        .font(.title.bold())
                    Text(row.feedback ?? "")
                        .foregroundStyle(.secondary)
                } else if snapshot.gameId == .balance,
                          let argument = row.argument,
                          !argument.isEmpty {
                    Text("“\(argument)”")
                        .font(.title3.bold())
                        .multilineTextAlignment(.center)
                        .padding(.vertical, 12)
                } else if snapshot.gameId == .cook {
                    Text(row.submitted == true ? "“\(row.ingredient ?? "")”" : "재료 미제출")
                        .font(.title3.bold())
                        .multilineTextAlignment(.center)
                        .padding(.vertical, 8)
                    Text(row.reason ?? "판정 이유가 없어요.")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                Text(snapshot.gameId == .objectHunt ? objectScoreLabel(row) : snapshot.gameId?.isNaming == true ? "별 \(row.stars)개" : snapshot.gameId == .cook ? cookScoreLabel(row) : "AI 평가 \(row.total ?? 0)/100")
                    .font(.title2.bold())
                    .foregroundStyle(
                        (snapshot.gameId == .cook || snapshot.gameId == .objectHunt)
                            ? cookResultColor(row)
                            : scoreColor(row.total)
                    )
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .multilineTextAlignment(.center)
    }

    private var currentRevealRow: GameResult? {
        if snapshot.resultRevealStepMs != nil {
            return revealRows.last
        }
        guard resultRevealIndex < revealRows.count else { return nil }
        return revealRows[resultRevealIndex]
    }

    @ViewBuilder
    private var resultHeader: some View {
        if snapshot.state == .finalResults {
            let winners = snapshot.standings.filter { $0.competitionRank == 1 }
            Text("최종 순위").font(.caption.bold()).foregroundStyle(.pink)
            Text(winners.map(\.displayName).joined(separator: " · ").isEmpty ? "최종 순위 없음" : winners.map(\.displayName).joined(separator: " · "))
                .font(.largeTitle.bold())
            Text(
                winners.isEmpty
                    ? "아직 지급된 점수가 없어 순위를 만들지 않았어요."
                    : winners.count > 1
                        ? "공동 1위로 게임을 마쳤어요."
                        : "이번 게임의 최종 1위예요."
            )
            .foregroundStyle(.secondary)
        } else if snapshot.gameId == .balance {
            Text("AI BALANCE VERDICT").font(.caption.bold()).foregroundStyle(.pink)
            Text(balanceOutcomeTitle).font(.largeTitle.bold())
            Text(balanceOutcomeDescription).foregroundStyle(.secondary)
            balanceOptionsSummary
            balanceAverageSummary
        } else if snapshot.gameId == .cook {
            Text("오늘은 내가 요리사").font(.caption.bold()).foregroundStyle(.orange)
            Text(isCookPracticeRound ? "혼자 연습 결과" : "재료 판정 완료")
                .font(.largeTitle.bold())
            Text("오늘의 음식 · \(snapshot.prompt ?? "음식")")
                .font(.headline)
            Text(
                isCookPracticeRound
                    ? "통과 여부와 이유를 확인해요. 1인 연습은 누적 0점이에요."
                    : "통과한 재료는 1점, 탈락하거나 미제출한 재료는 0점이에요."
            )
            .foregroundStyle(.secondary)
        } else if snapshot.gameId == .objectHunt {
            Text("그거 찍어와").font(.caption.bold()).foregroundStyle(.pink)
            Text(snapshot.roundOutcome == "SCORED" ? "\(snapshot.results.filter { $0.passed == true }.count)명 통과" : "이번 판 판정 없음")
                .font(.largeTitle.bold())
            Text("조건 · \(snapshot.prompt ?? "")").font(.headline)
            Text("조건에 맞고 겹치지 않으면 1점. 같은 종류는 색·모델이 달라도 모두 0점이에요.")
                .foregroundStyle(.secondary)
        } else if snapshot.gameId == .acting {
            Text(actResultEyebrow)
                .font(.caption.bold())
                .foregroundStyle(.pink)
            Text("주제 · “\(snapshot.prompt ?? "")”")
                .font(.headline)
            if snapshot.roundOutcome == "SCORED", let winner = actWinner {
                Text(actWinners.map(\.displayName).joined(separator: " · "))
                    .font(.largeTitle.bold())
                Text(
                    "AI 평가 \(winner.total ?? 0)/100 · " +
                        (isScoredActPractice ? "연습판" : "누적 +\(winner.stars)점")
                )
                    .foregroundStyle(scoreColor(winner.total))
            } else {
                Text(actVoidTitle)
                    .font(.largeTitle.bold())
                Text(actVoidDescription)
                .foregroundStyle(.secondary)
            }
        } else if snapshot.gameId?.isNaming == true {
            Text("\(snapshot.gameId?.title ?? "") 결과").font(.largeTitle.bold())
        } else {
            Text("이번 판 결과").font(.largeTitle.bold())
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

    @ViewBuilder
    private var roundResults: some View {
        if snapshot.gameId?.isNaming == true {
            NamingPromptView(store: store, snapshot: snapshot)
            if snapshot.roundOutcome == "VOID_NAMING_AI_FAILURE" {
                Text("AI 판정을 마치지 못해 이번 판은 점수 없이 끝났어요.")
                    .foregroundStyle(.secondary)
            } else if snapshot.results.isEmpty {
                Text(snapshot.gameId == .picture ? "공개할 제목이 없어요." : "공개할 이름이 없어요.")
                    .foregroundStyle(.secondary)
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        if let rank = result.competitionRank {
                            Text("\(rank)위").bold()
                        }
                        Text(result.displayName).font(.headline)
                        Spacer()
                        Text("별 \(result.stars)개").bold()
                    }
                    Text("“\(result.answer ?? "미제출")”").font(.title2.bold())
                    feedbackRow(result.feedback)
                }
                .padding(16)
                .background(scoreGradient(displayedScore(result)), in: RoundedRectangle(cornerRadius: 18))
            }
        } else if snapshot.gameId == .balance {
            if snapshot.results.isEmpty {
                ContentUnavailableView(
                    "공개할 유효 변론이 없어요",
                    systemImage: "text.bubble"
                )
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        if snapshot.roundOutcome == "BAL_UNANIMOUS",
                           result.choiceSubmitted != false,
                           result.submitted != false,
                           let competitionRank = result.competitionRank {
                            Text("\(competitionRank)위")
                                .font(.headline.bold())
                        }
                        Text(result.choiceSubmitted == false ? "선택 없음" : "\(result.side?.rawValue ?? "—") 진영")
                            .font(.caption.bold())
                        if result.isRepresentative == true {
                            Text(snapshot.roundOutcome == "BAL_UNANIMOUS" ? "최고 의견" : "대표 변론")
                                .font(.caption2.bold()).foregroundStyle(.pink)
                        }
                        Spacer()
                        Text(
                            result.choiceSubmitted == false
                                ? "선택 미제출 · 0"
                                : result.submitted == false
                                    ? "변론 미제출 · 0"
                                : snapshot.balanceIsPractice == true ? "연습판" : "누적 +\(result.stars)점"
                        )
                        .bold()
                    }
                    Text(result.displayName).font(.headline)
                    if result.choiceSubmitted == false {
                        Text("선택 미제출").font(.title3)
                    } else if result.submitted == false {
                        Text("변론 미제출").font(.title3)
                    } else {
                        Text("“\(result.argument ?? "")”").font(.title3)
                        scoreChips(result)
                    }
                    feedbackRow(result.feedback)
                }
                .padding(16)
                .background(scoreGradient(displayedScore(result)), in: RoundedRectangle(cornerRadius: 18))
                .overlay {
                    RoundedRectangle(cornerRadius: 18)
                        .stroke(scoreColor(displayedScore(result)).opacity(0.60))
                }
            }
        } else if snapshot.gameId == .cook {
            if snapshot.results.isEmpty {
                ContentUnavailableView(
                    "공개할 재료 판정이 없어요",
                    systemImage: "fork.knife"
                )
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text(result.displayName).font(.headline)
                        Spacer()
                        Text(cookScoreLabel(result)).bold()
                            .foregroundStyle(cookResultColor(result))
                    }
                    Text(result.submitted == true ? "재료 · \(result.ingredient ?? "")" : "재료 미제출")
                        .font(.title3.bold())
                    Label(
                        result.forbiddenIngredientRejected == true
                            ? "금지 재료 탈락"
                            : result.passed == true ? "통과" : "탈락",
                        systemImage: result.passed == true
                            ? "checkmark.circle.fill"
                            : "xmark.circle.fill"
                    )
                    .font(.caption.bold())
                    .foregroundStyle(result.passed == true ? .green : .red)
                    if let reason = result.reason, !reason.isEmpty {
                        Text(reason)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(16)
                .background(cookResultColor(result).opacity(0.11), in: RoundedRectangle(cornerRadius: 18))
                .overlay {
                    RoundedRectangle(cornerRadius: 18)
                        .stroke(cookResultColor(result).opacity(0.65))
                }
            }
        } else if snapshot.gameId == .objectHunt {
            if let expiry = snapshot.photoRevealDeadlineMs {
                PhotoDeletionCountdown(deadlineMs: expiry, serverClockOffsetMs: store.serverClockOffsetMs)
            }
            if snapshot.results.isEmpty {
                Text("공개할 사물 판정이 없어요.").foregroundStyle(.secondary)
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text(result.displayName).font(.headline)
                        Spacer()
                        Text(objectScoreLabel(result)).bold()
                    }
                    Text(objectDisplayName(result)).font(.title3.bold())
                    Text(objectVerdict(result)).font(.headline)
                        .foregroundStyle(cookResultColor(result))
                    if snapshot.meRoundEligible == true, result.photoAvailable == true {
                        PhotoResultImage(store: store, participantId: result.participantId, expiresAtMs: snapshot.photoRevealDeadlineMs)
                            .id(result.participantId)
                    }
                    feedbackRow(result.feedback)
                }
                .padding(16)
                .background(cookResultColor(result).opacity(0.10), in: RoundedRectangle(cornerRadius: 18))
            }
        } else if snapshot.gameId == .acting {
            if let expiry = snapshot.photoRevealDeadlineMs {
                PhotoDeletionCountdown(
                    deadlineMs: expiry,
                    serverClockOffsetMs: store.serverClockOffsetMs
                )
            }
            if snapshot.results.isEmpty {
                ContentUnavailableView(
                    "공개할 연기 점수가 없어요",
                    systemImage: "chart.bar.xaxis"
                )
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text(
                            result.submitted == false || result.excluded == true
                                ? "—"
                                : "\(result.competitionRank ?? 0)위"
                        )
                        .font(.headline.bold())
                        Text(result.displayName).font(.headline)
                        Spacer()
                        Text(
                            result.submitted == false
                                ? "미제출 · 0"
                                : result.excluded == true
                                    ? result.resultReason == "JUDGE_FAILED"
                                        ? "AI 판정 오류"
                                        : "안전 기준 제외"
                                    : isScoredActPractice ? "연습판" : "누적 +\(result.stars)점"
                        )
                        .bold()
                    }
                    if snapshot.meRoundEligible == true, result.photoAvailable == true {
                        PhotoResultImage(
                            store: store,
                            participantId: result.participantId,
                            expiresAtMs: snapshot.photoRevealDeadlineMs
                        )
                        .id(result.participantId)
                    }
                    if result.submitted == false {
                        Text("사진 미제출")
                            .font(.title3)
                    } else if result.excluded == true {
                        if result.resultReason == "JUDGE_FAILED" {
                            Text("AI 판정을 끝내지 못했어요. 사진은 바로 삭제하고 이번 판만 0점 처리했어요.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        } else {
                            Text("안전 기준상 제외했어요. 사진은 공개하지 않고 바로 삭제해요.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                    } else {
                        scoreChips(result)
                        feedbackRow(result.feedback)
                    }
                }
                .padding(16)
                .background(scoreGradient(displayedScore(result)), in: RoundedRectangle(cornerRadius: 18))
                .overlay {
                    RoundedRectangle(cornerRadius: 18)
                        .stroke(scoreColor(displayedScore(result)).opacity(0.60))
                }
            }
        }
    }

    private var standings: some View {
        VStack(spacing: 10) {
            if snapshot.standings.isEmpty {
                Text("아직 확정된 점수가 없어요.")
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .foregroundStyle(.secondary)
            }
            ForEach(snapshot.standings) { standing in
                HStack {
                    Text("\(standing.competitionRank)위")
                        .font(.title3.bold())
                        .frame(width: 52, alignment: .leading)
                    Text(standing.displayName)
                    Spacer()
                    Text("\(standing.totalStars)점").bold()
                }
                .padding(14)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
            }
        }
    }

    private func scoreChips(_ result: GameResult) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .center, spacing: 8) {
                if snapshot.gameId == .balance {
                    chip("설득", result.persuasive)
                    chip("반박", result.hardToRebut)
                    chip("새 관점", result.novelAngle)
                    chip("간결", result.concisePoint)
                    chip("AI 평가", result.total, emphasized: true, tone: scoreColor(result.total))
                } else {
                    chip("전달", result.topicClear)
                    chip("표현", result.expression)
                    chip("재미", result.creativeFun)
                    chip("AI 평가", result.total, emphasized: true, tone: scoreColor(result.total))
                }
            }
        }
    }

    private func chip(
        _ label: String,
        _ value: Int?,
        emphasized: Bool = false,
        tone: Color? = nil
    ) -> some View {
        Text("\(label) \(value ?? 0)")
            .font(.caption.bold())
            .foregroundStyle(tone ?? (emphasized ? Color.primary : Color.secondary))
            .padding(.horizontal, 8)
            .frame(minHeight: 28)
            .background(.white.opacity(0.10), in: Capsule())
    }

    @ViewBuilder
    private func feedbackRow(_ feedback: String?) -> some View {
        if let feedback, !feedback.isEmpty {
            HStack(alignment: .center, spacing: 12) {
                Text("AI 평가")
                    .font(.caption.bold())
                    .frame(height: 28)
                    .padding(.horizontal, 8)
                    .overlay(Capsule().stroke(Color.secondary.opacity(0.45)))
                Text(feedback)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private var balanceOutcomeTitle: String {
        if isScoredBalancePractice {
            return "혼자 연습 결과"
        }
        switch snapshot.roundOutcome {
        case "BAL_A_WINS": return "A 진영 승리"
        case "BAL_B_WINS": return "B 진영 승리"
        case "BAL_TIE": return "대등한 재판"
        case "BAL_UNANIMOUS": return "의견 순위"
        case "VOID_MIN_CHOICES": return "선택 부족"
        case "VOID_MIN_ARGUMENTS": return "변론 부족"
        default: return "의견 일치"
        }
    }

    private var balanceOutcomeDescription: String {
        if isScoredBalancePractice {
            return "내 의견을 100점 기준으로 평가했어요. 연습판은 누적 점수에 반영되지 않아요."
        }
        switch snapshot.roundOutcome {
        case "BAL_UNANIMOUS":
            return "유효 선택이 같은 쪽으로 모여, 진영 승패 없이 각 의견을 AI 점수순으로 세웠어요."
        case "VOID_MIN_CHOICES":
            return "참가 인원에 필요한 선택 수를 채우지 못해 모두 0점이에요."
        case "VOID_MIN_ARGUMENTS":
            return "유효 변론 조건을 채우지 못해 모두 0점이에요."
        case "BAL_TIE":
            return "유효 선택자 전원의 AI 평균 점수가 같았어요. 변론 미제출은 0점으로 포함합니다."
        default:
            return "유효 선택자 전원의 AI 평균 점수를 비교했어요. 변론 미제출은 0점으로 포함합니다."
        }
    }

    @ViewBuilder
    private var balanceOptionsSummary: some View {
        if let optionA = snapshot.optionA, let optionB = snapshot.optionB {
            VStack(spacing: 8) {
                balanceOptionRow(side: .a, text: optionA)
                balanceOptionRow(side: .b, text: optionB)
            }
        }
    }

    @ViewBuilder
    private var balanceAverageSummary: some View {
        if let averageA = snapshot.balanceAverageScoreA,
           let averageB = snapshot.balanceAverageScoreB {
            VStack(alignment: .leading, spacing: 6) {
                Text("진영 평균").font(.caption.bold()).foregroundStyle(.secondary)
                HStack(spacing: 8) {
                    Text("A \(formattedBalanceAverage(averageA))/100")
                        .foregroundStyle(scoreColor(Int(averageA.rounded())))
                    Text("·").foregroundStyle(.secondary)
                    Text("B \(formattedBalanceAverage(averageB))/100")
                        .foregroundStyle(scoreColor(Int(averageB.rounded())))
                }
                .font(.title3.bold())
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16))
        }
    }

    private func balanceOptionRow(side: BalanceSide, text: String) -> some View {
        let isWinner = balanceWinningSide == side
        let badge = balanceOptionBadge(side)
        let isHighlighted = isWinner || balanceChallengeSide == side
        return HStack(alignment: .top, spacing: 10) {
            Text(side.rawValue)
                .font(.headline.bold())
                .frame(width: 28, height: 28)
                .background((side == .a ? Color.pink : Color.purple).opacity(0.18), in: RoundedRectangle(cornerRadius: 8))
            Text(text).font(.headline)
            Spacer(minLength: 4)
            if let badge {
                Text(badge)
                    .font(.caption.bold())
                    .foregroundStyle(isWinner ? Color.green : Color.secondary)
            }
        }
        .padding(14)
        .background(
            isWinner
                ? Color.green.opacity(0.12)
                : isHighlighted ? Color.pink.opacity(0.09) : Color.white.opacity(0.06),
            in: RoundedRectangle(cornerRadius: 16)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 16)
                .stroke(isWinner ? Color.green.opacity(0.65) : Color.white.opacity(0.08))
        }
    }

    private var balanceWinningSide: BalanceSide? {
        switch snapshot.roundOutcome {
        case "BAL_A_WINS": return .a
        case "BAL_B_WINS": return .b
        default: return nil
        }
    }

    private var balanceChallengeSide: BalanceSide? {
        snapshot.roundOutcome == "BAL_UNANIMOUS" ? snapshot.results.first?.side : nil
    }

    private func balanceOptionBadge(_ side: BalanceSide) -> String? {
        if balanceWinningSide == side { return "승리" }
        if snapshot.roundOutcome == "BAL_TIE" { return "동률" }
        guard snapshot.roundOutcome == "BAL_UNANIMOUS",
              let challengeSide = balanceChallengeSide else { return nil }
        return challengeSide == side ? "의견 일치" : nil
    }

    private var isPracticeRound: Bool {
        guard snapshot.state == .results else { return false }
        return snapshot.gameId == .balance && snapshot.balanceIsPractice == true ||
            snapshot.gameId?.isPhoto == true && snapshot.requiredSubmissionCount == 1 ||
            snapshot.gameId == .cook && snapshot.requiredSubmissionCount == 1
    }

    private var isScoredBalancePractice: Bool {
        snapshot.balanceIsPractice == true && snapshot.roundOutcome == "BAL_UNANIMOUS"
    }

    private var isScoredActPractice: Bool {
        snapshot.gameId?.isPhoto == true && snapshot.requiredSubmissionCount == 1 &&
            snapshot.roundOutcome == "SCORED"
    }

    private var isCookPracticeRound: Bool {
        snapshot.gameId == .cook && snapshot.requiredSubmissionCount == 1
    }

    private func cookScoreLabel(_ result: GameResult) -> String {
        let verdict = result.forbiddenIngredientRejected == true
            ? "금지 재료 탈락"
            : result.passed == true ? "통과" : "탈락"
        if isCookPracticeRound { return "\(verdict) · 연습판 · 누적 0점" }
        return result.passed == true
            ? "\(verdict) · 누적 +\(result.stars)점"
            : "\(verdict) · 0점"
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

    private func scoreGradient(_ score: Int?) -> LinearGradient {
        let tone = scoreColor(score)
        return LinearGradient(
            colors: [tone.opacity(0.18), tone.opacity(0.07), tone.opacity(0)],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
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
        return result.passed == true ? "통과" : result.matchesCondition == true ? "점수 없음" : "조건 불일치"
    }

    private func objectScoreLabel(_ result: GameResult) -> String {
        snapshot.requiredSubmissionCount == 1 ? "연습판 · 누적 0점" : "누적 +\(result.stars)점"
    }

    private func cookResultColor(_ result: GameResult) -> Color {
        result.passed == true ? .green : .red
    }

    private var actWinner: GameResult? {
        actWinners.first
    }

    private var actWinners: [GameResult] {
        snapshot.results.filter {
            $0.submitted != false && $0.excluded != true && $0.competitionRank == 1
        }
    }

    private var actResultEyebrow: String {
        guard snapshot.roundOutcome == "SCORED", actWinner != nil else {
            return "PHOTO ROUND CLOSED"
        }
        if isScoredActPractice { return "SOLO PRACTICE" }
        return actWinners.count > 1 ? "JOINT BEST ACTING" : "BEST ACTING"
    }

    private func formattedBalanceAverage(_ value: Double) -> String {
        String(format: "%.2f", value)
            .replacingOccurrences(of: #"\.?0+$"#, with: "", options: .regularExpression)
    }

    private func failureLabel(_ reason: String?) -> String {
        switch reason {
        case "WRONG_FRUIT": "틀린 과일"
        case "REST_INPUT": "쉼표 입력"
        case "EARLY_OR_LATE": "빠름 또는 늦음"
        case "MISSING": "입력 누락"
        case "EXTRA_INPUT": "중복 입력"
        case "DISCONNECTED": "연결 종료"
        default: "판정 실패"
        }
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
                    .frame(maxWidth: .infinity, minHeight: 120)
                    .foregroundStyle(.secondary)
            case .failed:
                VStack(spacing: 10) {
                    Text(
                        retryCount == 0
                            ? "사진을 불러오지 못했어요. 공개 시간 안에 한 번 더 시도할 수 있어요."
                            : "사진을 다시 불러오지 못했어요."
                    )
                    .multilineTextAlignment(.center)
                    .foregroundStyle(.secondary)
                    if retryCount == 0, !hasExpired {
                        Button("한 번 더 불러오기") {
                            retryCount = 1
                            loadState = .loading
                        }
                        .buttonStyle(.bordered)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 120)
            case .loading:
                ProgressView("안전한 사진 불러오는 중…")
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
            Label(
                "사진 삭제까지 \(remainingSeconds)초",
                systemImage: remainingMs == 0 ? "photo.badge.checkmark" : "timer"
            )
            .font(.headline.monospacedDigit())
            .foregroundStyle(remainingMs <= 5_000 ? .red : .secondary)
        }
    }
}
