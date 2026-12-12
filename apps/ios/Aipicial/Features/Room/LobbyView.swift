import SwiftUI

/// Waiting room, laid out like the web lobby: headcount, seats, rules chips,
/// game tiles (the host starts a game by tapping one).
struct LobbyView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot
    @State private var rulesGame: GameID?
    @State private var safetyTarget: SafetyTarget?

    private var activeParticipants: [Participant] {
        snapshot.participants.filter { !$0.left && $0.connected }
    }

    private var isHost: Bool { snapshot.me?.isHost == true }

    private func disabledReason(for game: GameID) -> String? {
        if game.isPhoto && snapshot.photoGamesPaused == true { return "점검 중" }
        let minimum = max(snapshot.minimumPlayers, game.minimumPlayers)
        if isHost && activeParticipants.count < minimum { return "\(minimum)명부터" }
        return nil
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("\(activeParticipants.count)명이 모였어요")
                    .font(Theme.display(34))
                    .foregroundStyle(Theme.ink)
                    .padding(.top, 8)

                seats
                    .padding(.top, 18)
                    .padding(.bottom, 24)

                rulesRow
                    .padding(.bottom, 14)

                gameGrid

                if isHost {
                    Button("새 방 만들기") {
                        Task { await store.createNextRoom() }
                    }
                    .buttonStyle(UnderlineLinkStyle(font: .subheadline))
                    .disabled(store.isBusy)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 16)
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 24)
        }
        .sheet(item: $rulesGame) { GameRulesSheet(game: $0) }
    }

    private var seats: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 16) {
            ForEach(snapshot.participants.filter { !$0.left }) { participant in
                if participant.participantId == snapshot.meParticipantId {
                    seat(participant)
                } else {
                    // Other players' seats open the report / remove menu.
                    Button {
                        safetyTarget = SafetyTarget(
                            participantId: participant.participantId,
                            name: participant.displayName,
                            context: .lobby
                        )
                    } label: {
                        seat(participant)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(participant.displayName) 메뉴")
                }
            }
        }
        .sheet(item: $safetyTarget) { SafetySheet(store: store, target: $0) }
    }

    private func seat(_ participant: Participant) -> some View {
        VStack(spacing: 4) {
            Text(String(participant.displayName.prefix(1)))
                .font(.headline)
                .foregroundStyle(Theme.ink)
                .frame(width: 56, height: 56)
                .background(Theme.paper2, in: Circle())
                .overlay(Circle().strokeBorder(Theme.rule2, lineWidth: 1))
                .opacity(participant.connected ? 1 : 0.45)
            Text(participant.displayName)
                .font(.footnote.weight(.semibold))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
            if participant.isHost {
                Text("방장")
                    .font(.caption)
                    .foregroundStyle(Theme.warning)
            } else if !participant.connected {
                Text("재접속 대기")
                    .font(.caption)
                    .foregroundStyle(Theme.muted)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private var rulesRow: some View {
        HStack(spacing: 10) {
            Text("규칙")
                .font(.subheadline)
                .foregroundStyle(Theme.muted)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(GameID.menuOrder) { game in
                        Button(game.chipLabel) { rulesGame = game }
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(Theme.ink)
                            .padding(.horizontal, 14)
                            .frame(minHeight: 36)
                            .overlay(Capsule().strokeBorder(game.accent.opacity(0.85), lineWidth: 1.5))
                            .buttonStyle(.plain)
                            .accessibilityLabel("\(game.chipLabel) 규칙 보기")
                    }
                }
                .padding(.vertical, 2)
            }
        }
        .padding(.top, 12)
        .overlay(alignment: .top) {
            Rectangle().fill(Theme.rule).frame(height: 1)
        }
    }

    private var gameGrid: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 2), spacing: 8) {
            ForEach(GameID.menuOrder) { game in
                let reason = disabledReason(for: game)
                if isHost {
                    Button {
                        Task { await store.start(game) }
                    } label: {
                        gameTile(game, disabledReason: reason)
                    }
                    .buttonStyle(.plain)
                    .disabled(reason != nil || store.isBusy)
                    .opacity(reason == nil ? 1 : 0.8)
                    .accessibilityIdentifier("game-\(game.rawValue)")
                } else {
                    gameTile(game, disabledReason: reason)
                        .accessibilityElement(children: .combine)
                }
            }
        }
    }

    private func gameTile(_ game: GameID, disabledReason: String?) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(game.title)
                .font(Theme.display(17))
                .foregroundStyle(game.tileTitle)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            Text(game.summary)
                .font(.subheadline)
                .lineSpacing(2)
                .foregroundStyle(Theme.ink2)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
            if let disabledReason {
                Text(disabledReason)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(game.accent)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            } else if isHost {
                Label("시작", systemImage: "play.fill")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(game.accent)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .opacity(store.isBusy ? 0 : 1)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, minHeight: 87, alignment: .topLeading)
        .background(game.tileFill, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}
