import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const [configText, models, lobby, browser, apiClient, sessionStore, actingView, balanceView, resultsView, cameraController, infoPlist] = await Promise.all([
  readFile(new URL("backend/wrangler.playtest.jsonc", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Models/PrototypeModels.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/LobbyView.swift", root), "utf8"),
  readFile(new URL("backend/src/prototype/web-page.ts", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Networking/APIClient.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Session/SessionStore.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/ActingGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/BalanceGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/ResultsView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/CameraController.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Resources/Info.plist", root), "utf8"),
]);

const config = JSON.parse(configText);
const deployed = String(config.vars?.PROTOTYPE_ENABLED_GAME_IDS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const gameEnum = /enum GameID[\s\S]+?\n\}\n\nenum GameState/u.exec(models)?.[0];
if (gameEnum === undefined) throw new Error("IOS_GAME_ENUM_MISSING");
const caseRows = [...gameEnum.matchAll(/^\s*case\s+(\w+)\s*=\s*"([A-Z]+)"/gmu)];
const idByCase = new Map(caseRows.map((match) => [match[1], match[2]]));
const activeDeclaration = /static let activeCases:\s*\[GameID\]\s*=\s*\[([^\]]+)\]/u.exec(models);
if (activeDeclaration === null) throw new Error("IOS_ACTIVE_GAME_DECLARATION_MISSING");
const native = [...activeDeclaration[1].matchAll(/\.(\w+)/gu)].map((match) => {
  const gameId = idByCase.get(match[1]);
  if (gameId === undefined) throw new Error(`IOS_ACTIVE_GAME_UNKNOWN_CASE:${match[1]}`);
  return gameId;
});

const sameSet = (left, right) =>
  left.length === right.length &&
  [...left].sort().every((value, index) => value === [...right].sort()[index]);

if (!sameSet(deployed, native)) {
  throw new Error(`IOS_DEPLOYED_GAME_DRIFT:deployed=${deployed.join(",")}:native=${native.join(",")}`);
}

for (const [swiftCase, gameId] of idByCase) {
  const enabled = deployed.includes(gameId);
  const hasNativeButton = lobby.includes(`game: .${swiftCase}`);
  const hasBrowserButton = browser.includes(`data-game="${gameId}"`);
  if (enabled && (!hasNativeButton || !hasBrowserButton)) {
    throw new Error(
      `ACTIVE_GAME_UI_MISSING:${gameId}:ios=${hasNativeButton}:browser=${hasBrowserButton}`,
    );
  }
  if (!enabled && hasNativeButton) {
    throw new Error(`REMOVED_GAME_IOS_BUTTON_PRESENT:${gameId}`);
  }
}

const photoParityChecks = [
  [browser.includes("PHOTO_EXPIRY_EARLY_MS=250"), "BROWSER_PHOTO_EXPIRY_MARGIN_MISSING"],
  [browser.includes("},7000)"), "BROWSER_UPLOAD_TIMEOUT_DRIFT"],
  [apiClient.includes("request.timeoutInterval = 7"), "IOS_UPLOAD_TIMEOUT_DRIFT"],
  [sessionStore.includes("isPhotoUploadUncertain"), "IOS_UNCERTAIN_UPLOAD_FENCE_MISSING"],
  [sessionStore.includes("photoUploadUncertainRoundId"), "IOS_UNCERTAIN_UPLOAD_ROUND_FENCE_MISSING"],
  [sessionStore.includes("let uploadRoundId = snapshot?.roundId"), "IOS_UNCERTAIN_UPLOAD_START_ROUND_MISSING"],
  [sessionStore.includes('code != "REQUEST_FAILED"'), "IOS_GENERIC_UPLOAD_FAILURE_FENCE_MISSING"],
  [models.includes("let meRoundEligible: Bool?"), "IOS_ROUND_ELIGIBILITY_MODEL_MISSING"],
  [models.includes("let roundEligible: Bool?"), "IOS_PARTICIPANT_ELIGIBILITY_MODEL_MISSING"],
  [models.includes("let choiceSubmitted: Bool?"), "IOS_BAL_CHOICE_MISSING_MODEL_MISSING"],
  [actingView.includes("snapshot.meRoundEligible == true"), "IOS_ACT_ROUND_ELIGIBILITY_GATE_MISSING"],
  [resultsView.includes("JOINT BEST ACTING"), "IOS_ACT_JOINT_WINNER_UI_MISSING"],
  [sessionStore.includes("bestClockRoundTripMs"), "IOS_BEST_RTT_CLOCK_MISSING"],
  [actingView.includes("deadlineSafetyMarginMs: Int64 = 250"), "IOS_CAPTURE_MARGIN_DRIFT"],
  [resultsView.includes("expirySafetyMarginMs: Int64 = 250"), "IOS_RESULT_EXPIRY_MARGIN_DRIFT"],
  [resultsView.includes("@Environment(\\.scenePhase)"), "IOS_RESULT_BACKGROUND_PURGE_MISSING"],
  [models.includes('case preparing = "PREPARING"'), "IOS_ACT_PREPARING_STATE_MISSING"],
  [actingView.includes("snapshot.state == .preparing"), "IOS_ACT_PREPARING_UI_MISSING"],
  [actingView.includes("cameraStartTaskKey"), "IOS_ACT_CAPTURE_TRANSITION_CAMERA_START_MISSING"],
  [!actingView.includes("PhotosPicker") && !actingView.includes("PhotosUI"), "IOS_ACT_LIBRARY_PICKER_PRESENT"],
  [!actingView.includes("전·후면 전환") && !cameraController.includes("func flip"), "IOS_ACT_REAR_CAMERA_CONTROL_PRESENT"],
  [cameraController.includes("position: .front"), "IOS_ACT_FRONT_CAMERA_NOT_PINNED"],
  [!infoPlist.includes("NSPhotoLibraryUsageDescription"), "IOS_PHOTO_LIBRARY_PERMISSION_PRESENT"],
  [browser.includes("facingMode:{exact:'user'}"), "BROWSER_ACT_FRONT_CAMERA_NOT_PINNED"],
  [!browser.includes('type="file"') && !browser.includes("switchCamera"), "BROWSER_ACT_ALTERNATE_PHOTO_SOURCE_PRESENT"],
  [actingView.includes("모든 사진이 도착해 자동 판정을 시작해요."), "IOS_ACT_AUTO_JUDGE_COPY_MISSING"],
  [!actingView.includes("store.judge()"), "IOS_ACT_MANUAL_JUDGE_CONTROL_PRESENT"],
  [balanceView.includes("모든 답변이 도착해 자동 판정을 시작해요."), "IOS_BAL_AUTO_JUDGE_COPY_MISSING"],
  [!balanceView.includes("store.judge()"), "IOS_BAL_MANUAL_JUDGE_CONTROL_PRESENT"],
  [browser.includes("내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요."), "BROWSER_BAL_ARGUMENT_ROUTES_COPY_MISSING"],
  [balanceView.includes("내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요."), "IOS_BAL_ARGUMENT_ROUTES_COPY_MISSING"],
  [browser.includes("balance-options balance-answer-options"), "BROWSER_BAL_ANSWER_OPTIONS_MISSING"],
  [balanceView.includes("balanceAnswerOption(side: .a") && balanceView.includes("balanceAnswerOption(side: .b"), "IOS_BAL_ANSWER_OPTIONS_MISSING"],
  [browser.includes("<em>내 선택</em>") && balanceView.includes('Text("내 선택")'), "BAL_SELECTED_OPTION_MARKER_MISSING"],
];
for (const [passed, error] of photoParityChecks) {
  if (!passed) throw new Error(error);
}

console.log(`IOS_BROWSER_GAME_PARITY=PASS ACTIVE=${deployed.join(",")}`);
