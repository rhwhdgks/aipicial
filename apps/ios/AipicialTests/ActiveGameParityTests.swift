import Foundation
import XCTest
@testable import Aipicial

final class ActiveGameParityTests: XCTestCase {
    func testNativeActiveGamesMatchBrowserPlaytest() {
        XCTAssertEqual(GameID.activeCases, [.acting, .objectHunt, .balance, .cook, .naming, .picture, .who, .find])
        XCTAssertEqual(GameID.menuOrder, [.acting, .balance, .cook, .naming, .picture, .objectHunt, .who, .find])
    }

    func testGuessGameTimingsAndPrompts() {
        XCTAssertEqual(GameID.who.minimumPlayers, 3)
        XCTAssertEqual(GameID.find.minimumPlayers, 2)
        XCTAssertTrue(GameID.find.usesPicturePrompt)
        XCTAssertFalse(GameID.who.usesPicturePrompt)
        for game in [GameID.who, .find] {
            XCTAssertTrue(game.isGuess)
            XCTAssertFalse(game.isPhoto)
            XCTAssertEqual(NamingGameView.answerLimit(for: game), 40)
            XCTAssertEqual(RoundTiming.totalMs(game: game, state: .answering), 40_000)
        }
        XCTAssertEqual(RoundTiming.totalMs(game: .who, state: .voting), 45_000)
        XCTAssertEqual(RoundTiming.totalMs(game: .who, state: .playing), 5_000)
        XCTAssertEqual(RoundTiming.totalMs(game: .find, state: .voting), 20_000)
    }

