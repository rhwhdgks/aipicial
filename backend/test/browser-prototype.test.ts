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

async function create(
  displayName: string,
  installId = crypto.randomUUID(),
): Promise<JoinPayload> {
  const { response, body } = await api("/dev/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId,
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(201);
  return body as JoinPayload;
}

async function join(
  code: string,
  displayName: string,
  installId = crypto.randomUUID(),
): Promise<JoinPayload> {
  const { response, body } = await api(`/dev/api/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName,
      installId,
      ageConfirmed: true,
      aiConsentAccepted: true,
    }),
  });
  expect(response.status).toBe(200);
  return body as JoinPayload;
}

async function action(
  participant: JoinPayload,
  name: "start" | "choice" | "answer" | "liar-vote" | "liar-guess" | "photo-consent" | "rhythm-ready" | "rhythm-tap" | "judge" | "lobby" | "end" | "leave",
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

const tinyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

async function uploadPhoto(participant: JoinPayload) {
  const response = await exports.default.fetch(
    `https://prototype.test/dev/api/rooms/${participant.roomCode}/photo`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${participant.token}`,
        "Content-Type": "image/jpeg",
        "X-Photo-Bytes": String(tinyJpeg.length),
      },
      body: tinyJpeg,
    },
  );
  return { response, body: await response.json() as any };
}

