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
        createRoom(app, shootForm: true)
        shot("02-lobby")
        app.swipeUp()
        shot("03-lobby-games")
        leaveRoom(app)
    }

    @MainActor
    func test02Balance() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "BAL")

        XCTAssertTrue(text(app, "더 나은 쪽은?").waitForExistence(timeout: 15))
        shot("bal-1-choose")
        let choiceA = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "A")).firstMatch
        XCTAssertTrue(choiceA.waitForExistence(timeout: 5))
        choiceA.tap()

        let answer = app.textFields.firstMatch
        XCTAssertTrue(answer.waitForExistence(timeout: 15))
        shot("bal-2-answer")
        answer.tap()
        typeAndSubmit(app, field: answer, text: "A is clearly the better deal", button: "답변 제출")
        shot("bal-3-locked")

        waitForResults(app, prefix: "bal")
        leaveRoom(app)
    }

    @MainActor
    func test03Cook() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "COOK")

        let ingredient = app.textFields.firstMatch
        XCTAssertTrue(ingredient.waitForExistence(timeout: 15))
        shot("cook-1-answer")
        ingredient.tap()
        typeAndSubmit(app, field: ingredient, text: "salt", button: "재료 제출")

        waitForResults(app, prefix: "cook")
        leaveRoom(app)
    }

    @MainActor
    func test04Naming() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "NAM")
        submitTextAnswer(app, prefix: "nam", answer: "Tester", button: "이름 제출")
        waitForResults(app, prefix: "nam")
        leaveRoom(app)
    }

    @MainActor
    func test05Picture() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "PIC")
        submitTextAnswer(app, prefix: "pic", answer: "Monday meeting", button: "제목 제출")
        waitForResults(app, prefix: "pic")
        leaveRoom(app)
    }

    /// The simulator has no camera, so photo games stop at the camera screen and
    /// end with no photo when the timer runs out.
    @MainActor
    func test06Acting() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "ACT")
        photoGameScreens(app, prefix: "act")
        waitForResults(app, prefix: "act", timeout: 90)
        leaveRoom(app)
    }

    @MainActor
    func test07ObjectHunt() throws {
        let app = launch()
        createRoom(app)
        startGame(app, "OBJ")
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
        app.launchEnvironment["AIPICIAL_RESET_SESSION"] = "1"
        app.launch()
        let entry = app.buttons["chooseCreate"]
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
    private func createRoom(_ app: XCUIApplication, shootForm: Bool = false) {
        tapButton(app, "chooseCreate")
        let name = app.textFields["name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10), "Nickname field did not appear")
        let current = (name.value as? String) ?? ""
        if current.isEmpty || current == name.placeholderValue {
            name.tap()
            name.typeText("Tester")
        }
        let consent = app.buttons["baseConsent"]
        XCTAssertTrue(consent.waitForExistence(timeout: 5))
        if (consent.value as? String) != "1" { consent.tap() }
        XCTAssertEqual(consent.value as? String, "1")
        if shootForm { shot("01b-entry-form") }
        tapButton(app, "create")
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
    private func startGame(_ app: XCUIApplication, _ game: String) {
        let button = app.buttons["game-\(game)"]
        XCTAssertTrue(button.waitForExistence(timeout: 10), "No start tile for \(game)")
        scrollIntoView(app, button)
        button.tap()
        XCTAssertTrue(text(app, "라운드").waitForExistence(timeout: 15), "\(game) did not start")
    }

    @MainActor
    private func submitTextAnswer(_ app: XCUIApplication, prefix: String, answer: String, button: String) {
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        shot("\(prefix)-1-answer")
        field.tap()
        typeAndSubmit(app, field: field, text: answer, button: button)
    }

    /// Types an answer and locks it with the button; falls back to the keyboard's
    /// return key, which also submits, when the keyboard hides the button.
    @MainActor
    private func typeAndSubmit(_ app: XCUIApplication, field: XCUIElement, text: String, button label: String) {
        field.typeText(text)
        let button = app.buttons[label]
        if button.waitForExistence(timeout: 3), button.isHittable {
            button.tap()
        } else {
            field.typeText("\n")
        }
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
        _ = app.buttons["chooseCreate"].waitForExistence(timeout: 15)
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
