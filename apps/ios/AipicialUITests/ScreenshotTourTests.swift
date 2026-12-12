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

    /// A second player joins through the API: the menu on their seat and result card,
    /// a hidden answer, a report, and removing them from the room.
    @MainActor
    func test08ReportBlockRemove() throws {
        let app = launch()
        createRoom(app)
        let code = roomCode(app)
        let botInstall = UUID().uuidString
        let joined = post("/dev/api/rooms/\(code)/join", body: botIdentity(botInstall))
        XCTAssertEqual(joined.status, 200, "Bot could not join: \(joined.json)")
        let botToken = joined.json["token"] as? String ?? ""

        let seat = app.buttons["Bot 메뉴"]
        XCTAssertTrue(seat.waitForExistence(timeout: 15), "Bot seat did not appear")
        seat.tap()
        XCTAssertTrue(app.buttons["닉네임 신고하기"].waitForExistence(timeout: 5))
        shot("safety-1-seat-menu")
        tapButton(app, "취소")

        // The bot's ingredient has a severe word, so everyone sees it hidden.
        startGame(app, "COOK")
        let answered = post("/dev/api/rooms/\(code)/answer", body: ["answer": "씨발"], token: botToken)
        XCTAssertEqual(answered.status, 200, "Bot could not answer: \(answered.json)")
        let ingredient = app.textFields.firstMatch
        XCTAssertTrue(ingredient.waitForExistence(timeout: 15))
        ingredient.tap()
        typeAndSubmit(app, field: ingredient, text: "salt", button: "재료 제출")
        let next = app.buttons["다른 게임 고르기"]
        XCTAssertTrue(next.waitForExistence(timeout: 60), "Results did not finish")
        Thread.sleep(forTimeInterval: 1)
        XCTAssertTrue(text(app, "가려진 답이에요").waitForExistence(timeout: 5))
        shot("safety-2-hidden-answer")

        let more = app.buttons["Bot의 답 더보기"]
        XCTAssertTrue(more.waitForExistence(timeout: 5))
        scrollIntoView(app, more)
        more.tap()
        XCTAssertTrue(app.buttons["신고하기"].waitForExistence(timeout: 5))
        shot("safety-3-result-menu")
        tapButton(app, "신고하기")
        XCTAssertTrue(text(app, "어떤 문제인가요?").waitForExistence(timeout: 5))
        shot("safety-4-report-sheet")
        tapButton(app, "신고 보내기")
        XCTAssertTrue(text(app, "신고했어요").waitForExistence(timeout: 10))
        shot("safety-5-reported")
        XCTAssertTrue(text(app, "신고해서 가린 답이에요").waitForExistence(timeout: 5))

        // The host removes the bot, which then cannot come back.
        next.tap()
        XCTAssertTrue(seat.waitForExistence(timeout: 15))
        seat.tap()
        tapButton(app, "방에서 내보내기")
        let confirm = app.alerts.buttons["내보내기"]
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        shot("safety-6-remove-confirm")
        confirm.tap()
        XCTAssertTrue(seat.waitForNonExistence(timeout: 10), "Bot is still in the room")
        shot("safety-7-removed")
        let rejoined = post("/dev/api/rooms/\(code)/join", body: botIdentity(botInstall))
        XCTAssertEqual(rejoined.status, 400)
        XCTAssertEqual(rejoined.json["error"] as? String, "ROOM_UNAVAILABLE")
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
        let open = app.buttons.matching(NSPredicate(format: "label IN %@", ["동의하고 카메라 열기", "카메라 열기"])).firstMatch
        if open.waitForExistence(timeout: 20) {
            shot("\(prefix)-2-capture")
            scrollIntoView(app, open)
            open.tap()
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
    private func roomCode(_ app: XCUIApplication) -> String {
        let element = app.descendants(matching: .any)["roomCode"]
        XCTAssertTrue(element.waitForExistence(timeout: 10), "Room code not shown")
        return String(element.label.filter { $0.isNumber })
    }

    private func botIdentity(_ installId: String) -> [String: Any] {
        ["displayName": "Bot", "installId": installId, "ageConfirmed": true, "aiConsentAccepted": true]
    }

    private final class Reply: @unchecked Sendable {
        var status = 0
        var json: [String: Any] = [:]
    }

    /// A plain JSON POST to the local server, for the second player the test plays.
    @MainActor
    private func post(_ path: String, body: [String: Any], token: String? = nil) -> (status: Int, json: [String: Any]) {
        let base = ProcessInfo.processInfo.environment["AIPICIAL_API_BASE_URL"] ?? "http://localhost:8787"
        var request = URLRequest(url: URL(string: base + path)!)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        let reply = Reply()
        let done = expectation(description: path)
        URLSession.shared.dataTask(with: request) { data, response, _ in
            reply.status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if let data, let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                reply.json = json
            }
            done.fulfill()
        }.resume()
        wait(for: [done], timeout: 15)
        return (reply.status, reply.json)
    }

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
