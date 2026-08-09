import SwiftUI
import UIKit

struct ResultsView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var confirmsEndParty = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                resultHeader

                if snapshot.gameId != .rhythm, snapshot.state == .results {
                    JudgeModeBadge(mode: snapshot.judgeMode)
                }

                if snapshot.state == .results {
                    roundResults
                }

                Text("누적 순위").font(.title2.bold())
                standings

                if snapshot.state == .finalResults {
                    Button("새 게임 시작하기") {
                        Task { await store.createNextRoom() }
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(store.isBusy)
                } else if snapshot.me?.isHost == true {
                    if let game = snapshot.gameId {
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
    }

    @ViewBuilder
    private var resultHeader: some View {
        if snapshot.state == .finalResults {
            let winners = snapshot.standings.filter { $0.competitionRank == 1 }
            Text("최종 순위").font(.caption.bold()).foregroundStyle(.pink)
            Text(winners.map(\.displayName).joined(separator: " · ").isEmpty ? "최종 순위 없음" : winners.map(\.displayName).joined(separator: " · "))
                .font(.largeTitle.bold())
        } else if snapshot.gameId == .rhythm, let rhythm = snapshot.rhythm {
            let failed = snapshot.participants.first {
                $0.participantId == rhythm.failedParticipantId
            }?.displayName ?? "참가자"
            Text("RHYTHM RESULT").font(.caption.bold()).foregroundStyle(.pink)
            Text(snapshot.roundOutcome == "RHY_VOID_DISCONNECT" ? "이번 판 무효" : "\(failed) 실패")
                .font(.largeTitle.bold())
            Text(snapshot.roundOutcome == "RHY_VOID_DISCONNECT" ? "점수 변화 없이 종료했어요." : "\(failureLabel(rhythm.failureReason)) · -1점")
                .foregroundStyle(.secondary)
            Text("성공한 턴 \(rhythm.completedTurns) · 최고 난이도 \(rhythm.level) · \(rhythm.bpm) BPM")
                .font(.headline)
        } else if snapshot.gameId == .balance {
            Text("AI BALANCE VERDICT").font(.caption.bold()).foregroundStyle(.pink)
            Text(balanceOutcomeTitle).font(.largeTitle.bold())
            if snapshot.roundOutcome == "BAL_AI_CHALLENGE", let prompt = snapshot.prompt {
                Text("AI 상대편 주장 · “\(prompt)”").foregroundStyle(.secondary)
            }
        } else if snapshot.gameId == .acting {
            Text("BEST ACTING").font(.caption.bold()).foregroundStyle(.pink)
            if let winner = snapshot.results.first(where: { $0.excluded != true && $0.competitionRank == 1 }) {
                Text(winner.displayName).font(.largeTitle.bold())
                Text("\(winner.total ?? 0)점 · +\(winner.stars)점")
                    .foregroundStyle(.secondary)
            } else {
                Text(snapshot.roundOutcome == "VOID_MIN_PHOTOS" ? "사진 부족" : "사진 판정 실패")
                    .font(.largeTitle.bold())
            }
        } else {
            Text("이번 판 결과").font(.largeTitle.bold())
        }
    }

    @ViewBuilder
    private var roundResults: some View {
        if snapshot.gameId == .balance {
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("\(result.side?.rawValue ?? "—") 진영").font(.caption.bold())
                        if result.isRepresentative == true {
                            Text(snapshot.roundOutcome == "BAL_AI_CHALLENGE" ? "최우수 반박" : "대표 변론")
                                .font(.caption2.bold()).foregroundStyle(.pink)
                        }
                        Spacer()
                        Text("+\(result.stars)점").bold()
                    }
                    Text(result.displayName).font(.headline)
                    Text("“\(result.argument ?? "")”").font(.title3)
                    scoreChips(result)
                    Text(result.feedback ?? "").font(.footnote).foregroundStyle(.secondary)
                }
                .padding(16)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
            }
        } else if snapshot.gameId == .acting {
            if let expiry = snapshot.photoRevealDeadlineMs {
                DeadlineBadge(
                    deadlineMs: expiry,
                    serverClockOffsetMs: store.serverClockOffsetMs
                )
            }
            ForEach(snapshot.results) { result in
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text(result.displayName).font(.headline)
                        Spacer()
                        Text(result.excluded == true ? "제외" : "+\(result.stars)점").bold()
                    }
                    if result.photoAvailable == true {
                        PhotoResultImage(
                            store: store,
                            participantId: result.participantId,
                            expiresAtMs: snapshot.photoRevealDeadlineMs
                        )
                    }
                    scoreChips(result)
                    Text(result.feedback ?? "").font(.footnote).foregroundStyle(.secondary)
                }
                .padding(16)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
            }
        }
    }

    private var standings: some View {
        VStack(spacing: 10) {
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
            HStack(spacing: 7) {
                if snapshot.gameId == .balance {
                    chip("설득", result.persuasive)
                    chip("반박", result.hardToRebut)
                    chip("새 관점", result.novelAngle)
                    chip("간결", result.concisePoint)
                } else {
                    chip("전달", result.topicClear)
                    chip("표현", result.expression)
                    chip("재미", result.creativeFun)
                }
                chip("총", result.total)
            }
        }
    }

    private func chip(_ label: String, _ value: Int?) -> some View {
        Text("\(label) \(value ?? 0)")
            .font(.caption2.bold())
            .padding(.horizontal, 8)
            .padding(.vertical, 5)
            .background(.white.opacity(0.10), in: Capsule())
    }

    private var balanceOutcomeTitle: String {
        switch snapshot.roundOutcome {
        case "BAL_A_WINS": "A 진영 승리"
        case "BAL_B_WINS": "B 진영 승리"
        case "BAL_TIE": "대등한 재판"
        case "BAL_AI_CHALLENGE": "AI 반론 돌파"
        case "VOID_MIN_CHOICES": "선택 부족"
        case "VOID_MIN_ARGUMENTS": "변론 부족"
        default: "의견 일치"
        }
    }

    private func failureLabel(_ reason: String?) -> String {
        switch reason {
        case "WRONG_FRUIT": "틀린 과일"
        case "REST_INPUT": "쉼표 입력"
        case "EARLY_OR_LATE": "빠름 또는 늦음"
        case "MISSING": "입력 누락"
        case "EXTRA_INPUT": "중복 입력"
        default: "판정 실패"
        }
    }
}

private struct PhotoResultImage: View {
    @ObservedObject var store: SessionStore
    let participantId: String
    let expiresAtMs: Int64?

    @State private var image: UIImage?
    @State private var unavailable = false

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .privacySensitive()
            } else if unavailable {
                Text("사진 공개 시간이 끝났어요.")
                    .frame(maxWidth: .infinity, minHeight: 120)
                    .foregroundStyle(.secondary)
            } else {
                ProgressView("안전한 사진 불러오는 중…")
                    .frame(maxWidth: .infinity, minHeight: 120)
            }
        }
        .task(id: "\(participantId):\(expiresAtMs ?? 0)") {
            if let expiresAtMs, expiresAtMs <= store.serverNowMs() {
                unavailable = true
                return
            }
            do {
                let data = try await store.photoData(participantId: participantId)
                image = UIImage(data: data)
                unavailable = image == nil
            } catch {
                unavailable = true
            }
            guard let expiresAtMs else { return }
            let remaining = max(0, expiresAtMs - store.serverNowMs())
            try? await Task.sleep(for: .milliseconds(remaining))
            guard !Task.isCancelled else { return }
            image = nil
            unavailable = true
        }
        .onDisappear { image = nil }
    }
}
