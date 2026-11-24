import XCTest

/// Plays one solo round of every game against a local mock server and attaches a
/// screenshot of each screen. Run by the `ios-screenshots` Codemagic workflow, which
/// starts `npm run dev:browser` first. Each test opens its own room and leaves it.
final class ScreenshotTourTests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func test01EntryAndLobby() throws {
        let app = launch()
        shot("01-entry")
        createRoom(app)
        shot("02-lobby")
        app.swipeUp()
        shot("03-lobby-games")
        leaveRoom(app)
    }

    @MainActor
    func test02Balance() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "지옥의 밸런스게임")

        XCTAssertTrue(text(app, "둘 중 더 나은 쪽을 골라라").waitForExistence(timeout: 15))
        shot("bal-1-choose")
        let choiceA = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "A")).firstMatch
        XCTAssertTrue(choiceA.waitForExistence(timeout: 5))
        choiceA.tap()

        let answer = app.textFields.firstMatch
        XCTAssertTrue(answer.waitForExistence(timeout: 15))
        shot("bal-2-answer")
        answer.tap()
        answer.typeText("A is clearly the better deal\n")
        tapButton(app, "답변 잠그기")
        shot("bal-3-locked")

        waitForResults(app, prefix: "bal")
        leaveRoom(app)
    }

    @MainActor
    func test03Cook() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "오늘은 내가 요리사")

        let ingredient = app.textFields.firstMatch
        XCTAssertTrue(ingredient.waitForExistence(timeout: 15))
        shot("cook-1-answer")
        ingredient.tap()
        ingredient.typeText("salt\n")
        tapButton(app, "이 재료로 잠그기")

        waitForResults(app, prefix: "cook")
        leaveRoom(app)
    }

    @MainActor
    func test04Naming() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "이름 짓기")
        submitTextAnswer(app, prefix: "nam", answer: "Tester")
        waitForResults(app, prefix: "nam")
        leaveRoom(app)
    }

    @MainActor
    func test05Picture() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "그림 제목 짓기")
        submitTextAnswer(app, prefix: "pic", answer: "Monday meeting")
        waitForResults(app, prefix: "pic")
        leaveRoom(app)
    }

    /// The simulator has no camera, so photo games stop at the camera screen and
    /// end with no photo when the timer runs out.
    @MainActor
    func test06Acting() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "AI 연기대결")
        photoGameScreens(app, prefix: "act")
        waitForResults(app, prefix: "act", timeout: 90)
        leaveRoom(app)
    }

    @MainActor
    func test07ObjectHunt() throws {
        let app = launch()
        createRoom(app)
        startGame(app, title: "그거 찍어와")
        photoGameScreens(app, prefix: "obj")
        waitForResults(app, prefix: "obj", timeout: 120)
        leaveRoom(app)
    }

    // MARK: - Steps

    @MainActor
    private func launch() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["AIPICIAL_API_BASE_URL"] =
            ProcessInfo.processInfo.environment["AIPICIAL_API_BASE_URL"] ?? "http://localhost:8787"
        app.launchEnvironment["AIPICIAL_DISABLE_RESULT_AUDIO"] = "1"
        app.launch()
        let entry = app.buttons["내 방 만들기"]
        let leave = app.buttons["나가기"]
        let deadline = Date().addingTimeInterval(20)
        while Date() < deadline, !entry.exists, !leave.exists {
            dismissAlerts(app)
            Thread.sleep(forTimeInterval: 0.5)
        }
        // A previous test may have stopped inside a room; start every test from the entry screen.
        if leave.exists { leaveRoom(app) }
        XCTAssertTrue(entry.waitForExistence(timeout: 10), "Entry screen did not appear")
        return app
    }

    @MainActor
    private func createRoom(_ app: XCUIApplication) {
        let name = app.textFields.firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        let current = (name.value as? String) ?? ""
        if current.isEmpty || current == name.placeholderValue {
            name.tap()
            name.typeText("Tester\n")
        }
        switchOn(app.switches["나는 만 19세 이상입니다."])
        switchOn(app.switches["게임 입력의 Gemini 전송에 동의합니다."])
        tapButton(app, "내 방 만들기")
        if !text(app, "명이 모였어요").waitForExistence(timeout: 20) {
            let alert = app.alerts.firstMatch
            let message = alert.exists
                ? alert.staticTexts.allElementsBoundByIndex.map { $0.label }.joined(separator: " / ")
                : "no alert"
            shot("FAIL-create-room")
            XCTFail("Lobby did not appear: \(message)")
        }
    }

    @MainActor
    private func startGame(_ app: XCUIApplication, title: String) {
        let button = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", title)).firstMatch
        XCTAssertTrue(button.waitForExistence(timeout: 10), "No start button for \(title)")
        scrollIntoView(app, button)
        button.tap()
        XCTAssertTrue(text(app, "ROUND").waitForExistence(timeout: 15), "\(title) did not start")
    }

    @MainActor
    private func submitTextAnswer(_ app: XCUIApplication, prefix: String, answer: String) {
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        shot("\(prefix)-1-answer")
        field.tap()
        field.typeText(answer + "\n")
        tapButton(app, "이걸로 잠그기")
    }

    @MainActor
    private func photoGameScreens(_ app: XCUIApplication, prefix: String) {
        Thread.sleep(forTimeInterval: 1)
        shot("\(prefix)-1-prepare")
        let consent = app.buttons["동의하고 사진 찍기"]
        if consent.waitForExistence(timeout: 20) {
            shot("\(prefix)-2-consent")
            scrollIntoView(app, consent)
            consent.tap()
            Thread.sleep(forTimeInterval: 2)
            dismissAlerts(app)
        }
        shot("\(prefix)-3-camera")
    }

    /// Results reveal one row at a time, so take one shot early and one when the
    /// host buttons show up.
    @MainActor
    private func waitForResults(_ app: XCUIApplication, prefix: String, timeout: TimeInterval = 60) {
        Thread.sleep(forTimeInterval: 1.5)
        shot("\(prefix)-4-judging")
        let next = app.buttons["다른 게임 고르기"]
        XCTAssertTrue(next.waitForExistence(timeout: timeout), "Results did not finish")
        Thread.sleep(forTimeInterval: 1)
        shot("\(prefix)-5-results")
        app.swipeUp()
        shot("\(prefix)-6-results-bottom")
    }

    @MainActor
    private func leaveRoom(_ app: XCUIApplication) {
        dismissAlerts(app)
        let leave = app.buttons["나가기"]
        guard leave.waitForExistence(timeout: 5) else { return }
        leave.tap()
        let confirm = app.buttons["방에서 나가기"]
        if confirm.waitForExistence(timeout: 5) { confirm.tap() }
        _ = app.buttons["내 방 만들기"].waitForExistence(timeout: 15)
    }

    // MARK: - Helpers

    @MainActor
    private func shot(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    @MainActor
    private func text(_ app: XCUIApplication, _ fragment: String) -> XCUIElement {
        app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", fragment)).firstMatch
    }

    @MainActor
    private func tapButton(_ app: XCUIApplication, _ label: String) {
        let button = app.buttons[label]
        XCTAssertTrue(button.waitForExistence(timeout: 10), "No button \(label)")
        scrollIntoView(app, button)
        button.tap()
    }

    @MainActor
    private func scrollIntoView(_ app: XCUIApplication, _ element: XCUIElement) {
        var swipes = 0
        while !element.isHittable, swipes < 6 {
            app.swipeUp()
            swipes += 1
        }
    }

    /// SwiftUI toggles expose an inner switch; tapping the row label does not always flip it.
    @MainActor
    private func switchOn(_ toggle: XCUIElement) {
        XCTAssertTrue(toggle.waitForExistence(timeout: 5))
        if (toggle.value as? String) == "1" { return }
        let inner = toggle.switches.firstMatch
        (inner.exists ? inner : toggle).tap()
        if (toggle.value as? String) != "1" {
            toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap()
        }
        XCTAssertEqual(toggle.value as? String, "1")
    }

    /// Closes the app's error alert and system permission prompts, keeping a shot of each.
    @MainActor
    private func dismissAlerts(_ app: XCUIApplication) {
        let appAlert = app.alerts.firstMatch
        if appAlert.exists {
            shot("alert-\(appAlert.label)")
            appAlert.buttons.firstMatch.tap()
        }
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let systemAlert = springboard.alerts.firstMatch
        if systemAlert.exists {
            for label in ["Allow", "OK", "허용", "확인"] where systemAlert.buttons[label].exists {
                systemAlert.buttons[label].tap()
                break
            }
        }
    }
}
