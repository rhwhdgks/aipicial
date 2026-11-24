import SwiftUI
import UIKit

struct ObjectHuntGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @StateObject private var camera = ObjectCameraController()
    @State private var previewImage: UIImage?
    @State private var captureInFlight = false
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

                if snapshot.canSkipCard == true {
                    HStack {
                        Spacer()
                        Button("다른 카드") {
                            clearPhoto()
                            Task { await store.skipCard() }
                        }
                        .buttonStyle(GhostButtonStyle(height: 36, radius: 12))
                        .disabled(store.isBusy)
                    }
                }

                if snapshot.state == .preparing {
                    PrepareCountdown(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs,
                        accent: GameID.objectHunt.accent
                    )
                } else if snapshot.meRoundEligible != true {
                    LockedPanel(title: "다음 판부터 참가해요", text: "이번 판 사진은 찍거나 볼 수 없어요. 다음 판부터 같이 해요.")
                } else if snapshot.me?.submitted == true {
                    SubmittedNote(text: "사진을 보냈어요. 결과에서 다 같이 봐요.")
                } else if store.isPhotoUploadUncertain {
                    uploadUncertainContent
                } else if isCaptureDeadlineExpired {
                    captureDeadlineContent
                } else if !snapshot.myPhotoConsentAccepted {
                    consentContent
                } else {
                    captureContent
                }

                if let localError {
                    Text(localError)
                        .font(.system(size: 13, weight: .semibold))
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
        .task(id: cameraStartTaskKey) {
            guard snapshot.state == .capturing,
                  snapshot.myPhotoConsentAccepted,
                  snapshot.meRoundEligible == true,
                  snapshot.me?.submitted != true,
                  !store.isPhotoUploadUncertain,
                  !isCaptureDeadlineExpired else { return }
            do { try await startCamera() } catch { localError = error.localizedDescription }
        }
        .onChange(of: snapshot.prompt) { _, _ in
            clearPhoto()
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
                guard snapshot.state == .capturing,
                      snapshot.myPhotoConsentAccepted,
                      snapshot.meRoundEligible == true,
                      snapshot.me?.submitted != true,
                      previewImage == nil,
                      !store.isPhotoUploadUncertain,
                      !isCaptureDeadlineExpired else { return }
                Task {
                    do { try await startCamera() }
                    catch { localError = error.localizedDescription }
                }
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
        .onChange(of: snapshot.me?.submitted) { _, submitted in
            if submitted == true { clearPhoto() }
        }
        .onChange(of: store.isPhotoUploadUncertain) { _, uncertain in
            if uncertain {
                camera.stop()
                clearPhoto()
            }
        }
    }

    private var consentContent: some View {
        PhotoPanel(title: "사진 판정에 동의할까요?") {
            Text("사진은 서버와 Google Gemini로 전송되고, 결과 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요.")
            Text("촬영 버튼을 누르면 바로 전송돼요. 물건 하나만 담고, 사람·셀카·반려동물은 찍지 마세요.")
                .foregroundStyle(Theme.muted)
            DisclosureGroup("사진 처리 자세히") {
                Text("그거 찍어와 사진 동의는 연기대결과 따로 받아요. 안전검사 실패·사진 확인 종료·판정 실패·나가기·로비 복귀 때 서버 원본 삭제를 시도해요. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.")
                    .font(.system(size: 12))
                    .foregroundStyle(Theme.muted)
                    .padding(.top, 4)
            }
            .font(.system(size: 13, weight: .semibold))
            .tint(Theme.muted)
            Button("동의하고 사진 찍기") {
                Task { await store.acceptPhotoConsent() }
            }
            .buttonStyle(PrimaryButtonStyle(height: 52))
            .disabled(isCaptureDeadlineExpired)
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

    @ViewBuilder
    private var captureContent: some View {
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
        } else {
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
            .buttonStyle(PrimaryButtonStyle(height: 56))
            .disabled(!camera.isRunning || captureInFlight || store.isBusy || isCaptureDeadlineExpired)

            HStack(spacing: 8) {
                Button("전·후면 전환") {
                    Task {
                        do {
                            try await camera.switchFacing()
                            store.objectCameraUsesFront = camera.isFront
                        } catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(GhostButtonStyle(height: 40, radius: 12))
                .disabled(!camera.isRunning || captureInFlight || store.isBusy || isCaptureDeadlineExpired)

                if camera.isRunning {
                    Button("카메라 닫기") { camera.stop() }
                        .buttonStyle(GhostButtonStyle(height: 40, radius: 12))
                } else {
                    Button("카메라 다시 켜기") {
                        guard !isCaptureDeadlineExpired else { return }
                        Task {
                            do { try await startCamera() }
                            catch { localError = error.localizedDescription }
                        }
                    }
                    .buttonStyle(GhostButtonStyle(height: 40, radius: 12))
                    .disabled(isCaptureDeadlineExpired)
                }
                Spacer()
            }
        }

        if store.isBusy && previewImage == nil {
            ProgressView("사진을 보내는 중…")
                .tint(Theme.ink)
                .foregroundStyle(Theme.muted)
                .frame(maxWidth: .infinity)
        }
    }

    private func capture() async {
        guard snapshot.meRoundEligible == true,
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
            guard scenePhase == .active,
                  snapshot.meRoundEligible == true,
                  !isPhotoUploadDeadlineExpired else {
                clearPhoto()
                localError = scenePhase == .active ? "사진 제출 시간이 끝났어요." : nil
                camera.stop()
                return
            }
            previewImage = image
            camera.stop()
            let uploaded = await store.uploadPhoto(normalized)
            clearPhoto()
            if !uploaded,
               !store.isPhotoUploadUncertain,
               scenePhase == .active,
               snapshot.meRoundEligible == true,
               !isCaptureDeadlineExpired {
                do { try await startCamera() }
                catch { localError = error.localizedDescription }
            }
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

    private var cameraStartTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.state.rawValue):\(snapshot.myPhotoConsentAccepted)"
    }

    private static let deadlineSafetyMarginMs: Int64 = 250
}

/// Object-hunt condition with its key ("ㄱ", "A") in a small game-coloured box,
/// in the body face so ㅌ never reads as E (web .prompt-key).
struct ObjectPromptTitle: View {
    let text: String
    var size: CGFloat = 22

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
            key.swiftUI.font = .system(size: size * 0.9, weight: .heavy)
            key.swiftUI.foregroundColor = GameID.objectHunt.accent
            key.swiftUI.backgroundColor = GameID.objectHunt.accent.opacity(0.22)
            result += key
            rest = rest[rest.index(after: close)...]
        }
        result += AttributedString(String(rest))
        return result
    }
}
