import SwiftUI
import UIKit

struct ActingGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @StateObject private var camera = CameraController()
    @State private var previewImage: UIImage?
    @State private var captureInFlight = false
    @State private var localError: String?
    @State private var captureDeadlineExpired = false
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                RoundTopBar(snapshot: snapshot, serverClockOffsetMs: store.serverClockOffsetMs)

                PromptTitle(text: snapshot.prompt ?? "주제를 표현해 주세요")

                RuleStrip(
                    label: snapshot.state == .preparing ? "진행 규칙" : "게임 규칙",
                    text: snapshot.state == .preparing
                        ? "5초 동안 표정과 포즈를 정해요. 다음 화면에서 20초 안에 찍어요."
                        : "소품 없이 얼굴·손·상반신으로 연기해요. 카메라를 켜두면 0초에 자동으로 찍혀요."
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
                        accent: GameID.acting.accent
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
                    accent: GameID.acting.accent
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
            do { try await camera.start() } catch { localError = error.localizedDescription }
        }
        .onChange(of: snapshot.prompt) { _, _ in
            clearPhoto()
        }
        .task(id: captureDeadlineTaskKey) {
            guard let deadlineMs = snapshot.deadlineMs else {
                captureDeadlineExpired = false
                return
            }
            let uploadDeadlineMs = snapshot.photoUploadDeadlineMs ?? deadlineMs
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
            if scenePhase == .active,
               snapshot.state == .capturing,
               snapshot.meRoundEligible == true,
               snapshot.me?.submitted != true,
               camera.isRunning,
               !captureInFlight,
               !store.isBusy,
               !store.isPhotoUploadUncertain {
                await capture(allowUploadGrace: true)
            }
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
                    do { try await camera.start() }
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
            Text("촬영 버튼을 누르면 미리보기 없이 바로 전송돼요. 카메라를 켜두면 0초에 자동으로 찍혀요.")
                .foregroundStyle(Theme.muted)
            DisclosureGroup("사진 처리 자세히") {
                Text("동의는 이 방에서 나갈 때까지 유지돼요. 안전검사 실패·사진 확인 종료·판정 실패·나가기·로비 복귀 때 서버 원본 삭제를 시도해요. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.")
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
                    ? "0초에 찍은 사진을 보내고 있어요."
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
                mirrored: true
            )
                .frame(height: 420)
                .background(Theme.paper2)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                .privacySensitive()

            Button("찍고 바로 보내기") {
                Task { await capture() }
            }
            .buttonStyle(PrimaryButtonStyle(height: 56))
            .disabled(!camera.isRunning || captureInFlight || store.isBusy || isCaptureDeadlineExpired)

            HStack(spacing: 8) {
                if camera.isRunning {
                    Button("카메라 닫기") { camera.stop() }
                        .buttonStyle(GhostButtonStyle(height: 40, radius: 12))
                } else {
                    Button("카메라 다시 켜기") {
                        guard !isCaptureDeadlineExpired else { return }
                        Task {
                            do { try await camera.start() }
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

    private func capture(allowUploadGrace: Bool = false) async {
        guard snapshot.meRoundEligible == true,
              camera.isRunning,
              !captureInFlight,
              !store.isBusy,
              !isPhotoUploadDeadlineExpired,
              allowUploadGrace || !isCaptureDeadlineExpired else {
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
                do { try await camera.start() }
                catch { localError = error.localizedDescription }
            }
        } catch {
            localError = error.localizedDescription
        }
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
        (snapshot.photoUploadDeadlineMs ?? snapshot.deadlineMs).map {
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
