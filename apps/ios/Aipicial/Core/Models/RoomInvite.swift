import Foundation

enum RoomInvite {
    private static let alphabet = Set("0123456789ABCDEFGHJKMNPQRSTVWXYZ")

    static func normalize(_ value: String) -> String? {
        let code = String(
            value
                .uppercased()
                .filter { alphabet.contains($0) }
        )
        return code.count == 4 ? code : nil
    }

    static func code(from url: URL) -> String? {
        guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return nil
        }
        if let queryCode = components.queryItems?.first(where: { $0.name == "room" })?.value,
           let normalized = normalize(queryCode) {
            return normalized
        }
        if components.scheme?.lowercased() == "aipicial" {
            let pathCandidate = components.path
                .split(separator: "/")
                .last
                .map(String.init)
            return pathCandidate.flatMap(normalize)
        }
        return nil
    }

    static func url(baseURL: URL, roomCode: String) -> URL? {
        guard let code = normalize(roomCode),
              var components = URLComponents(
                url: baseURL.appending(path: ""),
                resolvingAgainstBaseURL: false
              ) else {
            return nil
        }
        components.path = "/"
        components.query = nil
        components.queryItems = [URLQueryItem(name: "room", value: code)]
        return components.url
    }
}
