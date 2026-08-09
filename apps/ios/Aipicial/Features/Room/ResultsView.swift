import SwiftUI

struct ResultsView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text(snapshot.state == .finalResults ? "최종 순위" : "이번 판 결과")
                    .font(.largeTitle.bold())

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

                if snapshot.me?.isHost == true, snapshot.state == .results {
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
                        Task { await store.endParty() }
                    }
                    .buttonStyle(.bordered)
                    .tint(.red)
                }
            }
            .padding(20)
        }
    }
}

