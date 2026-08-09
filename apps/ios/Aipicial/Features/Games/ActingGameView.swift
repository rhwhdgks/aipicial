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

                Text("얼굴·손·상반신만으로 표현해보세요. 타인의 얼굴, 읽을 수 있는 개인정보, 위험한 소품은 넣지 마세요.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)

                if !snapshot.myPhotoConsentAccepted {
                    consentContent
                } else if snapshot.me?.submitted == true {
                    Label("사진을 잠갔어요", systemImage: "checkmark.shield.fill")
                        .font(.title2.bold())
                        .foregroundStyle(.green)
                        .padding(.vertical, 30)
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

                if snapshot.me?.isHost == true {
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
                        Button("AI피셜 결과 공개") {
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
            guard snapshot.myPhotoConsentAccepted, snapshot.me?.submitted != true else { return }
            do { try await camera.start() } catch { localError = error.localizedDescription }
        }
        .onChange(of: selectedPhoto) { _, item in
            guard let item else { return }
            Task {
                do {
                    guard let data = try await item.loadTransferable(type: Data.self),
                          let normalized = PhotoNormalizer.jpegData(from: data),
                          let image = UIImage(data: normalized) else {
                        throw CameraControllerError.captureFailed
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
                      snapshot.me?.submitted != true,
                      previewImage == nil else { return }
                Task {
                    do { try await camera.start() }
                    catch { localError = error.localizedDescription }
                }
            case .inactive:
                camera.stop()
            case .background:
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
    }

    private var consentContent: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("이 판의 사진 처리에 동의해주세요").font(.title2.bold())
            Text("촬영한 사진은 서버 비공개 저장소와 Google Gemini로 전송됩니다. 안전검사와 판정 뒤 같은 방에서만 최대 15초 공개됩니다. Gemini 사업자 보관은 앱 서버 삭제와 별개일 수 있어요.")
                .foregroundStyle(.secondary)
            Button("동의하고 카메라 준비") {
                Task { await store.acceptPhotoConsent() }
            }
            .buttonStyle(.borderedProminent)
        }
        .padding(18)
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
                    clearPhoto()
                    Task {
                        do { try await camera.start() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)

                Button("이 사진으로 잠그기") {
                    guard let jpegData else { return }
                    Task {
                        if await store.uploadPhoto(jpegData) { clearPhoto() }
                    }
                }
                .buttonStyle(.borderedProminent)
                .disabled(store.isBusy)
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
                .disabled(!camera.isRunning)

                Button("전·후면 전환") {
                    Task {
                        do { try await camera.flip() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)
                .disabled(!camera.isRunning)
            }

            if camera.isRunning {
                Button("카메라 닫기") {
                    camera.stop()
                }
                .buttonStyle(.bordered)
            }

            if !camera.isRunning {
                Button("카메라 다시 켜기") {
                    Task {
                        do { try await camera.start() }
                        catch { localError = error.localizedDescription }
                    }
                }
                .buttonStyle(.bordered)
            }

            PhotosPicker(selection: $selectedPhoto, matching: .images) {
                Label("사진 보관함에서 선택", systemImage: "photo.on.rectangle")
            }
            .buttonStyle(.bordered)
        }

        Text("사진은 긴 변 640px 이하 JPEG로 다시 만들고 메타데이터를 제거해 500KB 이하만 전송합니다.")
            .font(.caption)
            .foregroundStyle(.secondary)

        if store.isBusy {
            ProgressView("사진을 안전하게 전송하는 중…")
                .tint(.pink)
        }
    }

    private func capture() async {
        do {
            let source = try await camera.capture()
            guard let normalized = PhotoNormalizer.jpegData(from: source),
                  let image = UIImage(data: normalized) else {
                throw CameraControllerError.captureFailed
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
}
