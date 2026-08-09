import XCTest
@testable import Aipicial

final class RhythmRulesTests: XCTestCase {
    func testNativePatternsMatchServerPrototype() {
        XCTAssertEqual(RhythmRules.pattern(level: 1), [nil, nil, nil, .strawberry])
        XCTAssertEqual(
            RhythmRules.pattern(level: 4),
            [.strawberry, .carrot, .watermelon, .koreanMelon]
        )
        XCTAssertEqual(RhythmRules.pattern(level: 8).count, 8)
    }

    func testEveryFruitHasImmediatePresentationMetadata() {
        XCTAssertEqual(RhythmFruit.allCases.map(\.label), ["딸기", "당근", "수박", "참외", "메론"])
        XCTAssertEqual(Set(RhythmFruit.allCases.map(\.emoji)).count, 5)
    }
}
