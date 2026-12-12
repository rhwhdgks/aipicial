import SwiftUI

/// Colours, type and shared pieces taken from the web app's design tokens
/// (backend/src/prototype/web/styles/tokens-and-base.ts), converted from OKLCH to sRGB.
enum Theme {
    static let paper = Color(hex: 0x161325)
    static let paper2 = Color(hex: 0x231f35)
    static let paper3 = Color(hex: 0x2f2b44)
    static let raised = Color(hex: 0x393252)
    static let edge = Color(hex: 0x78709e)
    static let rule = Color(hex: 0x403b56)
    static let rule2 = Color(hex: 0x7a7691)
    static let muted = Color(hex: 0xb7b5c7)
    static let ink2 = Color(hex: 0xe4e3eb)
    static let ink = Color(hex: 0xf8f8fc)
    static let accent = Color(hex: 0xd40f0c)
    static let accentText = Color(hex: 0xfa6a59)
    static let positive = Color(hex: 0x6ec69d)
    static let warning = Color(hex: 0xe5bf68)
    /// The violet glow at the top of every web page.
    static let glow = Color(hex: 0x4e2c7c)

    // The same single-weight face as the web. Use body scaling for controls
    // and small labels. System symbols and longer consent copy stay native.
    private static let gameFace = "BlackHanSans-Regular"

    static func display(_ size: CGFloat) -> Font {
        .custom(gameFace, size: size, relativeTo: .title)
    }

    static func gameText(_ size: CGFloat) -> Font {
        .custom(gameFace, size: size, relativeTo: size < 14 ? .caption : .body)
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xff) / 255,
            green: Double((hex >> 8) & 0xff) / 255,
            blue: Double(hex & 0xff) / 255,
            opacity: 1
        )
    }
}

extension GameID {
    /// --color-game-*: titles, accents and the game's line colour.
    var accent: Color {
        switch self {
        case .acting: Color(hex: 0xffac6e)
        case .balance: Color(hex: 0xd1b0ff)
        case .cook: Color(hex: 0x9fd780)
        case .naming: Color(hex: 0x64d1ff)
        case .picture: Color(hex: 0xffa0d0)
        case .who: Color(hex: 0xefd374)
        case .find: Color(hex: 0x8fb3ff)
        case .objectHunt: Color(hex: 0x41dfcf)
        }
    }

    /// oklch(30% .06 hue): the dark tile behind a game.
    var tileFill: Color {
        switch self {
        case .acting: Color(hex: 0x44250c)
        case .balance: Color(hex: 0x332647)
        case .cook: Color(hex: 0x203414)
        case .naming: Color(hex: 0x043247)
        case .picture: Color(hex: 0x442032)
        case .who: Color(hex: 0x41340b)
        case .find: Color(hex: 0x192c56)
        case .objectHunt: Color(hex: 0x003732)
        }
    }

    /// oklch(92% .08 hue): a game title on its tile.
    var tileTitle: Color {
        switch self {
        case .acting: Color(hex: 0xffd7b2)
        case .balance: Color(hex: 0xecd9ff)
        case .cook: Color(hex: 0xcef1bc)
        case .naming: Color(hex: 0xb0eeff)
        case .picture: Color(hex: 0xffcfec)
        case .who: Color(hex: 0xfff3bd)
        case .find: Color(hex: 0xcee0ff)
        case .objectHunt: Color(hex: 0xa6f7eb)
        }
    }

    /// Short name used on the rules chips.
    var chipLabel: String {
        switch self {
        case .acting: "연기대결"
        case .balance: "밸런스"
        case .cook: "요리사"
        case .naming: "이름 짓기"
        case .picture: "그림 제목"
        case .who: "누가 씀?"
        case .find: "AI 찾기"
        case .objectHunt: "찍어와"
        }
    }

    var summary: String {
        switch self {
        case .acting: "주어진 상황을 표정과 포즈로 연기하기"
        case .balance: "극단적인 선택을 한 문장으로 우기기"
        case .cook: "재료 하나 넣고 살아남기"
        case .naming: "성에 붙여 읽으면 웃긴 이름 만들기"
        case .picture: "같은 그림에 엉뚱한 제목 붙이기"
        case .who: "익명 답변을 보고 쓴 친구 맞히기"
        case .find: "친구들 제목 속에서 AI 찾기"
        case .objectHunt: "조건에 맞는 물건을 찾아 찍기"
        }
    }

