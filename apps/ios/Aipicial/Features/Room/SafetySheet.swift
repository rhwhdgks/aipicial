import SwiftUI

/// Who the ⋯ menu is about, and where it was opened.
struct SafetyTarget: Identifiable, Equatable {
    enum Context: Equatable {
        case result
        case lobby
    }

    let participantId: String
    let name: String
    let context: Context

    var id: String { participantId }
}

/// The web's report sheet: the person menu (report, block, remove for the host),
/// then the report reasons.
struct SafetySheet: View {
    @ObservedObject var store: SessionStore
    let target: SafetyTarget
    @Environment(\.dismiss) private var dismiss
    @State private var step = Step.menu
    @State private var reason = ReportReason.abuse
    @State private var confirmsKick = false

    private enum Step {
        case menu
        case report
    }

    private var canKick: Bool {
        guard let snapshot = store.snapshot, snapshot.me?.isHost == true else { return false }
        return snapshot.participants.contains { $0.participantId == target.participantId && !$0.left }
    }

    private var detent: PresentationDetent {
        switch step {
        case .menu: .height(canKick ? 330 : 270)
        case .report: .height(600)
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            switch step {
            case .menu:
                menu
            case .report:
                reportForm
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 24)
        .padding(.bottom, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Theme.paper2.ignoresSafeArea())
        .presentationDetents([detent])
        .presentationDragIndicator(.visible)
        .preferredColorScheme(.dark)
        .alert("\(target.name)님을 방에서 내보낼까요?", isPresented: $confirmsKick) {
            Button("취소", role: .cancel) {}
            Button("내보내기", role: .destructive) {
                let participantId = target.participantId
                dismiss()
                Task { await store.kick(participantId: participantId) }
            }
        }
        // The room's red tint would also colour the alert's 취소.
        .tint(Theme.ink)
    }

    private var menu: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(target.name)
                .font(Theme.display(20))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
                .padding(.bottom, 4)
            Button(target.context == .lobby ? "닉네임 신고하기" : "신고하기") {
                withAnimation(.easeOut(duration: 0.16)) { step = .report }
            }
            .buttonStyle(SheetActionStyle())
            Button("이 사람 차단하기") {
                let participantId = target.participantId
                dismiss()
                Task { await store.block(participantId: participantId) }
            }
            .buttonStyle(SheetActionStyle())
            if canKick {
                Button("방에서 내보내기") { confirmsKick = true }
                    .buttonStyle(SheetActionStyle(danger: true))
            }
            Button("취소") { dismiss() }
                .font(.system(size: 16))
                .foregroundStyle(Theme.muted)
                .frame(maxWidth: .infinity, minHeight: 48)
                .buttonStyle(.plain)
        }
    }

    private var reportForm: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("어떤 문제인가요?")
                .font(Theme.display(20))
                .foregroundStyle(Theme.ink)
                .padding(.bottom, 4)
            ForEach(ReportReason.allCases) { option in
                Button {
                    reason = option
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: reason == option ? "largecircle.fill.circle" : "circle")
                            .font(.system(size: 20))
                            .foregroundStyle(reason == option ? Theme.accentText : Theme.muted)
                        Text(option.title)
                            .font(.system(size: 16))
                            .foregroundStyle(Theme.ink)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .background(Theme.raised, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .strokeBorder(Theme.ink, lineWidth: reason == option ? 1.5 : 0)
                    )
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(reason == option ? .isSelected : [])
            }
            Text("신고한 사람은 알려지지 않아요.")
                .font(.system(size: 14))
                .foregroundStyle(Theme.muted)
                .padding(.vertical, 4)
            Button(store.isBusy ? "보내는 중…" : "신고 보내기") {
                let participantId = target.participantId
                let picked = reason
                Task {
                    if await store.report(participantId: participantId, reason: picked) {
                        dismiss()
                    }
                }
            }
            .buttonStyle(PrimaryButtonStyle(height: 54))
            .disabled(store.isBusy)
        }
    }
}

/// A full-width row button in the sheet (web .sheet-action).
private struct SheetActionStyle: ButtonStyle {
    var danger = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 16, weight: .bold))
            .foregroundStyle(danger ? Theme.accentText : Theme.ink)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
            .background(
                configuration.isPressed ? Theme.paper3 : Theme.raised,
                in: RoundedRectangle(cornerRadius: 14, style: .continuous)
            )
            .contentShape(Rectangle())
    }
}

/// The ⋯ button on someone else's result card.
struct MoreButton: View {
    let name: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "ellipsis")
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(Theme.muted)
                .frame(width: 40, height: 40)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(name)의 답 더보기")
    }
}
