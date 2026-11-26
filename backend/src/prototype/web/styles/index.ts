// Page styles in cascade order. Earlier sections are the base; later ones refine them, so order matters.
import { tokensAndBaseStyles } from "./tokens-and-base";
import { gameCardsStyles } from "./game-cards";
import { scoresStyles } from "./scores";
import { gameGuidanceStyles } from "./game-guidance";
import { roundsStyles } from "./rounds";
import { entryStyles } from "./entry";
import { roomStyles } from "./room";
import { identityStyles } from "./identity";
import { waitingScreensStyles } from "./waiting-screens";
import { finishStyles } from "./finish";
import { pcLayoutStyles } from "./pc-layout";
import { safetyStyles } from "./safety";

export const pageStyles = [
  tokensAndBaseStyles,
  gameCardsStyles,
  scoresStyles,
  gameGuidanceStyles,
  roundsStyles,
  entryStyles,
  roomStyles,
  identityStyles,
  waitingScreensStyles,
  finishStyles,
  pcLayoutStyles,
  safetyStyles,
].join("\n");
