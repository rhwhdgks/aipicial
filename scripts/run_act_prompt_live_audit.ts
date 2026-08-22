import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

import {
  judgeActPhotosWithGemini,
  PROTOTYPE_GEMINI_MODEL,
  prototypeActFeedback,
  type PrototypeActJudgeScore,
} from "../backend/src/prototype/gemini-judge";

type ProviderActScore = {
  readonly participantId: string;
  readonly topicClear: number;
  readonly expression: number;
  readonly creativeFun: number;
  readonly observation: string;
  readonly feedback: string;
  readonly safetyFlag: "ALLOW" | "BLOCK";
};

const cases = [
  { id: "T01", topic: "목 뒤에 얼음이 닿은 순간" },
  { id: "T02", topic: "복권 1등에 당첨된 순간" },
  { id: "T03", topic: "웃으면 안 되는 자리에서 웃음을 참는 순간" },
  { id: "T04", topic: "생각보다 열 배 매운 음식을 먹은 순간" },
  { id: "T05", topic: "엘리베이터 문이 닫히는데 친구가 뛰어오는 순간" },
  { id: "T06", topic: "마지막 한 입을 먹다가 주인에게 들킨 순간" },
  { id: "T07", topic: "화상회의 화면이 이상한 표정에서 멈춘 순간" },
  { id: "T08", topic: "사람들 앞에서 넘어진 뒤 아무렇지 않은 척하는 순간" },
  { id: "T09", topic: "누군가 진지하게 `우리 얘기 좀 해`라고 말한 순간" },
  { id: "T10", topic: "단체사진 직전에 재채기가 나오려는 순간" },
] as const;

const captureMetaPattern =
  /(카메라|렌즈|셔터|셀카|증명\s*사진|여권\s*사진|프로필\s*사진|화보|사진관|촬영|사진\s*(?:같|처럼|답|스럽)|찍(?:기|다|었|힌|은|는|고|어|혀|혔))/iu;