    /// Same steps as the web rules sheet (page-data.ts).
    var ruleSteps: [String] {
        switch self {
        case .acting: [
            "주어진 상황을 보고 5초 동안 준비해요.",
            "소품 없이 표정과 포즈로 연기하고 20초 안에 찍어요. 카메라를 켜두면 시간이 끝날 때 자동으로 찍혀요.",
            "AI가 연기를 채점하고 낮은 점수부터 공개해요. 사진은 결과 화면에서 30초 동안만 볼 수 있어요.",
        ]
        case .balance: [
            "A와 B 중 하나를 20초 안에 골라요.",
            "내 선택이 더 나은 이유를 60초 안에 적어요. 한 문장, 최대 50자예요.",
            "AI가 답변을 채점해 개인 순위를 정해요. 동점은 공동 순위예요.",
        ]
        case .cook: [
            "오늘의 음식을 확인해요. 금지 재료는 쓸 수 없어요.",
            "20초 안에 어울리는 재료 하나를 적어요.",
            "AI가 통과·탈락을 판정해요.",
        ]
        case .naming: [
            "이번 판에 쓸 성을 확인해요.",
            "성까지 붙인 웃긴 이름을 30초 안에 적어요. 최대 12자예요.",
            "AI가 이름을 채점하고 낮은 점수부터 공개해요.",
        ]
        case .picture: [
            "모두 같은 그림을 봐요.",
            "그림에 엉뚱한 제목을 40초 안에 붙여요. 최대 40자예요.",
            "AI가 제목을 채점하고 낮은 점수부터 공개해요.",
        ]
        case .objectHunt: [
            "찾을 물건의 조건을 확인해요.",
            "45초 안에 조건에 맞는 물건을 찾아 찍어요.",
            "같은 종류를 찍으면 겹친 사람 모두 탈락이에요. 머그컵과 텀블러도 둘 다 컵이라 겹쳐요.",
        ]
        case .who: [
            "3명부터 시작해요. 같은 상황에 어울리는 한마디를 40초 안에 써요.",
            "답이 하나씩 나오면 12초 안에 쓴 사람을 맞혀요. 내 답은 구경만 해요.",
            "맞힐 때마다 1점! 투표가 끝나면 득표수와 작성자, AI 한마디가 공개돼요.",
        ]
        case .find: [
            "2명부터 시작해요. 같은 그림을 보고 40초 안에 제목을 써요.",
            "AI 제목 하나가 섞여요. 내 제목을 제외하고 20초 안에 AI를 찾아요.",
            "AI를 맞히면 1점, 내 제목에 한 명이라도 속으면 1점 더 받아요.",
        ]
        }
    }

    /// Lobby and landing order on the web.
    static let menuOrder: [GameID] = [.acting, .balance, .cook, .naming, .picture, .objectHunt, .who, .find]
}

/// Page background: paper with the violet glow at the top, as on the web.
struct PageBackground: View {
    var body: some View {
        ZStack(alignment: .top) {
            Theme.paper
            RadialGradient(
                colors: [Theme.glow.opacity(0.55), .clear],
                center: UnitPoint(x: 0.5, y: -0.12),
                startRadius: 0,
                endRadius: 420
            )
            .frame(height: 520)
        }
        .ignoresSafeArea()
    }
}

/// The red call-to-action button (web .button / #create).
struct PrimaryButtonStyle: ButtonStyle {
    var height: CGFloat = 58
    var fontSize: CGFloat = 16
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.gameText(fontSize))
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(
                configuration.isPressed ? Color(hex: 0xbe0000) : Theme.accent,
                in: RoundedRectangle(cornerRadius: 18, style: .continuous)
            )
            .opacity(isEnabled ? 1 : 0.55)
    }
}

/// The quiet raised button (web .button.ghost).
struct GhostButtonStyle: ButtonStyle {
    var height: CGFloat = 44
    var radius: CGFloat = 14
    var expands = false
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.gameText(14))
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 16)
            .frame(maxWidth: expands ? .infinity : nil, minHeight: height)
            .background(
                configuration.isPressed ? Theme.paper3 : Theme.raised,
                in: RoundedRectangle(cornerRadius: radius, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .strokeBorder(Theme.edge, lineWidth: 1.5)
            )
            .opacity(isEnabled ? 1 : 0.55)
    }
}

/// Text link with the web's muted underline (entry "초대 코드로 입장", lobby "새 방 만들기").
struct UnderlineLinkStyle: ButtonStyle {
    var size: CGFloat = 16

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.gameText(size))
            .foregroundStyle(Theme.ink)
            .underline(true, color: Theme.muted)
            .frame(minHeight: 44)
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// Rules sheet shared by the landing chips and the lobby rules row.
struct GameRulesSheet: View {
    let game: GameID
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(alignment: .firstTextBaseline) {
                Text(game.title)
                    .font(Theme.display(26))
                    .foregroundStyle(game.tileTitle)
                Spacer()
                Button("닫기") { dismiss() }
                    .buttonStyle(GhostButtonStyle(height: 36, radius: 12))
            }
            ForEach(Array(game.ruleSteps.enumerated()), id: \.offset) { index, step in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text("\(index + 1)")
                        .font(Theme.display(18))
                        .foregroundStyle(game.accent)
                        .frame(width: 18, alignment: .leading)
                    Text(step)
                        .font(Theme.gameText(16))
                        .foregroundStyle(Theme.ink2)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.paper2.ignoresSafeArea())
        .presentationDetents([.medium])
        .presentationDragIndicator(.visible)
        .preferredColorScheme(.dark)
    }
}
