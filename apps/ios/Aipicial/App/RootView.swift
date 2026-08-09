import SwiftUI

struct RootView: View {
    @ObservedObject var store: SessionStore

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(red: 0.10, green: 0.04, blue: 0.09), .black],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            if store.session == nil {
                EntryView(store: store)
            } else if let snapshot = store.snapshot {
                RoomRootView(store: store, snapshot: snapshot)
            } else {
                ProgressView("방 상태를 불러오는 중…")
                    .tint(.white)
                    .foregroundStyle(.white)
            }
        }
        .alert("확인해주세요", isPresented: store.isShowingError) {
            Button("확인", role: .cancel) { store.clearError() }
        } message: {
            Text(store.errorMessage ?? "잠시 후 다시 시도해주세요.")
        }
        .foregroundStyle(.white)
    }
}
