import Foundation

protocol SessionVault {
    func installId() -> String
    func loadSession() -> RoomSession?
    func saveSession(_ session: RoomSession) throws
    func clearSession()
}

struct KeychainSessionVault: SessionVault {
    private let installIdKey = "install-id-v1"
    private let roomSessionKey = "room-session-v1"

    func installId() -> String {
        if let data = KeychainStore.data(for: installIdKey),
           let value = String(data: data, encoding: .utf8) {
            return value
        }
        let value = UUID().uuidString
        try? KeychainStore.set(Data(value.utf8), for: installIdKey)
        return value
    }

    func loadSession() -> RoomSession? {
        guard let data = KeychainStore.data(for: roomSessionKey) else { return nil }
        return try? JSONDecoder().decode(RoomSession.self, from: data)
    }

    func saveSession(_ session: RoomSession) throws {
        try KeychainStore.set(JSONEncoder().encode(session), for: roomSessionKey)
    }

    func clearSession() {
        KeychainStore.delete(roomSessionKey)
    }
}

