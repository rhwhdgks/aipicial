import SwiftUI

/// Pieces every game screen shares, styled after the web round screens.

/// Seconds left as a pill with the game-coloured progress line underneath.
struct DeadlineBadge: View {
    let deadlineMs: Int64?
    let serverClockOffsetMs: Int64
    var totalMs: Int64? = nil
    var accent: Color = Theme.rule2

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let serverNow = Int64(context.date.timeIntervalSince1970 * 1_000) + serverClockOffsetMs
            let remaining = max(0, (deadlineMs ?? serverNow) - serverNow)
            let progress = totalMs.map { min(1, max(0, Double(remaining) / Double(max(1, $0)))) } ?? 1
            Text("\(Int(ceil(Double(remaining) / 1_000)))초")
                .font(Theme.display(20).monospacedDigit())
                .foregroundStyle(remaining <= 5_000 ? Theme.accentText : Theme.ink)
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(alignment: .bottomLeading) {
                    GeometryReader { proxy in
                        Capsule()
                            .fill(accent)
                            .frame(width: proxy.size.width * progress, height: 3)
                            .frame(maxHeight: .infinity, alignment: .bottom)
                    }
                    .padding(.horizontal, 6)
                }
        }
    }
}

/// "N라운드 · 게임" in the game colour, with the timer on the right.
struct RoundTopBar: View {
    let snapshot: RoomSnapshot
    let serverClockOffsetMs: Int64
    var showsTimer = true

    var body: some View {
        HStack(alignment: .center) {
            Text("\(snapshot.roundNumber)라운드 · \(snapshot.gameId?.title ?? "")")
                .font(.system(size: 14, weight: .heavy))
                .tracking(1.1)
                .foregroundStyle(snapshot.gameId?.accent ?? Theme.muted)
            Spacer()
            if showsTimer, snapshot.deadlineMs != nil {
                DeadlineBadge(
                    deadlineMs: snapshot.deadlineMs,
                    serverClockOffsetMs: serverClockOffsetMs,
                    totalMs: RoundTiming.totalMs(game: snapshot.gameId, state: snapshot.state),
                    accent: snapshot.gameId?.accent ?? Theme.rule2
                )
            }
        }
    }
}

/// Round lengths, the same constants the web reads from game-config.ts.
enum RoundTiming {
    static func totalMs(game: GameID?, state: GameState) -> Int64? {
        switch (game, state) {
        case (.balance, .choosing): 20_000
        case (.balance, .answering): 60_000
        case (.cook, .answering): 20_000
        case (.naming, .answering): 30_000
        case (.picture, .answering): 40_000
        case (.acting, .preparing), (.objectHunt, .preparing): 5_000
        case (.acting, .capturing): 20_000
        case (.objectHunt, .capturing): 45_000
        default: nil
        }
    }
}

/// The big question line ("더 나은 쪽은?", a dish, a surname, an acting topic).
struct PromptTitle: View {
    let text: String
    var size: CGFloat = 26

