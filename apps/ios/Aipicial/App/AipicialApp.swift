import SwiftUI

@main
struct AipicialApp: App {
    @StateObject private var store: SessionStore
    @Environment(\.scenePhase) private var scenePhase

    init() {
        let configuration = AppConfiguration.playtest()
        let vault = KeychainSessionVault()
        // The screenshot tour starts every test on the entry screen, even after a crash.
        if ProcessInfo.processInfo.environment["AIPICIAL_RESET_SESSION"] == "1" {
            vault.clearSession()
        }
        let client = APIClient(configuration: configuration)
        _store = StateObject(
            wrappedValue: SessionStore(
                configuration: configuration,
                apiClient: client,
                sessionVault: vault
            )
        )
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                RootView(store: store)

                if scenePhase != .active {
                    Color.black
                        .ignoresSafeArea()
                        .overlay {
                            Text("AI피셜")
                                .font(Theme.display(28))
                                .foregroundStyle(.white)
                        }
                }
            }
            .font(Theme.gameText(16))
            .preferredColorScheme(.dark)
            .onChange(of: scenePhase) { _, nextPhase in
                store.handleScenePhase(nextPhase)
            }
            .onOpenURL { url in
                store.receiveInvite(url)
            }
        }
    }
}
