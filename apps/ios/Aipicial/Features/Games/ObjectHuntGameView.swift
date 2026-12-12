import SwiftUI
import UIKit

struct ObjectHuntGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @StateObject private var camera = ObjectCameraController()
    @State private var previewImage: UIImage?
    @State private var captureInFlight = false
    @State private var openingCamera = false
    @State private var localError: String?
    @State private var captureDeadlineExpired = false
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)

                ObjectPromptTitle(text: snapshot.prompt ?? "조건에 맞는 물건을 찾아 주세요")

                RuleStrip(
                    label: snapshot.state == .preparing ? "진행 규칙" : "촬영 범위",
                    text: snapshot.state == .preparing
                        ? "45초 안에 조건에 맞는 물건을 찍어요. 같은 종류를 찍은 사람은 모두 탈락이에요."
                        : "물건 하나를 직접 찍어요. 색·모델이 달라도 같은 종류면 겹친 거예요. 사람과 개인정보는 찍지 마세요."
                )

                if snapshot.meRoundEligible != true {
                    LockedPanel(title: "다음 판부터 참여해요", text: "이번 판 사진은 찍거나 볼 수 없어요.")
                } else if snapshot.state == .preparing {
                    PrepareCountdown(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs,
                        accent: GameID.objectHunt.accent
                    )
                } else if snapshot.me?.submitted == true {
                    SubmittedNote(text: "사진을 보냈어요. 결과에서 다 같이 봐요.")
                } else if store.isPhotoUploadUncertain {
                    uploadUncertainContent
                } else if isCaptureDeadlineExpired {
                    captureDeadlineContent
                } else if snapshot.photoGamesPaused == true {
                    Text("사진 게임은 잠시 쉬고 있어요.")
                    Button("이번 판 쉬기") {
                        Task { _ = await store.choosePhotoParticipation(false, for: snapshot) }
                    }
                    .buttonStyle(GhostButtonStyle())
                    .disabled(store.isBusy)
                } else {
                    captureContent
                }

                if let localError {
                    Text(localError)
                        .font(Theme.gameText(13))
                        .foregroundStyle(Theme.accentText)
                }

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: "촬영",
                    accent: GameID.objectHunt.accent
                )
                .padding(.top, 4)
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 24)
        }
        .onChange(of: snapshot.canUsePhotoCamera) { _, available in
            if !available {
                camera.stop()
                clearPhoto()
                localError = nil
            }
        }
        .onChange(of: snapshot.roundId) { _, _ in
            camera.stop()
            clearPhoto()
            localError = nil
        }
        .task(id: captureDeadlineTaskKey) {
            guard let deadlineMs = snapshot.deadlineMs else {
                captureDeadlineExpired = false
                return
            }
            let uploadDeadlineMs = deadlineMs
            let remainingMs = deadlineMs - store.serverNowMs()
            captureDeadlineExpired = remainingMs <= 0
            if remainingMs > 0 {
                do {
                    try await Task.sleep(for: .milliseconds(remainingMs))
                } catch {
                    return
                }
            }
            guard !Task.isCancelled else { return }
            captureDeadlineExpired = true
            let finalRemainingMs = uploadDeadlineMs - store.serverNowMs() - Self.deadlineSafetyMarginMs
            if finalRemainingMs > 0 {
                do {
                    try await Task.sleep(for: .milliseconds(finalRemainingMs))
                } catch {
                    return
                }
            }
            guard !Task.isCancelled else { return }
            camera.stop()
            clearPhoto()
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active:
                break
            case .inactive where openingCamera:
                // The system permission prompt temporarily deactivates the scene.
                break
            case .inactive, .background:
                camera.stop()
                clearPhoto()
            @unknown default:
                camera.stop()
            }
        }
        .onDisappear {
            camera.stop()
            clearPhoto()
        }
        .onChange(of: store.isPhotoUploadUncertain) { _, uncertain in
            if uncertain {
                camera.stop()
                clearPhoto()
            }
        }
    }

    private var captureDeadlineContent: some View {
        PhotoPanel(title: "사진 제출 시간이 끝났어요") {
            Text(
                store.isBusy || captureInFlight
                    ? "보낸 사진이 도착했는지 확인하고 있어요."
                    : "이번 판 촬영은 끝났어요."
            )
            .foregroundStyle(Theme.muted)
            if store.isBusy || captureInFlight {
                ProgressView().tint(Theme.ink)
            }
        }
    }

    private var uploadUncertainContent: some View {
        PhotoPanel(title: "사진이 도착했는지 확인하고 있어요") {
            Text("응답이 끊겨서 같은 사진은 다시 보내지 않아요. 서버에 도착했는지만 확인해요.")
                .foregroundStyle(Theme.muted)
            ProgressView().tint(Theme.ink)
        }
    }

    /// The camera is opened only by a deliberate tap after game-specific consent.
    @ViewBuilder
    private var captureContent: some View {
        CaptureDeadlinePill(
            deadlineMs: snapshot.deadlineMs,
            serverClockOffsetMs: store.serverClockOffsetMs,
            accent: GameID.objectHunt.accent
        )
        if let previewImage {
            Image(uiImage: previewImage)
                .resizable()
                .scaledToFit()
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                .privacySensitive()
            ProgressView("사진을 보내는 중…")
                .tint(Theme.ink)
                .foregroundStyle(Theme.muted)
                .frame(maxWidth: .infinity)
        } else if camera.isRunning {
            CameraPreview(
                session: camera.session,
                mirrored: camera.isFront
            )
                .frame(height: 300)
                .background(Theme.paper2)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                .privacySensitive()

            Button("찍고 바로 보내기") {
                Task { await capture() }
            }
            .buttonStyle(PrimaryButtonStyle(height: 50))
            .disabled(captureInFlight || store.isBusy || isCaptureDeadlineExpired)

            HStack(spacing: 8) {
                Button("전·후면 전환") {
                    Task {
                        do {
                            try await camera.switchFacing()
                            store.objectCameraUsesFront = camera.isFront
                        } catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(GhostButtonStyle())
                .disabled(captureInFlight || store.isBusy || isCaptureDeadlineExpired)
                Button("카메라 닫기") { camera.stop() }
                    .buttonStyle(GhostButtonStyle())
                Spacer()
            }
        } else {
            PhotoCameraChoice(
                accepted: snapshot.myPhotoConsentAccepted,
                disabled: store.isBusy || openingCamera || isCaptureDeadlineExpired,
                open: openCamera,
                skip: {
                    Task { _ = await store.choosePhotoParticipation(false, for: snapshot) }
                }
            )
        }

        if store.isBusy && previewImage == nil && captureInFlight {
            ProgressView("사진을 보내는 중…")
                .tint(Theme.ink)
                .foregroundStyle(Theme.muted)
                .frame(maxWidth: .infinity)
        }
    }

    private func openCamera() {
        guard !isCaptureDeadlineExpired, !openingCamera, !store.isBusy else { return }
        openingCamera = true
        localError = nil
        Task {
            defer { openingCamera = false }
            if !snapshot.myPhotoConsentAccepted {
                guard await store.choosePhotoParticipation(true, for: snapshot) else { return }
            }
            guard store.canUsePhotoCamera(for: snapshot), scenePhase == .active,
                  !isCaptureDeadlineExpired else { return }
            do { try await startCamera() }
            catch { localError = error.localizedDescription }
        }
    }

    private func capture() async {
        guard store.canUsePhotoCamera(for: snapshot),
              camera.isRunning,
              !captureInFlight,
              !store.isBusy,
              !isPhotoUploadDeadlineExpired,
              !isCaptureDeadlineExpired else {
            localError = "사진 제출 시간이 끝났어요."
            return
        }
        captureInFlight = true
        defer { captureInFlight = false }
        do {
            let source = try await camera.capture()
            guard let normalized = PhotoNormalizer.jpegData(from: source),
                  let image = UIImage(data: normalized) else {
                throw CameraControllerError.captureFailed
            }
            guard scenePhase == .active, store.canUsePhotoCamera(for: snapshot),
                  !isPhotoUploadDeadlineExpired else {
                clearPhoto()
                localError = scenePhase == .active ? "사진 제출 시간이 끝났어요." : nil
                camera.stop()
                return
            }
            previewImage = image
            camera.stop()
            _ = await store.uploadPhoto(normalized)
            clearPhoto()
        } catch {
            localError = error.localizedDescription
        }
    }

    private func startCamera() async throws {
        camera.prefersFront = store.objectCameraUsesFront
        try await camera.start()
        store.objectCameraUsesFront = camera.isFront
    }

    private func clearPhoto() {
        previewImage = nil
    }

    private var isCaptureDeadlineExpired: Bool {
        captureDeadlineExpired || snapshot.deadlineMs.map {
            $0 <= store.serverNowMs() + Self.deadlineSafetyMarginMs
        } == true
    }

    private var isPhotoUploadDeadlineExpired: Bool {
        snapshot.deadlineMs.map {
            $0 <= store.serverNowMs() + Self.deadlineSafetyMarginMs
        } == true
    }

    private var captureDeadlineTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.deadlineMs ?? 0):\(snapshot.photoUploadDeadlineMs ?? 0)"
    }

    private static let deadlineSafetyMarginMs: Int64 = 250
}

/// Object-hunt condition with its key ("ㄱ", "A") in a small game-coloured box,
/// in the system face so ㅌ never reads as E (web .prompt-key).
struct ObjectPromptTitle: View {
    let text: String
    var size: CGFloat = 20

    var body: some View {
        Text(attributed)
            .font(Theme.display(size))
            .foregroundStyle(Theme.ink)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var attributed: AttributedString {
        var result = AttributedString()
        var rest = Substring(text)
        while let open = rest.firstIndex(of: "‘"),
              let close = rest[rest.index(after: open)...].firstIndex(of: "’") {
            result += AttributedString(String(rest[..<open]))
            let keyText: String = " " + String(rest[rest.index(after: open)..<close]) + " "
            var key = AttributedString(keyText)
            key.swiftUI.font = .system(size: size, weight: .black)
            key.swiftUI.foregroundColor = GameID.objectHunt.accent
            key.swiftUI.backgroundColor = GameID.objectHunt.accent.opacity(0.22)
            result += key
            rest = rest[rest.index(after: close)...]
        }
        result += AttributedString(String(rest))
        return result
    }
}
