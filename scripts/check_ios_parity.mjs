import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const [configText, models, lobby, browser] = await Promise.all([
  readFile(new URL("backend/wrangler.playtest.jsonc", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Core/Models/PrototypeModels.swift", root), "utf8"),
  readFile(new URL("apps/ios/Aipicial/Features/Room/LobbyView.swift", root), "utf8"),
  readFile(new URL("backend/src/prototype/web-page.ts", root), "utf8"),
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

console.log(`IOS_BROWSER_GAME_PARITY=PASS ACTIVE=${deployed.join(",")}`);
