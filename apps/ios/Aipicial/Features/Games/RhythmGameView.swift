import SwiftUI
import UIKit

@MainActor
final class RhythmController: ObservableObject {
    private let audio = RhythmAudioEngine()
    private var syncKey: String?

    func sync(_ rhythm: RhythmState, serverClockOffsetMs: Int64) {
        let nextKey = "\(rhythm.turnId):\(rhythm.phase):\(rhythm.turnStartAtMs)"
        guard syncKey != nextKey else { return }
        syncKey = nextKey
        audio.resetBeatSchedule()
        guard rhythm.phase == "PLAYING" else { return }

        let duration = Int64((60_000.0 / Double(rhythm.bpm)).rounded())
        let serverNow = Int64(Date().timeIntervalSince1970 * 1_000) + serverClockOffsetMs
        if rhythm.turnNumber == 1 {
            for count in stride(from: -RhythmRules.countInBeats, to: 0, by: 1) {
                let target = rhythm.turnStartAtMs + Int64(count) * duration
                if target >= serverNow - 80 {
                    audio.scheduleBeat(
                        atServerMs: target,
                        serverClockOffsetMs: serverClockOffsetMs,
                        accent: count == -RhythmRules.countInBeats
                    )
                }
            }
        }
        for beat in 0..<rhythm.beatCount {
            let target = rhythm.turnStartAtMs + Int64(beat) * duration
            if target >= serverNow - 80 {
                audio.scheduleBeat(
                    atServerMs: target,
                    serverClockOffsetMs: serverClockOffsetMs,
                    accent: beat.isMultiple(of: 4)
                )
            }
        }
    }

    func playFruit(_ fruit: RhythmFruit) {
        audio.playFruit(fruit)
    }

    func stop() {
        syncKey = nil
        audio.stop()
    }
}

