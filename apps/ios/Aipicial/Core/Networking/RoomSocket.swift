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
    var onReplaced: (() -> Void)?
    /// The room closed this seat: "removed" (the host or a suspension) or "left room".
    var onClosedByRoom: ((String) -> Void)?

    private var socket: URLSessionWebSocketTask?
    private var receiveTask: Task<Void, Never>?
    private var heartbeatTask: Task<Void, Never>?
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

        receiveTask = Task { [weak self, weak socket] in
            guard let self, let socket else { return }
            do {
                while !Task.isCancelled {
                    let message = try await socket.receive()
                    let data: Data
                    switch message {
                    case let .data(value): data = value
                    case let .string(value):
                        if value == "PONG" {
                            self.state = .connected
                            continue
                        }
                        data = Data(value.utf8)
                    @unknown default: continue
                    }
                    if let snapshot = try? decoder.decode(RoomSnapshot.self, from: data) {
                        onSnapshot?(snapshot)
                    }
                }
            } catch {
                guard !Task.isCancelled else { return }
                let closeReason = socket.closeReason.flatMap { String(data: $0, encoding: .utf8) }
                let wasReplaced = closeReason == "replaced"
                self.socket = nil
                self.state = .disconnected
                self.heartbeatTask?.cancel()
                self.heartbeatTask = nil
                if wasReplaced {
                    self.onReplaced?()
                } else if let closeReason, closeReason == "removed" || closeReason == "left room" {
                    self.onClosedByRoom?(closeReason)
                } else if !self.intentionalDisconnect {
                    self.onDisconnect?()
                }
            }
        }

        heartbeatTask = Task { [weak self, weak socket] in
            while !Task.isCancelled {
                guard !Task.isCancelled, let self, let socket, self.socket === socket else {
                    return
                }
                do {
                    try await socket.send(.string("PING"))
                } catch {
                    socket.cancel(with: .goingAway, reason: nil)
                    return
                }
                try? await Task.sleep(for: .seconds(20))
            }
        }
    }

    func disconnect(notify: Bool = false) {
        intentionalDisconnect = true
        receiveTask?.cancel()
        receiveTask = nil
        heartbeatTask?.cancel()
        heartbeatTask = nil
        socket?.cancel(with: .goingAway, reason: nil)
        socket = nil
        state = .disconnected
        if notify { onDisconnect?() }
    }
}
