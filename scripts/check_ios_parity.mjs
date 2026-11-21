import { readFile } from "node:fs/promises";
import { build, stop } from "esbuild";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
// The browser UI is assembled from web-page.ts and the modules under web/; read them all as one source.
async function readWebPageSource() {
  const { readdir } = await import("node:fs/promises");
  const dir = new URL("backend/src/prototype/web/", root);
  const files = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".ts")).sort();
  const parts = await Promise.all([new URL("backend/src/prototype/web-page.ts", root), ...files.map((name) => new URL(name, dir))].map((url) => readFile(url, "utf8")));
  return parts.join("\n");
}
const [configText, models, lobby, browser, apiClient, sessionStore, actingView, balanceView, cookView, resultsView, cameraController, infoPlist, namingView] = await Promise.all([
  readFile(new URL("backend/wrangler.playtest.jsonc", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Models/PrototypeModels.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/LobbyView.swift", root), "utf8"),
  readWebPageSource(),
  readFile(new URL("apps/ios/Aipicial/Core/Networking/APIClient.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Session/SessionStore.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/ActingGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/BalanceGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/CookGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/ResultsView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/CameraController.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Resources/Info.plist", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/NamingGameView.swift", root), "utf8"),
]);

const config = JSON.parse(configText);
const built = await build({entryPoints:[fileURLToPath(new URL('backend/src/prototype/web-page.ts', root))],bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent'});
const {prototypePage} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const renderedBrowser = prototypePage();
stop();
const tokens = await readFile(new URL('tokens.css', root), 'utf8');
const scoreBands = ['very-low', 'low', 'mid', 'high', 'top'];
const nativeScorePalette = resultsView.match(/let palette:[\s\S]*?= \[([\s\S]*?)\n        \]/u)?.[1];
const nativeScoreRows = [...(nativeScorePalette ?? '').matchAll(/\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\)/gu)]
  .map(match => match.slice(1).map(Number));
if (nativeScoreRows.length !== scoreBands.length) throw Error('IOS_SCORE_BAND_COUNT_DRIFT');
for (const [index, band] of scoreBands.entries()) {
  const native = nativeScoreRows[index];
  for (const [endpoint, expected] of [['start', [native[0] * 100, native[1], native[4]]], ['end', [native[2] * 100, native[3], native[4]]]]) {
    const name = `--color-score-${band}-${endpoint}`;
    const pattern = new RegExp(`${name}:\\s*oklch\\(([^)]+)\\)`);
    const values = [renderedBrowser, tokens].map(source => source.match(pattern)?.[1].trim().split(/\s+/u).map(parseFloat));
    if (values.some(row => row?.length !== 3 || row.some((value, i) => Math.abs(value - expected[i]) > 0.000001))) {
      throw Error(`IOS_SCORE_PALETTE_DRIFT:${name}`);
    }
  }
}
if (!resultsView.includes('let value = min(100, max(0, score))') ||
    !resultsView.includes('let band = min(4, value / 20)') ||
    !resultsView.includes('let end = band == 4 ? 100 : start + 19') ||
    !resultsView.includes('let progress = Double(value - start) / Double(end - start)') ||
    !resultsView.includes('tone.endLightness - tone.lightness') ||
    !resultsView.includes('tone.endChroma - tone.chroma') ||
    !resultsView.includes('scoreGradient(displayedScore(result))')) throw Error('IOS_SCORE_SHADE_DRIFT');
const entry = await readFile(new URL('apps/ios/Aipicial/Features/Entry/EntryView.swift', root), 'utf8');
const contracts = await readFile(new URL('backend/src/prototype/contracts.ts', root), 'utf8');
const webLimit = Number(contracts.match(/PROTOTYPE_MAX_PLAYERS = (\d+)/)?.[1]);
const iosLimit = Number(models.match(/static let maximumPlayers = (\d+)/)?.[1]);
if (!Number.isSafeInteger(webLimit) || iosLimit !== webLimit || !renderedBrowser.includes(`이미 ${webLimit}명으로 가득 찼어요`)) throw Error('IOS_ROOM_CAPACITY_DRIFT');
if (!entry.includes('각자 폰으로 답하면, AI가 한 줄 평과 함께 순위를 매겨요.')) throw Error('IOS_ENTRY_LEAD_DRIFT');
const [objectView, objectCamera, roomRoot] = await Promise.all([
  readFile(new URL("apps/ios/Aipicial/Features/Games/ObjectHuntGameView.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Games/ObjectCameraController.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/RoomRootView.swift", root), "utf8"),
]);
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
  [browser.includes("facingMode:{ideal:'user'}"), "BROWSER_ACT_FRONT_CAMERA_NOT_PREFERRED"],
  [!browser.includes('type="file"') && !browser.includes("switchCamera"), "BROWSER_ACT_ALTERNATE_PHOTO_SOURCE_PRESENT"],
  [actingView.includes("camera = CameraController()") && !actingView.includes("ObjectCameraController"), "IOS_ACT_CAMERA_PATH_CHANGED"],
  [roomRoot.includes("snapshot.gameId == .objectHunt") && roomRoot.includes("ObjectHuntGameView(store:"), "IOS_OBJ_ROUTE_MISSING"],
  [objectCamera.includes("prefersFront = false") && objectCamera.includes("prefersFront ? .front : .back"), "IOS_OBJ_REAR_DEFAULT_MISSING"],
  [objectView.includes("camera.switchFacing()") && objectView.includes("전·후면 전환"), "IOS_OBJ_CAMERA_SWITCH_MISSING"],
  [objectCamera.includes("connection.isVideoMirrored = isFront") && objectView.includes("mirrored: camera.isFront"), "IOS_OBJ_MIRROR_PARITY_MISSING"],
  [objectView.includes("45초 안에") && !objectView.includes("await capture(allowUploadGrace: true)"), "IOS_OBJ_MANUAL_CAPTURE_MISSING"],
  [objectView.includes("snapshot.meRoundEligible == true") && objectView.includes("store.isPhotoUploadUncertain"), "IOS_OBJ_CAPTURE_FENCES_MISSING"],
  [objectView.includes("OBJ 사진 처리 동의는 ACT와 별도로") && objectView.includes("사람·셀카·반려동물은 답으로 찍지"), "IOS_OBJ_CONSENT_MISSING"],
  [models.includes("let objectKind: String?") && resultsView.includes("objectVerdict(result)") && resultsView.includes("duplicateCount > 1"), "IOS_OBJ_BINARY_RESULT_MISSING"],
  [sessionStore.includes("if snapshot?.gameId != incoming.gameId { objectCameraUsesFront = false }"), "IOS_OBJ_CAMERA_RESET_MISSING"],
  [browser.includes("app.snapshot.gameId!=='OBJ'||app.busy||captureDeadlinePassed()") && browser.includes("settings.facingMode||requestedFacing"), "BROWSER_OBJ_CAMERA_BOUNDARY_MISSING"],
  [browser.includes("if(cameraMirrored())") && browser.includes("cameraPreview.style.transform=cameraMirrored()"), "BROWSER_OBJ_MIRROR_PARITY_MISSING"],
  [actingView.includes("모든 사진이 도착해 자동 판정을 시작해요."), "IOS_ACT_AUTO_JUDGE_COPY_MISSING"],
  [!actingView.includes("store.judge()"), "IOS_ACT_MANUAL_JUDGE_CONTROL_PRESENT"],
  [balanceView.includes("모든 답변이 도착해 자동 판정을 시작해요."), "IOS_BAL_AUTO_JUDGE_COPY_MISSING"],
  [!balanceView.includes("store.judge()"), "IOS_BAL_MANUAL_JUDGE_CONTROL_PRESENT"],
  [browser.includes("내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요."), "BROWSER_BAL_ARGUMENT_ROUTES_COPY_MISSING"],
  [balanceView.includes("내 선택을 옹호하거나 상대 선택지의 약점을 찌르세요."), "IOS_BAL_ARGUMENT_ROUTES_COPY_MISSING"],
  [browser.includes("balance-options balance-answer-options"), "BROWSER_BAL_ANSWER_OPTIONS_MISSING"],
  [balanceView.includes("balanceAnswerOption(side: .a") && balanceView.includes("balanceAnswerOption(side: .b"), "IOS_BAL_ANSWER_OPTIONS_MISSING"],
  [browser.includes("<em>내 선택</em>") && balanceView.includes('Text("내 선택")'), "BAL_SELECTED_OPTION_MARKER_MISSING"],
  [renderedBrowser.includes("app.snapshot.gameId==='COOK'?20000:app.snapshot.state==='ANSWERING'&&app.snapshot.gameId==='PIC'?40000:30000") && cookView.includes("20초 안에") && namingView.includes("30초 안에") && namingView.includes("40초 안에"), "COOK_NAMING_ANSWER_DURATION_COPY_DRIFT"],
  [cookView.includes("모든 재료가 도착해 자동 판정을 시작해요."), "IOS_COOK_AUTO_JUDGE_COPY_MISSING"],
  [browser.includes("한 명씩 재료 판정 공개") && resultsView.includes("한 명씩 재료 판정 공개"), "COOK_RESULT_REVEAL_PARITY_MISSING"],
  [models.includes("let ingredient: String?") && models.includes("let passed: Bool?") && models.includes("let reason: String?"), "IOS_COOK_RESULT_MODEL_MISSING"],
  [!models.includes("cookMode") && !cookView.includes("PASS_ALL") && !resultsView.includes("PASS_ALL"), "IOS_COOK_HIDDEN_MODE_EXPOSED"],
  [models.includes("let resultRevealStepMs: Int64?") && models.includes("let resultRevealTotalCount: Int?") && models.includes("let resultRevealComplete: Bool?"), "IOS_RESULT_REVEAL_AUTHORITY_MODEL_MISSING"],
  [browser.includes("function pollResultRevealIfDue(s)") && browser.includes("pollResultRevealIfDue(app.snapshot)"), "BROWSER_RESULT_REVEAL_POLL_MISSING"],
  [sessionStore.includes("func pollResultReveal(roundId: String) async") && resultsView.includes("await store.pollResultReveal(roundId: roundId)"), "IOS_RESULT_REVEAL_POLL_MISSING"],
  [browser.includes("if(Number.isFinite(s.resultRevealStepMs))return (s.results||[]).slice()") && resultsView.includes("if snapshot.resultRevealStepMs != nil {\n            return snapshot.results"), "RESULT_REVEAL_SERVER_ORDER_DRIFT"],
  [!browser.includes("if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return {phase:'done'"), "BROWSER_REDUCED_MOTION_SKIPS_REVEAL"],
  [resultsView.includes("return !resultRevealComplete") && !resultsView.includes("return !reduceMotion && resultRevealIndex"), "IOS_REDUCED_MOTION_SKIPS_REVEAL"],
  [resultsView.includes(".id(result.participantId)"), "IOS_ACT_RESULT_PHOTO_IDENTITY_MISSING"],
  [resultsView.includes(".task(id: resultRevealCueTaskKey)") && resultsView.includes("snapshot.results.count") && resultsView.includes("snapshot.resultRevealComplete == true"), "IOS_RESULT_REVEAL_CUE_TASK_STALE"],
  [resultsView.includes(".task(id: resultRevealPollTaskKey)") && resultsView.includes('"\\(snapshot.roundId ?? "none"):\\(snapshot.resultRevealAtMs ?? 0):\\(snapshot.resultRevealStepMs ?? 0)"'), "IOS_RESULT_REVEAL_POLL_TASK_DRIFT"],
];
for (const [passed, error] of photoParityChecks) {
  if (!passed) throw new Error(error);
}

console.log(`IOS_BROWSER_GAME_PARITY=PASS ACTIVE=${deployed.join(",")}`);
