import SwiftUI

struct EntryView: View {
    @ObservedObject var store: SessionStore

    @State private var displayName = UserDefaults.standard.string(forKey: "display-name") ?? ""
    @State private var roomCode = ""
    @State private var ageConfirmed = false
    @State private var aiConsentAccepted = false

    private var consentComplete: Bool { ageConfirmed && aiConsentAccepted }
    private var normalizedRoomCode: String? { RoomInvite.normalize(roomCode) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("AI피셜")
                    .font(.system(size: 42, weight: .black, design: .rounded))
                Text("각자 폰으로 답하면, AI가 한 줄 평과 함께 순위를 매겨요.")
                    .font(.system(size: 20, weight: .medium))
                    .foregroundStyle(.secondary)

                TextField("게임에서 사용할 이름", text: $displayName)
                    .textInputAutocapitalization(.never)
                    .textFieldStyle(.roundedBorder)
                    .onChange(of: displayName) { _, value in
                        displayName = String(value.prefix(12))
                    }

                Toggle("나는 만 19세 이상입니다.", isOn: $ageConfirmed)
                Toggle("게임 입력의 Gemini 전송에 동의합니다.", isOn: $aiConsentAccepted)

                Text("닉네임·답변·AI 연기대결과 그거 찍어와 사진은 Gemini 판정을 위해 Google로 전송될 수 있어요. 실명, 연락처, 타인의 얼굴은 입력하거나 촬영하지 마세요.")
                    .font(.caption)
                    .foregroundStyle(.secondary)

                VStack(alignment: .leading, spacing: 4) {
                    Text("내가 방을 열어요")
                        .font(.headline)
                    Text("방을 만든 뒤 친구에게 코드를 공유해요.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }

                Button("내 방 만들기") {
                    Task {
                        await store.createRoom(
                            displayName: displayName,
                            ageConfirmed: ageConfirmed,
                            aiConsentAccepted: aiConsentAccepted
                        )
                    }
                }
                .buttonStyle(.borderedProminent)
                .tint(.pink)
                .disabled(store.isBusy || !consentComplete)

                HStack {
                    Rectangle().frame(height: 1).foregroundStyle(.white.opacity(0.25))
                    Text("초대받았다면").font(.caption.bold()).foregroundStyle(.secondary)
                    Rectangle().frame(height: 1).foregroundStyle(.white.opacity(0.25))
                }

                TextField("친구에게 받은 숫자 4자리", text: $roomCode)
                    .keyboardType(.numberPad)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .textFieldStyle(.roundedBorder)
                    .onChange(of: roomCode) { _, value in
                        roomCode = String(
                            value
                                .filter { $0.isASCII && $0.isNumber }
                                .prefix(4)
                        )
                    }
                    .submitLabel(.join)
                    .onSubmit { joinIfPossible() }

                Button("코드로 입장") {
                    joinIfPossible()
                }
                .buttonStyle(.bordered)
                .disabled(store.isBusy || !consentComplete || normalizedRoomCode == nil)

                if store.isBusy {
                    ProgressView().tint(.white)
                }
            }
            .foregroundStyle(.white)
            .padding(24)
        }
        .onAppear { applyPendingInvite() }
        .onChange(of: store.pendingInviteCode) { _, _ in applyPendingInvite() }
    }

    private func applyPendingInvite() {
        guard let code = store.pendingInviteCode else { return }
        roomCode = code
        store.consumePendingInviteCode()
    }

    private func joinIfPossible() {
        guard consentComplete, let code = normalizedRoomCode, !store.isBusy else { return }
        Task {
            await store.joinRoom(
                code: code,
                displayName: displayName,
                ageConfirmed: ageConfirmed,
                aiConsentAccepted: aiConsentAccepted
            )
        }
    }
}
