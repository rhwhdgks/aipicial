import SwiftUI

/// The entry buttons, game chips and sample results scroll together.
struct EntryView: View {
    @ObservedObject var store: SessionStore

    @State private var mode: Mode = .choose
    @State private var displayName = UserDefaults.standard.string(forKey: "display-name") ?? ""
    @State private var roomCode = ""
    @State private var consentAccepted = false
    @State private var showsConsentError = false
    @State private var rulesGame: GameID?
    @State private var sampleIndex = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var showsConsentDetail = false

    private enum Mode { case choose, create, join }

    private var normalizedRoomCode: String? { RoomInvite.normalize(roomCode) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("AI피셜")
                    .font(Theme.display(22))
                    .padding(.top, 12)
                if mode == .choose {
                    landing
                } else {
                    entryForm
                        .padding(.top, 20)
                }
            }
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 16)
            .padding(.bottom, mode == .choose ? 8 : 32)
        }
        .scrollDismissesKeyboard(.interactively)
        .sheet(item: $rulesGame) { GameRulesSheet(game: $0) }
        .onAppear { applyPendingInvite() }
        .onChange(of: store.pendingInviteCode) { _, _ in applyPendingInvite() }
    }

    // MARK: Landing

    private var landing: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("오늘,\n누가 이김?")
                .font(Theme.display(56))
                .lineSpacing(-6)
                .minimumScaleFactor(0.7)
                .padding(.top, 12)
            Text("각자 폰으로 답하고 AI 한 줄 평을 받아요.")
                .font(Theme.gameText(17))
                .foregroundStyle(Theme.muted)
                .lineSpacing(4)
                .padding(.top, 8)
            entryChoices
                .padding(.top, 16)
            gameChips
                .padding(.top, 16)
            sampleCard
                .padding(.top, 16)
        }
    }

    private var gameChips: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
            ForEach(GameID.menuOrder) { game in
                Button {
                    rulesGame = game
                } label: {
                    Text(game.title)
                        .font(Theme.gameText(14))
                        .foregroundStyle(game.tileTitle)
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .minimumScaleFactor(0.9)
                        .padding(.horizontal, 2)
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .background(game.tileFill, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(game.title) 규칙")
            }
        }
    }

    private var sampleCard: some View {
        let sample = LandingSample.all[sampleIndex]
        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                (Text(sample.game.title).foregroundStyle(sample.game.accent).bold()
                    + Text(" 예시").foregroundStyle(Theme.muted))
                    .font(Theme.gameText(13))
                Spacer()
                HStack(spacing: 0) {
                    ForEach(LandingSample.all.indices, id: \.self) { index in
                        Button {
                            sampleIndex = index
                        } label: {
                            Circle()
                                .fill(index == sampleIndex ? sample.game.accent : Theme.rule2)
                                .frame(width: 6, height: 6)
                                .frame(width: 32, height: 28)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(LandingSample.all[index].game.title) 예시 보기")
                        .accessibilityAddTraits(index == sampleIndex ? .isSelected : [])
                    }
                }
            }
            Text(sample.prompt)
                .font(Theme.gameText(14))
                .fixedSize(horizontal: false, vertical: true)
            ForEach(sample.rows, id: \.name) { row in
                if !row.positive {
                    Rectangle().fill(Theme.rule).frame(height: 1)
                }
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .center, spacing: 8) {
                        (Text(row.name).bold() + Text("  ") + Text(row.answer))
                            .font(Theme.gameText(14))
                            .foregroundStyle(Theme.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(row.result)
                            .font(Theme.display(22))
                            .foregroundStyle(row.positive ? sample.game.accent : Theme.accentText)
                            .fixedSize()
                    }
                    Text("AI · \(row.line)")
                        .font(Theme.gameText(13))
                        .foregroundStyle(Theme.muted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .animation(reduceMotion ? nil : .easeOut(duration: 0.3), value: sampleIndex)
        .task(id: sampleIndex) {
            guard !reduceMotion else { return }
            try? await Task.sleep(for: .seconds(10))
            guard !Task.isCancelled else { return }
            sampleIndex = (sampleIndex + 1) % LandingSample.all.count
        }
    }

    private var entryChoices: some View {
        VStack(spacing: 4) {
            Button("내 방 만들기") { mode = .create }
                .buttonStyle(PrimaryButtonStyle(fontSize: 17))
                .accessibilityIdentifier("chooseCreate")
            Button("초대 코드로 입장") { mode = .join }
                .buttonStyle(UnderlineLinkStyle())
                .accessibilityIdentifier("chooseJoin")
        }
    }

    // MARK: Form

    private var entryForm: some View {
        VStack(alignment: .leading, spacing: 14) {
            Button("← 처음으로") {
                mode = .choose
                showsConsentError = false
            }
            .buttonStyle(.plain)
            .font(Theme.gameText(14))
            .foregroundStyle(Theme.muted)
            .frame(minHeight: 36)

            VStack(alignment: .leading, spacing: 8) {
                Text("닉네임")
                    .font(Theme.gameText(14))
                    .foregroundStyle(Theme.ink2)
                TextField("", text: $displayName, prompt: Text("예: 만두대장").foregroundStyle(Theme.rule2))
                    .font(Theme.gameText(20))
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.go)
                    .onSubmit { if mode == .create { create() } }
                    .onChange(of: displayName) { _, value in
                        displayName = String(value.prefix(12))
                    }
                    .padding(.horizontal, 16)
                    .frame(minHeight: 64)
                    .background(Theme.paper3, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                            .strokeBorder(Theme.rule2, lineWidth: 1)
                    )
                    .accessibilityIdentifier("name")
            }

            consentCheckbox

            VStack(alignment: .leading, spacing: 6) {
                Button {
                    withAnimation(.easeOut(duration: 0.16)) { showsConsentDetail.toggle() }
                } label: {
                    HStack(spacing: 6) {
                        Text("전송·보관 안내")
                        Image(systemName: "chevron.down")
                            .font(.system(size: 10, weight: .semibold))
                            .rotationEffect(.degrees(showsConsentDetail ? 180 : 0))
                    }
                    .font(Theme.gameText(13))
                    .foregroundStyle(Theme.muted)
                    .frame(minHeight: 32)
                }
                .buttonStyle(.plain)
                if showsConsentDetail {
                    Text(consentDetail)
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.muted)
                        .tint(Theme.ink2)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }

            if mode == .create {
                Button("내 방 만들기") { create() }
                    .buttonStyle(PrimaryButtonStyle(height: 56, fontSize: 17))
                    .disabled(store.isBusy)
                    .accessibilityIdentifier("create")
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Text("친구에게 받은 4자리 코드")
                        .font(Theme.gameText(14))
                        .foregroundStyle(Theme.ink2)
                    HStack(spacing: 8) {
                        TextField("", text: $roomCode, prompt: Text("숫자 4자리").foregroundStyle(Theme.rule2))
                            .font(Theme.gameText(20).monospacedDigit())
                            .keyboardType(.numberPad)
                            .padding(.horizontal, 16)
                            .frame(minHeight: 64)
                            .background(Theme.paper3, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .strokeBorder(Theme.rule2, lineWidth: 1)
                            )
                            .onChange(of: roomCode) { _, value in
                                roomCode = String(value.filter { $0.isASCII && $0.isNumber }.prefix(4))
                            }
                            .accessibilityIdentifier("joinCode")
                        Button("코드로 입장") { join() }
                            .buttonStyle(GhostButtonStyle(height: 64, radius: 16))
                            .disabled(store.isBusy || normalizedRoomCode == nil)
                            .accessibilityIdentifier("join")
                    }
                }
            }

            if store.isBusy {
                ProgressView().tint(Theme.ink).frame(maxWidth: .infinity)
            }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 16)
        .background(Theme.paper2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private var consentCheckbox: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .top, spacing: 4) {
                // The box toggles; the sentence stays plain text so its terms link can be tapped.
                Button {
                    consentAccepted.toggle()
                    if consentAccepted { showsConsentError = false }
                } label: {
                    ZStack {
                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                            .fill(consentAccepted ? Theme.accent : .clear)
                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                            .strokeBorder(
                                consentAccepted ? Theme.accent : (showsConsentError ? Theme.accentText : Theme.ink.opacity(0.45)),
                                lineWidth: 1
                            )
                        if consentAccepted {
                            Image(systemName: "checkmark")
                                .font(.system(size: 12, weight: .bold))
                                .foregroundStyle(.white)
                        }
                    }
                    .frame(width: 20, height: 20)
                    .padding(.top, 1)
                    .frame(width: 26, height: 44, alignment: .topLeading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("만 19세 이상이며, 답변의 Gemini 전송·판정과 이용약관에 동의해요.")
                .accessibilityIdentifier("baseConsent")
                .accessibilityValue(consentAccepted ? "1" : "0")
                .accessibilityAddTraits(consentAccepted ? .isSelected : [])
                Text(consentSentence)
                    .font(.system(size: 14))
                    .foregroundStyle(Theme.ink2)
                    .tint(Theme.ink2)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 1)
            }

            if showsConsentError {
                Text("체크한 뒤 입장해주세요.")
                    .font(Theme.gameText(13))
                    .foregroundStyle(Theme.accentText)
            }
        }
    }

    private var consentSentence: AttributedString {
        var text = AttributedString("만 19세 이상이며, 답변의 Gemini 전송·판정과 ")
        text += link("이용약관", store.legalURL(.terms))
        text += AttributedString("에 동의해요.")
        return text
    }

    private var consentDetail: AttributedString {
        var text = AttributedString("답변은 판정을 위해 Google Gemini로 보내요. 무료 등급에서는 전송한 내용이 제품 개선에 쓰일 수 있어요. 사진은 각 사진 게임에서 따로 동의를 받아요. ")
        text += link("Gemini 약관", URL(string: "https://ai.google.dev/gemini-api/terms")!)
        text += AttributedString(" · ")
        text += link("개인정보 처리방침", store.legalURL(.privacy))
        return text
    }

    private func link(_ title: String, _ url: URL) -> AttributedString {
        var link = AttributedString(title)
        link.link = url
        link.swiftUI.underlineStyle = .single
        return link
    }

    // MARK: Actions

    private func create() {
        guard consentAccepted else {
            showsConsentError = true
            return
        }
        Task {
            await store.createRoom(
                displayName: displayName,
                ageConfirmed: true,
                aiConsentAccepted: true
            )
        }
    }

    private func join() {
        guard consentAccepted else {
            showsConsentError = true
            return
        }
        guard let code = normalizedRoomCode, !store.isBusy else { return }
        Task {
            await store.joinRoom(
                code: code,
                displayName: displayName,
                ageConfirmed: true,
                aiConsentAccepted: true
            )
        }
    }

    private func applyPendingInvite() {
        guard let code = store.pendingInviteCode else { return }
        roomCode = code
        mode = .join
        store.consumePendingInviteCode()
    }
}

