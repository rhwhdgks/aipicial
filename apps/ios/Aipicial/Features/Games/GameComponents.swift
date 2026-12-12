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
                .font(Theme.gameText(14))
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
        case (.picture, .answering), (.who, .answering), (.find, .answering): 40_000
        case (.who, .voting): 12_000
        case (.who, .playing): 5_000
        case (.find, .voting): 20_000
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
                .font(Theme.gameText(14))
                .foregroundStyle(Theme.ink)
                .fixedSize()
            Text(text)
                .font(Theme.gameText(14))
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
            .font(Theme.gameText(16))
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
            .onChange(of: text) { _, value in
                let cleaned = value.replacingOccurrences(of: "\n", with: " ")
                if cleaned.count > limit || cleaned != value {
                    text = String(cleaned.prefix(limit))
                }
            }
            Text("\(text.count) / \(limit)")
                .font(Theme.gameText(13).monospacedDigit())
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
                .font(Theme.gameText(13))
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
            .font(Theme.gameText(15))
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
        let done = min(requiredCount, players.filter(\.submitted).count)
        let activity = label == "선택" || label == "촬영" || label == "투표" ? label : "제출"
        HStack(spacing: 10) {
            HStack(spacing: players.count > 6 ? -3 : 3) {
                ForEach(players) { participant in
                    Text(String(participant.displayName.prefix(1)))
                        .font(Theme.gameText(13))
                        .foregroundStyle(participant.submitted ? Theme.paper : Theme.muted)
                        .frame(width: 28, height: 28)
                        .background(participant.submitted ? accent : Theme.paper3, in: Circle())
                        .overlay(Circle().stroke(Theme.paper, lineWidth: 1))
                        .accessibilityLabel("\(participant.displayName) \(participant.submitted ? "\(label) 완료" : "기다리는 중")")
                }
            }
            if requiredCount > 0 {
                Text("\(done)/\(requiredCount) \(activity)")
                    .font(Theme.gameText(14).monospacedDigit())
                    .foregroundStyle(Theme.ink2)
                    .fixedSize()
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
                .font(Theme.gameText(13))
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
                        .font(Theme.gameText(13))
                        .tracking(0.6)
                        .foregroundStyle(snapshot.gameId?.accent ?? Theme.muted)
                    Text(snapshot.gameId?.isGuess == true ? "투표 준비 중…" : "판정 중…")
                        .font(Theme.display(30))
                        .foregroundStyle(Theme.ink)
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        let elapsed = max(0, Int(context.date.timeIntervalSince(since)))
                        VStack(spacing: 6) {
                            Text(line(elapsed: elapsed))
                                .font(Theme.gameText(16))
                                .foregroundStyle(Theme.ink2)
                            Text(elapsed < 12 ? "\(elapsed)초째 \(snapshot.gameId?.isGuess == true ? "준비" : "채점") 중" : "조금 오래 걸리고 있어요 · \(elapsed)초째")
                                .font(Theme.gameText(13).monospacedDigit())
                                .foregroundStyle(Theme.muted)
                        }
                    }
                    Text(snapshot.gameId?.isGuess == true ? "곧 투표가 시작돼요." : "판정이 끝나면 결과가 자동으로 공개돼요.")
                        .font(Theme.gameText(13))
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
        return snapshot.gameId?.usesPicturePrompt == true ? nil : snapshot.prompt
    }

    private func line(elapsed: Int) -> String {
        let lines: [String]
        switch snapshot.gameId {
        case .acting: lines = ["표정을 한 장씩 뜯어보는 중", "눈썹 각도까지 재는 중", "누가 제일 뻔뻔한지 고르는 중"]
        case .objectHunt: lines = ["물건 이름을 확인하는 중", "조건과 하나씩 대조하는 중", "같은 종류가 겹쳤는지 세는 중"]
        case .cook: lines = ["오늘도 셰프 기분에 달렸습니다.", "맛을 상상해 보는 중", "탈락 사유를 고르는 중"]
        case .balance: lines = ["두 지옥을 저울에 올리는 중", "변론을 읽는 중", "누가 더 설득했는지 재는 중"]
        case .naming: lines = ["이름을 소리 내 읽어보는 중", "성에 붙여보는 중", "웃긴지 따져보는 중"]
        case .picture: lines = ["그림을 다시 들여다보는 중", "제목과 맞춰보는 중", "웃긴지 따져보는 중"]
        case .who: lines = ["답변에서 이름을 가리는 중", "한마디씩 읽어보는 중"]
        case .find: lines = ["AI도 제목을 짓는 중", "친구들 제목 사이에 숨는 중"]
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

/// Opening a camera is always a deliberate tap. Only the first tap per game
/// in this room also records a photo consent.
struct PhotoCameraChoice: View {
    let accepted: Bool
    let disabled: Bool
    let open: () -> Void
    let skip: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            if !accepted {
                PhotoPanel(title: "사진 판정 동의") {
                    Text("사진을 Google Gemini에 보내 판정해요. 이번 판을 함께 시작한 사람만 발표 후 30초 동안 볼 수 있어요. 신고된 사진은 7일간 보관해요.")
                        .fixedSize(horizontal: false, vertical: true)
                    DisclosureGroup("전송·삭제 자세히") {
                        Text("동의는 이 방에서 이 게임에만 유지돼요. 공개가 끝나거나 판정에 실패하면 서버 원본을 삭제해요. Google의 보관 기간은 다를 수 있어요.")
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            } else {
                Text("촬영하면 미리보기 없이 바로 전송돼요.")
                    .foregroundStyle(Theme.muted)
                    .font(.system(size: 14))
            }
            Button(accepted ? "카메라 열기" : "동의하고 카메라 열기", action: open)
                .buttonStyle(PrimaryButtonStyle(height: 50))
            Button("이번 판 쉬기", action: skip)
                .buttonStyle(GhostButtonStyle())
        }
        .disabled(disabled)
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
                    .font(Theme.gameText(14))
                Text("\(Int(ceil(Double(remaining) / 1_000)))")
                    .font(Theme.display(24).monospacedDigit())
                    .foregroundStyle(accent)
                Text("초")
                    .font(Theme.gameText(14))
            }
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 8)
            .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
    }
}