    var body: some View {
        Text(text)
            .font(Theme.display(size))
            .foregroundStyle(Theme.ink)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// "진행 규칙" strip under the prompt.
struct RuleStrip: View {
    var label = "진행 규칙"
    let text: String

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text(label)
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(Theme.ink)
                .fixedSize()
            Text(text)
                .font(.system(size: 14))
                .foregroundStyle(Theme.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

/// The answer box with its "0 / 50" counter.
struct AnswerBox: View {
    @Binding var text: String
    let placeholder: String
    let limit: Int
    var multiline = false
    var onSubmit: () -> Void = {}

    var body: some View {
        VStack(alignment: .trailing, spacing: 8) {
            Group {
                if multiline {
                    TextField("", text: $text, prompt: placeholderText, axis: .vertical)
                        .lineLimit(2...4)
                } else {
                    TextField("", text: $text, prompt: placeholderText)
                        .submitLabel(.done)
                        .onSubmit(onSubmit)
                }
            }
            .font(.system(size: 16))
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
            .onChange(of: text) { _, value in
                let cleaned = value.replacingOccurrences(of: "\n", with: " ")
                if cleaned.count > limit || cleaned != value {
                    text = String(cleaned.prefix(limit))
                }
            }
            Text("\(text.count) / \(limit)")
                .font(.system(size: 13).monospacedDigit())
                .foregroundStyle(Theme.muted)
        }
        .padding(14)
        .frame(minHeight: 96, alignment: .top)
        .background(Theme.paper3, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Theme.rule2, lineWidth: 1)
        )
    }

    private var placeholderText: Text {
        Text(placeholder).foregroundStyle(Theme.rule2)
    }
}

/// Shown when the player joined mid-round or missed the window.
struct LockedPanel: View {
    let title: String
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(Theme.display(24))
                .foregroundStyle(Theme.ink)
            Text(text)
                .font(.system(size: 13))
                .foregroundStyle(Theme.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

/// Quiet confirmation after the player's own answer is in.
struct SubmittedNote: View {
    let text: String

    var body: some View {
        Label(text, systemImage: "checkmark.circle.fill")
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(Theme.positive)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

/// Faces of everyone in the round; a face fills with the game colour once that
/// player has submitted (web .round-faces).
struct SubmissionProgress: View {
    let participants: [Participant]
    let requiredCount: Int
    let label: String
    var accent: Color = Theme.positive

    var body: some View {
        let players = participants.filter { $0.roundEligible != false }
        let observerCount = participants.filter { $0.roundEligible == false }.count
        VStack(spacing: 8) {
            HStack(spacing: 6) {
                ForEach(players) { participant in
                    Text(String(participant.displayName.prefix(1)))
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(participant.submitted ? Theme.paper : Theme.muted)
                        .frame(width: 28, height: 28)
                        .background(participant.submitted ? accent : Theme.paper3, in: Circle())
                        .accessibilityLabel("\(participant.displayName) \(participant.submitted ? "\(label) 완료" : "기다리는 중")")
                }
            }
            if observerCount > 0 {
                Text("진행 중 들어온 \(observerCount)명은 다음 판부터 같이 해요.")
                    .font(.system(size: 12))
                    .foregroundStyle(Theme.muted)
            }
        }
        .frame(maxWidth: .infinity)
    }
}

/// Only void rounds get a label; the judge mode itself is never shown, as on the web.
struct JudgeModeBadge: View {
    let mode: String
    var roundOutcome: String? = nil

    var body: some View {
        if noResult {
            Text("이번 판 결과 없음")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(Theme.accentText)
        }
    }

    private var noResult: Bool {
        guard let roundOutcome else { return false }
        return roundOutcome.hasPrefix("VOID_")
    }
}

/// While the AI judges: the round label, "판정 중…" and a rotating line (web .judging).
struct JudgingView: View {
    let snapshot: RoomSnapshot
    @State private var since = Date()

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                if let prompt = contextLine {
                    Text(prompt)
                        .font(Theme.display(18))
                        .foregroundStyle(Theme.ink2)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 8)
                }
                VStack(spacing: 12) {
                    Text("\(snapshot.roundNumber)라운드 · \(snapshot.gameId?.title ?? "")")
                        .font(.system(size: 13, weight: .heavy))
                        .tracking(0.6)
                        .foregroundStyle(snapshot.gameId?.accent ?? Theme.muted)
                    Text("판정 중…")
                        .font(Theme.display(30))
                        .foregroundStyle(Theme.ink)
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        let elapsed = max(0, Int(context.date.timeIntervalSince(since)))
                        VStack(spacing: 6) {
                            Text(line(elapsed: elapsed))
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundStyle(Theme.ink2)
                            Text(elapsed < 12 ? "\(elapsed)초째 채점 중" : "조금 오래 걸리고 있어요 · \(elapsed)초째")
                                .font(.system(size: 13).monospacedDigit())
                                .foregroundStyle(Theme.muted)
                        }
                    }
                    Text("판정이 끝나면 결과가 자동으로 공개돼요.")
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.muted)
                }
                .padding(24)
                .frame(maxWidth: .infinity)
                .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                .overlay(alignment: .top) {
                    Rectangle()
                        .fill(snapshot.gameId?.accent ?? Theme.rule2)
                        .frame(height: 2)
                        .padding(.horizontal, 20)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 40)
        }
        .task(id: snapshot.roundId) { since = Date() }
    }

    private var contextLine: String? {
        if snapshot.gameId == .balance { return nil }
        if snapshot.gameId == .naming, let surname = NamingPromptView.surname(in: snapshot.prompt) {
            return "성은 ‘\(surname)’"
        }
        return snapshot.gameId == .picture ? nil : snapshot.prompt
    }

    private func line(elapsed: Int) -> String {
        let lines: [String]
        switch snapshot.gameId {
        case .acting: lines = ["표정을 한 장씩 뜯어보는 중", "눈썹 각도까지 재는 중", "누가 제일 뻔뻔한지 고르는 중"]
        case .objectHunt: lines = ["물건 이름을 확인하는 중", "조건과 하나씩 대조하는 중", "같은 종류가 겹쳤는지 세는 중"]
        case .cook: lines = ["재료를 냄비에 넣어보는 중", "맛을 상상해 보는 중", "탈락 사유를 고르는 중"]
        case .balance: lines = ["두 지옥을 저울에 올리는 중", "변론을 읽는 중", "누가 더 설득했는지 재는 중"]
        case .naming: lines = ["이름을 소리 내 읽어보는 중", "성에 붙여보는 중", "웃긴지 따져보는 중"]
        case .picture: lines = ["그림을 다시 들여다보는 중", "제목과 맞춰보는 중", "웃긴지 따져보는 중"]
        case nil: lines = ["채점하는 중"]
        }
        return lines[(elapsed / 3) % lines.count]
    }
}

/// Prepare phase: the seconds left as one big number and "곧 촬영 시작" (web .prepare-panel).
struct PrepareCountdown: View {
    let deadlineMs: Int64?
    let serverClockOffsetMs: Int64
    let accent: Color

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let serverNow = Int64(context.date.timeIntervalSince1970 * 1_000) + serverClockOffsetMs
            let remaining = max(0, (deadlineMs ?? serverNow) - serverNow)
            VStack(spacing: 6) {
                Text("\(Int(ceil(Double(remaining) / 1_000)))")
                    .font(Theme.display(96).monospacedDigit())
                    .foregroundStyle(accent)
                Text("곧 촬영 시작")
                    .font(Theme.display(24))
                    .foregroundStyle(Theme.ink)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 28)
        }
    }
}

/// Panel used by the photo games for consent, upload and deadline notices.
struct PhotoPanel<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(Theme.display(20))
                .foregroundStyle(Theme.ink)
            content
        }
        .font(.system(size: 14))
        .foregroundStyle(Theme.ink2)
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

/// "촬영 마감까지 N 초" with the number in the game colour (web capture deadline).
struct CaptureDeadlinePill: View {
    let deadlineMs: Int64?
    let serverClockOffsetMs: Int64
    let accent: Color

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let serverNow = Int64(context.date.timeIntervalSince1970 * 1_000) + serverClockOffsetMs
            let remaining = max(0, (deadlineMs ?? serverNow) - serverNow)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("촬영 마감까지")
                    .font(.system(size: 14, weight: .heavy))
                Text("\(Int(ceil(Double(remaining) / 1_000)))")
                    .font(Theme.display(24).monospacedDigit())
                    .foregroundStyle(accent)
                Text("초")
                    .font(.system(size: 14, weight: .heavy))
            }
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
    }
}

/// Grey box that stands in for the camera until it opens (web .photo-placeholder).
struct CameraPlaceholder: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.system(size: 14))
            .foregroundStyle(Theme.muted)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 20)
            .frame(maxWidth: .infinity, minHeight: 92)
            .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}