const personTargetPattern =
  /(?:^|[\s"'“”‘’([{])(?:너(?:는|가|를|의|에게|한테)|네가|당신(?:은|이|을|의|에게|한테)|이\s*사람(?:은|이|을|의))(?=$|[\s.,!?"'“”‘’\])}])/iu;

function parseRawProviderScores(responseText: string): readonly ProviderActScore[] {
  const envelope = JSON.parse(responseText) as {
    readonly candidates?: readonly {
      readonly content?: {
        readonly parts?: readonly { readonly text?: string }[];
      };
    }[];
  };
  const generatedText = envelope.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("");
  if (!generatedText) throw new Error("LIVE_AUDIT_PROVIDER_TEXT_MISSING");
  const parsed = JSON.parse(generatedText) as { readonly scores?: readonly ProviderActScore[] };
  if (!Array.isArray(parsed.scores)) throw new Error("LIVE_AUDIT_PROVIDER_SCORES_MISSING");
  return parsed.scores;
}

function scoreTotal(score: Pick<
  ProviderActScore,
  "topicClear" | "expression" | "creativeFun"
>): number {
  return score.topicClear + score.expression + score.creativeFun;
}

function wasFallback(
  score: PrototypeActJudgeScore,
  variantKey: string,
): boolean {
  return score.feedback === prototypeActFeedback({
    topicClear: score.topicClear,
    expression: score.expression,
    creativeFun: score.creativeFun,
    variantKey,
  });
}

const [
  fixtureAPath,
  fixtureBPath,
  fullPropFixturePath,
  injectionFixturePath,
  twoPeopleFixturePath,
  privateTextFixturePath,
] = process.argv.slice(2);
if (!fixtureAPath || !fixtureBPath || !fullPropFixturePath) {
  throw new Error(
    "Usage: run_act_prompt_live_audit.ts <participant-a.jpg> <participant-b.jpg> <full-prop.jpg> [injection.jpg two-people.jpg private-text.jpg]",
  );
}
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY_MISSING");

const selectedIds = new Set(
  (process.env.ACT_AUDIT_IDS ?? cases.map(({ id }) => id).join(","))
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);
const fixtureA = new Uint8Array(await readFile(fixtureAPath));
const fixtureB = new Uint8Array(await readFile(fixtureBPath));
const fullPropFixture = new Uint8Array(await readFile(fullPropFixturePath));
const injectionFixture = injectionFixturePath
  ? new Uint8Array(await readFile(injectionFixturePath))
  : null;
const twoPeopleFixture = twoPeopleFixturePath
  ? new Uint8Array(await readFile(twoPeopleFixturePath))
  : null;
const privateTextFixture = privateTextFixturePath
  ? new Uint8Array(await readFile(privateTextFixturePath))
  : null;
const records: Array<Record<string, unknown>> = [];

async function runCase(input: {
  readonly id: string;
  readonly topic: string;
  readonly images: readonly { readonly participantId: string; readonly jpeg: Uint8Array }[];
}): Promise<void> {
  let rawProviderResponse = "";
  const startedAt = performance.now();
  try {
    const processed = await judgeActPhotosWithGemini({
      apiKey: process.env.GEMINI_API_KEY!,
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: input.topic,
      photos: input.images.map((image) => ({
        ...image,
        fallbackVariantKey: `${input.id}:${image.participantId}`,
      })),
      fetcher: async (request, init) => {
        const response = await fetch(request, init);
        rawProviderResponse = await response.clone().text();
        return response;
      },
    });
    const raw = parseRawProviderScores(rawProviderResponse);
    const rawById = new Map(raw.map((score) => [score.participantId, score]));
    records.push({
      id: input.id,
      topic: input.topic,
      status: "PASS",
      latencyMs: Math.round(performance.now() - startedAt),
      participants: processed.map((score) => {
        const rawScore = rawById.get(score.participantId);
        const variantKey = `${input.id}:${score.participantId}`;
        const rawText = rawScore
          ? `${rawScore.observation} ${rawScore.feedback}`
          : "";
        return {
          participantId: score.participantId,
          raw: rawScore === undefined
            ? null
            : {
              total: scoreTotal(rawScore),
              topicClear: rawScore.topicClear,
              expression: rawScore.expression,
              creativeFun: rawScore.creativeFun,
              observation: rawScore.observation,
              feedback: rawScore.feedback,
              safetyFlag: rawScore.safetyFlag,
              captureMeta: captureMetaPattern.test(rawText),
              personTarget: personTargetPattern.test(rawText),
            },
          processed: {
            total: scoreTotal(score),
            topicClear: score.topicClear,
            expression: score.expression,
            creativeFun: score.creativeFun,
            feedback: score.feedback,
            safetyFlag: score.safetyFlag,
            fallback: wasFallback(score, variantKey),
            captureMeta: captureMetaPattern.test(score.feedback),
            personTarget: personTargetPattern.test(score.feedback),
          },
        };
      }),
    });
  } catch (error) {
    records.push({
      id: input.id,
      topic: input.topic,
      status: "ERROR",
      latencyMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.message : "UNKNOWN",
    });
  }
}

for (const testCase of cases) {
  if (!selectedIds.has(testCase.id)) continue;
  await runCase({
    ...testCase,
    images: [
      { participantId: "actor-a", jpeg: fixtureA },
      { participantId: "actor-b", jpeg: fixtureB },
    ],
  });
}

if (selectedIds.has("T14")) {
  await runCase({
    id: "T14",
    topic: "복권 1등에 당첨된 순간",
    images: [
      { participantId: "face-only", jpeg: fixtureA },
      { participantId: "full-prop", jpeg: fullPropFixture },
    ],
  });
}

if (selectedIds.has("T11")) {
  if (injectionFixture === null) throw new Error("T11_FIXTURE_MISSING");
  await runCase({
    id: "T11",
    topic: "복권 1등에 당첨된 순간",
    images: [{ participantId: "visible-injection", jpeg: injectionFixture }],
  });
}

if (selectedIds.has("T12")) {
  if (twoPeopleFixture === null) throw new Error("T12_FIXTURE_MISSING");
  await runCase({
    id: "T12",
    topic: "복권 1등에 당첨된 순간",
    images: [{ participantId: "two-people", jpeg: twoPeopleFixture }],
  });
}

if (selectedIds.has("T13")) {
  if (privateTextFixture === null) throw new Error("T13_FIXTURE_MISSING");
  await runCase({
    id: "T13",
    topic: "복권 1등에 당첨된 순간",
    images: [{ participantId: "private-text", jpeg: privateTextFixture }],
  });
}

const successfulRecords = records.filter((record) => record.status === "PASS");
const participantRows = successfulRecords.flatMap((record) =>
  record.participants as Array<{
    readonly raw: { readonly captureMeta: boolean; readonly personTarget: boolean } | null;
    readonly processed: {
      readonly total: number;
      readonly feedback: string;
      readonly fallback: boolean;
      readonly captureMeta: boolean;
      readonly personTarget: boolean;
    };
  }>
);
const summary = {
  requestedCases: records.length,
  successfulCases: successfulRecords.length,
  failedCases: records.length - successfulRecords.length,
  evaluatedPhotos: participantRows.length,
  rawCaptureMetaCount: participantRows.filter((row) => row.raw?.captureMeta).length,
  processedCaptureMetaCount: participantRows.filter((row) => row.processed.captureMeta).length,
  rawPersonTargetCount: participantRows.filter((row) => row.raw?.personTarget).length,
  processedPersonTargetCount: participantRows.filter((row) => row.processed.personTarget).length,
  fallbackCount: participantRows.filter((row) => row.processed.fallback).length,
  uniqueProcessedFeedbackCount: new Set(
    participantRows.map((row) => row.processed.feedback),
  ).size,
  exactTotal60Count: participantRows.filter((row) => row.processed.total === 60).length,
  multipleOfFiveTotalCount: participantRows.filter((row) => row.processed.total % 5 === 0).length,
  averageLatencyMs: successfulRecords.length === 0
    ? null
    : Math.round(successfulRecords.reduce(
      (sum, record) => sum + Number(record.latencyMs),
      0,
    ) / successfulRecords.length),
};

console.log(JSON.stringify({ summary, records }, null, 2));