struct RhythmGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @StateObject private var controller = RhythmController()
    @State private var localTurnId = ""
    @State private var nextSequenceNo = 1
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: scenePhase != .active)) { context in
            if let rhythm = snapshot.rhythm {
                content(rhythm: rhythm, date: context.date)
            } else {
                ProgressView("리듬 상태를 불러오는 중…")
            }
        }
        .task(id: rhythmSyncKey) {
            guard let rhythm = snapshot.rhythm else { return }
            if localTurnId != rhythm.turnId {
                localTurnId = rhythm.turnId
                nextSequenceNo = rhythm.nextSequenceNo
            }
            controller.sync(rhythm, serverClockOffsetMs: store.serverClockOffsetMs)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active, let rhythm = snapshot.rhythm {
                controller.sync(rhythm, serverClockOffsetMs: store.serverClockOffsetMs)
            } else if phase != .active {
                controller.stop()
            }
        }
        .onDisappear { controller.stop() }
    }

    private var rhythmSyncKey: String {
        guard let rhythm = snapshot.rhythm else { return "none" }
        return "\(rhythm.turnId):\(rhythm.phase):\(rhythm.turnStartAtMs)"
    }

    private func content(rhythm: RhythmState, date: Date) -> some View {
        let serverNow = Int64(date.timeIntervalSince1970 * 1_000) + store.serverClockOffsetMs
        let duration = 60_000.0 / Double(rhythm.bpm)
        let beat = Int(floor(Double(serverNow - rhythm.turnStartAtMs) / duration))
        let beforeStart = serverNow < rhythm.turnStartAtMs
        let mine = rhythm.currentParticipantId == snapshot.meParticipantId
        let canTap = mine && rhythm.phase == "PLAYING" && !beforeStart && beat < rhythm.beatCount
        let currentName = snapshot.participants.first {
            $0.participantId == rhythm.currentParticipantId
        }?.displayName ?? "참가자"
        let nextName = snapshot.participants.first {
            $0.participantId == rhythm.nextParticipantId
        }?.displayName ?? "참가자"

        return ScrollView {
            VStack(spacing: 18) {
                HStack {
                    rhythmStat("LEVEL", "\(rhythm.level)")
                    rhythmStat("BPM", "\(rhythm.bpm)")
                    rhythmStat("TURN", "\(rhythm.turnNumber)")
                }

                VStack(spacing: 8) {
                    Text(phaseTitle(rhythm: rhythm, beforeStart: beforeStart, mine: mine, currentName: currentName, serverNow: serverNow, duration: duration))
                        .font(.title.bold())
                    Text(
                        rhythm.phase == "PAUSED"
                            ? "재접속을 기다리고 있어요."
                            : mine
                                ? "정답은 보이지 않아요. 박자에 맞춰 누르세요."
                                : "모든 기기에서 같은 박자를 재생하고 있어요. 다음은 \(nextName) 차례예요."
                    )
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }

                if rhythm.phase == "PAUSED" {
                    reconnectPanel(rhythm)
                }

                beatTrack(rhythm: rhythm, activeBeat: beat)

                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                    ForEach(rhythm.layout) { fruit in
                        Button {
                            tap(fruit, rhythm: rhythm)
                        } label: {
                            VStack(spacing: 6) {
                                Text(fruit.emoji).font(.system(size: 40))
                                Text(fruit.label).font(.headline)
                            }
                            .frame(maxWidth: .infinity, minHeight: 96)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.pink.opacity(0.85))
                        .disabled(!canTap)
                    }
                }
            }
            .padding(20)
        }
    }

    private func phaseTitle(
        rhythm: RhythmState,
        beforeStart: Bool,
        mine: Bool,
        currentName: String,
        serverNow: Int64,
        duration: Double
    ) -> String {
        if rhythm.phase == "PAUSED" { return "잠시 멈춤" }
        if beforeStart {
            if rhythm.turnNumber == 1 {
                let beats = max(1, Int(ceil(Double(rhythm.turnStartAtMs - serverNow) / duration)))
                return "\(beats)박 뒤 시작"
            }
            return mine ? "한 박 쉬고 내 차례" : "한 박 쉬고 \(currentName) 차례"
        }
        return mine ? "내 차례" : "지금은 \(currentName) 차례"
    }

    private func beatTrack(rhythm: RhythmState, activeBeat: Int) -> some View {
        let pattern = RhythmRules.pattern(level: rhythm.level)
        return VStack(spacing: 8) {
            ForEach(Array(stride(from: 0, to: rhythm.beatCount, by: 4)), id: \.self) { start in
                HStack(spacing: 8) {
                    ForEach(start..<min(start + 4, rhythm.beatCount), id: \.self) { index in
                        let accepted = rhythm.acceptedBeatIndices.contains(index)
                        Text(accepted ? (pattern.indices.contains(index) ? pattern[index]?.emoji ?? "✓" : "✓") : "○")
                            .font(.title3)
                            .frame(maxWidth: .infinity, minHeight: 42)
                            .background(
                                index == activeBeat ? Color.pink.opacity(0.35) : Color.white.opacity(0.08),
                                in: RoundedRectangle(cornerRadius: 10)
                            )
                    }
                }
            }
        }
    }

    private func reconnectPanel(_ rhythm: RhythmState) -> some View {
        let name = snapshot.participants.first {
            $0.participantId == rhythm.reconnectParticipantId
        }?.displayName ?? "참가자"
        return HStack {
            Image(systemName: "wifi.exclamationmark")
            VStack(alignment: .leading, spacing: 3) {
                Text("\(name) 재접속 대기").font(.headline)
                Text("돌아오면 같은 차례를 다시 맞춰 이어가요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            DeadlineBadge(
                deadlineMs: rhythm.reconnectDeadlineMs,
                serverClockOffsetMs: store.serverClockOffsetMs
            )
        }
        .padding(14)
        .background(.orange.opacity(0.12), in: RoundedRectangle(cornerRadius: 15))
    }

    private func rhythmStat(_ label: String, _ value: String) -> some View {
        VStack(spacing: 4) {
            Text(label).font(.caption2.bold()).foregroundStyle(.secondary)
            Text(value).font(.title2.bold().monospacedDigit())
        }
        .frame(maxWidth: .infinity)
        .padding(12)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 14))
    }

    private func tap(_ fruit: RhythmFruit, rhythm: RhythmState) {
        let sequence = max(nextSequenceNo, rhythm.nextSequenceNo)
        nextSequenceNo = sequence + 1
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        controller.playFruit(fruit)
        let inputAt = store.serverNowMs()
        Task {
            await store.rhythmTap(
                turnId: rhythm.turnId,
                fruit: fruit,
                sequenceNo: sequence,
                inputAtMs: inputAt
            )
        }
    }
}
