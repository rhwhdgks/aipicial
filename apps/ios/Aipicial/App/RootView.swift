import SwiftUI

struct RootView: View {
    @ObservedObject var store: SessionStore

    var body: some View {
        ZStack {
            PageBackground()

            if store.session == nil {
                EntryView(store: store)
            } else if let snapshot = store.snapshot {
                RoomRootView(store: store, snapshot: snapshot)
            } else {
                ProgressView("방 상태를 불러오는 중…")
                    .tint(Theme.ink)
                    .foregroundStyle(Theme.muted)
            }
        }
        .overlay(alignment: .bottom) {
            if let message = store.toastMessage {
                Text(message)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Theme.ink)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Theme.raised, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .padding(.horizontal, 16)
                    .padding(.bottom, 76)
                    .transition(.opacity)
                    .allowsHitTesting(false)
                    .accessibilityIdentifier("toast")
            }
        }
        .animation(.easeOut(duration: 0.16), value: store.toastMessage)
        .alert("확인해주세요", isPresented: store.isShowingError) {
            Button("확인", role: .cancel) { store.clearError() }
        } message: {
            Text(store.errorMessage ?? "잠시 후 다시 시도해주세요.")
        }
        .foregroundStyle(Theme.ink)
    }
}
