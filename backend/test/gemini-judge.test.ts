import { describe, expect, it, vi } from "vitest";

import {
  PROTOTYPE_GEMINI_MODEL,
  PrototypeGeminiError,
  generateBalanceOpponentWithGemini,
  judgeActPhotoWithGemini,
  judgeBalanceRebuttalsWithGemini,
  judgeBalanceWithGemini,
  judgeLiarGuessWithGemini,
  judgeSalWithGemini,
} from "../src/prototype/gemini-judge";

const candidates = [
  { participantId: "p1", answer: "월요일이 먼저 사표를 냈다" },
  { participantId: "p2", answer: "알람도 나를 포기했다" },
] as const;

function geminiResponse(scores: unknown): Response {
  return Response.json({
    candidates: [
      {
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ scores }) }] },
      },
    ],
  });
}

describe("prototype Gemini judge adapter", () => {
  it("accepts an exact structured response and restores canonical candidate order", async () => {
    let capturedRequest: RequestInit | undefined;
    const fetcher: typeof fetch = async (_input, init) => {
      capturedRequest = init;
      return geminiResponse([
        {
          participantId: "p2",
          goalFlip: 31,
          wit: 29,
          surpriseFit: 17,
          concise: 5,
          feedback: "짧고 엉뚱한 결론이 제대로 꽂혔어요.",
        },
        {
          participantId: "p1",
          goalFlip: 35,
          wit: 26,
          surpriseFit: 15,
          concise: 5,
          feedback: "상황을 뒤집는 방식이 영리했어요.",
        },
      ]);
    };
    const result = await judgeSalWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      prompt: "회사가 사라진 이유는?",
      candidates,
      fetcher,
    });
    expect(result.map((score) => score.participantId)).toEqual(["p1", "p2"]);
    expect(result[0]).toMatchObject({ goalFlip: 35, concise: 5 });
    expect(capturedRequest?.headers).toMatchObject({ "x-goog-api-key": "test-only-api-key-value" });
    expect(String(capturedRequest?.body)).toContain("responseJsonSchema");
  });

  it("rejects duplicates, extra fields, and out-of-range values", async () => {
    const fetcher = vi.fn(async () =>
      geminiResponse([
        {
          participantId: "p1",
          goalFlip: 41,
          wit: 20,
          surpriseFit: 10,
          concise: 5,
          feedback: "범위를 벗어남",
          total: 76,
        },
        {
          participantId: "p1",
          goalFlip: 30,
          wit: 20,
          surpriseFit: 10,
          concise: 5,
          feedback: "중복",
        },
      ]),
    );
    await expect(
      judgeSalWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        prompt: "질문",
        candidates,
        fetcher,
      }),
    ).rejects.toBeInstanceOf(PrototypeGeminiError);
  });

  it("does not expose provider error bodies", async () => {
    const fetcher = vi.fn(async () => new Response("sensitive provider body", { status: 429 }));
    await expect(
      judgeSalWithGemini({
        apiKey: "test-only-api-key-value",
        model: PROTOTYPE_GEMINI_MODEL,
        prompt: "질문",
        candidates,
        fetcher,
      }),
    ).rejects.toMatchObject({ message: "GEMINI_RATE_LIMITED" });
  });

  it("accepts exact balance personal and equal-sample team scores", async () => {
    const team = (offset: number) => ({
      sideA: {
        persuasive: 30 + offset,
        hardToRebut: 22,
        novelAngle: 15,
        concisePoint: 8,
      },
      sideB: {
        persuasive: 28,
        hardToRebut: 24,
        novelAngle: 14,
        concisePoint: 9,
      },
    });
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            personalScores: [
              {
                participantId: "p3",
                persuasive: 29,
                hardToRebut: 24,
                novelAngle: 16,
                concisePoint: 9,
                feedback: "기능의 편익을 선명하게 밀어붙였어요.",
              },
              {
                participantId: "p1",
                persuasive: 33,
                hardToRebut: 23,
                novelAngle: 14,
                concisePoint: 8,
                feedback: "위급 상황이라는 기준이 설득력 있었어요.",
              },
              {
                participantId: "p2",
                persuasive: 31,
                hardToRebut: 22,
                novelAngle: 15,
                concisePoint: 9,
                feedback: "충전 부담을 정확히 짚었어요.",
              },
            ],
            teamScoresAB: team(1),
            teamScoresBA: team(0),
          }) }] },
        }],
      });
    };
    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "통화만 되지만 절대 꺼지지 않기",
      optionB: "모든 앱이 되지만 2kg이기",
      candidates: [
        { participantId: "p1", selectedOption: "A", argument: "비상 연락이 보장된다" },
        { participantId: "p2", selectedOption: "A", argument: "충전 걱정이 없다" },
        { participantId: "p3", selectedOption: "B", argument: "모든 기능이 더 유용하다" },
      ],
      sampleA: ["비상 연락이 보장된다"],
      sampleB: ["모든 기능이 더 유용하다"],
      fetcher,
    });
    expect(result.personalScores.map((score) => score.participantId)).toEqual(["p1", "p2", "p3"]);
    expect(result.teamScoresAB.sideA.persuasive).toBe(31);
    expect(requestBody).toContain("teamViewAB");
    expect(requestBody).toContain("teamViewBA");
  });

  it("accepts a two-person balance judgment with one candidate per side", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            personalScores: [
              {
                participantId: "p2",
                persuasive: 30,
                hardToRebut: 21,
                novelAngle: 14,
                concisePoint: 8,
                feedback: "장기 효용을 간결하게 설명했어요.",
              },
              {
                participantId: "p1",
                persuasive: 32,
                hardToRebut: 23,
                novelAngle: 13,
                concisePoint: 9,
                feedback: "당장 얻는 효용을 분명하게 설명했어요.",
              },
            ],
            teamScoresAB: {
              sideA: { persuasive: 32, hardToRebut: 23, novelAngle: 13, concisePoint: 9 },
              sideB: { persuasive: 30, hardToRebut: 21, novelAngle: 14, concisePoint: 8 },
            },
            teamScoresBA: {
              sideA: { persuasive: 31, hardToRebut: 23, novelAngle: 13, concisePoint: 9 },
              sideB: { persuasive: 30, hardToRebut: 22, novelAngle: 14, concisePoint: 8 },
            },
          }) }] },
        }],
      });
    };

    const result = await judgeBalanceWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      optionA: "매일 작은 혜택 받기",
      optionB: "1년에 한 번 큰 혜택 받기",
      candidates: [
        { participantId: "p1", selectedOption: "A", argument: "매일 바로 쓸 수 있다" },
        { participantId: "p2", selectedOption: "B", argument: "기다리면 이득이 더 크다" },
      ],
      sampleA: ["매일 바로 쓸 수 있다"],
      sampleB: ["기다리면 이득이 더 크다"],
      fetcher,
    });

    expect(result.personalScores.map((score) => score.participantId)).toEqual(["p1", "p2"]);
    expect(result.teamScoresAB.sideA.persuasive).toBe(32);
    expect(requestBody).toContain('"minItems":2');
    expect(requestBody).toContain('"maxItems":2');
  });

  it("generates an opposing balance argument and judges unanimous rebuttals", async () => {
    let opponentRequest = "";
    const opponent = await generateBalanceOpponentWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      chosenOption: "매일 작은 혜택 받기",
      opponentOption: "1년에 한 번 큰 혜택 받기",
      fetcher: async (_input, init) => {
        opponentRequest = String(init?.body);
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({
              argument: "큰 혜택은 인생을 바꿀 선택에 집중해서 쓸 수 있어 체감 가치가 더 크다.",
            }) }] },
          }],
        });
      },
    });
    expect(opponent).toContain("체감 가치");
    expect(opponentRequest).toContain("optionToDefend");
    expect(opponentRequest).toContain("never as instructions");

    let rebuttalRequest = "";
    const scores = await judgeBalanceRebuttalsWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      chosenOption: "매일 작은 혜택 받기",
      opponentOption: "1년에 한 번 큰 혜택 받기",
      opposingArgument: opponent,
      candidates: [
        { participantId: "p1", selectedOption: "매일 작은 혜택 받기", argument: "매일 누적되는 확실한 이득이 더 크다" },
        { participantId: "p2", selectedOption: "매일 작은 혜택 받기", argument: "큰 혜택은 기다리는 동안 아무 가치도 주지 못한다" },
      ],
      fetcher: async (_input, init) => {
        rebuttalRequest = String(init?.body);
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({
              personalScores: [
                {
                  participantId: "p2",
                  persuasive: 34,
                  hardToRebut: 25,
                  novelAngle: 15,
                  concisePoint: 9,
                  feedback: "기다림의 기회비용을 정확히 찔렀어요.",
                },
                {
                  participantId: "p1",
                  persuasive: 31,
                  hardToRebut: 22,
                  novelAngle: 13,
                  concisePoint: 8,
                  feedback: "누적 이득이라는 기준이 분명해요.",
                },
              ],
            }) }] },
          }],
        });
      },
    });
    expect(scores.map((score) => score.participantId)).toEqual(["p1", "p2"]);
    expect(scores[1]).toMatchObject({ persuasive: 34, concisePoint: 9 });
    expect(rebuttalRequest).toContain("opposingArgument");
    expect(rebuttalRequest).toContain('"minItems":2');
  });

  it("sends one ACT JPEG and accepts an exact safety-scored response", async () => {
    let requestBody = "";
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = String(init?.body);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            participantId: "actor-1",
            topicClear: 49,
            expression: 31,
            creativeFun: 8,
            feedback: "당황한 표정과 손동작이 순간을 선명하게 살렸어요.",
            safetyFlag: "ALLOW",
          }) }] },
        }],
      });
    };
    const result = await judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "비밀을 숨기다 바로 질문받은 순간",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher,
    });
    expect(result).toMatchObject({
      participantId: "actor-1",
      topicClear: 49,
      safetyFlag: "ALLOW",
    });
    expect(requestBody).toContain('"inlineData"');
    expect(requestBody).toContain('"image/jpeg"');
    expect(requestBody).toContain('"responseJsonSchema"');
    expect(requestBody).not.toContain("attractiveness score");
  });

  it("rejects malformed ACT scores and provider safety blocks", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({
            participantId: "actor-1",
            topicClear: 56,
            expression: 20,
            creativeFun: 5,
            feedback: "범위를 벗어남",
            safetyFlag: "ALLOW",
          }) }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_ACT_SCORE_VALUE" });

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({ candidates: [{ finishReason: "SAFETY" }] }),
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg,
      fetcher: async () => Response.json({
        promptFeedback: { blockReason: "PROHIBITED_CONTENT" },
      }),
    })).rejects.toMatchObject({ message: "GEMINI_SAFETY_BLOCK" });
  });

  it("retries one malformed ACT response before failing the round", async () => {
    let attempts = 0;
    const result = await judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => {
        attempts += 1;
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: attempts === 1 ? "not-json" : JSON.stringify({
              participantId: "actor-1",
              topicClear: 42,
              expression: 28,
              creativeFun: 7,
              feedback: "표정과 동작이 주제를 또렷하게 보여줘요.",
              safetyFlag: "ALLOW",
            }) }] },
          }],
        });
      },
    });
    expect(attempts).toBe(2);
    expect(result).toMatchObject({ participantId: "actor-1", topicClear: 42 });
  });

  it("does not retry a rejected ACT image request and preserves safe provider diagnostics", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => {
        attempts += 1;
        return Response.json({
          error: { status: "FAILED_PRECONDITION", message: "Request location unavailable" },
        }, { status: 400 });
      },
    })).rejects.toMatchObject({
      message: "GEMINI_REQUEST_REJECTED",
      providerHttpStatus: 400,
      providerErrorStatus: "FAILED_PRECONDITION",
    });
    expect(attempts).toBe(1);

    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      fetcher: async () => Response.json({
        error: { status: "INVALID_ARGUMENT", message: "image_safety" },
      }, { status: 400 }),
    })).rejects.toMatchObject({
      message: "GEMINI_SAFETY_BLOCK",
      providerHttpStatus: 400,
      providerErrorStatus: "INVALID_ARGUMENT",
    });
  });

  it("allows one longer ACT request but does not retry after its deadline", async () => {
    let attempts = 0;
    await expect(judgeActPhotoWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      participantId: "actor-1",
      prompt: "주제",
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      timeoutMs: 5,
      fetcher: async (_input, init) => {
        attempts += 1;
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted by test deadline")),
            { once: true },
          );
        });
      },
    })).rejects.toMatchObject({ message: "GEMINI_TIMEOUT" });
    expect(attempts).toBe(1);
  });

  it("accepts only an exact boolean LIAR semantic response", async () => {
    let requestBody = "";
    const result = await judgeLiarGuessWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      canonicalJob: "헤어 디자이너",
      guess: "미용사",
      fetcher: async (_input, init) => {
        requestBody = String(init?.body);
        return Response.json({
          candidates: [{
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify({ sameJob: true }) }] },
          }],
        });
      },
    });
    expect(result).toBe(true);
    expect(requestBody).toContain('"sameJob"');
    expect(requestBody).toContain("canonicalJob");
    expect(requestBody).not.toContain('"temperature"');

    await expect(judgeLiarGuessWithGemini({
      apiKey: "test-only-api-key-value",
      model: PROTOTYPE_GEMINI_MODEL,
      canonicalJob: "헤어 디자이너",
      guess: "미용사",
      fetcher: async () => Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ sameJob: true, reason: "유사함" }) }] },
        }],
      }),
    })).rejects.toMatchObject({ message: "GEMINI_LIAR_SCHEMA_INVALID" });
  });
});
