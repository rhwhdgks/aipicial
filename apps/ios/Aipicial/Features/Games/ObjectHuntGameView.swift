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
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · 그거 찍어와")
                        .font(.caption.bold())
                        .foregroundStyle(.pink)
                    Spacer()
                    DeadlineBadge(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs
                    )
                }

                Text(snapshot.prompt ?? "주제에 맞는 것을 찾아주세요")
                    .font(.title2.bold())

                Text("조건에 맞는 사물 한 개. 같은 종류는 색·모델이 달라도 중복 0점이에요. 일반 화면·제품명·책 제목은 괜찮아요. 사람·전화번호·주소·신분증·사적인 대화·번호판·방 전경은 담지 마세요.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)

                if snapshot.canSkipCard == true {
                    HStack {
                        Text("준비 중 · 이번 판 1회")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Button("다른 카드") {
                            clearPhoto()
                            Task { await store.skipCard() }
                        }
                        .buttonStyle(.bordered)
                        .disabled(store.isBusy)
                    }
                }

                if snapshot.state == .preparing {
                    preparationContent
                } else if snapshot.meRoundEligible != true {
                    ContentUnavailableView(
                        "다음 판부터 참가해요",
                        systemImage: "eye",
                        description: Text("진행 중 들어와 현재 라운드 사진은 만들거나 볼 수 없어요. 다음 판부터 참여할 수 있어요.")
                    )
                } else if snapshot.me?.submitted == true {
                    Label("사진을 보냈어요", systemImage: "checkmark.shield.fill")
                        .font(.title2.bold())
                        .foregroundStyle(.green)
                        .padding(.vertical, 30)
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
                    Text(localError).font(.footnote).foregroundStyle(.red)
                }

                if snapshot.state == .capturing {
                    SubmissionProgress(
                        participants: snapshot.participants.filter { !$0.left },
                        requiredCount: snapshot.requiredSubmissionCount,
                        label: "촬영"
                    )

                    let submitted = snapshot.participants.filter { !$0.left && $0.submitted }.count
                    let complete = submitted >= snapshot.requiredSubmissionCount
                    Text(
                        complete
                            ? "모든 사진이 도착해 자동 판정을 시작해요."
                            : "전원 촬영 시 바로 판정하고, 미제출이 있으면 제한시간 종료 후 진행해요."
                    )
                    .font(.caption)
                    .foregroundStyle(.secondary)
                }
            }
            .padding(20)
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

    private var preparationContent: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label("5초 동안 준비하세요", systemImage: "figure.stand")
                .font(.title2.bold())
            Text("초성·색·모양·상태 조건을 확인하고 주변 사물을 골라보세요. 다음 화면에서 45초 안에 직접 찍고 보내요. 임의의 별명으로 초성을 맞출 수 없어요.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
    }

    private var consentContent: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("사진 판정에 동의할까요?").font(.title2.bold())
            Text("사진은 서버와 Google Gemini로 전송되고, 개인별 점수 발표가 끝난 뒤 같은 방에서 30초 동안 함께 봐요.")
                .font(.subheadline)
            Text("촬영 버튼을 누르면 바로 전송돼요. 사물 한 개를 담고, 사람·셀카·반려동물은 답으로 찍지 마세요. 타인의 물건은 촬영·업로드·방 안 공개 동의를 먼저 확인하세요.")
                .font(.footnote)
                .foregroundStyle(.secondary)
            DisclosureGroup("사진 처리 자세히") {
                Text("OBJ 사진 처리 동의는 ACT와 별도로 받습니다. 안전검사 실패·사진 확인 종료·판정 실패·나가기·로비 복귀 시 서버 원본 삭제를 시도합니다. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .padding(.top, 4)
            }
            .font(.subheadline.bold())
            Button("동의하고 사진 찍기") {
                Task { await store.acceptPhotoConsent() }
            }
            .buttonStyle(.borderedProminent)
            .disabled(isCaptureDeadlineExpired)
        }
        .padding(18)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
    }

    private var captureDeadlineContent: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label("사진 제출 시간이 끝났어요", systemImage: "clock.badge.exclamationmark")
                .font(.title2.bold())
            Text(
                store.isBusy || captureInFlight
                    ? "보낸 사진의 접수 결과를 확인하고 있어요. 새 촬영은 시작할 수 없어요."
                    : "새 촬영이나 사진 제출은 시작할 수 없어요."
            )
            .font(.footnote)
            .foregroundStyle(.secondary)
            if store.isBusy || captureInFlight {
                ProgressView("사진 전송 결과 확인 중…")
                    .tint(.pink)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
    }

    private var uploadUncertainContent: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label("사진 접수 결과를 확인 중이에요", systemImage: "arrow.triangle.2.circlepath")
                .font(.title2.bold())
            Text("네트워크 응답이 불확실해 같은 사진은 다시 보내지 않습니다. 서버 snapshot에서 접수 여부만 확인해요.")
                .font(.footnote)
                .foregroundStyle(.secondary)
            ProgressView()
                .tint(.pink)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
    }

    @ViewBuilder
    private var captureContent: some View {
        if let previewImage {
            Image(uiImage: previewImage)
                .resizable()
                .scaledToFit()
                .clipShape(RoundedRectangle(cornerRadius: 18))
                .privacySensitive()
            ProgressView("사진을 바로 전송하는 중…")
                .tint(.pink)
        } else {
            CameraPreview(
                session: camera.session,
                mirrored: camera.isFront
            )
                .frame(height: 280)
                .clipShape(RoundedRectangle(cornerRadius: 20))
                .privacySensitive()

            Button("전·후면 전환", systemImage: "arrow.triangle.2.circlepath.camera") {
                Task {
                    do {
                        try await camera.switchFacing()
                        store.objectCameraUsesFront = camera.isFront
                    } catch { localError = error.localizedDescription }
                }
            }
            .buttonStyle(.bordered)
            .disabled(!camera.isRunning || captureInFlight || store.isBusy || isCaptureDeadlineExpired)

            Button("찍고 바로 보내기") {
                Task { await capture() }
            }
            .buttonStyle(.borderedProminent)
            .disabled(!camera.isRunning || captureInFlight || store.isBusy || isCaptureDeadlineExpired)

            Text("45초 안에 직접 찍고 보내세요. 자동 촬영은 하지 않아요.")
                .font(.caption)
                .foregroundStyle(.secondary)

            if camera.isRunning {
                Button("카메라 닫기") {
                    camera.stop()
                }
                .buttonStyle(.bordered)
            }

            if !camera.isRunning {
                Button("카메라 다시 켜기") {
                    guard !isCaptureDeadlineExpired else { return }
                    Task {
                        do { try await startCamera() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)
                .disabled(isCaptureDeadlineExpired)
            }

        }

        if store.isBusy && previewImage == nil {
            ProgressView("사진을 전송하는 중…")
                .tint(.pink)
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
