import { env, exports } from "cloudflare:workers";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import { prototypeRoomHandle } from "../src/prototype/orchestrator";

interface JoinPayload {
  roomCode: string;
  participantId: string;
  token: string;
  snapshot: {
    state: string;
    participants: Array<{ participantId: string; isHost: boolean }>;
  };
}

async function api(
  path: string,
  init?: RequestInit,
): Promise<{ response: Response; body: any }> {
  const response = await exports.default.fetch(`https://prototype.test${path}`, init);
  return { response, body: await response.json() };
}

async function create(displayName: string): Promise<JoinPayload> {
  const { response, body } = await api("/dev/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId: crypto.randomUUID(),
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(201);
  return body as JoinPayload;
}

async function join(code: string, displayName: string): Promise<JoinPayload> {
  const { response, body } = await api(`/dev/api/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId: crypto.randomUUID(),
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(200);
  return body as JoinPayload;
}

async function action(
  participant: JoinPayload,
  name: "start" | "choice" | "answer" | "judge" | "lobby" | "end",
  body: Record<string, unknown> = {},
) {
  return api(`/dev/api/rooms/${participant.roomCode}/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${participant.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("browser multiplayer prototype", () => {
  it("serves the single-page playtest only in development mode", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain("브라우저 프로토타입");
    expect(html).toContain("비공개 테스트 암호");
    expect(html).toContain("aipicial-session");
    expect(html).toContain("초대 링크");
  });

  it("fails a deployed private playtest closed until the admission password matches", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const privateEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "development",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      PROTOTYPE_ACCESS_MODE: "private",
      PROTOTYPE_ACCESS_KEY: "vitest-private-alpha-password",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const request = (access?: string) => new Request("https://prototype.test/dev/api/rooms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(access === undefined ? {} : { "X-Prototype-Access": access }),
      },
      body: JSON.stringify({
        displayName: "초대손님",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    const missing = await handlePrototypeRequest(request(), privateEnv);
    expect(missing?.status).toBe(401);
    await expect(missing?.json()).resolves.toEqual({ error: "PLAYTEST_ACCESS_REQUIRED" });
    const wrong = await handlePrototypeRequest(request("wrong-password"), privateEnv);
    expect(wrong?.status).toBe(401);
    const missingConsent = await handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Prototype-Access": "vitest-private-alpha-password",
        },
        body: JSON.stringify({
          displayName: "미동의",
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: false,
        }),
      }),
      privateEnv,
    );
    expect(missingConsent?.status).toBe(400);
    await expect(missingConsent?.json()).resolves.toEqual({
      error: "PLAYTEST_CONSENT_REQUIRED",
    });
    const allowed = await handlePrototypeRequest(
      request("vitest-private-alpha-password"),
      privateEnv,
    );
    expect(allowed?.status).toBe(201);

    const notConfiguredEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "development",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      PROTOTYPE_ACCESS_MODE: "private",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const notConfigured = await handlePrototypeRequest(request(), notConfiguredEnv);
    expect(notConfigured?.status).toBe(503);
    await expect(notConfigured?.json()).resolves.toEqual({
      error: "PLAYTEST_ACCESS_NOT_CONFIGURED",
    });
  });

  it("plays one complete three-person mock-judged SAL round", async () => {
    const host = await create("호스트");
    const second = await join(host.roomCode, "두번째");
    const third = await join(host.roomCode, "세번째");

    expect(host.snapshot.participants[0]).toMatchObject({
      participantId: host.participantId,
      isHost: true,
    });

    const started = await action(host, "start");
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      prototype: true,
      judgeMode: "DETERMINISTIC_MOCK",
      state: "ANSWERING",
      minimumPlayers: 3,
      minimumValidAnswers: 1,
    });
    expect(started.body.prompt).toEqual(expect.any(String));
    expect(started.body.results).toEqual([]);

    for (const [participant, answer] of [
      [host, "설명서를 접어서 구조 신호를 보낸다"],
      [second, "설명서가 사실 무인도 탈출 지도였다"],
      [third, "반품 신청서로 종이비행기를 만든다"],
    ] as const) {
      const submitted = await action(participant, "answer", { answer });
      expect(submitted.response.status).toBe(200);
      expect(submitted.body.state).toBe("ANSWERING");
      expect(JSON.stringify(submitted.body)).not.toContain(answer);
    }

    const judged = await action(host, "judge");
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      competitionRank: 1,
      stars: 5,
      goalFlip: expect.any(Number),
      wit: expect.any(Number),
      surpriseFit: expect.any(Number),
      concise: expect.any(Number),
      feedback: expect.any(String),
    });
    expect(judged.body.results.map((row: any) => row.total)).toEqual(
      [...judged.body.results.map((row: any) => row.total)].sort(
        (left, right) => right - left,
      ),
    );

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(snapshot.response.status).toBe(200);
    expect(snapshot.body.results).toEqual(judged.body.results);
  });

  it("automatically publishes results when the answer deadline alarm fires", async () => {
    const host = await create("자동판정방장");
    const second = await join(host.roomCode, "자동판정둘째");
    const third = await join(host.roomCode, "자동판정셋째");

    expect((await action(host, "start")).response.status).toBe(200);
    for (const [participant, answer] of [
      [host, "월요일이 먼저 사표를 냈다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const scheduled = await room.getDebugSnapshot();
    expect(scheduled.dueEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventKind: "PROTOTYPE_ROUND_DEADLINE",
          scopeId: "prototype-round-1",
        }),
      ]),
    );
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.response.status).toBe(200);
    expect(snapshot.body.state).toBe("RESULTS");
    expect(snapshot.body.results).toHaveLength(1);
    expect(snapshot.body.results[0]).toMatchObject({
      participantId: host.participantId,
      competitionRank: 1,
      stars: 5,
    });
    expect(snapshot.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: second.participantId,
          totalStars: 0,
          submitted: false,
        }),
        expect.objectContaining({
          participantId: third.participantId,
          totalStars: 0,
          submitted: false,
        }),
      ]),
    );
  });

  it("keeps separate 20-card no-repeat windows for SAL and BAL", async () => {
    const host = await create("카드방장");
    await join(host.roomCode, "카드둘");
    await join(host.roomCode, "카드셋");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const servedByGame = new Map<string, string[]>();

    for (const gameId of ["SAL", "BAL"] as const) {
      const served: string[] = [];
      servedByGame.set(gameId, served);
      for (let round = 0; round < 21; round += 1) {
        const started = await action(host, "start", { gameId });
        expect(started.response.status).toBe(200);
        await runInDurableObject(room, async (_instance, state) => {
          const row = state.storage.sql
            .exec<{ prompt_id: string }>(
              "SELECT prompt_id FROM prototype_game WHERE singleton_id = 1",
            )
            .toArray()[0];
          expect(row?.prompt_id).toMatch(new RegExp(`^${gameId}-[0-9]{3}$`));
          served.push(row!.prompt_id);
          state.storage.sql.exec(
            "UPDATE prototype_game SET state = 'LOBBY' WHERE singleton_id = 1",
          );
        });
      }
    }

    expect(new Set(servedByGame.get("SAL"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("BAL"))).toHaveProperty("size", 21);
    await runInDurableObject(room, async (_instance, state) => {
      const counts = state.storage.sql
        .exec<{ game_id: string; count: number }>(
          `SELECT game_id, COUNT(*) AS count FROM prototype_recent_cards
            GROUP BY game_id ORDER BY game_id`,
        )
        .toArray();
      expect(counts).toEqual([
        { game_id: "BAL", count: 20 },
        { game_id: "SAL", count: 20 },
      ]);
    });
  });

  it("plays a complete three-person mock-judged balance trial", async () => {
    const host = await create("재판장");
    const second = await join(host.roomCode, "에이팀");
    const third = await join(host.roomCode, "비팀");

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "BAL" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      optionA: expect.any(String),
      optionB: expect.any(String),
      requiredSubmissionCount: 3,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 10_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 10_000);

    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    expect((await action(second, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const choicesComplete = await action(third, "choice", { side: "B" });
    expect(choicesComplete.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      requiredSubmissionCount: 3,
    });
    expect(choicesComplete.body.myChoice).toBe("B");

    for (const [participant, answer] of [
      [host, "절대 꺼지지 않으면 위급할 때 연락 수단만큼은 보장된다"],
      [second, "핵심 기능이 살아 있으면 충전기를 찾아다닐 필요가 없다"],
      [third, "기능을 전부 쓰는 편익이 무게의 불편보다 훨씬 크다"],
    ] as const) {
      const submitted = await action(participant, "answer", { answer });
      expect(submitted.response.status).toBe(200);
      expect(JSON.stringify(submitted.body)).not.toContain(answer);
    }

    const judged = await action(host, "judge");
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE"]).toContain(judged.body.roundOutcome);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      gameId: "BAL",
      side: expect.stringMatching(/^[AB]$/),
      persuasive: expect.any(Number),
      hardToRebut: expect.any(Number),
      novelAngle: expect.any(Number),
      concisePoint: expect.any(Number),
      isRepresentative: expect.any(Boolean),
      stars: expect.any(Number),
    });
    expect(judged.body.results.filter((row: any) => row.side === "A" && row.isRepresentative))
      .not.toHaveLength(0);
    expect(judged.body.results.filter((row: any) => row.side === "B" && row.isRepresentative))
      .not.toHaveLength(0);
  });

  it("ends a unanimous balance choice without calling the judge", async () => {
    const host = await create("만장일치방장");
    const second = await join(host.roomCode, "만장일치둘");
    const third = await join(host.roomCode, "만장일치셋");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    const finished = await action(third, "choice", { side: "A" });
    expect(finished.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "BAL_UNANIMOUS",
      judgeMode: "DETERMINISTIC_MOCK",
      results: [],
    });
    expect(finished.body.participants.every((participant: any) => participant.totalStars === 0))
      .toBe(true);

    const lobby = await action(host, "lobby");
    expect(lobby.body.state).toBe("LOBBY");
    const switched = await action(host, "start", { gameId: "SAL" });
    expect(switched.body).toMatchObject({ state: "ANSWERING", gameId: "SAL" });
  });

  it("voids a balance trial when too few arguments arrive by the deadline", async () => {
    const host = await create("누락방장");
    const second = await join(host.roomCode, "누락둘");
    const third = await join(host.roomCode, "누락셋");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    expect((await action(third, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "연락 수단이 남는 것이 가장 중요하다" });
    await action(third, "answer", { answer: "모든 기능을 쓸 수 있어야 스마트폰이다" });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "VOID_MIN_ARGUMENTS",
      results: [],
    });
  });

  it("keeps minimum player and host authority on the server", async () => {
    const host = await create("혼자");
    const tooEarly = await action(host, "start");
    expect(tooEarly.response.status).toBe(400);
    expect(tooEarly.body).toEqual({ error: "MIN_PLAYERS" });

    const second = await join(host.roomCode, "비방장");
    await join(host.roomCode, "세명째");
    const nonHost = await action(second, "start");
    expect(nonHost.response.status).toBe(400);
    expect(nonHost.body).toEqual({ error: "NOT_HOST" });
  });

  it("freezes host-ended final standings with common ranks and reconnect recovery", async () => {
    const host = await create("최종방장");
    const second = await join(host.roomCode, "공동일등");
    const third = await join(host.roomCode, "삼등");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 5 WHERE participant_id IN (?, ?)",
        host.participantId,
        second.participantId,
      );
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 1 WHERE participant_id = ?",
        third.participantId,
      );
    });

    const denied = await action(second, "end");
    expect(denied.response.status).toBe(400);
    expect(denied.body).toEqual({ error: "NOT_HOST" });

    const ended = await action(host, "end");
    expect(ended.response.status).toBe(200);
    expect(ended.body.state).toBe("FINAL_RESULTS");
    expect(ended.body.standings).toEqual([
      expect.objectContaining({
        participantId: host.participantId,
        totalStars: 5,
        competitionRank: 1,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        totalStars: 5,
        competitionRank: 1,
      }),
      expect.objectContaining({
        participantId: third.participantId,
        totalStars: 1,
        competitionRank: 3,
      }),
    ]);

    const duplicate = await action(host, "end");
    expect(duplicate.response.status).toBe(200);
    expect(duplicate.body.serverSeq).toBe(ended.body.serverSeq);
    expect(duplicate.body.standings).toEqual(ended.body.standings);
    expect((await action(host, "start", { gameId: "SAL" })).body).toEqual({
      error: "INVALID_STATE",
    });

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_scores SET total_stars = 999 WHERE participant_id = ?",
        third.participantId,
      );
    });
    const reconnected = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(reconnected.response.status).toBe(200);
    expect(reconnected.body.state).toBe("FINAL_RESULTS");
    expect(reconnected.body.standings).toEqual(ended.body.standings);

    const lateJoin = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "늦은입장",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(lateJoin.response.status).toBe(400);
    expect(lateJoin.body).toEqual({ error: "ROOM_CLOSED" });
  });

  it("does not invent a final first place before any star is awarded", async () => {
    const host = await create("무득점방장");
    const ended = await action(host, "end");
    expect(ended.response.status).toBe(200);
    expect(ended.body).toMatchObject({
      state: "FINAL_RESULTS",
      standings: [],
    });
  });

  it("rejects a tampered bearer before exposing a snapshot", async () => {
    const host = await create("토큰검사");
    const tampered = host.token.slice(0, -1) + (host.token.endsWith("0") ? "1" : "0");
    const result = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${tampered}` },
    });
    expect(result.response.status).toBe(401);
    expect(result.body).toEqual({ error: "UNAUTHORIZED" });
  });

  it("keeps production config fail-closed", async () => {
    expect(env.ENVIRONMENT_MODE).toBe("development");
    const disabledEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "disabled",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    await expect(
      handlePrototypeRequest(new Request("https://prototype.test/"), disabledEnv),
    ).resolves.toBeNull();
  });
});
