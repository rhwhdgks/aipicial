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
        let submitted = participants.filter { $0.roundEligible != false && $0.submitted }.count
        let observerCount = participants.filter { $0.roundEligible == false }.count
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(label).font(.headline)
                Spacer()
                Text("\(submitted) / \(requiredCount)")
                    .font(.subheadline.monospacedDigit())
            }
            ProgressView(value: Double(submitted), total: Double(max(1, requiredCount)))
                .tint(.pink)
            if observerCount > 0 {
                Text("진행 중 입장한 참가자 \(observerCount)명은 다음 판부터 참여해요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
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
        return switch mode {
        case "GEMINI_PENDING": "Gemini 판정 중"
        case "GEMINI_3_5_FLASH_LITE": "Gemini 실판정"
        case "DETERMINISTIC_MOCK_FALLBACK": "안전한 Mock 대체"
        default: "Mock 판정"
        }
    }

    private var icon: String {
        if noResult { return "exclamationmark.shield" }
        return mode.hasPrefix("GEMINI") ? "sparkles" : "wrench.and.screwdriver"
    }

    private var color: Color {
        if noResult { return .gray }
        return mode.hasPrefix("GEMINI") ? .green : .orange
    }

    private var noResult: Bool {
        guard let roundOutcome else { return false }
        return [
            "VOID_MIN_CHOICES",
            "VOID_MIN_ARGUMENTS",
            "VOID_MIN_PHOTOS",
            "VOID_PHOTO_SAFETY_BLOCK",
            "VOID_AI_LIMIT_REACHED",
            "VOID_PHOTO_AI_FAILURE",
            "VOID_NAMING_AI_FAILURE",
            "VOID_MIN_ANSWERS",
        ].contains(roundOutcome)
    }
}

struct JudgingView: View {
    let snapshot: RoomSnapshot

    var body: some View {
        VStack(spacing: 20) {
            ProgressView().controlSize(.large).tint(.pink)
            if snapshot.gameId != .cook {
                JudgeModeBadge(mode: snapshot.judgeMode)
            }
            Text(judgingTitle)
            .font(.title2.bold())
            .multilineTextAlignment(.center)
            Text(judgingDescription)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
        .padding(24)
    }

    private var judgingTitle: String {
        if snapshot.gameId == .objectHunt { return "조건에 맞는지, 같은 종류가 겹쳤는지 확인하고 있어요" }
        if snapshot.gameId == .naming {
            return "엉뚱한 이름을 비교하고 있어요"
        }
        if snapshot.gameId == .picture {
            return "엉뚱한 그림 제목을 비교하고 있어요"
        }
        if snapshot.gameId == .acting {
            return "사진 속 연기를 채점하고 있어요"
        }
        if snapshot.gameId == .balance {
            return "의견을 비교하고 있어요"
        }
        if snapshot.gameId == .cook {
            return "재료를 판정하고 이유를 만들고 있어요"
        }
        return "한 줄을 읽고 있어요"
    }

    private var judgingDescription: String {
        if snapshot.gameId == .objectHunt { return "조건에 맞고 겹치지 않은 사물은 1점이에요. 사진은 전원 발표 후 30초만 공개돼요." }
        if snapshot.gameId == .naming {
            return "성과 이름을 합쳐 읽을 때의 반전과 말맛을 판정해요. 25초 안에 AI 판정을 마치지 못하면 점수 없이 끝나요."
        }
        if snapshot.gameId == .picture {
            return "그림을 예상 밖으로 해석한 제목을 판정해요. 25초 안에 AI 판정을 마치지 못하면 점수 없이 끝나요."
        }
        if snapshot.gameId == .balance {
            return "판정 뒤 A/B 선택과 모든 의견의 개인 점수를 공개해요."
        }
        if snapshot.gameId == .acting {
            return "결과가 준비되면 순위와 사진을 함께 공개해요."
        }
        if snapshot.gameId == .cook {
            return "누가 통과하고 탈락했는지 이유와 함께 한 명씩 공개해요."
        }
        return snapshot.judgeMode == "GEMINI_PENDING"
            ? "Gemini 판정 결과가 도착하면 자동으로 넘어갑니다."
            : "판정 결과가 준비되면 자동으로 넘어갑니다."
    }
}
