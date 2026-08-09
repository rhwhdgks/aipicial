import AVFoundation
import Combine
import SwiftUI
import UIKit

enum CameraControllerError: LocalizedError {
    case permissionDenied
    case unavailable
    case captureFailed

    var errorDescription: String? {
        switch self {
        case .permissionDenied: "설정에서 카메라 권한을 허용해주세요."
        case .unavailable: "사용할 수 있는 카메라를 찾지 못했어요."
        case .captureFailed: "사진을 촬영하지 못했어요. 다시 시도해주세요."
        }
    }
}

@MainActor
final class CameraController: NSObject, ObservableObject {
    let session = AVCaptureSession()

    @Published private(set) var isRunning = false
    @Published private(set) var isUsingFrontCamera = true

    private let output = AVCapturePhotoOutput()
    private let sessionQueue = DispatchQueue(label: "com.aipicial.camera-session")
    private var position: AVCaptureDevice.Position = .front
    private var captureContinuation: CheckedContinuation<Data, Error>?
    private var isStarting = false
    private var sessionGeneration = 0

    func start() async throws {
        guard !isRunning, !isStarting else { return }
        isStarting = true
        defer { isStarting = false }
        let requestedGeneration = sessionGeneration
        guard await cameraPermission() else { throw CameraControllerError.permissionDenied }
        let session = self.session
        let output = self.output
        let position = self.position
        let configured = await withCheckedContinuation { continuation in
            sessionQueue.async {
                session.beginConfiguration()
                session.sessionPreset = .photo
                for input in session.inputs { session.removeInput(input) }
                guard let device = Self.device(position: position),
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

    func flip() async throws {
        position = position == .front ? .back : .front
        isUsingFrontCamera = position == .front
        stop()
        try await start()
    }

    func capture() async throws -> Data {
        guard isRunning, captureContinuation == nil else {
            throw CameraControllerError.captureFailed
        }
        return try await withCheckedThrowingContinuation { continuation in
            captureContinuation = continuation
            let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
            settings.photoQualityPrioritization = .balanced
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

    nonisolated private static func device(position: AVCaptureDevice.Position) -> AVCaptureDevice? {
        AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInWideAngleCamera],
            mediaType: .video,
            position: position
        ).devices.first
    }
}

extension CameraController: AVCapturePhotoCaptureDelegate {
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

final class CameraPreviewLayerView: UIView {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
    var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
}

struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession
    let mirrored: Bool

    func makeUIView(context: Context) -> CameraPreviewLayerView {
        let view = CameraPreviewLayerView()
        view.previewLayer.session = session
        view.previewLayer.videoGravity = .resizeAspectFill
        updateMirroring(view.previewLayer)
        return view
    }

    func updateUIView(_ uiView: CameraPreviewLayerView, context: Context) {
        uiView.previewLayer.session = session
        updateMirroring(uiView.previewLayer)
    }

    private func updateMirroring(_ layer: AVCaptureVideoPreviewLayer) {
        guard let connection = layer.connection, connection.isVideoMirroringSupported else { return }
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = mirrored
    }
}
