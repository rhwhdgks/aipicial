import AVFoundation
import Combine
import UIKit

@MainActor
final class ObjectCameraController: NSObject, ObservableObject {
    let session = AVCaptureSession()

    @Published private(set) var isRunning = false
    private let output = AVCapturePhotoOutput()
    private let sessionQueue = DispatchQueue(label: "com.aipicial.camera-session")
    private var captureContinuation: CheckedContinuation<Data, Error>?
    @Published private(set) var isFront = false
    var prefersFront = false
    private var isStarting = false
    private var sessionGeneration = 0

    func start() async throws {
        guard !isRunning, !isStarting else { return }
        isStarting = true
        defer { isStarting = false }
        let requestedGeneration = sessionGeneration
        guard await cameraPermission() else { throw CameraControllerError.permissionDenied }
        guard requestedGeneration == sessionGeneration else { return }
        let session = self.session
        let output = self.output
        let preferredPosition: AVCaptureDevice.Position = prefersFront ? .front : .back
        let configured = await withCheckedContinuation { continuation in
            sessionQueue.async {
                session.beginConfiguration()
                session.sessionPreset = .photo
                for input in session.inputs { session.removeInput(input) }
                guard let device = Self.camera(position: preferredPosition),
                      let input = try? AVCaptureDeviceInput(device: device),
                      session.canAddInput(input) else {
                    session.commitConfiguration()
                    continuation.resume(returning: false)
                    return
                }
                session.addInput(input)
                if !session.outputs.contains(where: { $0 === output }), session.canAddOutput(output) {
                    session.addOutput(output)
                }
                guard session.outputs.contains(where: { $0 === output }) else {
                    session.commitConfiguration()
                    continuation.resume(returning: false)
                    return
                }
                session.commitConfiguration()
                if !session.isRunning { session.startRunning() }
                continuation.resume(returning: true)
            }
        }
        guard configured else { throw CameraControllerError.unavailable }
        guard requestedGeneration == sessionGeneration else {
            sessionQueue.async {
                if session.isRunning { session.stopRunning() }
            }
            return
        }
        isFront = (session.inputs.first as? AVCaptureDeviceInput)?.device.position == .front
        isRunning = true
    }

    func stop() {
        sessionGeneration &+= 1
        let session = self.session
        sessionQueue.async {
            if session.isRunning { session.stopRunning() }
        }
        isRunning = false
    }

    func capture() async throws -> Data {
        guard isRunning, captureContinuation == nil else {
            throw CameraControllerError.captureFailed
        }
        return try await withCheckedThrowingContinuation { continuation in
            captureContinuation = continuation
            let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
            settings.photoQualityPrioritization = .balanced
            if let connection = output.connection(with: .video), connection.isVideoMirroringSupported {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = isFront
            }
            output.capturePhoto(with: settings, delegate: self)
        }
    }

    private func cameraPermission() async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            true
        case .notDetermined:
            await AVCaptureDevice.requestAccess(for: .video)
        default:
            false
        }
    }

    func switchFacing() async throws {
        guard !isStarting, captureContinuation == nil else { return }
        prefersFront = !isFront
        stop()
        try await start()
    }

    nonisolated private static func camera(position: AVCaptureDevice.Position) -> AVCaptureDevice? {
        AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInWideAngleCamera],
            mediaType: .video,
            position: position
        ).devices.first ?? AVCaptureDevice.default(for: .video)
    }
}

extension ObjectCameraController: AVCapturePhotoCaptureDelegate {
    nonisolated func photoOutput(
        _ output: AVCapturePhotoOutput,
        didFinishProcessingPhoto photo: AVCapturePhoto,
        error: Error?
    ) {
        let data = error == nil ? photo.fileDataRepresentation() : nil
        Task { @MainActor [weak self] in
            guard let self, let continuation = captureContinuation else { return }
            captureContinuation = nil
            if let data {
                continuation.resume(returning: data)
            } else {
                continuation.resume(throwing: CameraControllerError.captureFailed)
            }
        }
    }
}