describe("browser multiplayer prototype", () => {
  it("serves the single-page playtest only in development mode", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(response.headers.get("Permissions-Policy")).toBe("camera=(self), microphone=()");
    const html = await response.text();
    const embeddedScript = /<script>([\s\S]*)<\/script>/u.exec(html)?.[1];
    expect(embeddedScript).toBeDefined();
    expect(() => new Function(embeddedScript!)).not.toThrow();
    expect(html).toContain("브라우저 프로토타입");
    expect(html).not.toContain("비공개 테스트 암호");
    expect(html).toContain("aipicial-session");
    expect(html).toContain("초대 링크");
    expect(html).toContain("나가기");
    expect(html).toContain("async function decodePhoto(file)");
    expect(html).toContain("photo-capture");
    expect(html).toContain("navigator.mediaDevices.getUserMedia");
    expect(html).toContain('id="cameraPreview"');
    expect(html).toContain("전·후면 전환");
    expect(html).toContain("긴 변 640px 이하 JPEG");
    expect(html).toContain("Math.min(1,640/longest)");
    expect(html).toContain('<button class="game-card" data-game="ACT"');
    expect(html).toContain('<button class="game-card balance" data-game="BAL"');
    expect(html).toContain("지옥의 밸런스게임");
    expect(html).not.toContain("<strong>딸기당근수박참외메론</strong>");
    expect(html).not.toContain('data-game="RHY"');
    expect(html).not.toContain('id="rhythmReady"');
    expect(html).not.toContain("<summary>딸기당근수박참외메론 게임 방법</summary>");
    expect(html).toContain("function rhythmTap(fruitId)");
    expect(html).toContain("function rhythmMultiplayerTap(fruitId)");
    expect(html).toContain("function rhythmFruitSound(id)");
    expect(html).not.toContain("speechSynthesis");
    expect(html).toContain("function syncRhythmMultiplayer()");
    expect(html).toContain("RHYTHM_CONFIG");
    expect(html).toContain("쉼표 경계 구제");
    expect(html).not.toContain("첫 4박 카운트가 끝나면");
    expect(html).toContain("function rhythmGameLayout()");
    expect(html).not.toContain("게임을 시작할 때 한 번 섞이고");
    expect(html).not.toContain("function rhythmFixedLayout()");
    expect(html).toContain("1인 연습은 감점하지 않아요");
    expect(html).not.toContain("AI 밸런스 재판");
    expect(html).not.toContain('<button class="game-card" data-game="SAL"');
    expect(html).not.toContain('<button class="game-card" data-game="LIAR"');
    expect(html).not.toContain('capture="user"');
  });

  it("rejects removed games when the playtest game set is restricted", async () => {
    const host = await create("게임정리방장");
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const restrictedEnv = {
      ...(env as Env),
      PROTOTYPE_ENABLED_GAME_IDS: "ACT,BAL",
    } as Env;
    const start = (gameId: string) => handlePrototypeRequest(
      new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/start`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${host.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ gameId }),
      }),
      restrictedEnv,
    );

    for (const removedGameId of ["SAL", "LIAR", "RHY"]) {
      const response = await start(removedGameId);
      expect(response?.status).toBe(400);
      await expect(response?.json()).resolves.toEqual({ error: "INVALID_GAME" });
    }
    const act = await start("ACT");
    expect(act?.status).toBe(200);
  });

  it("runs a server-authoritative multiplayer rhythm turn and deducts the first failure", async () => {
    const host = await create("리듬방장");
    const guest = await join(host.roomCode, "리듬손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const beforeReady = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(beforeReady.status).toBe("NOT_READY");
    expect((await room.setPrototypeRhythmReady({
      participantId: host.participantId,
      ready: true,
    })).status).toBe("OK");
    expect((await room.setPrototypeRhythmReady({
      participantId: guest.participantId,
      ready: true,
    })).status).toBe("OK");

    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    if (started.status !== "OK" || started.snapshot.rhythm === null) return;
    const first = started.snapshot.rhythm;
    expect(started.snapshot.state).toBe("PLAYING");
    expect(first.currentParticipantId).toBe(host.participantId);
    expect(first.layout).toHaveLength(5);
    expect(new Set(first.layout).size).toBe(5);
    await runInDurableObject(room, async (_instance, state) => {
      expect(await state.storage.getAlarm()).toBe(
        first.turnStartAtMs + 3 * 600 + 330 + 750,
      );
    });

    const strawberryAt = first.turnStartAtMs + 3 * 600;
    const hit = await room.submitPrototypeRhythmTap({
      participantId: host.participantId,
      turnId: first.turnId,
      fruit: "STRAWBERRY",
      sequenceNo: 1,
      inputAtMs: strawberryAt,
      serverNowMs: strawberryAt,
    });
    expect(hit.status).toBe("OK");
    if (hit.status !== "OK" || hit.snapshot.rhythm === null) return;
    expect(hit.snapshot.rhythm.currentParticipantId).toBe(guest.participantId);
    expect(hit.snapshot.rhythm.level).toBe(2);
    expect(hit.snapshot.rhythm.completedTurns).toBe(1);
    expect(hit.snapshot.rhythm.layout).toEqual(first.layout);

    const replay = await room.submitPrototypeRhythmTap({
      participantId: host.participantId,
      turnId: first.turnId,
      fruit: "STRAWBERRY",
      sequenceNo: 1,
      inputAtMs: strawberryAt,
      serverNowMs: strawberryAt,
    });
    expect(replay.status).toBe("OK");

    const second = hit.snapshot.rhythm;
    const wrongAt = second.turnStartAtMs + 2 * 600;
    const failed = await room.submitPrototypeRhythmTap({
      participantId: guest.participantId,
      turnId: second.turnId,
      fruit: "CARROT",
      sequenceNo: 1,
      inputAtMs: wrongAt,
      serverNowMs: wrongAt,
    });
    expect(failed.status).toBe("OK");
    if (failed.status !== "OK") return;
    expect(failed.snapshot.state).toBe("RESULTS");
    expect(failed.snapshot.roundOutcome).toBe("RHY_FAILED");
    expect(failed.snapshot.rhythm?.failedParticipantId).toBe(guest.participantId);
    expect(failed.snapshot.rhythm?.failureReason).toBe("WRONG_FRUIT");
    expect(
      failed.snapshot.standings.find((row) => row.participantId === guest.participantId)
        ?.totalStars,
    ).toBe(-1);
    const rematch = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: wrongAt + 1,
    });
    expect(rematch.status).toBe("OK");
    if (rematch.status === "OK") {
      expect(rematch.snapshot.rhythm?.layout).not.toEqual(first.layout);
    }
  });

  it("pauses rhythm for ten-second reconnect grace and voids without deduction after expiry", async () => {
    const host = await create("리듬복귀방장");
    const guest = await join(host.roomCode, "리듬복귀손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await room.setPrototypeRhythmReady({ participantId: host.participantId, ready: true });
    await room.setPrototypeRhythmReady({ participantId: guest.participantId, ready: true });
    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    if (started.status !== "OK" || started.snapshot.rhythm === null) return;
    const originalTurnStart = started.snapshot.rhythm.turnStartAtMs;

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "rhythm disconnect");
    });
    const paused = await room.getPrototypeSnapshot(guest.participantId);
    expect(paused?.rhythm).toEqual(expect.objectContaining({
      phase: "PAUSED",
      reconnectParticipantId: host.participantId,
    }));
    expect((paused?.rhythm?.reconnectDeadlineMs ?? 0) - Date.now())
      .toBeGreaterThanOrEqual(9_000);

    const reconnect = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(host.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(reconnect.status).toBe(101);
    reconnect.webSocket?.accept();
    const resumed = await room.getPrototypeSnapshot(guest.participantId);
    expect(resumed?.rhythm?.phase).toBe("PLAYING");
    expect(resumed?.rhythm?.turnStartAtMs).toBeGreaterThanOrEqual(originalTurnStart);

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 1,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "rhythm disconnect again");
      const expiredAt = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_rhythm_game SET reconnect_deadline_ms = ?
          WHERE reconnect_participant_id = ?`,
        expiredAt,
        host.participantId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_RHYTHM_RECONNECT' AND scope_id = ?`,
        expiredAt,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const voided = await room.getPrototypeSnapshot(guest.participantId);
    expect(voided?.state).toBe("RESULTS");
    expect(voided?.roundOutcome).toBe("RHY_VOID_DISCONNECT");
    expect(
      voided?.standings.find((row) => row.participantId === host.participantId)
        ?.totalStars,
    ).toBe(0);
  });

  it("ends a rhythm round as missing when the authoritative beat deadline expires", async () => {
    const host = await create("리듬누락방장");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await room.setPrototypeRhythmReady({ participantId: host.participantId, ready: true });
    const started = await room.startPrototypeRound({
      participantId: host.participantId,
      gameId: "RHY",
      serverNowMs: Date.now(),
    });
    expect(started.status).toBe("OK");
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_RHYTHM_BEAT_DEADLINE'`,
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const result = await room.getPrototypeSnapshot(host.participantId);
    expect(result?.state).toBe("RESULTS");
    expect(result?.roundOutcome).toBe("RHY_FAILED");
    expect(result?.rhythm?.failureReason).toBe("MISSING");
    expect(result?.standings[0]?.totalStars).toBe(-1);
  });

  it("requires consent but no admission password to create a room", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const developmentEnv: Env = {
      ...env,
      ENVIRONMENT_MODE: "development",
      PROTOTYPE_JUDGE_MODE: "mock",
      PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
      SESSION_RECEIPT_HMAC_KEY:
        "vitest-only-session-receipt-key-32-bytes-minimum",
    };
    const request = () => new Request("https://prototype.test/dev/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "초대손님",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    const missingConsent = await handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "미동의",
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: false,
        }),
      }),
      developmentEnv,
    );
    expect(missingConsent?.status).toBe(400);
    await expect(missingConsent?.json()).resolves.toEqual({
      error: "PLAYTEST_CONSENT_REQUIRED",
    });
    const allowed = await handlePrototypeRequest(
      request(),
      developmentEnv,
    );
    expect(allowed?.status).toBe(201);
  });

  it("plays one complete three-person mock-judged SAL round", async () => {
    const host = await create("호스트");
    const second = await join(host.roomCode, "두번째");
    const third = await join(host.roomCode, "세번째");

    expect(host.snapshot.participants[0]).toMatchObject({
      participantId: host.participantId,
      isHost: true,
    });

    const beforeStartMs = Date.now();
    const started = await action(host, "start");
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      prototype: true,
      judgeMode: "DETERMINISTIC_MOCK",
      state: "ANSWERING",
      minimumPlayers: 1,
      minimumValidAnswers: 1,
    });
    expect(started.body.prompt).toEqual(expect.any(String));
    expect(started.body.results).toEqual([]);
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 30_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 30_000);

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

  it("keeps separate 20-card no-repeat windows for SAL, ACT, and BAL", async () => {
    const host = await create("카드방장");
    await join(host.roomCode, "카드둘");
    await join(host.roomCode, "카드셋");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const servedByGame = new Map<string, string[]>();

    for (const gameId of ["SAL", "ACT", "BAL"] as const) {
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
          const expectedCardId = gameId === "BAL"
            ? /^HB-[RSPFXC][0-9]{2}$/
            : new RegExp(`^${gameId}-[0-9]{3}$`);
          expect(row?.prompt_id).toMatch(expectedCardId);
          served.push(row!.prompt_id);
          state.storage.sql.exec(
            "UPDATE prototype_game SET state = 'LOBBY' WHERE singleton_id = 1",
          );
        });
      }
    }

    expect(new Set(servedByGame.get("SAL"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("ACT"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("BAL"))).toHaveProperty("size", 21);
    await runInDurableObject(room, async (_instance, state) => {
      const counts = state.storage.sql
        .exec<{ game_id: string; count: number }>(
          `SELECT game_id, COUNT(*) AS count FROM prototype_recent_cards
            GROUP BY game_id ORDER BY game_id`,
        )
        .toArray();
      expect(counts).toEqual([
        { game_id: "ACT", count: 20 },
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
    const beforeArgumentsMs = Date.now();
    const choicesComplete = await action(third, "choice", { side: "B" });
    const afterArgumentsMs = Date.now();
    expect(choicesComplete.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      requiredSubmissionCount: 3,
    });
    expect(choicesComplete.body.myChoice).toBe("B");
    expect(choicesComplete.body.deadlineMs).toBeGreaterThanOrEqual(
      beforeArgumentsMs + 30_000,
    );
    expect(choicesComplete.body.deadlineMs).toBeLessThanOrEqual(
      afterArgumentsMs + 30_000,
    );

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

  it("judges a two-person balance trial with one argument per side", async () => {
    const host = await create("2인재판장");
    const second = await join(host.roomCode, "2인상대");

    const started = await action(host, "start", { gameId: "BAL" });
    expect(started.body).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      requiredSubmissionCount: 2,
    });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const split = await action(second, "choice", { side: "B" });
    expect(split.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 2,
    });

    expect((await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" }))
      .response.status).toBe(200);
    expect((await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" }))
      .response.status).toBe(200);
    const judged = await action(host, "judge");

    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(["BAL_A_WINS", "BAL_B_WINS", "BAL_TIE"]).toContain(judged.body.roundOutcome);
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        side: "A",
        isRepresentative: true,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        side: "B",
        isRepresentative: true,
      }),
    ]));
  });

  it("uploads, judges, privately reveals, and deletes an ACT photo round", async () => {
    const host = await create("연기방장");
    const second = await join(host.roomCode, "연기둘째");
    const third = await join(host.roomCode, "연기셋째");

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "ACT" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "CAPTURING",
      gameId: "ACT",
      requiredSubmissionCount: 3,
      myPhotoConsentAccepted: false,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 45_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 45_000);

    const withoutConsent = await uploadPhoto(host);
    expect(withoutConsent.response.status).toBe(400);
    expect(withoutConsent.body).toEqual({ error: "PHOTO_CONSENT_REQUIRED" });

    for (const participant of [host, second, third]) {
      const consented = await action(participant, "photo-consent", { accepted: true });
      expect(consented.response.status).toBe(200);
      expect(consented.body.myPhotoConsentAccepted).toBe(true);
      const uploaded = await uploadPhoto(participant);
      expect(uploaded.response.status).toBe(200);
      expect(uploaded.body.state).toBe("CAPTURING");
    }
    const duplicate = await uploadPhoto(host);
    expect(duplicate.response.status).toBe(400);
    expect(duplicate.body).toEqual({ error: "ALREADY_SUBMITTED" });

    const judged = await action(host, "judge");
    expect(judged.response.status).toBe(200);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
      judgeMode: "DETERMINISTIC_MOCK",
    });
    expect(judged.body.photoRevealDeadlineMs).toEqual(expect.any(Number));
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results[0]).toMatchObject({
      gameId: "ACT",
      competitionRank: 1,
      topicClear: expect.any(Number),
      expression: expect.any(Number),
      creativeFun: expect.any(Number),
      photoAvailable: true,
      excluded: false,
    });

    const photoResponse = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(photoResponse.status).toBe(200);
    expect(photoResponse.headers.get("Cache-Control")).toContain("no-store");
    expect(new Uint8Array(await photoResponse.arrayBuffer())).toEqual(tinyJpeg);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>(
          "SELECT object_key FROM prototype_photos WHERE state = 'STORED' ORDER BY object_key",
        )
        .toArray()
        .map((row) => row.object_key);
    });
    expect(objectKeys).toHaveLength(3);
    await expect(env.PROTOTYPE_PHOTOS.head(objectKeys[0]!)).resolves.not.toBeNull();

    expect((await action(host, "lobby")).response.status).toBe(200);
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
    const afterDelete = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(afterDelete.status).toBe(404);
  });

  it("voids and deletes an ACT round with fewer than three photos", async () => {
    const host = await create("사진부족방장");
    await join(host.roomCode, "사진부족둘째");
    await join(host.roomCode, "사진부족셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKey = "";
    await runInDurableObject(room, async (_instance, state) => {
      objectKey = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos LIMIT 1")
        .toArray()[0]!.object_key;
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
      gameId: "ACT",
      roundOutcome: "VOID_MIN_PHOTOS",
      photoRevealDeadlineMs: null,
      results: [],
    });
    await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
  });

  it("lets an ACT upload that started before the deadline finish during its grace window", async () => {
    const host = await create("느린연기업로드");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredDeadlineMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredDeadlineMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredDeadlineMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const deferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(deferred.body.state).toBe("CAPTURING");
    await runInDurableObject(room, async (_instance, state) => {
      const retry = state.storage.sql
        .exec<{ due_at_ms: number; payload_json: string }>(
          "SELECT due_at_ms, payload_json FROM due_events WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        )
        .toArray()[0];
      expect(retry?.due_at_ms).toBeGreaterThan(Date.now());
      expect(retry?.payload_json).toContain("CAPTURING_UPLOAD_GRACE");
    });

    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    const finalized = await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    });
    expect(finalized.status).toBe("OK");
    const judged = await action(host, "judge");
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
  });

  it("finishes a LIAR round when an in-flight upload never completes its grace window", async () => {
    const host = await create("느린라이어업로드");
    expect((await action(host, "start", { gameId: "LIAR" })).response.status).toBe(200);
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredDeadlineMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredDeadlineMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredDeadlineMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_photos SET created_at_ms = ? WHERE upload_id = ?",
        Date.now() - 6_000,
        claim.uploadId,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const result = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(result.body).toMatchObject({
      state: "RESULTS",
      gameId: "LIAR",
      roundOutcome: "LIAR_PHOTO_MISSING",
    });
  });

  it("expires ACT result photos after the private reveal window", async () => {
    const host = await create("사진만료방장");
    const second = await join(host.roomCode, "사진만료둘째");
    const third = await join(host.roomCode, "사진만료셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    for (const participant of [host, second, third]) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await action(host, "judge")).body.roundOutcome).toBe("SCORED");

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos")
        .toArray()
        .map((row) => row.object_key);
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_PHOTO_EXPIRE'",
        Date.now() - 1,
      );
      state.storage.sql.exec(
        "UPDATE prototype_game SET photo_reveal_deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body.photoRevealDeadlineMs).toBeNull();
    expect(snapshot.body.results.every((row: any) => row.photoAvailable === false)).toBe(true);
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
  });

  it("plays a four-person job liar round through photos, vote, and wrong guess", async () => {
    const host = await create("라이어방장");
    const second = await join(host.roomCode, "라이어둘째");
    const third = await join(host.roomCode, "라이어셋째");
    const fourth = await join(host.roomCode, "라이어넷째");
    const players = [host, second, third, fourth];

    const started = await action(host, "start", { gameId: "LIAR" });
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "CAPTURING",
      gameId: "LIAR",
      requiredSubmissionCount: 4,
    });
    expect(started.body.myLiarJob).toEqual(expect.any(String));
    expect(started.body.optionA).toBeNull();
    expect(started.body.optionB).toBeNull();
    expect(started.body.liarRolesRevealed).toBe(false);

    for (const participant of players) {
      expect((await action(participant, "photo-consent", { accepted: true })).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const discussed = await action(host, "judge");
    expect(discussed.body).toMatchObject({
      state: "DISCUSSING",
      gameId: "LIAR",
      judgeMode: "DETERMINISTIC_MOCK",
      liarRolesRevealed: false,
    });

    const discussionPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(discussionPhoto.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let liarParticipantId = "";
    await runInDurableObject(room, async (_instance, state) => {
      liarParticipantId = state.storage.sql
        .exec<{ liar_participant_id: string }>(
          "SELECT liar_participant_id FROM prototype_liar_roles LIMIT 1",
        )
        .toArray()[0]!.liar_participant_id;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const voting = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(voting.body).toMatchObject({ state: "VOTING", requiredSubmissionCount: 4 });

    for (const participant of players) {
      const targetParticipantId = participant.participantId === liarParticipantId
        ? players.find((candidate) => candidate.participantId !== liarParticipantId)!.participantId
        : liarParticipantId;
      const voted = await action(participant, "liar-vote", { targetParticipantId });
      expect(voted.response.status).toBe(200);
    }

    const liar = players.find((participant) => participant.participantId === liarParticipantId)!;
    const guessing = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${liar.token}` },
    });
    expect(guessing.body).toMatchObject({
      state: "GUESSING",
      liarAccusedParticipantId: liarParticipantId,
      liarRolesRevealed: false,
    });
    const guessed = await action(liar, "liar-guess", { guess: "완전히 다른 직업" });
    expect(guessed.response.status).toBe(200);
    expect(guessed.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "LIAR_CAUGHT_WRONG",
      liarRolesRevealed: true,
    });
    expect(guessed.body.results).toHaveLength(4);
    expect(guessed.body.results.find((row: any) => row.participantId === liarParticipantId))
      .toMatchObject({ isLiar: true, stars: 0, assignedJob: expect.any(String) });
    expect(guessed.body.results.filter((row: any) => row.isLiar === false))
      .toHaveLength(3);
    expect(guessed.body.results.filter((row: any) => row.isLiar === false))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ stars: 3, assignedJob: expect.any(String) }),
      ]));
  });

  it("lets AI oppose a unanimous balance choice and ranks the rebuttals", async () => {
    const host = await create("만장일치방장");
    const second = await join(host.roomCode, "만장일치둘");
    const third = await join(host.roomCode, "만장일치셋");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    const challenged = await action(third, "choice", { side: "A" });
    expect(challenged.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      judgeMode: "DETERMINISTIC_MOCK",
      prompt: expect.any(String),
      requiredSubmissionCount: 3,
    });
    for (const [participant, answer] of [
      [host, "AI 주장은 결정적인 비용을 빠뜨렸다"],
      [second, "반대편 장점은 예외 상황에서만 성립한다"],
      [third, "우리 선택은 매일 얻는 이득이 더 크다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }
    const finished = await action(host, "judge");
    expect(finished.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "BAL_AI_CHALLENGE",
      prompt: challenged.body.prompt,
    });
    expect(finished.body.results).toHaveLength(3);
    expect(finished.body.results.filter((row: any) => row.isRepresentative))
      .not.toHaveLength(0);
    expect(finished.body.results.filter((row: any) => row.isRepresentative)
      .every((row: any) => row.stars === 5)).toBe(true);
    expect(finished.body.results.filter((row: any) => !row.isRepresentative)
      .every((row: any) => row.stars === 1)).toBe(true);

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

  it("keeps game start authority on the host", async () => {
    const host = await create("방장");
    const second = await join(host.roomCode, "비방장");
    const nonHost = await action(second, "start");
    expect(nonHost.response.status).toBe(400);
    expect(nonHost.body).toEqual({ error: "NOT_HOST" });
  });

  it("runs SAL, ACT, and BAL with one participant", async () => {
    const salHost = await create("혼자한줄");
    const salStarted = await action(salHost, "start", { gameId: "SAL" });
    expect(salStarted.body).toMatchObject({
      state: "ANSWERING",
      gameId: "SAL",
      minimumPlayers: 1,
      requiredSubmissionCount: 1,
    });
    expect((await action(salHost, "answer", { answer: "혼자서도 이 한 줄은 살아남는다" }))
      .response.status).toBe(200);
    const salResult = await action(salHost, "judge");
    expect(salResult.body).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    expect(salResult.body.results).toEqual([
      expect.objectContaining({ participantId: salHost.participantId, competitionRank: 1 }),
    ]);

    const actHost = await create("혼자연기");
    expect((await action(actHost, "start", { gameId: "ACT" })).body).toMatchObject({
      state: "CAPTURING",
      requiredSubmissionCount: 1,
    });
    expect((await action(actHost, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(actHost)).response.status).toBe(200);
    const actResult = await action(actHost, "judge");
    expect(actResult.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
    expect(actResult.body.results).toEqual([
      expect.objectContaining({
        participantId: actHost.participantId,
        competitionRank: 1,
        photoAvailable: true,
      }),
    ]);

    const balanceHost = await create("혼자재판");
    expect((await action(balanceHost, "start", { gameId: "BAL" })).body).toMatchObject({
      state: "CHOOSING",
      requiredSubmissionCount: 1,
    });
    const balanceResult = await action(balanceHost, "choice", { side: "A" });
    expect(balanceResult.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      prompt: expect.any(String),
      requiredSubmissionCount: 1,
    });
    expect((await action(balanceHost, "answer", { answer: "AI 주장보다 내 선택이 실용적이다" }))
      .response.status).toBe(200);
    const soloBalanceJudged = await action(balanceHost, "judge");
    expect(soloBalanceJudged.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "BAL_AI_CHALLENGE",
    });
    expect(soloBalanceJudged.body.results).toEqual([
      expect.objectContaining({
        participantId: balanceHost.participantId,
        isRepresentative: true,
        stars: 5,
      }),
    ]);
  });

  it("runs a solo job liar round by skipping the vote", async () => {
    const host = await create("혼자라이어");
    const started = await action(host, "start", { gameId: "LIAR" });
    expect(started.body).toMatchObject({
      state: "CAPTURING",
      gameId: "LIAR",
      requiredSubmissionCount: 1,
      myLiarJob: expect.any(String),
    });
    expect((await action(host, "photo-consent", { accepted: true })).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);
    expect((await action(host, "judge")).body.state).toBe("DISCUSSING");

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let majorityJob = "";
    await runInDurableObject(room, async (_instance, state) => {
      majorityJob = state.storage.sql
        .exec<{ majority_job: string }>(
          "SELECT majority_job FROM prototype_liar_roles LIMIT 1",
        )
        .toArray()[0]!.majority_job;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    const guessing = await action(host, "judge");
    expect(guessing.body).toMatchObject({
      state: "GUESSING",
      requiredSubmissionCount: 1,
      liarAccusedParticipantId: host.participantId,
    });

    const result = await action(host, "liar-guess", { guess: majorityJob });
    expect(result.body).toMatchObject({
      state: "RESULTS",
      gameId: "LIAR",
      roundOutcome: "LIAR_CAUGHT_CORRECT",
      liarRolesRevealed: true,
    });
    expect(result.body.results).toEqual([
      expect.objectContaining({
        participantId: host.participantId,
        isLiar: true,
        effectiveVoteTargetId: host.participantId,
        voteMissing: false,
        stars: 5,
      }),
    ]);
  });

  it("transfers host authority, preserves accepted input, and allows re-entry", async () => {
    const hostInstallId = crypto.randomUUID();
    const host = await create("이전방장", hostInstallId);
    const second = await join(host.roomCode, "새방장");
    const third = await join(host.roomCode, "셋째");

    expect((await action(host, "start", { gameId: "SAL" })).response.status).toBe(200);
    for (const [participant, answer] of [
      [host, "먼저 제출한 답은 나가도 살아남는다"],
      [second, "방장 권한은 다음 사람에게 넘어간다"],
      [third, "셋째 답변도 그대로 판정에 들어간다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const left = await action(host, "leave");
    expect(left.response.status).toBe(200);
    expect(left.body).toEqual({ left: true });

    const oldToken = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(oldToken.response.status).toBe(404);

    const transferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(transferred.response.status).toBe(200);
    expect(transferred.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: false,
          left: true,
          submitted: true,
        }),
        expect.objectContaining({
          participantId: second.participantId,
          isHost: true,
          left: false,
        }),
      ]),
    );

    const judged = await action(second, "judge");
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId }),
      ]),
    );
    expect(judged.body.standings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, left: true }),
      ]),
    );

    expect((await action(second, "lobby")).body.state).toBe("LOBBY");
    const rejoined = await join(host.roomCode, "이전방장", hostInstallId);
    expect(rejoined.participantId).not.toBe(host.participantId);
    expect(rejoined.snapshot.participants.filter((participant: any) => !participant.left))
      .toHaveLength(3);
    expect(rejoined.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, left: true }),
        expect.objectContaining({ participantId: rejoined.participantId, left: false }),
        expect.objectContaining({ participantId: second.participantId, isHost: true }),
      ]),
    );
    expect((await action(second, "start", { gameId: "SAL" })).response.status).toBe(200);
  });

  it("releases an eight-player seat when a participant leaves", async () => {
    const host = await create("만원방장");
    const guests: JoinPayload[] = [];
    for (let index = 1; index <= 7; index += 1) {
      guests.push(await join(host.roomCode, `손님${index}`));
    }
    const leaving = guests[6]!;
    expect((await action(leaving, "leave")).body).toEqual({ left: true });
    expect((await action(leaving, "leave")).body).toEqual({ left: true });

    const replacement = await join(host.roomCode, "교체손님");
    expect(replacement.snapshot.participants.filter((participant: any) => !participant.left))
      .toHaveLength(8);
    expect(replacement.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: leaving.participantId, left: true }),
        expect.objectContaining({ participantId: replacement.participantId, left: false }),
      ]),
    );
  });

  it("restores a null host when the first eligible participant re-enters", async () => {
    const installId = crypto.randomUUID();
    const host = await create("홀로방장", installId);
    expect((await action(host, "leave")).body).toEqual({ left: true });

    const rejoined = await join(host.roomCode, "홀로방장", installId);
    expect(rejoined.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, left: true, isHost: false }),
        expect.objectContaining({
          participantId: rejoined.participantId,
          left: false,
          isHost: true,
        }),
      ]),
    );
  });

  it("gives a disconnected host 30 seconds before transferring authority", async () => {
    const host = await create("연결방장");
    const second = await join(host.roomCode, "연결둘째");
    await join(host.roomCode, "연결셋째");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "test disconnect");
      const participant = state.storage.sql
        .exec<{ presence: string }>(
          "SELECT presence FROM participants WHERE participant_id = ?",
          host.participantId,
        )
        .toArray()[0];
      expect(participant?.presence).toBe("DISCONNECTED_GRACE");
      const due = state.storage.sql
        .exec<{ due_at_ms: number }>(
          `SELECT due_at_ms FROM due_events
            WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
          host.participantId,
        )
        .toArray()[0];
      expect(due?.due_at_ms).toBeGreaterThanOrEqual(Date.now() + 29_000);
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        Date.now() - 1,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });

    const duringGrace = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(duringGrace.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: false,
        }),
        expect.objectContaining({ participantId: second.participantId, isHost: false }),
      ]),
    );

    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const transferred = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(transferred.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, isHost: false }),
        expect.objectContaining({ participantId: second.participantId, isHost: true }),
      ]),
    );
  });

  it("cancels host transfer when the same session reconnects during grace", async () => {
    const host = await create("복귀방장");
    const second = await join(host.roomCode, "복귀둘째");
    await join(host.roomCode, "복귀셋째");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "temporary disconnect");
    });

    const response = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(host.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(response.status).toBe(101);
    response.webSocket?.accept();

    await runInDurableObject(room, async (_instance, state) => {
      const participant = state.storage.sql
        .exec<{ presence: string; prototype_socket_generation: number }>(
          `SELECT presence, prototype_socket_generation FROM participants
            WHERE participant_id = ?`,
          host.participantId,
        )
        .toArray()[0];
      expect(participant).toEqual({
        presence: "CONNECTED",
        prototype_socket_generation: 1,
      });
      const pendingTransfers = state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM due_events
            WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
          host.participantId,
        )
        .toArray()[0]?.count;
      expect(pendingTransfers).toBe(0);
    });

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${second.token}` },
    });
    expect(snapshot.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: true,
        }),
        expect.objectContaining({ participantId: second.participantId, isHost: false }),
      ]),
    );
    response.webSocket?.close(1000, "test complete");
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
