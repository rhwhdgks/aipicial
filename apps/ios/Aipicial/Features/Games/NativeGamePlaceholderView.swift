import SwiftUI

struct NativeGamePlaceholderView: View {
    let snapshot: RoomSnapshot

    var body: some View {
        VStack(spacing: 20) {
            Text(snapshot.gameId?.title ?? "게임 준비 중")
                .font(.largeTitle.bold())
            if let prompt = snapshot.prompt {
                Text(prompt)
                    .font(.title2)
                    .multilineTextAlignment(.center)
            }
            if let optionA = snapshot.optionA, let optionB = snapshot.optionB {
                Text("A · \(optionA)\n\nB · \(optionB)")
                    .multilineTextAlignment(.leading)
            }
            Text("서버 상태 연결 완료 · 네이티브 게임 UI를 다음 단계에서 연결합니다.")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
        .padding(24)
    }
}

