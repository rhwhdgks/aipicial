import SwiftUI

struct DeadlineBadge: View {
    let deadlineMs: Int64?
    let serverClockOffsetMs: Int64

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let serverNow = Int64(context.date.timeIntervalSince1970 * 1_000) + serverClockOffsetMs
            let remaining = max(0, (deadlineMs ?? serverNow) - serverNow)
            Text("\(Int(ceil(Double(remaining) / 1_000)))초")
                .font(.headline.monospacedDigit())
                .foregroundStyle(remaining <= 5_000 ? .red : .secondary)
        }
    }
}

struct SubmissionProgress: View {
    let participants: [Participant]
    let requiredCount: Int
    let label: String

    var body: some View {
        let submitted = participants.filter(\.submitted).count
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(label).font(.headline)
                Spacer()
                Text("\(submitted) / \(requiredCount)")
                    .font(.subheadline.monospacedDigit())
            }
            ProgressView(value: Double(submitted), total: Double(max(1, requiredCount)))
                .tint(.pink)
        }
    }
}

struct JudgeModeBadge: View {
    let mode: String
    var roundOutcome: String? = nil

    var body: some View {
        Label(label, systemImage: icon)
            .font(.caption.bold())
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(color.opacity(0.12), in: Capsule())
    }

    private var label: String {
        if noResult { return "이번 판 결과 없음" }
        switch mode {
        case "GEMINI_PENDING": "Gemini 판정 중"
        case "GEMINI_3_5_FLASH_LITE": "Gemini 실판정"
        case "DETERMINISTIC_MOCK_FALLBACK": "안전한 Mock 대체"
        default: "Mock 판정"
        }
    }

    private var icon: String {
        if noResult { return "exclamationmark.shield" }
        mode.hasPrefix("GEMINI") ? "sparkles" : "wrench.and.screwdriver"
    }

    private var color: Color {
        if noResult { return .gray }
        mode.hasPrefix("GEMINI") ? .green : .orange
    }

    private var noResult: Bool {
        guard let roundOutcome else { return false }
        return [
            "BAL_UNANIMOUS",
            "VOID_MIN_CHOICES",
            "VOID_MIN_ARGUMENTS",
            "VOID_MIN_PHOTOS",
            "VOID_PHOTO_AI_FAILURE",
        ].contains(roundOutcome)
    }
}

struct JudgingView: View {
    let snapshot: RoomSnapshot

    var body: some View {
        VStack(spacing: 20) {
            ProgressView().controlSize(.large).tint(.pink)
            JudgeModeBadge(mode: snapshot.judgeMode)
            Text(
                snapshot.gameId == .acting
                    ? "사진의 안전과 연기를 보고 있어요"
                    : "양쪽 변론을 읽고 있어요"
            )
            .font(.title2.bold())
            .multilineTextAlignment(.center)
            Text(
                snapshot.judgeMode == "GEMINI_PENDING"
                    ? "Gemini 판정 결과가 도착하면 자동으로 넘어갑니다."
                    : "테스트 판정 결과를 계산하면 자동으로 넘어갑니다."
            )
                .foregroundStyle(.secondary)
        }
        .padding(24)
    }
}