    func testWhoRevealDecodesCountWithoutIndividualPicks() throws {
        let json = #"""
        {"turn":1,"turnCount":2,"answers":[],"canVote":false,"isAuthor":false,"options":[],
         "results":[{"participantId":"p1","displayName":"종한","answer":"진짜?","feedback":"","votes":1,
                     "correct":false,"stars":0,"submitted":true}]}
        """#
        let round = try JSONDecoder().decode(GuessRound.self, from: Data(json.utf8))
        XCTAssertEqual(round.results.first?.stars, 0)
        XCTAssertEqual(round.results.first?.submitted, true)
        XCTAssertNil(round.results.first?.missedAuthors)
    }

    func testWhoFinalRanksSubmittedPlayersAndListsMissedAuthors() throws {
        let json = #"""
        {"turn":1,"turnCount":1,"answers":[],"canVote":false,"isAuthor":false,"options":[],
         "results":[
          {"participantId":"p0","displayName":"서연","answer":"왜?","feedback":"","votes":1,"correct":false,"stars":3,"submitted":true,"missedAuthors":[]},
          {"participantId":"p1","displayName":"민수","answer":"응","feedback":"","votes":1,"correct":false,"stars":1,"submitted":true,"missedAuthors":["종한","서연"]},
          {"participantId":"p2","displayName":"종한","answer":"진짜?","feedback":"","votes":1,"correct":false,"stars":1,"submitted":true,"missedAuthors":["민수","서연"]},
          {"participantId":"p3","displayName":"지우","answer":"어","feedback":"","votes":2,"correct":false,"stars":0,"submitted":false}]}
        """#
        let round = try JSONDecoder().decode(GuessRound.self, from: Data(json.utf8))
        XCTAssertEqual(round.results.map { round.rank(of: $0) }, [1, 2, 2, nil])
        XCTAssertEqual(round.results.map { round.sharesRank($0) }, [false, true, true, false])
        XCTAssertEqual(round.results[0].missedAuthors, [])
        XCTAssertEqual(round.results[1].missedAuthors, ["종한", "서연"])
        XCTAssertNil(round.results[3].missedAuthors)
    }

    func testWhoAcceptsOnlyCompleteOneToOneMatches() throws {
        let ballot = #"""
        {"turn":1,"turnCount":1,"canVote":true,"isAuthor":false,"matchCount":0,
         "answers":[{"id":"x","text":"안녕"},{"id":"y","text":"도착"}],
         "options":[{"id":"p2","text":"둘","mine":false},{"id":"p3","text":"셋","mine":false}],
         "results":[]}
        """#
        let game = try decode(gameId: "WHO", state: "VOTING", prompt: nil, deadlineMs: 45_000, guessJSON: ballot)
        let picks = ["x":"p2", "y":"p3"]
        XCTAssertFalse(game.canVote(for: "p2"))
        XCTAssertFalse(game.canSubmitMatches(["x":"p2"]))
        XCTAssertFalse(game.canSubmitMatches(["x":"p2", "y":"p2"]))
        XCTAssertFalse(game.canSubmitMatches(["x":"p1", "y":"p2"]))
        XCTAssertTrue(game.canSubmitMatches(picks))
        let vote = GuessVote(roundId: try XCTUnwrap(game.roundId), turn: 1, matches: picks)
        let body = try JSONSerialization.jsonObject(with: JSONEncoder().encode(vote)) as? [String: Any]
        XCTAssertNil(body?["optionId"])
        XCTAssertEqual(body?["matches"] as? [String: String], picks)
    }

    func testWhoVotesAreBoundToAnAnonymousTurnAndCannotTargetSelf() throws {
        let ballot = #"""
        {"turn":2,"turnCount":3,"answer":"일단 오늘 맞지?","canVote":true,"isAuthor":false,
         "options":[{"id":"p1","text":"나","mine":true},{"id":"p2","text":"친구","mine":false}],
         "results":[]}
        """#
        let snapshot = try decode(gameId: "WHO", state: "VOTING", prompt: "단톡방 첫마디는?", deadlineMs: 12_000, guessJSON: ballot)
        XCTAssertNil(snapshot.guess?.authorId)
        XCTAssertNil(snapshot.guess?.feedback)
        XCTAssertFalse(snapshot.canVote(for: "p1"))
        XCTAssertFalse(snapshot.canVote(for: "unknown"))
        XCTAssertTrue(snapshot.canVote(for: "p2"))
        let vote = GuessVote(roundId: try XCTUnwrap(snapshot.roundId), turn: try XCTUnwrap(snapshot.guess?.turn), optionId: "p2")
        let body = try JSONSerialization.jsonObject(with: JSONEncoder().encode(vote)) as? [String: Any]
        XCTAssertEqual(body?["roundId"] as? String, "round-1")
        XCTAssertEqual(body?["turn"] as? Int, 2)
        XCTAssertEqual(body?["optionId"] as? String, "p2")

        let mine = ballot.replacingOccurrences(of: #""isAuthor":false"#, with: #""isAuthor":true"#)
        let author = try decode(gameId: "WHO", state: "VOTING", prompt: nil, deadlineMs: 12_000, guessJSON: mine)
        XCTAssertFalse(author.canVote(for: "p2"))
    }

    func testWhoRevealShowsAuthorVotesAndFeedbackWithoutFurtherVoting() throws {
        let revealed = #"""
        {"turn":2,"turnCount":3,"answer":"일단 오늘 맞지?","canVote":false,"isAuthor":false,
         "authorId":"p2","myVote":"p2","feedback":"지각을 일정 오류로 항소했습니다.",
         "options":[{"id":"p2","text":"친구","mine":false,"votes":2}],"results":[]}
        """#
        let snapshot = try decode(gameId: "WHO", state: "PLAYING", prompt: nil, deadlineMs: 5_000, guessJSON: revealed)
        XCTAssertEqual(snapshot.guess?.authorId, "p2")
        XCTAssertEqual(snapshot.guess?.options.first?.votes, 2)
        XCTAssertNotNil(snapshot.guess?.feedback)
        XCTAssertFalse(snapshot.canVote(for: "p2"))
    }

    func testFindBallotAndResultsDoNotInventAnAIPlayer() throws {
        let voted = #"""
        {"turn":1,"turnCount":1,"canVote":false,"isAuthor":false,"myVote":"t2",
         "options":[{"id":"t1","text":"제목","mine":true},{"id":"t2","text":"정답","mine":false}],"results":[]}
        """#
        let snapshot = try decode(gameId: "FIND", state: "VOTING", prompt: nil, deadlineMs: 20_000, pictureUrl: "/PIC53.webp", guessJSON: voted)
        XCTAssertEqual(snapshot.pictureUrl, "/PIC53.webp")
        XCTAssertEqual(snapshot.guess?.myVote, "t2")
        XCTAssertFalse(snapshot.canVote(for: "t2"))
        let scores = #"""
        {"turn":1,"turnCount":1,"canVote":false,"isAuthor":false,"options":[],"results":[
         {"participantId":null,"displayName":"Gemini","answer":"정답","feedback":"","votes":1,"correct":false,"stars":0},
         {"participantId":"p1","displayName":"테스터","answer":"제목","feedback":"","votes":2,"correct":true,"stars":3},
         {"participantId":"p2","displayName":"친구","answer":"두 번째","feedback":"","votes":0,"correct":false,"stars":0},
         {"participantId":"p3","displayName":"친구2","answer":"세 번째","feedback":"","votes":0,"correct":false,"stars":0}]}
        """#
        let results = try decode(gameId: "FIND", state: "RESULTS", prompt: nil, deadlineMs: 20_000, roundOutcome: "SCORED", guessJSON: scores)
        XCTAssertTrue(results.results.isEmpty)
        let round = try XCTUnwrap(results.guess)
        let rows = round.results
        XCTAssertEqual(rows.count, 4)
        XCTAssertNil(rows.first?.participantId)
        XCTAssertEqual(rows.first(where: { $0.participantId == "p1" })?.correct, true)
        XCTAssertEqual(rows.first(where: { $0.participantId == "p1" })?.votes, 2)
        XCTAssertEqual(rows.first(where: { $0.participantId == "p1" })?.stars, 3)
        XCTAssertEqual(rows.map { round.rank(of: $0) }, [nil, 1, 2, 2])
    }

    func testDecodesActGroupedRevealAndUnscoredTextFailure() throws {
        let reveal = try decode(gameId: "ACT", state: "RESULTS", prompt: nil, deadlineMs: 0,
                                resultRevealAtMs: 3_000, resultRevealBatchSize: 2, resultRevealNextAtMs: 9_000)
        XCTAssertEqual(reveal.resultRevealBatchSize, 2)
        XCTAssertEqual(reveal.resultRevealNextAtMs, 9_000)
        for game in ["BAL", "COOK", "WHO", "FIND"] {
            let failed = try decode(gameId: game, state: "RESULTS", prompt: nil, deadlineMs: 0, roundOutcome: "VOID_TEXT_AI_FAILURE")
            XCTAssertEqual(failed.roundOutcome, "VOID_TEXT_AI_FAILURE")
            XCTAssertTrue(failed.results.isEmpty)
            XCTAssertNil(failed.guess)
        }
    }

    func testNamingAndPictureHaveIndependentGameTitles() {
        XCTAssertEqual(GameID.naming.title, "이름 짓기")
        XCTAssertEqual(GameID.picture.title, "그림 제목 짓기")
        XCTAssertNotEqual(GameID.naming.rawValue, GameID.picture.rawValue)
    }

    func testObjectHuntIsAnIndependentPhotoGame() throws {
        let game = try JSONDecoder().decode(GameID.self, from: Data("\"OBJ\"".utf8))
        XCTAssertEqual(game, .objectHunt)
        XCTAssertEqual(game.title, "그거 찍어와")
        XCTAssertTrue(game.isPhoto)
        XCTAssertTrue(GameID.acting.isPhoto)
        XCTAssertFalse(GameID.picture.isPhoto)
    }

    func testNamingAndPictureHaveIndependentAnswerLimits() {
        XCTAssertEqual(NamingGameView.answerLimit(for: .naming), 12)
        XCTAssertEqual(NamingGameView.answerLimit(for: .picture), 40)
    }

    func testNamingPromptExtractsOnlyTheShortSuppliedSurname() {
        XCTAssertEqual(NamingPromptView.surname(in: "성은 ‘마’. 성까지 포함한 전체 이름을 써 주세요!"), "마")
        XCTAssertEqual(NamingPromptView.surname(in: "성은 ‘남궁’. 이름을 지어주세요."), "남궁")
        XCTAssertNil(NamingPromptView.surname(in: nil))
        XCTAssertNil(NamingPromptView.surname(in: "성은 마씨"))
        XCTAssertNil(NamingPromptView.surname(in: "성은 ‘마. 닫히지 않은 문구"))
        XCTAssertNil(NamingPromptView.surname(in: "성은 ‘설명 문장’."))
    }

    func testDecodesNamingAndPictureRoundsAndResults() throws {
        for game in [GameID.naming, .picture] {
            let results = """
            [{"gameId":"\(game.rawValue)","participantId":"p1","displayName":"테스터","answer":"월세는 집사에게","competitionRank":1,"stars":5,"feedback":"그림 속 문지기를 집주인으로 뒤집었어요."}]
            """
            let snapshot = try decode(
                gameId: game.rawValue,
                state: "RESULTS",
                prompt: "문 앞을 막고 앉은 고양이",
                deadlineMs: 1_786_286_030_000,
                roundOutcome: "SCORED",
                pictureUrl: game == .picture ? "/images/naming/cat.png" : nil,
                resultsJSON: results
            )
            XCTAssertEqual(snapshot.gameId, game)
            XCTAssertEqual(snapshot.results.first?.gameId, game)
            XCTAssertEqual(snapshot.results.first?.answer, "월세는 집사에게")
            XCTAssertEqual(snapshot.results.first?.stars, 5)
            XCTAssertEqual(snapshot.results.first?.competitionRank, 1)
            XCTAssertEqual(snapshot.pictureUrl, game == .picture ? "/images/naming/cat.png" : nil)
            XCTAssertNil(snapshot.results.first?.total)
        }
    }

    func testDecodesNamingJudgeFailureWithoutScores() throws {
        let snapshot = try decode(
            gameId: "NAM",
            state: "RESULTS",
            prompt: "성은 방씨",
            deadlineMs: 1_786_286_045_000,
            roundOutcome: "VOID_NAMING_AI_FAILURE"
        )
        XCTAssertEqual(snapshot.roundOutcome, "VOID_NAMING_AI_FAILURE")
        XCTAssertTrue(snapshot.results.isEmpty)
    }

    func testNormalizesAndParsesBrowserInviteLinks() throws {
        XCTAssertEqual(RoomInvite.normalize(" ab-12 "), "AB12")
        XCTAssertNil(RoomInvite.normalize(" ab-12 c3 "))
        XCTAssertNil(RoomInvite.normalize("ABC12"))

        let browserURL = try XCTUnwrap(
            URL(string: "https://llmgame.aipicial.workers.dev/?room=ab12")
        )
        XCTAssertEqual(RoomInvite.code(from: browserURL), "AB12")

        let appURL = try XCTUnwrap(URL(string: "aipicial://join?room=ZX90"))
        XCTAssertEqual(RoomInvite.code(from: appURL), "ZX90")

        let generated = try XCTUnwrap(
            RoomInvite.url(
                baseURL: URL(string: "https://llmgame.aipicial.workers.dev/dev")!,
                roomCode: "ab12"
            )
        )
        XCTAssertEqual(generated.absoluteString, "https://llmgame.aipicial.workers.dev/?room=AB12")
    }

    func testNativeShareUsesPublicSiteWhileApiCanUsePlaytestHost() {
        let configuration = AppConfiguration.playtest()
        XCTAssertEqual(configuration.apiBaseURL.host, "llmgame.aipicial.workers.dev")
        XCTAssertEqual(configuration.inviteURL(roomCode: "0123")?.absoluteString, "https://aips.kr/?room=0123")
    }

    func testPhotoCameraRequiresCurrentSeatAndConsentEvenWhenTheAppResumes() throws {
        func current(_ game: String, consent: Bool, eligible: Bool = true, paused: Bool = false) throws -> RoomSnapshot {
            try decode(
                gameId: game, state: "CAPTURING", prompt: nil, deadlineMs: 1_786_286_045_000,
                photoConsent: consent, eligible: eligible, photoGamesPaused: paused
            )
        }
        for game in ["ACT", "OBJ"] {
            let pending = try current(game, consent: false)
            XCTAssertTrue(pending.canChoosePhotoParticipation)
            XCTAssertFalse(pending.canUsePhotoCamera)
            let accepted = try current(game, consent: true)
            XCTAssertTrue(accepted.matchesPhotoRound(pending))
            XCTAssertTrue(accepted.canUsePhotoCamera)
            let paused = try current(game, consent: true, paused: true)
            XCTAssertTrue(paused.canChoosePhotoParticipation)
            XCTAssertFalse(paused.canUsePhotoCamera)
            let spectator = try current(game, consent: true, eligible: false)
            XCTAssertFalse(spectator.canChoosePhotoParticipation)
            XCTAssertFalse(spectator.canUsePhotoCamera)
        }
        let acting = try current("ACT", consent: true)
        let object = try current("OBJ", consent: true)
        XCTAssertFalse(acting.matchesPhotoRound(object))
    }

    func testDecodesActCaptureSnapshot() throws {
        let snapshot = try decode(
            gameId: "ACT",
            state: "CAPTURING",
            prompt: "엘리베이터 문이 닫히기 직전",
            deadlineMs: 1_786_286_045_000,
            photoConsent: true
        )

        XCTAssertEqual(snapshot.gameId, .acting)
        XCTAssertEqual(snapshot.state, .capturing)
        XCTAssertTrue(snapshot.myPhotoConsentAccepted)
        XCTAssertEqual(snapshot.requiredSubmissionCount, 1)
    }

    func testDecodesActPreparationSnapshot() throws {
        let snapshot = try decode(
            gameId: "ACT",
            state: "PREPARING",
            prompt: "복권 1등에 당첨된 순간",
            deadlineMs: 1_786_286_005_000
        )

        XCTAssertEqual(snapshot.gameId, .acting)
        XCTAssertEqual(snapshot.state, .preparing)
        XCTAssertFalse(snapshot.myPhotoConsentAccepted)
    }

    func testDecodesBalanceOpinionSnapshot() throws {
        let snapshot = try decode(
            gameId: "BAL",
            state: "ANSWERING",
            prompt: nil,
            deadlineMs: 1_786_286_030_000,
            optionA: "평생 거짓말 못 하기",
            optionB: "평생 진실 말 못 하기",
            myChoice: "A"
        )

        XCTAssertEqual(snapshot.gameId, .balance)
        XCTAssertEqual(snapshot.state, .answering)
        XCTAssertEqual(snapshot.myChoice, .a)
        XCTAssertNil(snapshot.prompt)
        XCTAssertNil(snapshot.balanceJudgeStage)
    }

    func testDecodesBalanceVerdictStage() throws {
        let judgingVerdict = try decode(
            gameId: "BAL",
            state: "JUDGING",
            prompt: nil,
            deadlineMs: 1_786_286_030_000,
            balanceJudgeStage: "VERDICT"
        )

        XCTAssertNil(judgingVerdict.prompt)
        XCTAssertEqual(judgingVerdict.balanceJudgeStage, "VERDICT")
    }


    func testDecodesActResultAndTemporaryPhotoAvailability() throws {
        let results = #"[{"gameId":"ACT","participantId":"p1","displayName":"테스터","submitted":true,"topicClear":45,"expression":27,"creativeFun":8,"total":80,"competitionRank":1,"stars":5,"feedback":"상황이 바로 보여요.","photoAvailable":true,"excluded":false}]"#
        let snapshot = try decode(
            gameId: "ACT",
            state: "RESULTS",
            prompt: "엘리베이터 문이 닫히기 직전",
            deadlineMs: 1_786_286_045_000,
            roundOutcome: "SCORED",
            photoRevealDeadlineMs: 1_786_286_060_000,
            resultsJSON: results
        )

        XCTAssertEqual(snapshot.results.first?.gameId, .acting)
        XCTAssertEqual(snapshot.results.first?.competitionRank, 1)
        XCTAssertTrue(snapshot.results.first?.submitted == true)
        XCTAssertTrue(snapshot.results.first?.photoAvailable == true)
        XCTAssertNotNil(snapshot.photoRevealDeadlineMs)
    }

    func testDecodesObjectHuntBinaryResults() throws {
        let results = #"[{"gameId":"OBJ","participantId":"p1","displayName":"테스터","submitted":true,"objectName":"빨간 컵","englishName":"cup","objectKind":"컵","matchesCondition":true,"duplicateCount":2,"passed":false,"stars":0,"feedback":"컵은 두 명이 제출해 모두 0점이에요.","photoAvailable":true,"excluded":false}]"#
        let snapshot = try decode(
            gameId: "OBJ",
            state: "RESULTS",
            prompt: "빨간 물건을 찍어오세요",
            deadlineMs: 1_786_286_045_000,
            roundOutcome: "SCORED",
            photoRevealDeadlineMs: 1_786_286_060_000,
            resultsJSON: results
        )
        XCTAssertEqual(snapshot.gameId, .objectHunt)
        XCTAssertEqual(snapshot.results.first?.gameId, .objectHunt)
        XCTAssertEqual(snapshot.results.first?.objectName, "빨간 컵")
        XCTAssertEqual(snapshot.results.first?.englishName, "cup")
        XCTAssertEqual(snapshot.results.first?.objectKind, "컵")
        XCTAssertEqual(snapshot.results.first?.duplicateCount, 2)
        XCTAssertEqual(snapshot.results.first?.matchesCondition, true)
        XCTAssertEqual(snapshot.results.first?.passed, false)
        XCTAssertEqual(snapshot.results.first?.stars, 0)
        XCTAssertNil(snapshot.results.first?.total)
        XCTAssertNil(snapshot.results.first?.competitionRank)
        XCTAssertTrue(snapshot.results.first?.photoAvailable == true)
    }

    func testDecodesLegacyActResultWithoutOptionalSubmittedField() throws {
        let legacyResults = #"[{"gameId":"ACT","participantId":"p1","displayName":"테스터","topicClear":45,"expression":27,"creativeFun":8,"total":80,"competitionRank":1,"stars":5,"feedback":"상황이 바로 보여요.","photoAvailable":true,"excluded":false}]"#
        let snapshot = try decode(
            gameId: "ACT",
            state: "RESULTS",
            prompt: "엘리베이터 문이 닫히기 직전",
            deadlineMs: 1_786_286_045_000,
            roundOutcome: "SCORED",
            photoRevealDeadlineMs: 1_786_286_060_000,
            resultsJSON: legacyResults
        )

        XCTAssertNil(snapshot.results.first?.submitted)
        XCTAssertTrue(snapshot.results.first?.photoAvailable == true)
    }

    func testDecodesActMissingSubmissionWithoutInventingRankOrPhoto() throws {
        let results = #"[{"gameId":"ACT","participantId":"p1","displayName":"테스터","submitted":false,"total":0,"competitionRank":null,"stars":0,"feedback":"사진 미제출로 이번 판은 0점이에요.","photoAvailable":false,"excluded":false}]"#
        let snapshot = try decode(
            gameId: "ACT",
            state: "RESULTS",
            prompt: "엘리베이터 문이 닫히기 직전",
            deadlineMs: 1_786_286_045_000,
            roundOutcome: "SCORED",
            photoRevealDeadlineMs: 1_786_286_060_000,
            resultsJSON: results
        )

        XCTAssertTrue(snapshot.results.first?.submitted == false)
        XCTAssertNil(snapshot.results.first?.competitionRank)
        XCTAssertTrue(snapshot.results.first?.photoAvailable == false)
    }

    func testDecodesBalanceResultScoring() throws {
        let results = #"[{"gameId":"BAL","participantId":"p1","displayName":"테스터","side":"A","argument":"적어도 내 말에는 책임질 수 있다.","submitted":true,"persuasive":38,"hardToRebut":28,"novelAngle":19,"concisePoint":10,"total":95,"isRepresentative":true,"stars":5,"feedback":"핵심이 선명해요."}]"#
        let snapshot = try decode(
            gameId: "BAL",
            state: "RESULTS",
            prompt: nil,
            deadlineMs: 1_786_286_030_000,
            optionA: "평생 거짓말 못 하기",
            optionB: "평생 진실 말 못 하기",
            roundOutcome: "BAL_A_WINS",
            balanceAverageScoreA: 95,
            balanceAverageScoreB: 82.5,
            resultsJSON: results
        )

        XCTAssertEqual(snapshot.results.first?.gameId, .balance)
        XCTAssertEqual(snapshot.results.first?.side, .a)
        XCTAssertEqual(snapshot.results.first?.total, 95)
        XCTAssertTrue(snapshot.results.first?.submitted == true)
        XCTAssertTrue(snapshot.results.first?.isRepresentative == true)
        XCTAssertEqual(snapshot.balanceAverageScoreA, 95)
        XCTAssertEqual(snapshot.balanceAverageScoreB, 82.5)
        XCTAssertEqual(snapshot.balanceIsPractice, false)
    }

    func testDecodesBalancePracticeFlag() throws {
        let snapshot = try decode(
            gameId: "BAL",
            state: "RESULTS",
            prompt: nil,
            deadlineMs: 1_786_286_030_000,
            optionA: "완벽한 계획 여행",
            optionB: "완전한 무계획 여행",
            myChoice: "A",
            roundOutcome: "BAL_UNANIMOUS",
            balanceIsPractice: true
        )

        XCTAssertEqual(snapshot.balanceIsPractice, true)
        XCTAssertNil(snapshot.balanceAverageScoreA)
        XCTAssertNil(snapshot.balanceAverageScoreB)
    }

    func testDecodesCookResultWithoutExposingHiddenJudgePersonality() throws {
        let results = #"[{"gameId":"COOK","participantId":"p1","displayName":"테스터","ingredient":"김치","submitted":true,"passed":false,"forbiddenIngredientRejected":true,"stars":0,"reason":"오늘 냄비가 김치와 낯을 가려서 탈락이에요."}]"#
        let snapshot = try decode(
            gameId: "COOK",
            state: "RESULTS",
            prompt: "김치찌개",
            deadlineMs: 1_786_286_020_000,
            roundOutcome: "SCORED",
            resultRevealAtMs: 1_786_286_023_000,
            resultsJSON: results
        )

        XCTAssertEqual(snapshot.gameId, .cook)
        XCTAssertEqual(snapshot.resultRevealAtMs, 1_786_286_023_000)
        let result = try XCTUnwrap(snapshot.results.first)
        XCTAssertEqual(result.ingredient, "김치")
        XCTAssertEqual(result.passed, false)
        XCTAssertEqual(result.forbiddenIngredientRejected, true)
        XCTAssertEqual(result.stars, 0)
        XCTAssertEqual(result.reason, "오늘 냄비가 김치와 낯을 가려서 탈락이에요.")
        XCTAssertFalse(Mirror(reflecting: result).children.contains { child in
            child.label == "mode" || child.label == "cookMode" || child.label == "judgePersonality"
        })
    }

    private func decode(
        gameId: String,
        state: String,
        prompt: String?,
        deadlineMs: Int64,
        optionA: String? = nil,
        optionB: String? = nil,
        myChoice: String? = nil,
        balanceAverageScoreA: Double? = nil,
        balanceAverageScoreB: Double? = nil,
        balanceIsPractice: Bool = false,
        balanceJudgeStage: String? = nil,
        photoConsent: Bool = false,
        eligible: Bool = true,
        photoGamesPaused: Bool = false,
        roundOutcome: String? = nil,
        photoRevealDeadlineMs: Int64? = nil,
        resultRevealAtMs: Int64? = nil,
        resultRevealBatchSize: Int? = nil,
        resultRevealNextAtMs: Int64? = nil,
        pictureUrl: String? = nil,
        guessJSON: String = "null",
        resultsJSON: String = "[]"
    ) throws -> RoomSnapshot {
        func encoded(_ value: String?) -> String {
            guard let value else { return "null" }
            let data = try! JSONEncoder().encode(value)
            return String(decoding: data, as: UTF8.self)
        }
        let json = """
        {
          "prototype":true,
          "judgeMode":"GEMINI_PENDING",
          "roomCode":"AB12",
          "serverSeq":8,
          "serverNowMs":1786286000000,
          "meParticipantId":"p1",
          "state":"\(state)",
          "gameId":"\(gameId)",
          "roundNumber":1,
          "roundId":"round-1",
          "prompt":\(encoded(prompt)),
          "pictureUrl":\(encoded(pictureUrl)),
          "optionA":\(encoded(optionA)),
          "optionB":\(encoded(optionB)),
          "myChoice":\(encoded(myChoice)),
          "balanceAverageScoreA":\(balanceAverageScoreA.map { String($0) } ?? "null"),
          "balanceAverageScoreB":\(balanceAverageScoreB.map { String($0) } ?? "null"),
          "balanceIsPractice":\(balanceIsPractice),
          "balanceJudgeStage":\(encoded(balanceJudgeStage)),
          "myPhotoConsentAccepted":\(photoConsent),
          "meRoundEligible":\(eligible),
          "photoGamesPaused":\(photoGamesPaused),
          "photoRevealDeadlineMs":\(photoRevealDeadlineMs.map { String($0) } ?? "null"),
          "resultRevealAtMs":\(resultRevealAtMs.map { String($0) } ?? "null"),
          "resultRevealBatchSize":\(resultRevealBatchSize.map { String($0) } ?? "null"),
          "resultRevealNextAtMs":\(resultRevealNextAtMs.map { String($0) } ?? "null"),
          "guess":\(guessJSON),
          "requiredSubmissionCount":1,
          "roundOutcome":\(encoded(roundOutcome)),
          "deadlineMs":\(deadlineMs),
          "minimumPlayers":1,
          "minimumValidAnswers":1,
          "participants":[{
            "participantId":"p1",
            "displayName":"테스터",
            "seatOrdinal":1,
            "isHost":true,
            "left":false,
            "connected":true,
            "totalStars":0,
            "submitted":false,
            "ready":true
          }],
          "standings":[],
          "results":\(resultsJSON)
        }
        """
        return try JSONDecoder().decode(RoomSnapshot.self, from: Data(json.utf8))
    }
}
