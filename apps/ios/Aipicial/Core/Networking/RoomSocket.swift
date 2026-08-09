import Combine
import Foundation

@MainActor
final class RoomSocket: ObservableObject {
    enum ConnectionState: Equatable {
        case disconnected
        case connecting
        case connected
    }

    @Published private(set) var state: ConnectionState = .disconnected

    var onSnapshot: ((RoomSnapshot) -> Void)?
    var onDisconnect: (() -> Void)?

    private var socket: URLSessionWebSocketTask?
    private var receiveTask: Task<Void, Never>?
    private let decoder = JSONDecoder()
    private let session = URLSession(configuration: .ephemeral)
    private var intentionalDisconnect = false

    func connect(url: URL) {
        disconnect(notify: false)
        intentionalDisconnect = false
        state = .connecting

        let socket = session.webSocketTask(with: url)
        self.socket = socket
        socket.resume()
        state = .connected

        receiveTask = Task { [weak self, weak socket] in
            guard let self, let socket else { return }
            do {
                while !Task.isCancelled {
                    let message = try await socket.receive()
                    let data: Data
                    switch message {
                    case let .data(value): data = value
                    case let .string(value): data = Data(value.utf8)
                    @unknown default: continue
                    }
                    if let snapshot = try? decoder.decode(RoomSnapshot.self, from: data) {
                        onSnapshot?(snapshot)
                    }
                }
            } catch {
                guard !Task.isCancelled else { return }
                self.socket = nil
                self.state = .disconnected
                if !self.intentionalDisconnect { self.onDisconnect?() }
            }
        }
    }

    func disconnect(notify: Bool = false) {
        intentionalDisconnect = true
        receiveTask?.cancel()
        receiveTask = nil
        socket?.cancel(with: .goingAway, reason: nil)
        socket = nil
        state = .disconnected
        if notify { onDisconnect?() }
    }
}