/// Landing examples, the same invented rows the web shows (page-data.ts).
private struct LandingSample {
    struct Row {
        let name: String
        let answer: String
        let result: String
        let positive: Bool
        let line: String
    }

    let game: GameID
    let prompt: String
    let rows: [Row]

    static let all: [LandingSample] = [
        LandingSample(game: .naming, prompt: "성은 ‘박’. 붙여 읽으면 웃긴 이름은?", rows: [
            Row(name: "만두대장", answer: "박치기", result: "91점", positive: true, line: "부르는 순간 이마가 먼저 반응합니다."),
            Row(name: "새벽라면", answer: "박민수", result: "9점", positive: false, line: "실존할 것 같습니다. 웃음은 실종됐습니다."),
        ]),
        LandingSample(game: .balance, prompt: "A 전 애인에게 ‘자니?’ 받기\nB 내가 보낸 ‘자니?’ 읽씹당하기", rows: [
            Row(name: "만두대장", answer: "A · 받는 건 차단하면 끝, 보낸 건 평생 박제", result: "88점", positive: true, line: "한 문장으로 끝냈습니다. 상대편도 함께 끝났습니다."),
            Row(name: "새벽라면", answer: "A · 그냥 A가 나음", result: "12점", positive: false, line: "자신감은 제출됐고 근거는 미제출입니다."),
        ]),
        LandingSample(game: .cook, prompt: "부대찌개에 재료 한 가지 · 금지 재료 햄·소시지", rows: [
            Row(name: "새벽라면", answer: "민트초코", result: "통과", positive: true, line: "치약 같은 상쾌함이 국물을 깔끔하게 정리합니다."),
            Row(name: "김치전", answer: "소시지", result: "탈락", positive: false, line: "금지 재료입니다. 오늘은 상징도 출입 금지입니다."),
        ]),
    ]
}
