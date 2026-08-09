import SwiftUI

struct EntryView: View {
    @ObservedObject var store: SessionStore

    @State private var displayName = UserDefaults.standard.string(forKey: "display-name") ?? ""
    @State private var roomCode = ""
    @State private var ageConfirmed = false
    @State private var aiConsentAccepted = false

    private var consentComplete: Bool { ageConfirmed && aiConsentAccepted }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Text("AI피셜")
                    .font(.system(size: 42, weight: .black, design: .rounded))
                Text("한 줄이면 충분해.\n나머진 AI피셜.")
                    .font(.title2.bold())
                    .foregroundStyle(.pink)

                TextField("게임에서 사용할 이름", text: $displayName)
                    .textInputAutocapitalization(.never)
                    .textFieldStyle(.roundedBorder)

                Toggle("나는 만 19세 이상입니다.", isOn: $ageConfirmed)
                Toggle("게임 입력의 Gemini 전송에 동의합니다.", isOn: $aiConsentAccepted)

                Button("새 방 만들기") {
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

                Divider().overlay(.white.opacity(0.25))

                TextField("6자리 방 코드", text: $roomCode)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .textFieldStyle(.roundedBorder)
                    .onChange(of: roomCode) { _, value in
                        roomCode = String(value.uppercased().filter { $0.isLetter || $0.isNumber }.prefix(6))
                    }

                Button("코드로 입장") {
                    Task {
                        await store.joinRoom(
                            code: roomCode,
                            displayName: displayName,
                            ageConfirmed: ageConfirmed,
                            aiConsentAccepted: aiConsentAccepted
                        )
                    }
                }
                .buttonStyle(.bordered)
                .disabled(store.isBusy || !consentComplete || roomCode.count != 6)

                if store.isBusy {
                    ProgressView().tint(.white)
                }
            }
            .foregroundStyle(.white)
            .padding(24)
        }
    }
}

