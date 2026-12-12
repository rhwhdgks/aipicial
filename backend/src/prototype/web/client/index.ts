// The page script, one classic <script> of global functions, assembled in execution order.
import type { PageData } from "../page-data";
import { rulesSheetScript } from "./rules-sheet";
import { stateAndApiScript } from "./state-and-api";
import { roomSessionScript } from "./room-session";
import { peopleScript } from "./people";
import { cameraScript } from "./camera";
import { resultsAndRevealScript } from "./results-and-reveal";
import { answerViewportScript } from "./answer-viewport";
import { guessScript } from "./guess";
import { renderScript } from "./render";
import { entryAndEventsScript } from "./entry-and-events";
import { safetyScript } from "./safety";

export const clientScript = (data: PageData): string => [
  rulesSheetScript(data),
  stateAndApiScript,
  roomSessionScript,
  peopleScript,
  cameraScript,
  resultsAndRevealScript(data),
  answerViewportScript,
  guessScript,
  renderScript,
  safetyScript,
  entryAndEventsScript,
].join("\n");
