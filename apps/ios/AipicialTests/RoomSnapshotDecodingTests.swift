import XCTest
@testable import Aipicial

final class RoomSnapshotDecodingTests: XCTestCase {
    func testDecodesLobbySnapshotContract() throws {
        let json = #"""
        {
          "prototype": true,
          "judgeMode": "DETERMINISTIC_MOCK",
          "roomCode": "AB12",
          "serverSeq": 4,
          "serverNowMs": 1786286000000,
          "meParticipantId": "p1",
          "state": "LOBBY",
          "gameId": null,
          "roundNumber": 0,
          "roundId": null,
          "prompt": null,
          "optionA": null,
          "optionB": null,
          "myChoice": null,
          "myPhotoConsentAccepted": false,
          "photoRevealDeadlineMs": null,
          "requiredSubmissionCount": 1,
          "roundOutcome": null,
          "deadlineMs": null,
          "minimumPlayers": 1,
          "minimumValidAnswers": 1,
          "participants": [{
            "participantId": "p1",
            "displayName": "테스터",
            "seatOrdinal": 1,
            "isHost": true,
            "left": false,
            "connected": true,
            "totalStars": 0,
            "submitted": false,
            "ready": false
          }],
          "standings": [],
          "results": [],
        }
        """#.data(using: .utf8)!

        let snapshot = try JSONDecoder().decode(RoomSnapshot.self, from: json)
        XCTAssertEqual(snapshot.roomCode, "AB12")
        XCTAssertEqual(snapshot.state, .lobby)
        XCTAssertTrue(snapshot.me?.isHost == true)
        XCTAssertNil(snapshot.balanceAverageScoreA)
        XCTAssertNil(snapshot.balanceAverageScoreB)
        XCTAssertNil(snapshot.balanceIsPractice)
        XCTAssertNil(snapshot.balanceJudgeStage)
        XCTAssertNil(snapshot.pictureUrl)
        XCTAssertNil(snapshot.hiddenParticipantIds)
    }

    func testDecodesHiddenAnswersAndBlockedPlayers() throws {
        let json = #"""
        {
          "prototype": true,
          "judgeMode": "DETERMINISTIC_MOCK",
          "roomCode": "1234",
          "serverSeq": 9,
          "serverNowMs": 1786286000000,
          "meParticipantId": "p1",
          "state": "RESULTS",
          "gameId": "COOK",
          "roundNumber": 1,
          "roundId": "r1",
          "myPhotoConsentAccepted": true,
          "requiredSubmissionCount": 2,
          "minimumPlayers": 1,
          "minimumValidAnswers": 1,
          "participants": [],
          "standings": [],
          "hiddenParticipantIds": ["p3"],
          "results": [{
            "gameId": "COOK",
            "participantId": "p2",
            "displayName": "손님",
            "ingredient": "",
            "submitted": true,
            "passed": false,
            "stars": 0,
            "reason": "",
            "hidden": true
          }]
        }
        """#.data(using: .utf8)!

        let snapshot = try JSONDecoder().decode(RoomSnapshot.self, from: json)
        XCTAssertEqual(snapshot.hiddenParticipantIds, ["p3"])
        XCTAssertEqual(snapshot.results.first?.hidden, true)
    }
}
