import PhotosUI
import SwiftUI
import UIKit

struct ActingGameView: View {
    @ObservedObject var store: SessionStore
    let snapshot: RoomSnapshot

    @StateObject private var camera = CameraController()
    @State private var jpegData: Data?
    @State private var previewImage: UIImage?
    @State private var selectedPhoto: PhotosPickerItem?
    @State private var localError: String?
    @State private var captureDeadlineExpired = false
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Text("ROUND \(snapshot.roundNumber) · AI 연기대결")
                        .font(.caption.bold())
                        .foregroundStyle(.pink)
                    Spacer()
                    DeadlineBadge(
                        deadlineMs: snapshot.deadlineMs,
                        serverClockOffsetMs: store.serverClockOffsetMs
                    )
                }

                Text(snapshot.prompt ?? "주제를 표현해주세요")
                    .font(.largeTitle.bold())

                Text("소품 없이 얼굴·손·상반신으로 연기하세요. 다른 사람이 화면에 들어오지 않게 한 컷.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)

                if snapshot.canSkipCard == true {
                    HStack {
                        Text("아무도 사진을 보내기 전 · 이번 판 1회")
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

                if snapshot.meRoundEligible != true {
                    ContentUnavailableView(
                        "이번 판은 관전해요",
                        systemImage: "eye",
                        description: Text("진행 중 들어와 현재 라운드 사진은 만들거나 볼 수 없어요. 다음 판부터 참여할 수 있어요.")
                    )
                } else if snapshot.me?.submitted == true {
                    Label("사진을 잠갔어요", systemImage: "checkmark.shield.fill")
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

                SubmissionProgress(
                    participants: snapshot.participants.filter { !$0.left },
                    requiredCount: snapshot.requiredSubmissionCount,
                    label: "촬영"
                )

                if snapshot.meRoundEligible == true, snapshot.me?.isHost == true {
                    let submitted = snapshot.participants.filter { !$0.left && $0.submitted }.count
                    let complete = submitted >= snapshot.requiredSubmissionCount
                    VStack(alignment: .leading, spacing: 8) {
                        Text(
                            complete
                                ? "모든 사진이 도착했어요."
                                : "전원 촬영 또는 제한시간 종료 후 자동으로 진행해요."
                        )
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        Button(
                            snapshot.requiredSubmissionCount == 1
                                ? "연습 결과 보기"
                                : "AI피셜 결과 공개"
                        ) {
                            Task { await store.judge() }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(store.isBusy || !complete)
                    }
                }
            }
            .padding(20)
        }
        .task(id: snapshot.myPhotoConsentAccepted) {
            guard snapshot.myPhotoConsentAccepted,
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
            let remainingMs = deadlineMs - store.serverNowMs() - Self.deadlineSafetyMarginMs
            captureDeadlineExpired = remainingMs <= 0
            guard remainingMs > 0 else {
                camera.stop()
                clearPhoto()
                return
            }
            do {
                try await Task.sleep(for: .milliseconds(remainingMs))
            } catch {
                return
            }
            guard !Task.isCancelled else { return }
            captureDeadlineExpired = true
            camera.stop()
            clearPhoto()
        }
        .onChange(of: selectedPhoto) { _, item in
            guard let item else { return }
            Task {
                guard !isCaptureDeadlineExpired else {
                    clearPhoto()
                    localError = "사진 제출 시간이 끝났어요."
                    selectedPhoto = nil
                    return
                }
                guard snapshot.meRoundEligible == true else {
                    clearPhoto()
                    selectedPhoto = nil
                    return
                }
                do {
                    guard let data = try await item.loadTransferable(type: Data.self),
                          let normalized = PhotoNormalizer.jpegData(from: data),
                          let image = UIImage(data: normalized) else {
                        throw CameraControllerError.captureFailed
                    }
                    guard scenePhase == .active,
                          snapshot.meRoundEligible == true,
                          !isCaptureDeadlineExpired else {
                        clearPhoto()
                        localError = scenePhase == .active ? "사진 제출 시간이 끝났어요." : nil
                        selectedPhoto = nil
                        return
                    }
                    jpegData = normalized
                    previewImage = image
                    camera.stop()
                } catch {
                    localError = error.localizedDescription
                }
                selectedPhoto = nil
            }
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active:
                guard snapshot.myPhotoConsentAccepted,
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
        VStack(alignment: .leading, spacing: 14) {
            Text("사진 판정에 동의할까요?").font(.title2.bold())
            Text("사진은 서버와 Google Gemini로 전송되고, 결과에서 같은 방에 최대 15초만 보여요.")
                .font(.subheadline)
            DisclosureGroup("사진 처리 자세히") {
                Text("동의는 이 방에서 나갈 때까지 유지됩니다. 안전검사 실패·판정 실패·나가기·로비 복귀 시 서버 원본 삭제를 시도합니다. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.")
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
                store.isBusy
                    ? "마감 전에 시작한 사진 전송을 마무리하고 있어요. 새 촬영이나 제출은 시작할 수 없어요."
                    : "새 촬영, 보관함 선택, 사진 제출은 시작할 수 없어요."
            )
            .font(.footnote)
            .foregroundStyle(.secondary)
            if store.isBusy {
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

            HStack {
                Button("다시 촬영") {
                    guard !isCaptureDeadlineExpired else { return }
                    clearPhoto()
                    Task {
                        do { try await camera.start() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)

                Button("이 사진으로 잠그기") {
                    guard !isCaptureDeadlineExpired, let jpegData else { return }
                    Task {
                        if await store.uploadPhoto(jpegData) { clearPhoto() }
                    }
                }
                .buttonStyle(.borderedProminent)
                .disabled(store.isBusy || isCaptureDeadlineExpired)
            }
        } else {
            CameraPreview(
                session: camera.session,
                mirrored: camera.isUsingFrontCamera
            )
                .frame(height: 420)
                .clipShape(RoundedRectangle(cornerRadius: 20))
                .privacySensitive()

            HStack {
                Button("사진 찍기") {
                    Task { await capture() }
                }
                .buttonStyle(.borderedProminent)
                .disabled(!camera.isRunning || isCaptureDeadlineExpired)

                Button("전·후면 전환") {
                    guard !isCaptureDeadlineExpired else { return }
                    Task {
                        do { try await camera.flip() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)
                .disabled(!camera.isRunning || isCaptureDeadlineExpired)
            }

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
                        do { try await camera.start() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)
                .disabled(isCaptureDeadlineExpired)
            }

            PhotosPicker(selection: $selectedPhoto, matching: .images) {
                Label("사진 보관함에서 선택", systemImage: "photo.on.rectangle")
            }
            .buttonStyle(.bordered)
            .disabled(isCaptureDeadlineExpired)
        }

        if store.isBusy {
            ProgressView("사진을 전송하는 중…")
                .tint(.pink)
        }
    }

    private func capture() async {
        guard snapshot.meRoundEligible == true, !isCaptureDeadlineExpired else {
            localError = "사진 제출 시간이 끝났어요."
            return
        }
        do {
            let source = try await camera.capture()
            guard let normalized = PhotoNormalizer.jpegData(from: source),
                  let image = UIImage(data: normalized) else {
                throw CameraControllerError.captureFailed
            }
            guard scenePhase == .active,
                  snapshot.meRoundEligible == true,
                  !isCaptureDeadlineExpired else {
                clearPhoto()
                localError = scenePhase == .active ? "사진 제출 시간이 끝났어요." : nil
                camera.stop()
                return
            }
            jpegData = normalized
            previewImage = image
            camera.stop()
        } catch {
            localError = error.localizedDescription
        }
    }

    private func clearPhoto() {
        jpegData = nil
        previewImage = nil
    }

    private var isCaptureDeadlineExpired: Bool {
        captureDeadlineExpired || snapshot.deadlineMs.map {
            $0 <= store.serverNowMs() + Self.deadlineSafetyMarginMs
        } == true
    }

    private var captureDeadlineTaskKey: String {
        "\(snapshot.roundId ?? "none"):\(snapshot.deadlineMs ?? 0)"
    }

    private static let deadlineSafetyMarginMs: Int64 = 250
}
