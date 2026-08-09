import SwiftUI

struct NativeGamePlaceholderView: View {
    let snapshot: RoomSnapshot

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "exclamationmark.triangle")
                .font(.largeTitle)
                .foregroundStyle(.orange)
            Text(snapshot.gameId?.title ?? "게임 상태 확인 필요")
                .font(.largeTitle.bold())
            Text("현재 앱 버전에서 지원하지 않는 단계예요. 입력은 받지 않으며, 방 상태가 갱신되면 자동으로 이동합니다.")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            Text("\(snapshot.state.rawValue) · \(snapshot.gameId?.rawValue ?? "NONE")")
                .font(.caption.monospaced())
                .foregroundStyle(.secondary)
        }
        .padding(24)
    }
}
