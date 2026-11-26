import Foundation

enum LegalPage: String {
    case terms
    case privacy
}

struct AppConfiguration: Sendable {
    let apiBaseURL: URL
    private static let inviteBaseURL = URL(string: "https://aips.kr")!

    static func playtest(processInfo: ProcessInfo = .processInfo) -> AppConfiguration {
        if let override = processInfo.environment["AIPICIAL_API_BASE_URL"],
           let url = URL(string: override),
           let scheme = url.scheme?.lowercased(),
           ["http", "https"].contains(scheme) {
            return AppConfiguration(apiBaseURL: url)
        }
        return AppConfiguration(
            apiBaseURL: URL(string: "https://llmgame.aipicial.workers.dev")!
        )
    }

    func webSocketURL(roomCode: String, token: String) -> URL? {
        var components = URLComponents(
            url: apiBaseURL.appending(path: "dev/api/rooms/\(roomCode)/ws"),
            resolvingAgainstBaseURL: false
        )
        components?.scheme = apiBaseURL.scheme == "https" ? "wss" : "ws"
        components?.queryItems = [URLQueryItem(name: "token", value: token)]
        return components?.url
    }

    /// The public terms and privacy pages, always on the production site.
    func legalURL(_ page: LegalPage) -> URL {
        Self.inviteBaseURL.appending(path: page.rawValue)
    }

    func inviteURL(roomCode: String) -> URL? {
        RoomInvite.url(baseURL: Self.inviteBaseURL, roomCode: roomCode)
    }
}
