import Foundation

enum RhythmRules {
    static let countInBeats = 4

    static let patterns: [[RhythmFruit?]] = [
        [nil, nil, nil, .strawberry],
        [nil, nil, .strawberry, .carrot],
        [nil, .strawberry, .carrot, .watermelon],
        [.strawberry, .carrot, .watermelon, .koreanMelon],
        [.strawberry, .carrot, .watermelon, .koreanMelon, nil, nil, nil, .melon],
        [.strawberry, .carrot, .watermelon, .koreanMelon, nil, nil, .melon, .strawberry],
        [.strawberry, .carrot, .watermelon, .koreanMelon, nil, .melon, .strawberry, .carrot],
        [.strawberry, .carrot, .watermelon, .koreanMelon, .melon, .strawberry, .carrot, .watermelon],
    ]

    static func pattern(level: Int) -> [RhythmFruit?] {
        guard patterns.indices.contains(level - 1) else { return [] }
        return patterns[level - 1]
    }
}
extension RhythmFruit {
    var label: String {
        switch self {
        case .strawberry: "딸기"
        case .carrot: "당근"
        case .watermelon: "수박"
        case .koreanMelon: "참외"
        case .melon: "메론"
        }
    }

    var emoji: String {
        switch self {
        case .strawberry: "🍓"
        case .carrot: "🥕"
        case .watermelon: "🍉"
        case .koreanMelon: "🍋"
        case .melon: "🍈"
        }
    }
}
