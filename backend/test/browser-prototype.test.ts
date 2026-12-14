import { env, exports } from "cloudflare:workers";
import { reset, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  normalizePrototypeCode,
  prototypeRoomHandle,
} from "../src/prototype/orchestrator";
import { prototypeStrictLimit } from "../src/prototype/router";
import { PROTOTYPE_MAX_PLAYERS } from "../src/prototype/contracts";
import { PROTOTYPE_BAL_CARDS } from "../src/prototype/cards";
import { prototypeResultRevealStepMs, prototypeRevealBatchSizes } from "../src/prototype/result-reveal";
import { initializeRoomSchema, ROOM_SCHEMA_VERSION } from "../src/room/schema";
import { prototypeAiRoundQuotaKey } from "../src/room/room-do";

interface JoinPayload {
  roomCode: string;
  participantId: string;
  token: string;
  snapshot: {
    state: string;
    participants: Array<{
      participantId: string;
      displayName: string;
      seatOrdinal: number;
      isHost: boolean;
      left: boolean;
    }>;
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

/**
 * PIC judges itself once the last answer lands or the answer deadline fires,
 * so tests wait for RESULTS instead of calling judge. The staged reveal is
 * then backdated so every row is public in the returned snapshot.
 */
async function autoJudgedResults(participant: JoinPayload) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const snapshot = await api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${participant.token}` },
    });
    if (snapshot.body.state === "RESULTS") {
      await runInDurableObject(prototypeRoomHandle(env as Env, participant.roomCode), async (_instance, state) => {
        state.storage.sql.exec(
          "UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1",
          Date.now() - 100_000,
        );
      });
      return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
        headers: { Authorization: `Bearer ${participant.token}` },
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("PIC autojudge did not reach RESULTS");
}

async function action(
  participant: JoinPayload,
  name: "start" | "choice" | "answer" | "photo-consent" | "judge" | "lobby" | "end" | "leave",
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

async function roomSnapshot(participant: JoinPayload) {
  return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
    headers: { Authorization: `Bearer ${participant.token}` },
  });
}

async function photoConsent(participant: JoinPayload, accepted = true) {
  const { body: { gameId, roundId } } = await roomSnapshot(participant);
  return action(participant, "photo-consent", { accepted, gameId, roundId });
}

const tinyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

async function uploadPhoto(participant: JoinPayload, reviewedRound?: string) {
  const response = await exports.default.fetch(
    `https://prototype.test/dev/api/rooms/${participant.roomCode}/photo`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${participant.token}`,
        "Content-Type": "image/jpeg",
        "X-Photo-Bytes": String(tinyJpeg.length),
        ...(reviewedRound ? { "X-Photo-Reviewed-Round": reviewedRound } : {}),
      },
      body: tinyJpeg,
    },
  );
  return { response, body: await response.json() as any };
}

async function advanceActPreparation(participant: JoinPayload) {
  const room = prototypeRoomHandle(env as Env, participant.roomCode);
  const transitionAtMs = Date.now() - 1;
  await runInDurableObject(room, async (_instance, state) => {
    state.storage.sql.exec(
      "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1 AND state = 'PREPARING'",
      transitionAtMs,
    );
    state.storage.sql.exec(
      `UPDATE due_events SET due_at_ms = ?
        WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
      transitionAtMs,
    );
    await state.storage.setAlarm(Date.now() + 1_000);
  });
  await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
  return api(`/dev/api/rooms/${participant.roomCode}/snapshot`, {
    headers: { Authorization: `Bearer ${participant.token}` },
  });
}

async function advanceResultReveal(
  participant: JoinPayload,
  elapsedSinceRevealMs: number,
) {
  const room = prototypeRoomHandle(env as Env, participant.roomCode);
  const judgedAtMs = Date.now() - 3_000 - Math.max(0, elapsedSinceRevealMs);
  await runInDurableObject(room, async (_instance, state) => {
    const actRevealCount = state.storage.sql
      .exec<{ count: number }>(
        `SELECT COUNT(*) AS count FROM prototype_act_results
          WHERE result_reason = 'SCORED'`,
      )
      .toArray()[0]?.count ?? 0;
    const actRevealStepMs = prototypeResultRevealStepMs({
      gameId: "ACT",
      revealAtMs: judgedAtMs + 3_000,
      photoRevealDeadlineMs: null,
      totalCount: actRevealCount,
    });
    state.storage.sql.exec(
      `UPDATE prototype_game
          SET judged_at_ms = ?,
              photo_reveal_deadline_ms = CASE
                WHEN game_id = 'ACT' AND photo_reveal_deadline_ms IS NOT NULL
                THEN ?
                ELSE photo_reveal_deadline_ms
              END
        WHERE singleton_id = 1 AND state = 'RESULTS'`,
      judgedAtMs,
      judgedAtMs + 3_000 + actRevealStepMs * prototypeRevealBatchSizes("ACT", actRevealCount).length + 30_000,
    );
  });
  return roomSnapshot(participant);
}

async function completeResultReveal(participant: JoinPayload) {
  // Final upload acceptance can precede the background judge's result commit.
  const pending = await vi.waitFor(async () => {
    const snapshot = await roomSnapshot(participant);
    expect(snapshot.body.state).toBe("RESULTS");
    return snapshot;
  }, { timeout: 2_000, interval: 20 });
  expect(pending.body.resultRevealStepMs).toEqual(expect.any(Number));
  expect(pending.body.resultRevealTotalCount).toEqual(expect.any(Number));
  return advanceResultReveal(
    participant,
    pending.body.resultRevealStepMs * prototypeRevealBatchSizes(pending.body.gameId, pending.body.resultRevealTotalCount).length,
  );
}

describe("browser multiplayer prototype", () => {
  afterEach(async () => {
    // Workers storage is isolated per file, not per test. Dispose old rooms
    // and their alarms before another case starts creating rooms.
    await reset();
  });

  it("creates four-digit numeric room codes and accepts existing room links", async () => {
    expect(normalizePrototypeCode(" 0012 ")).toBe("0012");
    expect(normalizePrototypeCode("0000")).toBe("0000");
    expect(normalizePrototypeCode(" ab12 ")).toBe("AB12");
    expect(normalizePrototypeCode("ABC1")).toBe("ABC1");
    expect(normalizePrototypeCode("ab12c3")).toBeNull();
    expect(normalizePrototypeCode("ABC12")).toBeNull();

    const created = await create("네자리방");
    expect(created.roomCode).toMatch(/^[0-9]{4}$/u);

    // Consent stays one checkbox, blocks entry until checked, and sends both confirmations.
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    expect(html).toContain('id="baseConsent" type="checkbox"');
    expect(html).toContain("if(!consent.checked){toast('성인 확인과 Gemini 전송 동의가 필요해요.')");
    expect(html).toContain("ageConfirmed:true");
    expect(html).toContain("aiConsentAccepted:true");
  });

  it("serves the single-page playtest only in development mode", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(response.headers.get("Permissions-Policy")).toBe("camera=(self), microphone=()");
    const html = await response.text();
    const embeddedScript = /<script>([\s\S]*)<\/script>/u.exec(html)?.[1];
    expect(embeddedScript).toBeDefined();
    expect(() => new Function(embeddedScript!)).not.toThrow();
    // The page's look and copy change often; check only that its main regions are there.
    expect(html).toContain("<title>AI피셜</title>");
    for (const id of ["landing", "entryPanel", "room", "game", "rulesDialog", "toast"]) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it("counts, trims, accepts 50 combined balance graphemes and rejects 51", async () => {
    const page = await exports.default.fetch("https://prototype.test/");
    const html = await page.text();
    const helperStart = html.indexOf("var answerGraphemeSegmenter=");
    const helperEnd = html.indexOf("var labels=", helperStart);
    expect(helperStart).toBeGreaterThan(-1);
    expect(helperEnd).toBeGreaterThan(helperStart);
    const helperSource = html.slice(helperStart, helperEnd);
    const loadHelpers = new Function(
      "Intl",
      `${helperSource};return {count:function(value){return answerGraphemes(value).length},trim:trimAnswerGraphemes}`,
    ) as (intl: typeof Intl | Record<string, never>) => {
      count(value: string): number;
      trim(value: string, maximum: number): string;
    };
    const combinedGrapheme = "e\u0301";
    for (const helpers of [loadHelpers(Intl), loadHelpers({})]) {
      expect(helpers.count(combinedGrapheme.repeat(50))).toBe(50);
      expect(helpers.count(combinedGrapheme.repeat(51))).toBe(51);
      expect(helpers.trim(combinedGrapheme.repeat(51), 50))
        .toBe(combinedGrapheme.repeat(50));
    }

    const acceptedHost = await create("백자변론");
    expect((await action(acceptedHost, "start", { gameId: "BAL" })).body.state)
      .toBe("CHOOSING");
    expect((await action(acceptedHost, "choice", { side: "A" })).body.state)
      .toBe("ANSWERING");
    expect((await action(acceptedHost, "answer", {
      answer: combinedGrapheme.repeat(50),
    })).response.status)
      .toBe(200);

    const rejectedHost = await create("백일자변론");
    await action(rejectedHost, "start", { gameId: "BAL" });
    await action(rejectedHost, "choice", { side: "A" });
    const rejected = await action(rejectedHost, "answer", {
      answer: combinedGrapheme.repeat(51),
    });
    expect(rejected.response.status).toBe(400);
    expect(rejected.body).toEqual({ error: "INVALID_ANSWER" });
  });

  it("resumes the same participant for repeated joins from one install", async () => {
    const host = await create("복구방장");
    const installId = crypto.randomUUID();
    const first = await join(host.roomCode, "복구참가자", installId);
    const retried = await join(host.roomCode, "복구참가자", installId);

    expect(retried.participantId).toBe(first.participantId);
    expect(retried.snapshot.participants.filter(
      (participant) => participant.displayName === "복구참가자",
    )).toHaveLength(1);

    expect((await action(first, "leave")).body).toEqual({ left: true });
    const rejoined = await join(host.roomCode, "복구참가자", installId);
    expect(rejoined.participantId).toBe(first.participantId);
    expect(rejoined.snapshot.participants.find(
      (participant) => participant.participantId === first.participantId,
    )).toMatchObject({ left: false, displayName: "복구참가자" });
  });

  it("rejects a duplicate nickname before it can become a visible ghost", async () => {
    const host = await create("원자입장방장");
    await join(host.roomCode, "이미쓴이름");

    const rejected = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "이미쓴이름",
        installId: crypto.randomUUID(),
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(rejected.response.status).toBe(400);
    expect(rejected.body).toEqual({ error: "INVALID_DISPLAY_NAME" });

    const afterFailure = await roomSnapshot(host);
    expect(afterFailure.body.participants.map(
      (participant: { displayName: string }) => participant.displayName,
    )).toEqual(["원자입장방장", "이미쓴이름"]);

    const next = await join(host.roomCode, "다음참가자");
    expect(next.snapshot.participants.find(
      (participant) => participant.participantId === next.participantId,
    )?.seatOrdinal).toBe(3);
  });

  it("keeps ACT capture and post-score photo reveal bounded in the browser", async () => {
    const response = await exports.default.fetch("https://prototype.test/");
    const html = await response.text();

    // Photos come only from the live camera, upload once to one endpoint, and stop showing when the page hides.
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('capture="user"');
    expect(html.split("fetch('/dev/api/rooms/'+app.code+'/photo'")).toHaveLength(2);
    expect(html).toContain("controller.abort('prototype-photo-upload-timeout')");
    expect(html).toContain("PHOTO_EXPIRY_EARLY_MS=250");
    expect(html).toContain("visibilitychange',function(){if(document.visibilityState==='hidden'){clearPhotoPreview();expireVisiblePhotos()");
    expect(html).toContain("pagehide',function(){clearPhotoPreview();expireVisiblePhotos()}");
  });

  it.each(["ACT", "OBJ"])("opens the %s camera only after the current player's explicit choice", async (gameId) => {
    const html = await (await exports.default.fetch("https://prototype.test/")).text();
    const code = html.slice(html.indexOf("function photoSpectatorNotice("), html.indexOf("function releaseStaleCamera("));
    const app = {
      token: "player",
      snapshot: {
        state: "CAPTURING", gameId, roundId: "round1", roomCode: "1234", participants: [],
        meParticipantId: "player", meRoundEligible: true, myPhotoConsentAccepted: false,
      },
    };
    const action = vi.fn();
    const getUserMedia = vi.fn(async () => ({ getVideoTracks: () => [] }));
    const { choosePhotoParticipation, photoConsentMarkup } = new Function(
      "app", "action", "document", "el", "window", "navigator", "render",
      code + "\nreturn {choosePhotoParticipation,photoConsentMarkup}",
    )(app, action, { visibilityState: "visible" }, () => null, { isSecureContext: true }, {
      mediaDevices: { getUserMedia },
    }, () => {});
    const prompt = photoConsentMarkup(app.snapshot);
    for (const label of ["동의하고 카메라 열기", "이번 판 쉬기", "Google Gemini", "30초", "7일"]) {
      expect(prompt).toContain(label);
    }
    expect(action).not.toHaveBeenCalled();
    await choosePhotoParticipation(false);
    expect(action.mock.calls[0]?.slice(0, 2)).toEqual([
      "photo-consent", { gameId, roundId: "round1", accepted: false },
    ]);
    await choosePhotoParticipation(true); // No response confirming consent.
    action.mockImplementationOnce(() => {
      app.snapshot = { ...app.snapshot, roundId: "round2", myPhotoConsentAccepted: true };
      return { myPhotoConsentAccepted: true };
    });
    await choosePhotoParticipation(true); // Response for an old round.
    expect(getUserMedia).not.toHaveBeenCalled();
    app.snapshot.myPhotoConsentAccepted = false;
    action.mockImplementationOnce(() => {
      app.snapshot.myPhotoConsentAccepted = true;
      return app.snapshot;
    });
    await choosePhotoParticipation(true);
    expect(action.mock.lastCall?.slice(0, 2)).toEqual([
      "photo-consent", { gameId, roundId: "round2", accepted: true },
    ]);
    expect(getUserMedia).toHaveBeenCalledOnce();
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

    // SAL, LIAR and RHY are gone from the game id union, so they are rejected
    // as malformed requests rather than as known-but-disabled games.
    for (const unknownGameId of ["SAL", "LIAR", "RHY"]) {
      const response = await start(unknownGameId);
      expect(response?.status).toBe(400);
      await expect(response?.json()).resolves.toEqual({ error: "INVALID_REQUEST" });
    }
    const act = await start("ACT");
    expect(act?.status).toBe(200);
  });

  it.each(["verified", "review", "paused"])("matches the entry notice and ACT rules to the %s photo policy", async policy => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const config: Env = { ...(env as Env), PROTOTYPE_JUDGE_MODE: "gemini",
      PROTOTYPE_GEMINI_BILLING_VERIFIED: policy === "verified" ? "true" : "false" };
    if (policy === "review") config.PROTOTYPE_PHOTO_REVIEW = "non-personal";
    else delete config.PROTOTYPE_PHOTO_REVIEW;
    const response = await handlePrototypeRequest(new Request("https://prototype.test/"), config);
    const html = await response!.text();
    const disclosure = html.match(/id="consentInfoLabel">(.+?)<\/details>/u)![1]!;
    expect(disclosure.includes("무료 등급")).toBe(policy !== "verified");
    expect(disclosure.includes("악용 방지")).toBe(policy === "verified");
    expect(html.includes("주어진 상황을 손짓과 포즈로 연기하기")).toBe(policy === "review");
    expect(html.includes("주어진 상황을 표정과 포즈로 연기하기")).toBe(policy !== "review");
  });

  it.each(["ACT", "OBJ"])("opens %s for reviewed photos only in the opted-in web playtest", async (gameId) => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const host = await create("사진확인");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const review: Env = {
      ...(env as Env), PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-key",
      PROTOTYPE_GEMINI_BILLING_VERIFIED: "false", PROTOTYPE_PHOTO_REVIEW: "non-personal",
    };
    const privacy = await handlePrototypeRequest(new Request("https://prototype.test/privacy"), review);
    expect(await privacy?.text()).toContain("얼굴과 개인정보가 없음을 직접 확인");
    let original: Env;
    await runInDurableObject(room, async instance => {
      const target = instance as unknown as { env: Env };
      original = target.env;
      target.env = review;
    });
    const score = gameId === "ACT"
      ? { topicClear: 40, expression: 25, creativeFun: 8, observation: "두 손을 크게 들었습니다.", feedback: "손끝까지 놀랐습니다." }
      : { objectName: "머그컵", englishName: "mug", objectKind: "컵", matchesCondition: true, reason: "하얀 컵입니다." };
    const provider = vi.fn(async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{
      text: JSON.stringify({ scores: [{ ...score, participantId: host.participantId, safetyFlag: "ALLOW" }] }),
    }] } }] }));
    vi.stubGlobal("fetch", provider);
    try {
      const start = await handlePrototypeRequest(new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/start`, {
        method: "POST", headers: { Authorization: `Bearer ${host.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ gameId }),
      }), review);
      expect(await start?.json()).toMatchObject({ gameId, photoGamesPaused: false, photoReviewRequired: true });
      if (gameId === "OBJ") await runInDurableObject(room, async (_instance, state) => {
        state.storage.sql.exec("UPDATE prototype_game SET prompt_id = ?, prompt_text = ?", "OBJ2-24", "하양이 주된 색인 물건");
      });
      const { body: { roundId } } = await advanceActPreparation(host);
      expect((await photoConsent(host)).response.status).toBe(200);
      for (const stale of [undefined, "previous-round"]) {
        expect((await uploadPhoto(host, stale)).body).toEqual({ error: "PHOTO_REVIEW_REQUIRED" });
      }
      expect(provider).not.toHaveBeenCalled();
      expect((await uploadPhoto(host, roundId)).response.status).toBe(200);
      const result = await completeResultReveal(host);
      expect(result.body).toMatchObject({
        state: "RESULTS", judgeMode: "GEMINI_3_5_FLASH_LITE", roundOutcome: "SCORED",
      });
      expect(provider).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
      await runInDurableObject(room, async instance => { (instance as unknown as { env: Env }).env = original; });
    }
  });

  it.each(["false", "unset"] as const)("pauses Gemini photo routes with billing verification %s and keeps text games open", async (flag) => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const host = await create("사진점검");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const paused: Env = { ...(env as Env), PROTOTYPE_JUDGE_MODE: "gemini", PROTOTYPE_GEMINI_BILLING_VERIFIED: "false" };
    if (flag === "unset") delete paused.PROTOTYPE_GEMINI_BILLING_VERIFIED;
    const privacy = new Request("https://prototype.test/privacy");
    const notice = await (await handlePrototypeRequest(privacy, paused))?.text();
    expect(notice).toContain("유료 등급 확인 전에는 게임 사진을 Gemini에 전송하지 않습니다.");
    expect(notice).not.toContain("별도 동의한 참가자의 게임 사진");
    const verified = await handlePrototypeRequest(privacy, { ...paused, PROTOTYPE_GEMINI_BILLING_VERIFIED: "true" });
    expect(await verified?.text()).toContain("별도 동의한 참가자의 게임 사진");
    const request = (path: "snapshot" | "start" | "photo", gameId?: string) => handlePrototypeRequest(
      new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/${path}`, {
        method: path === "snapshot" ? "GET" : "POST",
        headers: {
          Authorization: `Bearer ${host.token}`,
          "Content-Type": path === "photo" ? "image/jpeg" : "application/json",
        },
        body: path === "snapshot" ? null : path === "photo" ? tinyJpeg : JSON.stringify({ gameId }),
      }),
      paused,
    );
    // Check the router independently before making the same change inside the room.
    for (const response of [await request("start", "ACT"), await request("start", "OBJ"), await request("photo")]) {
      expect(response?.status).toBe(503);
      expect(await response?.json()).toEqual({ error: "PHOTO_GAMES_PAUSED" });
    }
    let original: Env;
    await runInDurableObject(room, async (instance) => {
      const target = instance as unknown as { env: Env };
      original = target.env;
      target.env = paused;
    });
    try {
      expect(await (await request("snapshot"))?.json()).toMatchObject({
        state: "LOBBY", photoGamesPaused: true,
      });
      // Calling a mock-configured router still cannot bypass the room's own policy.
      for (const gameId of ["ACT", "OBJ"]) {
        expect((await action(host, "start", { gameId })).body).toEqual({ error: "PHOTO_GAMES_PAUSED" });
      }
      const text = await request("start", "NAM");
      expect(text?.status).toBe(200);
      expect(await text?.json()).toMatchObject({ gameId: "NAM", state: "ANSWERING", photoGamesPaused: true });
    } finally {
      await runInDurableObject(room, async (instance) => {
        (instance as unknown as { env: Env }).env = original;
      });
    }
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

  it("fails closed outside the configured playtest window and when AI is remotely disabled", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const closedEnv = {
      ...(env as Env),
      PROTOTYPE_ADMISSION_MODE: "open",
      PROTOTYPE_ADMISSION_UNTIL_MS: String(Date.now() - 1),
    } as Env;
    const closed = await handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "마감뒤입장",
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: true,
        }),
      }),
      closedEnv,
    );
    expect(closed?.status).toBe(403);
    await expect(closed?.json()).resolves.toEqual({ error: "PLAYTEST_CLOSED" });

    const host = await create("AI중단방장");
    const aiDisabledEnv = {
      ...(env as Env),
      PROTOTYPE_JUDGE_MODE: "gemini",
      PROTOTYPE_AI_ENABLED: "false",
    } as Env;
    const disabled = await handlePrototypeRequest(
      new Request(`https://prototype.test/dev/api/rooms/${host.roomCode}/start`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${host.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ gameId: "ACT" }),
      }),
      aiDisabledEnv,
    );
    expect(disabled?.status).toBe(503);
    await expect(disabled?.json()).resolves.toEqual({ error: "AI_DISABLED" });
  });

  it("rejects an oversized chunked JSON body without trusting Content-Length", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"displayName":"'));
        controller.enqueue(encoder.encode("가".repeat(4_100)));
        controller.enqueue(encoder.encode('","installId":"x"}'));
        controller.close();
      },
    });
    const response = await exports.default.fetch("https://prototype.test/dev/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stream,
    });
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "PAYLOAD_TOO_LARGE" });
  });

  it("persists atomic quota consumption across CostGate stubs", async () => {
    const id = env.COST_GATE_DO.idFromName(`quota-regression-${crypto.randomUUID()}`);
    const firstStub = env.COST_GATE_DO.get(id);
    const serverNowMs = 1_700_000_000_000;
    const rules = [{ key: "test:ip:opaque", limit: 2, windowMs: 60_000 }];
    await expect(firstStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: true });
    await expect(firstStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: true });

    const restartedStub = env.COST_GATE_DO.get(id);
    await expect(restartedStub.reservePrototypeQuota({ serverNowMs, rules }))
      .resolves.toEqual({ allowed: false, retryAfterMs: 40_000 });

    const aiId = env.COST_GATE_DO.idFromName(`ai-quota-observability-${crypto.randomUUID()}`);
    const aiStub = env.COST_GATE_DO.get(aiId);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(aiStub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: "AI:global:day", limit: 1, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: true });
    await expect(aiStub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: "AI:global:day", limit: 1, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: false, retryAfterMs: 40_000 });
    expect(warn).toHaveBeenCalledWith("prototype_ai_quota_denied", {
      aiDenials: [{ scope: "GLOBAL_DAY", used: 1, requested: 1, limit: 1 }],
      retryAfterMs: 40_000,
    });
    warn.mockRestore();
  });

  it("allows the playtest PHOTO gate to use 1000 uploads per IP and room per hour", () => {
    expect(prototypeStrictLimit("PHOTO")).toEqual({
      ip: 1_000,
      room: 1_000,
      global: 1_000,
      windowMs: 60 * 60 * 1_000,
    });
  });

  it("isolates the per-round AI quota by room", async () => {
    const firstRoomKey = prototypeAiRoundQuotaKey("room-a", "prototype-round-1");
    const secondRoomKey = prototypeAiRoundQuotaKey("room-b", "prototype-round-1");
    expect(firstRoomKey).toBe("AI:round:room-a:prototype-round-1");
    expect(secondRoomKey).toBe("AI:round:room-b:prototype-round-1");
    expect(firstRoomKey).not.toBe(secondRoomKey);

    const id = env.COST_GATE_DO.idFromName(`round-isolation-${crypto.randomUUID()}`);
    const stub = env.COST_GATE_DO.get(id);
    const serverNowMs = 1_700_000_000_000;
    for (let index = 0; index < 8; index += 1) {
      await expect(stub.reservePrototypeQuota({
        serverNowMs,
        rules: [{ key: firstRoomKey, limit: 8, windowMs: 60_000 }],
      })).resolves.toEqual({ allowed: true });
    }
    await expect(stub.reservePrototypeQuota({
      serverNowMs,
      rules: [{ key: secondRoomKey, limit: 8, windowMs: 60_000 }],
    })).resolves.toEqual({ allowed: true });
  });

  it("rate-limits room creation across rotating install IDs in one IP prefix", async () => {
    const { handlePrototypeRequest } = await import("../src/prototype/router");
    const strictEnv = {
      ...(env as Env),
      PROTOTYPE_LIMIT_PROFILE: "strict",
    } as Env;
    const prefixOctet = 100 + Math.floor(Math.random() * 100);
    const createFrom = (lastOctet: number) => handlePrototypeRequest(
      new Request("https://prototype.test/dev/api/rooms", {
        method: "POST",
        headers: {
          "CF-Connecting-IP": `198.51.${prefixOctet}.${lastOctet}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          displayName: `회전설치${lastOctet}`,
          installId: crypto.randomUUID(),
          ageConfirmed: true,
          aiConsentAccepted: true,
        }),
      }),
      strictEnv,
    );
    for (let index = 1; index <= 12; index += 1) {
      expect((await createFrom(index))?.status).toBe(201);
    }
    const limited = await createFrom(13);
    expect(limited?.status).toBe(429);
    expect(limited?.headers.get("Retry-After")).toEqual(expect.any(String));
    await expect(limited?.json()).resolves.toEqual({ error: "RATE_LIMITED" });
  });

  it("plays one complete three-person mock-judged PIC round", async () => {
    const host = await create("호스트");
    const second = await join(host.roomCode, "두번째");
    const third = await join(host.roomCode, "세번째");

    expect(host.snapshot.participants[0]).toMatchObject({
      participantId: host.participantId,
      isHost: true,
    });

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "PIC" });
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
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 40_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 40_000);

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

    const judged = await autoJudgedResults(host);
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

    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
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

    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET judged_at_ms = ? WHERE singleton_id = 1",
        Date.now() - 100_000,
      );
    });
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

  it("keeps separate 20-card no-repeat windows for PIC, ACT, BAL, and COOK", async () => {
    const host = await create("카드방장");
    await join(host.roomCode, "카드둘");
    await join(host.roomCode, "카드셋");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const servedByGame = new Map<string, string[]>();

    for (const gameId of ["PIC", "ACT", "BAL", "COOK"] as const) {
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
            ? /^HB-[RSPFXCN][0-9]{2}$/
            // PIC ids are PIC01..PIC40, without the dash the other decks use.
            : gameId === "PIC"
              ? /^PIC[0-9]{2}$/
              : new RegExp(`^${gameId}-[0-9]{3}$`);
          expect(row?.prompt_id).toMatch(expectedCardId);
          served.push(row!.prompt_id);
          state.storage.sql.exec(
            "UPDATE prototype_game SET state = 'LOBBY' WHERE singleton_id = 1",
          );
        });
      }
    }

    expect(new Set(servedByGame.get("PIC"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("ACT"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("BAL"))).toHaveProperty("size", 21);
    expect(new Set(servedByGame.get("COOK"))).toHaveProperty("size", 21);
    const balanceById = new Map(PROTOTYPE_BAL_CARDS.map((card) => [card.id, card]));
    const servedBalance = servedByGame.get("BAL")!;
    for (let index = 1; index < servedBalance.length; index += 1) {
      const recentIds = new Set(servedBalance.slice(Math.max(0, index - 20), index));
      const freshCards = PROTOTYPE_BAL_CARDS.filter((card) => !recentIds.has(card.id));
      const basePool = freshCards.length > 0 ? freshCards : PROTOTYPE_BAL_CARDS;
      const recentCategories = new Set(
        servedBalance
          .slice(Math.max(0, index - 2), index)
          .map((cardId) => balanceById.get(cardId)!.primaryCategory),
      );
      const categoryAlternatives = basePool.filter(
        (card) => !recentCategories.has(card.primaryCategory),
      );
      if (categoryAlternatives.length > 0) {
        expect(recentCategories.has(balanceById.get(servedBalance[index]!)!.primaryCategory))
          .toBe(false);
      }
    }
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
        { game_id: "COOK", count: 20 },
        { game_id: "PIC", count: 20 },
      ]);
    });
  });


  it("auto-finishes four COOK submissions without exposing per-person criteria", async () => {
    const host = await create("요리사방장");
    const guests = await Promise.all([
      join(host.roomCode, "요리사둘"),
      join(host.roomCode, "요리사셋"),
      join(host.roomCode, "요리사넷"),
    ]);
    const started = await action(host, "start", { gameId: "COOK" });
    expect(started.body).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      requiredSubmissionCount: 4,
    });
    expect(started.body.deadlineMs - started.body.serverNowMs)
      .toBeGreaterThanOrEqual(19_000);

    for (const [participant, answer] of [
      [host, "김치"],
      [guests[0]!, "치즈"],
      [guests[1]!, "초콜릿"],
      [guests[2]!, "대파"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }

    const pending = await roomSnapshot(host);
    expect(pending.body).toMatchObject({
      state: "RESULTS",
      results: [],
      standings: [],
      resultRevealTotalCount: 4,
      resultRevealComplete: false,
    });
    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(4);
    for (const row of completed.body.results) {
      expect(row).toMatchObject({
        submitted: true,
        passed: expect.any(Boolean),
        forbiddenIngredientRejected: expect.any(Boolean),
      });
      expect([0, 1]).toContain(row.stars);
      expect(row.reason).toMatch(/(?:통과예요|탈락이에요)\.$/u);
    }
    const publicJson = JSON.stringify(completed.body);
    for (const secret of [
      "CONVENTIONAL_NORMAL",
      "ABSURD_FORCED_FAIL",
      "ABSURD_FORCED_PASS",
      "judgmentStyle",
      "cookCriterion",
    ]) {
      expect(publicJson).not.toContain(secret);
    }
  });

  it("accepts duplicate forbidden COOK ingredients but makes every one fail", async () => {
    const host = await create("금지재료방장");
    const guest = await join(host.roomCode, "금지재료둘");
    expect((await action(host, "start", { gameId: "COOK" })).body.state)
      .toBe("ANSWERING");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET prompt_id = 'COOK-008', prompt_text = '닭갈비'
          WHERE singleton_id = 1`,
      );
    });
    expect((await roomSnapshot(host)).body).toMatchObject({
      state: "ANSWERING",
      prompt: "닭갈비",
      cookForbiddenIngredient: "닭",
    });
    expect((await action(host, "answer", { answer: "닭" })).response.status).toBe(200);
    expect((await action(guest, "answer", { answer: "닭" })).response.status).toBe(200);

    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(2);
    expect(completed.body.results.map((row: any) => row.ingredient)).toEqual(["닭", "닭"]);
    for (const row of completed.body.results) {
      expect(row).toMatchObject({
        submitted: true,
        passed: false,
        forbiddenIngredientRejected: true,
        stars: 0,
      });
      expect(row.reason).toMatch(/닭.*닭갈비.*탈락이에요\.$/u);
    }
  });

  it("admits a mid-round COOK joiner and waits for their ingredient", async () => {
    const host = await create("요리중간입장방장");
    expect((await action(host, "start", { gameId: "COOK" })).body)
      .toMatchObject({ state: "ANSWERING", requiredSubmissionCount: 1 });
    const late = await join(host.roomCode, "요리중간입장둘");
    expect(late.snapshot).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      meRoundEligible: true,
      requiredSubmissionCount: 2,
    });
    expect((await action(host, "answer", { answer: "대파" })).body.state).toBe("ANSWERING");
    expect((await action(late, "answer", { answer: "마늘" })).response.status).toBe(200);
    const completed = await completeResultReveal(host);
    expect(completed.body.results).toHaveLength(2);
    expect(completed.body.results.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([host.participantId, late.participantId]),
    );
  });

  it("runs BAL and COOK end to end with every roster size from one to the room limit", async () => {
    const balancePlayers = [await create("인원행렬밸런스1")];
    for (let playerCount = 1; playerCount <= PROTOTYPE_MAX_PLAYERS; playerCount += 1) {
      if (playerCount > 1) {
        balancePlayers.push(
          await join(balancePlayers[0]!.roomCode, `인원행렬밸런스${playerCount}`),
        );
      }
      const started = await action(balancePlayers[0]!, "start", { gameId: "BAL" });
      expect(started.body).toMatchObject({
        state: "CHOOSING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const chosen = await action(balancePlayers[index]!, "choice", {
          side: index % 2 === 0 ? "A" : "B",
        });
        expect(chosen.response.status).toBe(200);
      }
      const answering = await roomSnapshot(balancePlayers[0]!);
      expect(answering.body).toMatchObject({
        state: "ANSWERING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const submitted = await action(balancePlayers[index]!, "answer", {
          answer: `핵심 근거 ${index + 1}은 매일 체감되는 이득이다`,
        });
        expect(submitted.response.status).toBe(200);
      }
      const judged = await completeResultReveal(balancePlayers[0]!);
      expect(judged.body.results).toHaveLength(playerCount);
      expect(judged.body.results.every((row: any) => row.submitted === true)).toBe(true);
      if (playerCount === 1) {
        expect(judged.body.balanceIsPractice).toBe(true);
        expect(judged.body.results[0].stars).toBe(0);
      } else {
        expect(judged.body.balanceIsPractice).toBe(false);
        expect(judged.body.results.every((row: any) => row.stars > 0)).toBe(true);
      }
      if (playerCount < PROTOTYPE_MAX_PLAYERS) {
        expect((await action(balancePlayers[0]!, "lobby")).body.state).toBe("LOBBY");
      }
    }

    const cookPlayers = [await create("인원행렬요리1")];
    for (let playerCount = 1; playerCount <= PROTOTYPE_MAX_PLAYERS; playerCount += 1) {
      if (playerCount > 1) {
        cookPlayers.push(
          await join(cookPlayers[0]!.roomCode, `인원행렬요리${playerCount}`),
        );
      }
      const started = await action(cookPlayers[0]!, "start", { gameId: "COOK" });
      expect(started.body).toMatchObject({
        state: "ANSWERING",
        requiredSubmissionCount: playerCount,
      });
      for (let index = 0; index < playerCount; index += 1) {
        const submitted = await action(cookPlayers[index]!, "answer", {
          answer: `재료${index + 1}`,
        });
        expect(submitted.response.status).toBe(200);
      }
      const judged = await completeResultReveal(cookPlayers[0]!);
      expect(judged.body.results).toHaveLength(playerCount);
      expect(judged.body.results.every((row: any) => row.submitted === true)).toBe(true);
      expect(judged.body.results.every((row: any) => row.stars === 0 || row.stars === 1))
        .toBe(true);
      if (playerCount === 1) expect(judged.body.results[0].stars).toBe(0);
      if (playerCount < PROTOTYPE_MAX_PLAYERS) {
        expect((await action(cookPlayers[0]!, "lobby")).body.state).toBe("LOBBY");
      }
    }
  }, 25_000);

  it("stops waiting for a BAL leaver while preserving the immutable result row", async () => {
    const host = await create("밸런스이탈방장");
    const second = await join(host.roomCode, "밸런스이탈둘");
    const leaverInstallId = crypto.randomUUID();
    const leaver = await join(host.roomCode, "밸런스이탈셋", leaverInstallId);

    await action(host, "start", { gameId: "BAL" });
    expect((await action(leaver, "choice", { side: "A" })).response.status).toBe(200);
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const answering = await action(second, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 2,
    });

    const rejoined = await join(host.roomCode, "밸런스이탈셋", leaverInstallId);
    expect(rejoined.participantId).toBe(leaver.participantId);
    expect((rejoined.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoined, "answer", { answer: "다시 들어와 낸 변론" })).body)
      .toEqual({ error: "INVALID_STATE" });

    await action(host, "answer", { answer: "A는 매일 쓰기 편하다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이다" });
    const judged = await completeResultReveal(host);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    )).toMatchObject({ submitted: false, total: 0, stars: 0 });

    await action(host, "lobby");
    const nextRound = await action(host, "start", { gameId: "BAL" });
    expect(nextRound.body).toMatchObject({
      state: "CHOOSING",
      requiredSubmissionCount: 3,
    });
    expect(nextRound.body.participants.find(
      (participant: any) => participant.participantId === leaver.participantId,
    )).toMatchObject({ roundEligible: true, left: false });
  });

  it("stops waiting for a COOK leaver and restores them only on the next round", async () => {
    const host = await create("요리이탈방장");
    const second = await join(host.roomCode, "요리이탈둘");
    const leaverInstallId = crypto.randomUUID();
    const leaver = await join(host.roomCode, "요리이탈셋", leaverInstallId);

    await action(host, "start", { gameId: "COOK" });
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    const rejoined = await join(host.roomCode, "요리이탈셋", leaverInstallId);
    expect(rejoined.participantId).toBe(leaver.participantId);
    expect((rejoined.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoined, "answer", { answer: "재입장재료" })).body)
      .toEqual({ error: "INVALID_STATE" });

    await action(host, "answer", { answer: "대파" });
    await action(second, "answer", { answer: "마늘" });
    const judged = await completeResultReveal(host);
    expect(judged.body.results).toHaveLength(3);
    expect(judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    )).toMatchObject({ submitted: false, passed: false, stars: 0 });

    await action(host, "lobby");
    const nextRound = await action(host, "start", { gameId: "COOK" });
    expect(nextRound.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 3,
    });
    expect(nextRound.body.participants.find(
      (participant: any) => participant.participantId === leaver.participantId,
    )).toMatchObject({ roundEligible: true, left: false });
  });

  it("keeps accepted BAL and COOK submissions after their participant leaves", async () => {
    const balanceHost = await create("제출후이탈밸런스");
    const balanceInstallId = crypto.randomUUID();
    const balanceLeaver = await join(
      balanceHost.roomCode,
      "제출후이탈밸런스둘",
      balanceInstallId,
    );
    await action(balanceHost, "start", { gameId: "BAL" });
    await action(balanceHost, "choice", { side: "A" });
    await action(balanceLeaver, "choice", { side: "B" });
    await action(balanceLeaver, "answer", { answer: "B는 결과가 오래 유지된다" });
    await action(balanceLeaver, "leave");
    const rejoinedBalanceLeaver = await join(
      balanceHost.roomCode,
      "제출후이탈밸런스둘",
      balanceInstallId,
    );
    expect((rejoinedBalanceLeaver.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoinedBalanceLeaver, "answer", { answer: "중복 변론" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(balanceHost, "answer", { answer: "A는 당장 쓰기 편하다" });
    const balanceResult = await completeResultReveal(balanceHost);
    expect(balanceResult.body.results.find(
      (row: any) => row.participantId === balanceLeaver.participantId,
    )).toMatchObject({ submitted: true, side: "B", stars: expect.any(Number) });

    const cookHost = await create("제출후이탈요리");
    const cookInstallId = crypto.randomUUID();
    const cookLeaver = await join(cookHost.roomCode, "제출후이탈요리둘", cookInstallId);
    await action(cookHost, "start", { gameId: "COOK" });
    await action(cookLeaver, "answer", { answer: "치즈" });
    await action(cookLeaver, "leave");
    const rejoinedCookLeaver = await join(
      cookHost.roomCode,
      "제출후이탈요리둘",
      cookInstallId,
    );
    expect((rejoinedCookLeaver.snapshot as any).meRoundEligible).toBe(false);
    expect((await action(rejoinedCookLeaver, "answer", { answer: "중복 재료" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(cookHost, "answer", { answer: "대파" });
    const cookResult = await completeResultReveal(cookHost);
    expect(cookResult.body.results.find(
      (row: any) => row.participantId === cookLeaver.participantId,
    )).toMatchObject({ submitted: true, ingredient: "치즈", stars: expect.any(Number) });
  });

  it("keeps every host bypass API locked until sequential reveal completes", async () => {
    for (const fixture of [
      { actionName: "start" as const, body: { gameId: "COOK" }, finalState: "ANSWERING" },
      { actionName: "lobby" as const, body: {}, finalState: "LOBBY" },
      { actionName: "end" as const, body: {}, finalState: "FINAL_RESULTS" },
    ]) {
      const host = await create(`공개잠금${fixture.actionName}`);
      expect((await action(host, "start", { gameId: "COOK" })).body.state)
        .toBe("ANSWERING");
      expect((await action(host, "answer", { answer: "김치" })).response.status).toBe(200);
      const pending = await roomSnapshot(host);
      expect(pending.body).toMatchObject({
        state: "RESULTS",
        resultRevealComplete: false,
        results: [],
      });

      const rejected = await action(host, fixture.actionName, fixture.body);
      expect(rejected.response.status).toBe(400);
      expect(rejected.body).toEqual({ error: "INVALID_STATE" });

      expect((await completeResultReveal(host)).body.resultRevealComplete).toBe(true);
      const accepted = await action(host, fixture.actionName, fixture.body);
      expect(accepted.response.status).toBe(200);
      expect(accepted.body.state).toBe(fixture.finalState);
    }
  });

  it("automatically judges a three-person balance trial when the final answer arrives", async () => {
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
      minimumValidAnswers: 3,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 20_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 20_000);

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
      beforeArgumentsMs + 60_000,
    );
    expect(choicesComplete.body.deadlineMs).toBeLessThanOrEqual(
      afterArgumentsMs + 60_000,
    );

    let finalSubmission: any;
    for (const [participant, answer] of [
      [host, "절대 꺼지지 않으면 위급할 때 연락 수단만큼은 보장된다"],
      [second, "핵심 기능이 살아 있으면 충전기를 찾아다닐 필요가 없다"],
      [third, "기능을 전부 쓰는 편익이 무게의 불편보다 훨씬 크다"],
    ] as const) {
      const submitted = await action(participant, "answer", { answer });
      finalSubmission = submitted;
      expect(submitted.response.status).toBe(200);
      expect(JSON.stringify(submitted.body)).not.toContain(answer);
    }
    expect(finalSubmission.body.deadlineMs).toBeLessThanOrEqual(Date.now());

    const judgedCountdown = await roomSnapshot(host);
    expect(judgedCountdown.response.status).toBe(200);
    expect(judgedCountdown.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: null,
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      results: [],
      standings: [],
      resultRevealStepMs: 3_000,
      resultRevealTotalCount: 3,
      resultRevealComplete: false,
    });
    expect(judgedCountdown.body.participants.every(
      (participant: any) => participant.totalStars === 0,
    )).toBe(true);
    const firstReveal = await advanceResultReveal(host, 0);
    expect(firstReveal.body.results).toHaveLength(1);
    expect(firstReveal.body.roundOutcome).toBeNull();
    expect(firstReveal.body.results[0]).toMatchObject({
      gameId: "BAL",
      stars: 0,
      competitionRank: null,
      isRepresentative: false,
    });
    const judged = await completeResultReveal(host);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.roundOutcome).toBe("SCORED");
    expect(judged.body.resultRevealAtMs).toEqual(expect.any(Number));
    expect(judged.body.balanceAverageScoreA).toBeNull();
    expect(judged.body.balanceAverageScoreB).toBeNull();
    expect(judged.body.balanceIsPractice).toBe(false);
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
    expect(judged.body.results.every((row: any) => !row.isRepresentative)).toBe(true);
    expect(judged.body.results.every((row: any) => row.total <= 79)).toBe(true);
    for (const row of judged.body.results) {
      const rank = 1 + judged.body.results.filter((other: any) => other.total > row.total).length;
      expect(row.competitionRank).toBe(rank);
      expect(row.stars).toBe([5, 3, 2][rank - 1] ?? 1);
    }
  });

  it("judges a two-person balance trial with one argument per side", async () => {
    const host = await create("2인재판장");
    const second = await join(host.roomCode, "2인상대");

    const started = await action(host, "start", { gameId: "BAL" });
    expect(started.body).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      requiredSubmissionCount: 2,
      minimumValidAnswers: 2,
    });
    expect((await action(host, "choice", { side: "A" })).body.state).toBe("CHOOSING");
    const split = await action(second, "choice", { side: "B" });
    expect(split.body).toMatchObject({
      state: "ANSWERING",
      requiredSubmissionCount: 2,
      minimumValidAnswers: 1,
    });

    expect((await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" }))
      .response.status).toBe(200);
    expect((await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" }))
      .response.status).toBe(200);
    const judged = await completeResultReveal(host);

    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.roundOutcome).toBe("SCORED");
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        side: "A",
        isRepresentative: false,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        side: "B",
        isRepresentative: false,
      }),
    ]));
  });

  it("admits later joiners from the next round without changing the current roster", async () => {
    const host = await create("점수잠금방장");
    const second = await join(host.roomCode, "점수잠금둘째");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" });
    const awarded = await completeResultReveal(host);
    expect(awarded.body.standings.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([host.participantId, second.participantId]),
    );

    const late = await join(host.roomCode, "점수잠금관전자");
    expect((late.snapshot as any).standings.some(
      (row: any) => row.participantId === late.participantId,
    )).toBe(false);
    await action(host, "lobby");
    const next = await action(host, "start", { gameId: "BAL" });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === late.participantId,
    )).toMatchObject({ roundEligible: true });
    expect((await action(late, "choice", { side: "A" })).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const locked = state.storage.sql
        .exec<{ participant_id: string }>(
          "SELECT participant_id FROM prototype_scoring_roster ORDER BY seat_ordinal",
        )
        .toArray();
      expect(locked.map((row) => row.participant_id)).toEqual([
        host.participantId,
        second.participantId,
        late.participantId,
      ]);
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          late.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
    });
  });

  it("preserves scoring eligibility for same-install leave and rejoin after the first award", async () => {
    const hostInstallId = crypto.randomUUID();
    const host = await create("재입장방장", hostInstallId);
    const second = await join(host.roomCode, "재입장둘째");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 바로 쓸 수 있어서 좋다" });
    await action(second, "answer", { answer: "B는 오래 쓸수록 이득이 더 커진다" });
    const awarded = await completeResultReveal(host);
    expect(awarded.body.roundOutcome).toBe("SCORED");

    expect((await action(host, "leave")).body).toEqual({ left: true });
    const late = await join(host.roomCode, "새입장관전자");
    const rejoined = await join(host.roomCode, "재입장방장", hostInstallId);
    expect(rejoined.participantId).toBe(host.participantId);
    expect(rejoined.snapshot.participants.find(
      (participant) => participant.participantId === host.participantId,
    )).toMatchObject({ left: false });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          host.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
      expect(state.storage.sql
        .exec<{ score_spectator_locked: number }>(
          "SELECT score_spectator_locked FROM participants WHERE participant_id = ?",
          late.participantId,
        )
        .toArray()[0]?.score_spectator_locked).toBe(0);
    });

    await action(second, "lobby");
    const next = await action(second, "start", { gameId: "BAL" });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === host.participantId,
    )).toMatchObject({ roundEligible: true });
    expect(next.body.participants.find(
      (participant: any) => participant.participantId === late.participantId,
    )).toMatchObject({ roundEligible: true });

    await action(second, "choice", { side: "A" });
    await action(rejoined, "choice", { side: "B" });
    await action(late, "choice", { side: "A" });
    await action(second, "answer", { answer: "A는 실용적" });
    await action(rejoined, "answer", { answer: "B는 오래 쓴다" });
    await action(late, "answer", { answer: "A는 편하다" });
    const scoredAgain = await completeResultReveal(second);
    expect(scoredAgain.body.standings.map((row: any) => row.participantId)).toEqual(
      expect.arrayContaining([
        second.participantId,
        rejoined.participantId,
        late.participantId,
      ]),
    );
  });

  it("keeps a split balance trial valid when only one participant argues", async () => {
    const host = await create("단독변론방장");
    const missing = await join(host.roomCode, "단독변론미제출");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    const answering = await action(missing, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      minimumValidAnswers: 1,
    });
    await action(host, "answer", { answer: "A는 한 번의 불편으로 매일의 시간을 아낀다" });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);

    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "SCORED",
      balanceAverageScoreB: null,
    });
    expect(judged.body.balanceAverageScoreA).toBeNull();
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        side: "A",
        submitted: true,
        isRepresentative: false,
        stars: 5,
      }),
      expect.objectContaining({
        participantId: missing.participantId,
        side: "B",
        submitted: false,
        total: 0,
        stars: 0,
      }),
    ]));
  });

  it("awards tied first place equally across opposite choices", async () => {
    const host = await create("동률방장");
    const second = await join(host.roomCode, "동률상대");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "B" });
    const sameArgument = "확실한 이득은 크기보다 반복 가능성이 중요하다";
    await action(host, "answer", { answer: sameArgument });
    await action(second, "answer", { answer: sameArgument });
    const judged = await completeResultReveal(host);

    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "SCORED",
    });
    expect(judged.body.balanceAverageScoreA).toBe(judged.body.balanceAverageScoreB);
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results.every(
      (row: any) => row.submitted && !row.isRepresentative && row.competitionRank === 1 && row.stars === 5,
    )).toBe(true);
  });

  it("ranks same-side opinions with one submission and one omission", async () => {
    const host = await create("2인반론방장");
    const second = await join(host.roomCode, "2인반론상대");

    expect((await action(host, "start", { gameId: "BAL" })).body.minimumValidAnswers).toBe(2);
    await action(host, "choice", { side: "B" });
    const answering = await action(second, "choice", { side: "B" });
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      minimumValidAnswers: 1,
      balanceIsPractice: false,
    });
    await action(host, "answer", { answer: "반대편은 실제 생활의 불편을 너무 작게 본다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "SCORED",
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      balanceIsPractice: false,
    });
    expect(judged.body.results).toHaveLength(2);
    expect(judged.body.results.every((row: any) => row.side === "B")).toBe(true);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: host.participantId,
        submitted: true,
        competitionRank: 1,
        isRepresentative: false,
        stars: 5,
      }),
      expect.objectContaining({
        participantId: second.participantId,
        submitted: false,
        total: 0,
        stars: 0,
      }),
    ]));
  });

  it("uses three timely same-side choices from a four-person roster", async () => {
    const host = await create("부분선택방장");
    const second = await join(host.roomCode, "부분선택둘");
    const third = await join(host.roomCode, "부분선택셋");
    const fourth = await join(host.roomCode, "부분선택미제출");

    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(third, "choice", { side: "A" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });

    const answering = await action(host, "judge");
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      roundOutcome: null,
      requiredSubmissionCount: 3,
      minimumValidAnswers: 1,
      prompt: null,
    });
    const missedChoice = await roomSnapshot(fourth);
    expect(missedChoice.body.meRoundEligible).toBe(false);
    expect((await action(fourth, "choice", { side: "A" })).body)
      .toEqual({ error: "INVALID_STATE" });
    await action(host, "answer", { answer: "A의 손해는 매일 줄일 수 있어 더 현실적이다" });
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "SCORED",
    });
    expect(judged.body.results).toHaveLength(4);
    expect(judged.body.results.filter((row: any) => row.submitted === false)).toHaveLength(3);
    expect(judged.body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({
        participantId: fourth.participantId,
        side: null,
        choiceSubmitted: false,
        submitted: false,
        total: 0,
        isRepresentative: false,
        stars: 0,
        feedback: "선택 미제출로 이번 판은 0점이에요.",
      }),
    ]));
  });

  it("opens same-side opinion writing when the choice timer alarm fires", async () => {
    const host = await create("알람반론방장");
    const second = await join(host.roomCode, "알람반론둘");
    const third = await join(host.roomCode, "알람반론셋");
    await join(host.roomCode, "알람반론대기");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(third, "choice", { side: "A" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      judgeMode: "DETERMINISTIC_MOCK",
    });
  });

  it("admits mid-round BAL joiners to the open choice phase", async () => {
    const host = await create("중간입장밸런스방장");
    expect((await action(host, "start", { gameId: "BAL" })).body.meRoundEligible).toBe(true);
    const late = await join(host.roomCode, "중간입장밸런스참가자");
    expect(late.snapshot).toMatchObject({
      state: "CHOOSING",
      gameId: "BAL",
      meRoundEligible: true,
      requiredSubmissionCount: 2,
    });
    expect((await action(late, "choice", { side: "A" })).body)
      .toMatchObject({ state: "CHOOSING", myChoice: "A" });
  });

  it("lets a BAL joiner choose then argue during the open answer phase", async () => {
    const host = await create("변론중입장방장");
    const second = await join(host.roomCode, "변론중입장둘");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    expect((await action(second, "choice", { side: "B" })).body.state).toBe("ANSWERING");

    const late = await join(host.roomCode, "변론중입장셋");
    expect(late.snapshot).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      meRoundEligible: true,
      myChoice: null,
      requiredSubmissionCount: 3,
    });
    await action(host, "answer", { answer: "A는 지금 바로 쓸 수 있다" });
    expect((await action(second, "answer", { answer: "B는 오래 갈수록 이득이다" })).body.state)
      .toBe("ANSWERING");
    expect((await action(late, "choice", { side: "A" })).body)
      .toMatchObject({ state: "ANSWERING", myChoice: "A" });
    expect((await action(late, "answer", { answer: "A는 고민할 시간이 아깝다" })).response.status)
      .toBe(200);
    expect((await completeResultReveal(host)).body.results).toHaveLength(3);
  });

  it("uses an active roster member as BAL system authority when host is null", async () => {
    const host = await create("무호스트재판");
    const second = await join(host.roomCode, "무호스트둘");
    const third = await join(host.roomCode, "무호스트셋");
    await join(host.roomCode, "무호스트대기");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "B" });
    await action(second, "choice", { side: "B" });
    await action(third, "choice", { side: "B" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    expect((await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    })).body).toMatchObject({
      state: "ANSWERING",
      prompt: null,
      judgeMode: "DETERMINISTIC_MOCK",
    });
  });

  it("uses BAL system authority for the normal verdict path when the answering host is null", async () => {
    const host = await create("무호스트최종판정");
    const second = await join(host.roomCode, "무호스트최종둘");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "B" });
    await action(host, "answer", { answer: "매일 바로 체감하는 쪽이 더 설득력 있다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const pending = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(pending.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: null,
      results: [],
      standings: [],
    });
    const revealed = await completeResultReveal(host);
    expect(revealed.body).toMatchObject({
      state: "RESULTS",
      judgeMode: "DETERMINISTIC_MOCK",
      roundOutcome: "SCORED",
    });
  });

  it.each([
    { gameId: "BAL", cause: "invalid response" },
    { gameId: "COOK", cause: "invalid response" },
    { gameId: "BAL", cause: "quota" },
    { gameId: "COOK", cause: "quota" },
  ])("leaves previous scores intact and allows another $gameId game after $cause", async ({ gameId, cause }) => {
    const host = await create("번외방장");
    const guest = await join(host.roomCode, "번외손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(guest, "choice", { side: "B" });
    await action(host, "answer", { answer: "오늘의 고생은 내일이면 끝이에요" });
    await action(guest, "answer", { answer: "내일도 똑같으면 어떡할 건데요" });
    const before = await completeResultReveal(host);
    expect(before.body.standings).toHaveLength(2);

    let originalEnv: Env;
    const request = vi.fn(async () => Response.json({ candidates: [] }));
    vi.stubGlobal("fetch", request);
    try {
      await runInDurableObject(room, async (instance) => {
        const target = instance as unknown as { env: Env };
        originalEnv = target.env;
        target.env = {
          ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key",
          PROTOTYPE_MAX_AI_CALLS_PER_DAY: cause === "quota" ? "0" : "10000",
        };
      });
      await action(host, "start", { gameId });
      if (gameId === "BAL") {
        await action(host, "choice", { side: "A" });
        await action(guest, "choice", { side: "B" });
      }
      await action(host, "answer", { answer: "치즈" });
      await action(guest, "answer", { answer: "소금" });
      await vi.waitFor(async () => {
        const { body } = await roomSnapshot(host);
        expect(body).toMatchObject({
          state: "RESULTS",
          roundOutcome: "VOID_TEXT_AI_FAILURE",
          results: [],
          resultRevealStepMs: null,
          standings: before.body.standings,
        });
        expect(body.participants.map((row: any) => row.totalStars))
          .toEqual(before.body.participants.map((row: any) => row.totalStars));
      }, { timeout: 2_000, interval: 20 });
      if (cause === "quota") expect(request).not.toHaveBeenCalled();
      else expect(request).toHaveBeenCalled();
      expect((await action(host, "start", { gameId: "COOK" })).body.state).toBe("ANSWERING");
    } finally {
      vi.unstubAllGlobals();
      await runInDurableObject(room, async (instance) => {
        (instance as unknown as { env: Env }).env = originalEnv;
      });
    }
  });

  it.each(["BAL", "COOK"] as const)("keeps valid Gemini %s feedback and awards", async (gameId) => {
    const host = await create("정상판정호스트");
    const guest = await join(host.roomCode, "정상판정손님");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let originalEnv: Env;
    const verdicts = new Map<string, boolean>();
    vi.stubGlobal("fetch", async (_request: Request, init?: RequestInit) => {
      const prompt = JSON.parse(String(init?.body)).contents[0].parts[0].text as string;
      const data = JSON.parse(prompt.split("\n").at(-1)!);
      const response = gameId === "BAL" ? {
        personalScores: [host, guest].map(({ participantId }, i) => ({
          participantId, persuasive: 32 - i, hardToRebut: 23, novelAngle: 13, concisePoint: 9,
          feedback: "첫마디에 반론까지 챙겼네요.",
        })),
      } : {
        judgments: data.candidates.map((candidate: { participantId: string; judgmentStyle: string }) => {
          const passed = candidate.judgmentStyle !== "ABSURD_FORCED_FAIL";
          verdicts.set(candidate.participantId, passed);
          return {
            participantId: candidate.participantId, verdict: passed ? "PASS" : "FAIL",
            reason: passed ? "셰프가 한 그릇 더 달라니 통과예요." : "셰프가 앞치마를 벗어서 탈락이에요.",
          };
        }),
      };
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(response) }] } }] });
    });
    try {
      await runInDurableObject(room, async (instance) => {
        const target = instance as unknown as { env: Env };
        originalEnv = target.env;
        target.env = { ...target.env, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-provider-key" };
      });
      await action(host, "start", { gameId });
      if (gameId === "BAL") {
        await action(host, "choice", { side: "A" });
        await action(guest, "choice", { side: "B" });
      }
      await action(host, "answer", { answer: gameId === "BAL" ? "시작이 반이라 절반은 끝났어요" : "치즈" });
      await action(guest, "answer", { answer: gameId === "BAL" ? "나머지 반은 누가 하나요" : "소금" });
      const { body } = await completeResultReveal(host);
      expect(body).toMatchObject({ roundOutcome: "SCORED", judgeMode: "GEMINI_3_5_FLASH_LITE" });
      expect(body.results).toHaveLength(2);
      for (const row of body.results) {
        if (gameId === "BAL") {
          const first = row.participantId === host.participantId;
          expect(row).toMatchObject({ total: first ? 77 : 76, stars: first ? 5 : 3, feedback: "첫마디에 반론까지 챙겼네요." });
        } else {
          const passed = verdicts.get(row.participantId);
          expect(row).toMatchObject({ passed, stars: passed ? 1 : 0 });
          expect(row.reason).toContain("셰프가");
        }
      }
    } finally {
      vi.unstubAllGlobals();
      await runInDurableObject(room, async (instance) => {
        (instance as unknown as { env: Env }).env = originalEnv;
      });
    }
  });

  it("recovers a crashed BAL VERDICT stage without a substitute score", async () => {
    const host = await create("최종판정복구");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(host, "answer", { answer: "매일 바로 체감하는 이득이 더 확실하다" });
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', deadline_ms = ?, judge_mode = 'GEMINI_PENDING',
                judge_model = 'gemini-3.5-flash-lite'
          WHERE singleton_id = 1`,
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events
            SET event_kind = 'PROTOTYPE_BAL_JUDGE_DEADLINE', ordinal = 2,
                due_at_ms = ?, payload_json = '{"stage":"VERDICT"}'
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const recoveredPending = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(recoveredPending.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_TEXT_AI_FAILURE",
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      resultRevealStepMs: null,
      standings: [],
      results: [],
    });
    expect((await action(host, "judge")).body).toEqual({ error: "INVALID_STATE" });
  });

  it("keeps overdue ACT and BAL round events intact when admission beats the alarm", async () => {
    for (const gameId of ["ACT", "BAL"] as const) {
      const host = await create(`입장경합${gameId}`);
      await action(host, "start", { gameId });
      if (gameId === "ACT") await advanceActPreparation(host);
      const room = prototypeRoomHandle(env as Env, host.roomCode);
      await runInDurableObject(room, async (_instance, state) => {
        const expiredAtMs = Date.now() - 1;
        state.storage.sql.exec(
          "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
          expiredAtMs,
        );
        state.storage.sql.exec(
          "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
          expiredAtMs,
        );
      });

      await join(host.roomCode, `마감후입장${gameId}`);
      let alarmAlreadyCompletedRound = false;
      await runInDurableObject(room, async (_instance, state) => {
        const currentState = state.storage.sql
          .exec<{ state: string }>("SELECT state FROM prototype_game WHERE singleton_id = 1")
          .toArray()[0]?.state;
        const remainingWakeUps = state.storage.sql
          .exec<{ count: number }>(
            `SELECT COUNT(*) AS count FROM due_events
              WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
          )
          .toArray()[0]?.count ?? 0;
        if (currentState === "RESULTS") {
          // Miniflare can run the already-overdue alarm between the multi-step
          // admission calls. A completed terminal transition proves the event
          // was processed rather than silently consumed by admission.
          alarmAlreadyCompletedRound = true;
          expect(remainingWakeUps).toBe(0);
        } else {
          expect(currentState).toBe(gameId === "ACT" ? "CAPTURING" : "CHOOSING");
          expect(remainingWakeUps).toBe(1);
          await state.storage.setAlarm(Date.now() + 1_000);
        }
      });
      if (!alarmAlreadyCompletedRound) {
        await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
      }
      const afterAlarm = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
        headers: { Authorization: `Bearer ${host.token}` },
      });
      expect(afterAlarm.body.state).toBe("RESULTS");
      expect(afterAlarm.body.roundOutcome).toBe(
        gameId === "ACT" ? "VOID_MIN_PHOTOS" : "VOID_MIN_CHOICES",
      );
    }
  });

  it("reveals ACT scores first, then photos for 30 seconds, and deletes them", async () => {
    const host = await create("연기방장");
    const second = await join(host.roomCode, "연기둘째");
    const third = await join(host.roomCode, "연기셋째");

    const beforeStartMs = Date.now();
    const started = await action(host, "start", { gameId: "ACT" });
    const afterStartMs = Date.now();
    expect(started.response.status).toBe(200);
    expect(started.body).toMatchObject({
      state: "PREPARING",
      gameId: "ACT",
      requiredSubmissionCount: 3,
      myPhotoConsentAccepted: false,
    });
    expect(started.body.deadlineMs).toBeGreaterThanOrEqual(beforeStartMs + 5_000);
    expect(started.body.deadlineMs).toBeLessThanOrEqual(afterStartMs + 5_000);
    expect((await photoConsent(host)).body)
      .toEqual({ error: "INVALID_STATE" });
    expect((await uploadPhoto(host)).body).toEqual({ error: "INVALID_STATE" });

    const beforeCaptureMs = Date.now();
    const capturing = await advanceActPreparation(host);
    const afterCaptureMs = Date.now();
    expect(capturing.body.state).toBe("CAPTURING");
    expect(capturing.body.deadlineMs).toBeGreaterThanOrEqual(beforeCaptureMs + 19_000);
    expect(capturing.body.deadlineMs).toBeLessThanOrEqual(afterCaptureMs + 20_000);
    expect(capturing.body.photoUploadDeadlineMs - capturing.body.deadlineMs).toBe(3_000);

    const withoutConsent = await uploadPhoto(host);
    expect(withoutConsent.response.status).toBe(400);
    expect(withoutConsent.body).toEqual({ error: "PHOTO_CONSENT_REQUIRED" });

    let finalUpload: any;
    for (const participant of [host, second, third]) {
      const consented = await photoConsent(participant);
      expect(consented.response.status).toBe(200);
      expect(consented.body.myPhotoConsentAccepted).toBe(true);
      const uploaded = await uploadPhoto(participant);
      finalUpload = uploaded;
      expect(uploaded.response.status).toBe(200);
      expect(uploaded.body.state).toBe("CAPTURING");
    }
    expect(finalUpload.body.deadlineMs).toBeLessThanOrEqual(Date.now());
    const duplicate = await uploadPhoto(host);
    expect(duplicate.response.status).toBe(400);
    expect(duplicate.body).toEqual({ error: "INVALID_STATE" });

    const judgedCountdown = await roomSnapshot(host);
    expect(judgedCountdown.response.status).toBe(200);
    expect(judgedCountdown.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: null,
      judgeMode: "DETERMINISTIC_MOCK",
      results: [],
      standings: [],
      resultRevealStepMs: 3_000,
      resultRevealTotalCount: 3,
      resultRevealComplete: false,
    });
    expect(judgedCountdown.body.participants.every(
      (participant: any) => participant.totalStars === 0,
    )).toBe(true);
    const countdownPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${second.participantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(countdownPhoto.status).toBe(404);

    const firstReveal = await advanceResultReveal(host, 0);
    expect(firstReveal.body).toMatchObject({
      roundOutcome: null,
      resultRevealComplete: false,
    });
    expect(firstReveal.body.results).toHaveLength(1);
    expect(firstReveal.body.results[0]).toMatchObject({
      gameId: "ACT",
      stars: 0,
      competitionRank: null,
      photoAvailable: false,
    });
    const firstParticipantId = firstReveal.body.results[0].participantId;
    const futureParticipantId = [host, second, third]
      .map((participant) => participant.participantId)
      .find((participantId) => participantId !== firstParticipantId)!;
    const announcedPhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${firstParticipantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(announcedPhoto.status).toBe(404);
    const futurePhoto = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${futureParticipantId}`,
      { headers: { Authorization: `Bearer ${host.token}` } },
    );
    expect(futurePhoto.status).toBe(404);

    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      roundOutcome: "SCORED",
      resultRevealComplete: true,
    });
    expect(judged.body.photoRevealDeadlineMs).toEqual(expect.any(Number));
    expect(judged.body.resultRevealAtMs).toEqual(expect.any(Number));
    expect(judged.body.photoRevealDeadlineMs - judged.body.resultRevealAtMs).toBe(39_000);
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
    expect(judged.body.results.every((row: any) => row.total <= 79)).toBe(true);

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

  it("allows at most two ACT upload claims for one participant and round", async () => {
    const host = await create("재시도방장");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    const first = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    expect(first.status).toBe("OK");
    if (first.status !== "OK") throw new Error("first ACT photo claim failed");
    await room.abortPrototypePhotoUpload(first.uploadId);

    const second = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    expect(second.status).toBe("OK");
    if (second.status !== "OK") throw new Error("second ACT photo claim failed");
    expect(second.uploadId).not.toBe(first.uploadId);
    await room.abortPrototypePhotoUpload(second.uploadId);

    await expect(room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    })).resolves.toEqual({ status: "PHOTO_ATTEMPTS_EXHAUSTED" });

    await runInDurableObject(room, async (_instance, state) => {
      const schemaVersion = state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version;
      const actResultColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_act_results)")
        .toArray()
        .map((column) => column.name);
      const photoColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_photos)")
        .toArray()
        .map((column) => column.name);
      const photoTombstoneColumns = state.storage.sql
        .exec<{ name: string }>("PRAGMA table_info(prototype_photo_tombstones)")
        .toArray()
        .map((column) => column.name);
      expect(schemaVersion).toBe(ROOM_SCHEMA_VERSION);
      expect(actResultColumns).toEqual(expect.arrayContaining(["submitted", "result_reason"]));
      expect(photoColumns).toContain("body_started_at_ms");
      expect(photoTombstoneColumns).toContain("writer_finished_at_ms");
    });
  });

  it("invalidates legacy lobby photo grants once and keeps deliberate camera consent", async () => {
    const host = await create("기존동의");
    await join(host.roomCode, "다른참가자");
    await action(host, "start", { gameId: "ACT" });
    await advanceActPreparation(host);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const { sql } = state.storage;
      sql.exec("UPDATE schema_meta SET schema_version = 19");
      sql.exec("UPDATE participants SET photo_consent_valid = 1");
      sql.exec(
        "INSERT INTO prototype_photo_consents VALUES (?, 'ACT', 1), (?, 'OBJ', 1)",
        host.participantId, host.participantId,
      );
      initializeRoomSchema(sql);
      expect(sql.exec("SELECT * FROM participants WHERE photo_consent_valid = 1").toArray()).toHaveLength(0);
    });
    expect((await roomSnapshot(host)).body).toMatchObject({
      myPhotoConsentAccepted: false, myPhotoConsentGames: [],
    });
    expect((await uploadPhoto(host)).body).toEqual({ error: "PHOTO_CONSENT_REQUIRED" });
    expect((await photoConsent(host)).response.status).toBe(200);
    await runInDurableObject(room, async (_instance, state) => initializeRoomSchema(state.storage.sql));
    expect((await roomSnapshot(host)).body).toMatchObject({
      myPhotoConsentAccepted: true, myPhotoConsentGames: ["ACT"],
    });
  });

  it("rebuilds a v8 ACT result table with the composite result invariant", async () => {
    const host = await create("스키마이관");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec("DROP TABLE prototype_act_results");
      state.storage.sql.exec(
        `CREATE TABLE prototype_act_results (
          round_id TEXT NOT NULL,
          participant_id TEXT NOT NULL,
          topic_clear INTEGER NOT NULL,
          expression INTEGER NOT NULL,
          creative_fun INTEGER NOT NULL,
          total INTEGER NOT NULL,
          competition_rank INTEGER,
          stars INTEGER NOT NULL,
          feedback TEXT NOT NULL,
          excluded INTEGER NOT NULL CHECK (excluded IN (0, 1)),
          PRIMARY KEY (round_id, participant_id)
        ) STRICT`,
      );
      state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, excluded
        ) VALUES ('legacy-round', 'legacy-missing', 0, 0, 0, 0, NULL, 0, 'legacy', 0)`,
      );
      state.storage.sql.exec("UPDATE schema_meta SET schema_version = 8");

      initializeRoomSchema(state.storage.sql);

      expect(state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version).toBe(ROOM_SCHEMA_VERSION);
      expect(state.storage.sql
        .exec<{ submitted: number; result_reason: string }>(
          `SELECT submitted, result_reason FROM prototype_act_results
            WHERE participant_id = 'legacy-missing'`,
        )
        .toArray()[0]).toEqual({ submitted: 0, result_reason: "MISSING" });
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('bad-round', 'bad-row', 1, 1, 1, 3, 1, 0, 'bad', 0, 'SCORED', 0)`,
      )).toThrow();
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('failed-round', 'failed-row', 0, 0, 0, 0, NULL, 0, 'failed', 1, 'JUDGE_FAILED', 1)`,
      )).not.toThrow();
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_act_results(
          round_id, participant_id, topic_clear, expression, creative_fun,
          total, competition_rank, stars, feedback, submitted, result_reason, excluded
        ) VALUES ('bad-failed-round', 'bad-failed-row', 0, 0, 0, 0, NULL, 0, 'bad', 1, 'JUDGE_FAILED', 0)`,
      )).toThrow();
    });
  });

  it("migrates an existing v13 room to COOK tables and card history", async () => {
    const host = await create("요리스키마이관");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec("DROP TABLE prototype_cook_results");
      state.storage.sql.exec("DROP TABLE prototype_cook_rounds");
      state.storage.sql.exec("ALTER TABLE prototype_recent_cards RENAME TO prototype_recent_cards_v13_test");
      state.storage.sql.exec(
        `CREATE TABLE prototype_recent_cards (
          game_id TEXT NOT NULL CHECK (game_id IN ('SAL', 'ACT', 'LIAR', 'BAL')),
          card_id TEXT NOT NULL,
          served_round_number INTEGER NOT NULL,
          PRIMARY KEY (game_id, card_id),
          UNIQUE (game_id, served_round_number)
        ) STRICT`,
      );
      state.storage.sql.exec(
        `INSERT INTO prototype_recent_cards(game_id, card_id, served_round_number)
         SELECT game_id, card_id, served_round_number
           FROM prototype_recent_cards_v13_test WHERE game_id != 'COOK'`,
      );
      state.storage.sql.exec("DROP TABLE prototype_recent_cards_v13_test");
      state.storage.sql.exec("UPDATE schema_meta SET schema_version = 13");

      initializeRoomSchema(state.storage.sql);

      expect(state.storage.sql
        .exec<{ schema_version: number }>("SELECT schema_version FROM schema_meta")
        .toArray()[0]?.schema_version).toBe(ROOM_SCHEMA_VERSION);
      expect(state.storage.sql
        .exec<{ name: string }>(
          `SELECT name FROM sqlite_master
            WHERE type = 'table' AND name IN ('prototype_cook_rounds', 'prototype_cook_results')
            ORDER BY name`,
        )
        .toArray().map((row) => row.name)).toEqual([
          "prototype_cook_results",
          "prototype_cook_rounds",
        ]);
      expect(() => state.storage.sql.exec(
        `INSERT INTO prototype_recent_cards(game_id, card_id, served_round_number)
         VALUES ('COOK', 'COOK-001', 1)`,
      )).not.toThrow();
    });
  });

  it("keeps a per-attempt tombstone after leave and deletes a PUT resurrected after hard-end cleanup", async () => {
    const host = await create("업로드중퇴장");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    expect((await action(host, "leave")).body).toEqual({ left: true });
    await runInDurableObject(room, async (_instance, state) => {
      const tombstone = state.storage.sql
        .exec<{ object_key: string; hard_end_ms: number; retain_until_ms: number }>(
          "SELECT object_key, hard_end_ms, retain_until_ms FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      expect(tombstone).toMatchObject({ object_key: claim.objectKey });
      expect(tombstone!.retain_until_ms).toBeGreaterThan(tombstone!.hard_end_ms);
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    // Even after the ordinary verify window, an upload whose writer never
    // produced a terminal receipt must keep its durable cleanup watcher.
    await runInDurableObject(room, async (_instance, state) => {
      const hardEndMs = Date.now() - 2;
      const retainUntilMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_photo_tombstones
            SET hard_end_ms = ?, retain_until_ms = ?, next_delete_at_ms = ?
          WHERE upload_id = ?`,
        hardEndMs,
        retainUntilMs,
        retainUntilMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        retainUntilMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0]?.count).toBe(1);
    });

    // Simulate a PUT that lands after the first hard-end deletion. The writer
    // terminal receipt survives, but no finalize/abort callback is made.
    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.not.toBeNull();
    await room.finishPrototypePhotoWriter({
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    });
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.toBeNull();
    await runInDurableObject(room, async (_instance, state) => {
      const photo = state.storage.sql
        .exec<{ state: string; deleted_at_ms: number | null }>(
          "SELECT state, deleted_at_ms FROM prototype_photos WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      // The last participant left: only the independent upload tombstone
      // survives until late-writer verification, not the participant photo row.
      expect(photo).toBeUndefined();
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_photo_tombstones WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0]?.count).toBe(0);
    });
  });

  it("deletes a late PUT after capture grace expires even when no upload callback survives", async () => {
    const host = await create("업로드콜백중단");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 6_000;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE prototype_photos SET created_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        Date.now() - 1,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    expect((await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    })).body).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_MIN_PHOTOS" });

    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg, {
      httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
    });
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_photo_tombstones SET next_delete_at_ms = ? WHERE upload_id = ?",
        expiredAtMs,
        claim.uploadId,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_PHOTO_TOMBSTONE_DELETE' AND scope_id = ?`,
        expiredAtMs,
        claim.uploadId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    await expect(env.PROTOTYPE_PHOTOS.head(claim.objectKey)).resolves.toBeNull();
  });

  it("rejects ACT upload finalization exactly at the claim hard-end", async () => {
    const host = await create("업로드경계");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claimedAtMs = Date.now();
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: claimedAtMs,
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect(await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: claimedAtMs,
    })).toMatchObject({ status: "OK", writeDeadlineMs: claimedAtMs + 5_000 });
    await env.PROTOTYPE_PHOTOS.put(claim.objectKey, tinyJpeg);

    const finalized = await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: claimedAtMs + 5_000,
    });
    expect(finalized.status).toBe("DEADLINE_EXPIRED");
    await runInDurableObject(room, async (_instance, state) => {
      const row = state.storage.sql
        .exec<{ state: string }>(
          "SELECT state FROM prototype_photos WHERE upload_id = ?",
          claim.uploadId,
        )
        .toArray()[0];
      expect(row?.state).not.toBe("STORED");
    });
  });

  it("persists an ACT leaver as missing even when their photo has a stored timestamp", async () => {
    const host = await create("제출상태방장");
    const second = await join(host.roomCode, "제출상태둘째");
    const third = await join(host.roomCode, "제출상태셋째");
    const leaver = await join(host.roomCode, "제출상태퇴장");
    const players = [host, second, leaver];
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of players) {
      expect((await photoConsent(participant)).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await action(leaver, "leave")).body).toEqual({ left: true });
    expect((await photoConsent(third)).response.status)
      .toBe(200);
    expect((await uploadPhoto(third)).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    const missing = judged.body.results.find(
      (row: any) => row.participantId === leaver.participantId,
    );
    expect(missing).toMatchObject({ submitted: false, excluded: false, stars: 0 });

    await runInDurableObject(room, async (_instance, state) => {
      const persisted = state.storage.sql
        .exec<{ submitted: number; result_reason: string; stored_at_ms: number | null }>(
          `SELECT r.submitted, r.result_reason, p.stored_at_ms
             FROM prototype_act_results r
             LEFT JOIN prototype_photos p
               ON p.round_id = r.round_id AND p.participant_id = r.participant_id
            WHERE r.participant_id = ?`,
          leaver.participantId,
        )
        .toArray()[0];
      expect(persisted).toMatchObject({
        submitted: 0,
        result_reason: "MISSING",
        stored_at_ms: expect.any(Number),
      });
    });
  });

  it.each(["ACT", "OBJ"] as const)("deletes uploaded %s photos without calling Gemini if billing verification is withdrawn", async (gameId) => {
    const host = await create("전송보류");
    const guest = await join(host.roomCode, "촬영대기");
    expect((await action(host, "start", { gameId })).response.status).toBe(200);
    const { body: { roundId } } = await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (instance, state) => {
      const target = instance as unknown as { env: Env; prototypePhotoCleanupContinuation: Promise<void> | null };
      const original = target.env;
      const { sql } = state.storage;
      const key = sql.exec<{ object_key: string }>("SELECT object_key FROM prototype_photos").one().object_key;
      expect(await env.PROTOTYPE_PHOTOS.head(key)).not.toBeNull();
      const provider = vi.fn(async () => { throw new Error("unexpected external call"); });
      vi.stubGlobal("fetch", provider);
      try {
        target.env = {
          ...original, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-key",
          PROTOTYPE_GEMINI_BILLING_VERIFIED: "false",
        };
        const now = Date.now();
        const choice = { gameId, roundId, participantId: guest.participantId, serverNowMs: now };
        expect(await instance.respondToPrototypePhotoConsent({ ...choice, accepted: true }))
          .toMatchObject({ status: "PHOTO_GAMES_PAUSED" });
        expect(await instance.claimPrototypePhotoUpload({
          participantId: guest.participantId, byteSize: tinyJpeg.length, serverNowMs: now,
        })).toMatchObject({ status: "PHOTO_GAMES_PAUSED" });
        expect(await instance.respondToPrototypePhotoConsent({ ...choice, accepted: false }))
          .toMatchObject({ status: "OK", snapshot: { meRoundEligible: false, photoGamesPaused: true } });
        sql.exec("UPDATE prototype_game SET started_at_ms = ?, deadline_ms = ?", now - 100_000, now - 1);
        sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", now - 1);
        await instance.alarm();
        await target.prototypePhotoCleanupContinuation;
        expect(provider).not.toHaveBeenCalled();
        expect(await instance.getPrototypeSnapshot(host.participantId)).toMatchObject({
          state: "RESULTS", roundOutcome: "VOID_PHOTO_AI_FAILURE", photoRevealDeadlineMs: null,
        });
        expect(await env.PROTOTYPE_PHOTOS.head(key)).toBeNull();
      } finally {
        target.env = original;
        vi.unstubAllGlobals();
      }
    });
  });

  it("voids and deletes ACT photos when the capture deadline has no host", async () => {
    const host = await create("호스트없는연기");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    expect((await uploadPhoto(host)).response.status).toBe(200);
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKey = "";
    await runInDurableObject(room, async (_instance, state) => {
      objectKey = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos LIMIT 1")
        .toArray()[0]!.object_key;
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET host_participant_id = NULL, deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        "UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'",
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      photoRevealDeadlineMs: null,
    });
    await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
  });

  it("fails closed at the ACT judge hard deadline and rejects later judging", async () => {
    const host = await create("판정기한방장");
    const second = await join(host.roomCode, "판정기한둘째");
    const third = await join(host.roomCode, "판정기한셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, second, third]) {
      expect((await photoConsent(participant)).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let objectKeys: string[] = [];
    await runInDurableObject(room, async (_instance, state) => {
      objectKeys = state.storage.sql
        .exec<{ object_key: string }>("SELECT object_key FROM prototype_photos")
        .toArray()
        .map((row) => row.object_key);
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        `UPDATE prototype_game
            SET state = 'JUDGING', deadline_ms = ?, judge_mode = 'GEMINI_PENDING'
          WHERE singleton_id = 1`,
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events
            SET event_kind = 'PROTOTYPE_ACT_JUDGE_DEADLINE', due_at_ms = ?, ordinal = 1,
                payload_json = '{"phase":"ACT_JUDGING"}'
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const timedOut = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(timedOut.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      photoRevealDeadlineMs: null,
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
    });
    expect((await action(host, "judge")).body).toEqual({ error: "INVALID_STATE" });
    const afterLateJudge = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(afterLateJudge.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
    });
    for (const objectKey of objectKeys) {
      await expect(env.PROTOTYPE_PHOTOS.head(objectKey)).resolves.toBeNull();
    }
  });

  it("does not transmit or score cached ACT photo bytes after their owner leaves during R2 reads", async () => {
    const host = await create("판정중퇴장방장");
    const leaver = await join(host.roomCode, "판정중퇴장참가자");
    const third = await join(host.roomCode, "판정중퇴장셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, leaver, third]) {
      expect((await photoConsent(participant)).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const judgingStatus = await runInDurableObject(room, async (instance) => {
      let releaseReads!: () => void;
      const readsMayReturn = new Promise<void>((resolve) => {
        releaseReads = resolve;
      });
      let allReadsCachedResolve!: () => void;
      const allReadsCached = new Promise<void>((resolve) => {
        allReadsCachedResolve = resolve;
      });
      let cachedReadCount = 0;
      const getSpy = vi.spyOn(env.PROTOTYPE_PHOTOS, "get");
      getSpy.mockImplementation((async () => {
        cachedReadCount += 1;
        if (cachedReadCount === 3) allReadsCachedResolve();
        await readsMayReturn;
        return {
          arrayBuffer: async () => tinyJpeg.slice().buffer,
        } as R2ObjectBody;
      }) as typeof env.PROTOTYPE_PHOTOS.get);
      try {
        const judging = instance.judgePrototypeRound({
          participantId: host.participantId,
          serverNowMs: Date.now(),
        });
        await allReadsCached;
        expect(await instance.leavePrototypeRoom({ participantId: leaver.participantId }))
          .toEqual({ status: "LEFT" });
        releaseReads();
        return (await judging).status;
      } finally {
        releaseReads();
        getSpy.mockRestore();
      }
    });
    expect(judgingStatus).toBe("OK");

    const snapshot = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      roundOutcome: "VOID_PHOTO_AI_FAILURE",
      judgeMode: "DETERMINISTIC_MOCK_FALLBACK",
      results: [],
    });
    await runInDurableObject(room, async (_instance, state) => {
      expect(state.storage.sql
        .exec<{ count: number }>(
          "SELECT COUNT(*) AS count FROM prototype_act_results",
        )
        .toArray()[0]?.count).toBe(0);
      expect(state.storage.sql
        .exec<{ count: number }>(
          `SELECT COUNT(*) AS count FROM prototype_photos
            WHERE round_id = 'prototype-round-1' AND state != 'DELETED'`,
        )
        .toArray()[0]?.count).toBe(0);
    });
  });

  it.each(["ACT", "OBJ"])("freezes the %s audience at round start and keeps it across reconnects", async (gameId) => {
    const host = await create("사진방장");
    const installId = crypto.randomUUID();
    const original = await join(host.roomCode, "재접속", installId);
    expect((await action(host, "start", { gameId })).body.meRoundEligible).toBe(true);
    const preparing = await join(host.roomCode, "준비중입장");
    expect(preparing.snapshot).toMatchObject({ state: "PREPARING", meRoundEligible: false, requiredSubmissionCount: 2 });
    await advanceActPreparation(host);
    const late = await join(host.roomCode, "촬영중입장");
    expect(late.snapshot).toMatchObject({
      state: "CAPTURING", gameId, meRoundEligible: false, requiredSubmissionCount: 2,
    });
    for (const outsider of [preparing, late]) {
      expect((await photoConsent(outsider)).body).toEqual({ error: "INVALID_STATE" });
      expect((await uploadPhoto(outsider)).body).toEqual({ error: "INVALID_STATE" });
    }

    const second = await join(host.roomCode, "재접속", installId);
    expect(second.participantId).toBe(original.participantId);
    expect(second.snapshot).toMatchObject({ meRoundEligible: true, requiredSubmissionCount: 2 });
    for (const participant of [host, second]) {
      expect((await photoConsent(participant)).response.status).toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const { body: result } = await completeResultReveal(host);
    expect(result).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    const reconnected = await join(host.roomCode, "재접속", installId);
    expect(reconnected.snapshot).toMatchObject({
      meRoundEligible: true, photoRevealDeadlineMs: result.photoRevealDeadlineMs,
    });
    const readPhoto = (reader: JoinPayload) => exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/photos/${host.participantId}`,
      { headers: { Authorization: `Bearer ${reader.token}` } },
    );
    expect((await readPhoto(reconnected)).status).toBe(200);
    for (const outsider of [preparing, late]) {
      const { body } = await roomSnapshot(outsider);
      expect(body.meRoundEligible).toBe(false);
      expect(body.results).toHaveLength(2);
      expect(body.results.every((row: any) => row.photoAvailable === false)).toBe(true);
      expect((await readPhoto(outsider)).status).toBe(404);
      expect(await prototypeRoomHandle(env as Env, host.roomCode).collectPrototypeReportEvidence({
        participantId: outsider.participantId, targetParticipantId: host.participantId,
      })).toMatchObject({ status: "OK", photoObjectKey: null });
    }
    expect(await prototypeRoomHandle(env as Env, host.roomCode).collectPrototypeReportEvidence({
      participantId: second.participantId, targetParticipantId: host.participantId,
    })).toMatchObject({ status: "OK", photoObjectKey: expect.any(String) });
    await action(host, "start", { gameId: "NAM" });
    expect((await roomSnapshot(late)).body).toMatchObject({ meRoundEligible: true, requiredSubmissionCount: 4 });
  });

  it.each(["ACT", "OBJ"])("lets a %s player skip without waiting, granting consent, or leaving the room", async (gameId) => {
    const host = await create("쉬는방장");
    const guest = await join(host.roomCode, "참여자");
    const started = await action(host, "start", { gameId });
    await advanceActPreparation(host);
    expect((await photoConsent(guest)).response.status).toBe(200);
    expect((await uploadPhoto(guest)).response.status).toBe(200);
    expect((await photoConsent(guest, false)).body).toEqual({ error: "INVALID_STATE" });
    const { body: skip } = await photoConsent(host, false);
    expect(skip).toMatchObject({
      state: "CAPTURING", meRoundEligible: false, requiredSubmissionCount: 1,
      myPhotoConsentAccepted: false, myPhotoConsentGames: [],
    });
    expect(skip.participants.find((p: any) => p.isHost)).toMatchObject({ roundEligible: false, left: false });
    expect(skip.deadlineMs).toBeLessThanOrEqual(Date.now());
    const { body: result } = await completeResultReveal(host);
    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({ participantId: guest.participantId, photoAvailable: false });
    expect((await action(host, "start", { gameId })).response.status).toBe(200);
    const { body: again } = await advanceActPreparation(host);
    expect(again).toMatchObject({ meRoundEligible: true, requiredSubmissionCount: 2, myPhotoConsentAccepted: false });
    expect((await action(host, "photo-consent", {
      accepted: true, gameId, roundId: started.body.roundId,
    })).body).toEqual({ error: "INVALID_STATE" });
    expect((await photoConsent(host, false)).response.status).toBe(200);
    expect((await photoConsent(host)).body).toEqual({ error: "INVALID_STATE" });
    expect((await uploadPhoto(host)).body).toEqual({ error: "INVALID_STATE" });
    expect((await photoConsent(guest, false)).response.status).toBe(200);
    await vi.waitFor(async () => {
      expect((await roomSnapshot(host)).body).toMatchObject({ state: "RESULTS", roundOutcome: "VOID_MIN_PHOTOS" });
    });
    const { body: text } = await action(host, "start", { gameId: "NAM" });
    expect(text).toMatchObject({ meRoundEligible: true, requiredSubmissionCount: 2, state: "ANSWERING" });
  });

  it("voids an ACT round only when no photo can be judged", async () => {
    const host = await create("사진없음방장");
    await join(host.roomCode, "사진없음둘째");
    await join(host.roomCode, "사진없음셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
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
  });

  it("scores one readable ACT photo while isolating one missing R2 object", async () => {
    const host = await create("부분성공방장");
    const failed = await join(host.roomCode, "부분실패둘째");
    const missing = await join(host.roomCode, "미제출셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, failed]) {
      expect((await photoConsent(participant)).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let hostObjectKey = "";
    let failedObjectKey = "";
    await runInDurableObject(room, async (_instance, state) => {
      const objects = state.storage.sql
        .exec<{ participant_id: string; object_key: string }>(
          "SELECT participant_id, object_key FROM prototype_photos",
        )
        .toArray();
      hostObjectKey = objects.find((row) => row.participant_id === host.participantId)!.object_key;
      failedObjectKey = objects.find((row) => row.participant_id === failed.participantId)!.object_key;
    });
    await env.PROTOTYPE_PHOTOS.delete(failedObjectKey);

    await runInDurableObject(room, async (_instance, state) => {
      const expiredAtMs = Date.now() - 1;
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        expiredAtMs,
      );
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'`,
        expiredAtMs,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });
    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);

    const snapshot = await completeResultReveal(host);
    expect(snapshot.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
    expect(snapshot.body.results.find((row: any) => row.participantId === host.participantId))
      .toMatchObject({
        submitted: true,
        excluded: false,
        resultReason: "SCORED",
        competitionRank: 1,
        stars: 5,
        photoAvailable: true,
      });
    expect(snapshot.body.results.find((row: any) => row.participantId === failed.participantId))
      .toMatchObject({
        submitted: true,
        excluded: true,
        resultReason: "JUDGE_FAILED",
        competitionRank: null,
        total: 0,
        stars: 0,
        photoAvailable: false,
        feedback: "사진 판정을 완료하지 못해 이번 판은 0점이에요.",
      });
    expect(snapshot.body.results.find((row: any) => row.participantId === missing.participantId))
      .toMatchObject({
        submitted: false,
        excluded: false,
        resultReason: "MISSING",
        competitionRank: null,
        total: 0,
        stars: 0,
        photoAvailable: false,
      });
    await expect(env.PROTOTYPE_PHOTOS.head(hostObjectKey)).resolves.not.toBeNull();
    await expect(env.PROTOTYPE_PHOTOS.head(failedObjectKey)).resolves.toBeNull();
  });

  it("judges a full-room ACT Gemini round with one reserved call", async () => {
    const host = await create("열두장방장");
    const players = [host];
    for (let index = 2; index <= PROTOTYPE_MAX_PLAYERS; index += 1) {
      players.push(await join(host.roomCode, `열두장${index}`));
    }
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    let originalEnv: Env;
    await runInDurableObject(room, async (instance) => {
      const mutableInstance = instance as unknown as { env: Env };
      const mutableEnv = mutableInstance.env;
      expect(mutableEnv).toBeDefined();
      originalEnv = mutableEnv;
      // Bindings can be shared by other Room instances. Only this test room
      // should use the mocked Gemini adapter, even if the test is interrupted.
      mutableInstance.env = {
        ...mutableEnv,
        PROTOTYPE_JUDGE_MODE: "gemini",
        GEMINI_API_KEY: "test-only-api-key-value",
      };
    });
    const fetchCalls: string[][] = [];
    const fetchStub: typeof fetch = async (_input, init) => {
      const request = JSON.parse(String(init?.body)) as {
        contents: Array<{ parts: Array<{ text?: string }> }>;
      };
      const participantIds = request.contents[0]!.parts
        .map((part) => part.text?.match(/"participantId":"([^"]+)"/u)?.[1])
        .filter((id): id is string => id !== undefined);
      fetchCalls.push(participantIds);
      return Response.json({
        candidates: [{
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify({ scores: participantIds.map((participantId) => ({
            participantId,
            topicClear: 40,
            expression: 25,
            creativeFun: 8,
            observation: "시선과 자세가 주제를 향합니다.",
            feedback: "장면의 핵심이 짧게 전달됩니다.",
            safetyFlag: "ALLOW",
          })) }) }] },
        }],
      });
    };
    vi.stubGlobal("fetch", fetchStub);
    try {
      expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
      await advanceActPreparation(host);
      for (const participant of players) {
        expect((await photoConsent(participant)).response.status)
          .toBe(200);
        expect((await uploadPhoto(participant)).response.status).toBe(200);
      }
      await vi.waitFor(async () => {
        const { body } = await roomSnapshot(host);
        expect(body.state).toBe("RESULTS");
        expect(body.photoRevealDeadlineMs - body.resultRevealAtMs).toBe(15_000 + 30_000);
      }, { timeout: 2_000, interval: 20 });
      const { body: middle } = await advanceResultReveal(host, 3_000);
      expect(middle.resultRevealBatchSize).toBe(2);
      expect(middle.results).toHaveLength(3);
      expect(middle.results.every((row: any) => !row.photoAvailable)).toBe(true);
      expect(middle.resultRevealNextAtMs - middle.resultRevealAtMs).toBe(6_000);
      const judged = await completeResultReveal(host);
      expect(judged.body.results.every((row: any) => row.photoAvailable)).toBe(true);
      expect(judged.body).toMatchObject({
        state: "RESULTS",
        gameId: "ACT",
        roundOutcome: "SCORED",
      });
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0]).toHaveLength(PROTOTYPE_MAX_PLAYERS);
      expect(fetchCalls[0]!.sort()).toEqual(
        players.map((participant) => participant.participantId).sort(),
      );
      expect(judged.body.results.filter((row: any) => row.submitted && !row.excluded))
        .toHaveLength(PROTOTYPE_MAX_PLAYERS);
      expect(judged.body.results.filter((row: any) => row.submitted && row.excluded))
        .toHaveLength(0);

      const quotaKey = prototypeAiRoundQuotaKey(
        `prototype-room:${host.roomCode}`,
        "prototype-round-1",
      );
      const costGate = env.COST_GATE_DO.get(
        env.COST_GATE_DO.idFromName("prototype-global-v1"),
      );
      await runInDurableObject(costGate, async (_instance, state) => {
        const windowStartMs = Math.floor(Date.now() / (24 * 60 * 60 * 1_000)) *
          (24 * 60 * 60 * 1_000);
        const used = state.storage.sql
          .exec<{ used: number }>(
            `SELECT used FROM prototype_quota_buckets
              WHERE quota_key = ? AND window_start_ms = ?`,
            quotaKey,
            windowStartMs,
          )
          .toArray()[0]?.used;
        expect(used).toBe(1);
      });
    } finally {
      vi.unstubAllGlobals();
      await runInDurableObject(room, async (instance) => {
        (instance as unknown as { env: Env }).env = originalEnv!;
      });
    }
  }, 20_000);

  it("lets an ACT upload that started before the deadline finish during its grace window", async () => {
    const host = await create("느린연기업로드");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: Date.now(),
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect((await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: Date.now(),
    })).status).toBe("OK");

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
    const judged = await completeResultReveal(host);
    expect(judged.body).toMatchObject({
      state: "RESULTS",
      gameId: "ACT",
      roundOutcome: "SCORED",
    });
  });

  it("accepts an ACT frame at visible zero but closes the upload-only grace after three seconds", async () => {
    const host = await create("0초촬영방장");
    const second = await join(host.roomCode, "0초촬영둘째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    const capturing = await advanceActPreparation(host);
    expect((await photoConsent(host)).response.status).toBe(200);
    expect((await photoConsent(second)).response.status).toBe(200);

    const visibleDeadlineMs = capturing.body.deadlineMs as number;
    const uploadDeadlineMs = capturing.body.photoUploadDeadlineMs as number;
    expect(uploadDeadlineMs - visibleDeadlineMs).toBe(3_000);

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const claim = await room.claimPrototypePhotoUpload({
      participantId: host.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: visibleDeadlineMs + 1,
    });
    if (claim.status !== "OK") throw new Error(`unexpected claim status: ${claim.status}`);
    expect(claim.writeDeadlineMs).toBe(uploadDeadlineMs);
    expect(await room.beginPrototypePhotoBody({
      uploadId: claim.uploadId,
      serverNowMs: visibleDeadlineMs + 2,
    })).toEqual({ status: "OK", writeDeadlineMs: uploadDeadlineMs });
    expect(await room.claimPrototypePhotoUpload({
      participantId: second.participantId,
      byteSize: tinyJpeg.length,
      serverNowMs: uploadDeadlineMs,
    })).toEqual({ status: "DEADLINE_EXPIRED" });
    expect((await room.finalizePrototypePhotoUpload({
      participantId: host.participantId,
      uploadId: claim.uploadId,
      serverNowMs: uploadDeadlineMs - 1,
    })).status).toBe("OK");
  });

  it("expires ACT result photos after the private reveal window", async () => {
    const host = await create("사진만료방장");
    const second = await join(host.roomCode, "사진만료둘째");
    const third = await join(host.roomCode, "사진만료셋째");
    expect((await action(host, "start", { gameId: "ACT" })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, second, third]) {
      expect((await photoConsent(participant)).response.status)
        .toBe(200);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    expect((await completeResultReveal(host)).body.roundOutcome).toBe("SCORED");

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

  it("ranks opinions when every balance choice is the same", async () => {
    const host = await create("만장일치방장");
    const second = await join(host.roomCode, "만장일치둘");
    const third = await join(host.roomCode, "만장일치셋");

    expect((await action(host, "start", { gameId: "BAL" })).body.state).toBe("CHOOSING");
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    const beforeOpinionMs = Date.now();
    const answering = await action(third, "choice", { side: "A" });
    const afterOpinionMs = Date.now();
    expect(answering.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      judgeMode: "DETERMINISTIC_MOCK",
      prompt: null,
      requiredSubmissionCount: 3,
    });
    expect(answering.body.deadlineMs).toBeGreaterThanOrEqual(
      beforeOpinionMs + 60_000,
    );
    expect(answering.body.deadlineMs).toBeLessThanOrEqual(
      afterOpinionMs + 60_000,
    );
    for (const [participant, answer] of [
      [host, "이 선택은 결정적인 비용을 줄여준다"],
      [second, "반대편 장점은 예외 상황에서만 성립한다"],
      [third, "우리 선택은 매일 얻는 이득이 더 크다"],
    ] as const) {
      expect((await action(participant, "answer", { answer })).response.status).toBe(200);
    }
    const finished = await completeResultReveal(host);
    expect(finished.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "SCORED",
      prompt: null,
      balanceAverageScoreA: null,
      balanceAverageScoreB: null,
      balanceIsPractice: false,
    });
    expect(finished.body.results).toHaveLength(3);
    expect(finished.body.results.map((row: any) => row.competitionRank)).toEqual(
      [...finished.body.results]
        .sort((left: any, right: any) => right.total - left.total)
        .map((row: any, index: number, rows: any[]) =>
          index > 0 && row.total === rows[index - 1].total
            ? rows.findIndex((candidate: any) => candidate.total === row.total) + 1
            : index + 1),
    );
    expect(finished.body.results.every((row: any) => !row.isRepresentative)).toBe(true);
    for (const row of finished.body.results) {
      expect(row.stars).toBe([5, 3, 2][row.competitionRank - 1] ?? 1);
    }

    const lobby = await action(host, "lobby");
    expect(lobby.body.state).toBe("LOBBY");
    const switched = await action(host, "start", { gameId: "PIC" });
    expect(switched.body).toMatchObject({ state: "ANSWERING", gameId: "PIC" });
  });

  it("voids a balance trial only when no argument arrives by the deadline", async () => {
    const host = await create("누락방장");
    const second = await join(host.roomCode, "누락둘");
    const third = await join(host.roomCode, "누락셋");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    expect((await action(third, "choice", { side: "B" })).body.state).toBe("ANSWERING");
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
    });
    expect(snapshot.body.results).toHaveLength(3);
    expect(snapshot.body.results.every(
      (row: any) => row.choiceSubmitted === true && row.submitted === false && row.stars === 0,
    )).toBe(true);
  });

  it("keeps an omission at zero without penalizing other answers on the same side", async () => {
    const host = await create("평균방장");
    const second = await join(host.roomCode, "평균둘");
    const missing = await join(host.roomCode, "평균미제출");
    const fourth = await join(host.roomCode, "평균넷");
    await action(host, "start", { gameId: "BAL" });
    await action(host, "choice", { side: "A" });
    await action(second, "choice", { side: "A" });
    await action(missing, "choice", { side: "A" });
    expect((await action(fourth, "choice", { side: "B" })).body.state).toBe("ANSWERING");
    await action(host, "answer", { answer: "A는 매일 반복되는 이점이 크다" });
    await action(second, "answer", { answer: "A는 실패했을 때의 손해가 더 작다" });
    await action(fourth, "answer", { answer: "B는 한 번의 선택으로 더 큰 결과를 만든다" });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (_instance, state) => {
      state.storage.sql.exec(
        "UPDATE prototype_game SET deadline_ms = ? WHERE singleton_id = 1",
        Date.now() - 1,
      );
    });
    await action(host, "judge");
    const judged = await completeResultReveal(host);
    expect(judged.body.state).toBe("RESULTS");
    const missingResult = judged.body.results.find(
      (row: any) => row.participantId === missing.participantId,
    );
    expect(missingResult).toMatchObject({
      side: "A",
      submitted: false,
      total: 0,
      stars: 0,
      isRepresentative: false,
    });
    const sideA = judged.body.results.filter((row: any) => row.side === "A");
    expect(sideA).toHaveLength(3);
    expect(judged.body.balanceAverageScoreA).toBeNull();
    expect(judged.body.balanceAverageScoreB).toBeNull();
    expect(missingResult.competitionRank).toBeNull();
    for (const row of judged.body.results.filter((candidate: any) => candidate.submitted)) {
      const rank = 1 + judged.body.results.filter((other: any) => other.submitted && other.total > row.total).length;
      expect(row.competitionRank).toBe(rank);
      expect(row.stars).toBe([5, 3, 2][rank - 1] ?? 1);
    }
  });

  it("keeps game start authority on the host", async () => {
    const host = await create("방장");
    const second = await join(host.roomCode, "비방장");
    const nonHost = await action(second, "start");
    expect(nonHost.response.status).toBe(400);
    expect(nonHost.body).toEqual({ error: "NOT_HOST" });
  });

  it("runs PIC, ACT, BAL, and COOK with one participant", async () => {
    const salHost = await create("혼자한줄");
    const salStarted = await action(salHost, "start", { gameId: "PIC" });
    expect(salStarted.body).toMatchObject({
      state: "ANSWERING",
      gameId: "PIC",
      minimumPlayers: 1,
      requiredSubmissionCount: 1,
    });
    expect((await action(salHost, "answer", { answer: "혼자서도 이 한 줄은 살아남는다" }))
      .response.status).toBe(200);
    const salResult = await autoJudgedResults(salHost);
    expect(salResult.body).toMatchObject({ state: "RESULTS", roundOutcome: "SCORED" });
    expect(salResult.body.results).toEqual([
      expect.objectContaining({ participantId: salHost.participantId, competitionRank: 1 }),
    ]);

    const actHost = await create("혼자연기");
    expect((await action(actHost, "start", { gameId: "ACT" })).body).toMatchObject({
      state: "PREPARING",
      requiredSubmissionCount: 1,
    });
    expect((await advanceActPreparation(actHost)).body.state).toBe("CAPTURING");
    expect((await photoConsent(actHost)).response.status).toBe(200);
    expect((await uploadPhoto(actHost)).response.status).toBe(200);
    const actResult = await completeResultReveal(actHost);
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
        stars: 0,
      }),
    ]);
    expect(actResult.body.standings).toEqual([]);

    const balanceHost = await create("혼자재판");
    expect((await action(balanceHost, "start", { gameId: "BAL" })).body).toMatchObject({
      state: "CHOOSING",
      requiredSubmissionCount: 1,
    });
    const balanceResult = await action(balanceHost, "choice", { side: "A" });
    expect(balanceResult.body).toMatchObject({
      state: "ANSWERING",
      gameId: "BAL",
      prompt: null,
      requiredSubmissionCount: 1,
    });
    expect((await action(balanceHost, "answer", { answer: "내 선택이 일상에서 더 실용적이다" }))
      .response.status).toBe(200);
    const soloBalanceJudged = await completeResultReveal(balanceHost);
    expect(soloBalanceJudged.body).toMatchObject({
      state: "RESULTS",
      gameId: "BAL",
      roundOutcome: "SCORED",
      balanceIsPractice: true,
    });
    expect(soloBalanceJudged.body.results).toEqual([
      expect.objectContaining({
        participantId: balanceHost.participantId,
        isRepresentative: false,
        stars: 0,
      }),
    ]);
    expect(soloBalanceJudged.body.standings).toEqual([]);

    const cookHost = await create("혼자요리사");
    expect((await action(cookHost, "start", { gameId: "COOK" })).body).toMatchObject({
      state: "ANSWERING",
      gameId: "COOK",
      requiredSubmissionCount: 1,
    });
    expect((await action(cookHost, "answer", { answer: "김치" })).response.status).toBe(200);
    const soloCookJudged = await completeResultReveal(cookHost);
    expect(soloCookJudged.body).toMatchObject({
      state: "RESULTS",
      gameId: "COOK",
      roundOutcome: "SCORED",
    });
    expect(soloCookJudged.body.results).toEqual([
      expect.objectContaining({
        participantId: cookHost.participantId,
        submitted: true,
        stars: 0,
        reason: expect.any(String),
      }),
    ]);
    expect(soloCookJudged.body.standings).toEqual([]);
  }, 20_000);

  it("transfers host authority, preserves accepted input, and restores re-entry identity", async () => {
    const hostInstallId = crypto.randomUUID();
    const host = await create("이전방장", hostInstallId);
    const second = await join(host.roomCode, "새방장");
    const third = await join(host.roomCode, "셋째");

    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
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
    expect(transferred.body.participants.some(
      (participant: any) => participant.participantId === host.participantId,
    )).toBe(false);
    expect(transferred.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: second.participantId,
          isHost: true,
          left: false,
        }),
      ]),
    );

    const judged = await autoJudgedResults(second);
    expect(judged.response.status).toBe(200);
    expect(judged.body.state).toBe("RESULTS");
    expect(judged.body.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId }),
      ]),
    );
    expect(judged.body.standings.some(
      (standing: any) => standing.participantId === host.participantId,
    )).toBe(false);

    expect((await action(second, "lobby")).body.state).toBe("LOBBY");
    const rejoined = await join(host.roomCode, "이전방장", hostInstallId);
    expect(rejoined.participantId).toBe(host.participantId);
    expect(rejoined.snapshot.participants.filter((participant: any) => !participant.left))
      .toHaveLength(3);
    expect(rejoined.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, left: false }),
        expect.objectContaining({ participantId: second.participantId, isHost: true }),
      ]),
    );
    expect((await action(second, "start", { gameId: "PIC" })).response.status).toBe(200);
  });

  it("releases a full-room seat when a participant leaves", async () => {
    const host = await create("만원방장");
    const guests: JoinPayload[] = [];
    for (let index = 1; index < PROTOTYPE_MAX_PLAYERS; index += 1) {
      guests.push(await join(host.roomCode, `손님${index}`));
    }
    const leaving = guests.at(-1)!;
    expect((await action(leaving, "leave")).body).toEqual({ left: true });
    expect((await action(leaving, "leave")).body).toEqual({ left: true });

    const replacement = await join(host.roomCode, "교체손님");
    expect(replacement.snapshot.participants).toHaveLength(PROTOTYPE_MAX_PLAYERS);
    expect(replacement.snapshot.participants.some(
      (participant: any) => participant.participantId === leaving.participantId,
    )).toBe(false);
    expect(replacement.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: replacement.participantId, left: false }),
      ]),
    );
  });

  it("closes a solo room after explicit leave and allows the install to create again", async () => {
    const installId = crypto.randomUUID();
    const host = await create("홀로방장", installId);
    expect((await action(host, "leave")).body).toEqual({ left: true });

    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const closed = await room.getDebugSnapshot();
    expect(closed.room).toMatchObject({
      phase: "CLOSING_DELETE",
      logicalCloseAtMs: expect.any(Number),
      closeReason: "EMPTY_AFTER_EXPLICIT_LEAVE",
      hostParticipantId: null,
    });
    expect(closed.participants).toHaveLength(0);

    const oldRoom = await api(`/dev/api/rooms/${host.roomCode}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "홀로방장",
        installId,
        ageConfirmed: true,
        aiConsentAccepted: true,
      }),
    });
    expect(oldRoom.response.status).toBe(404);
    expect(oldRoom.body).toEqual({ error: "ROOM_NOT_FOUND" });

    const nextRoom = await create("홀로방장", installId);
    expect(nextRoom.roomCode).not.toBe(host.roomCode);
    expect(nextRoom.snapshot.participants).toEqual([
      expect.objectContaining({
        participantId: nextRoom.participantId,
        left: false,
        isHost: true,
      }),
    ]);
  });

  it("gives a disconnected host 30 seconds before transferring authority", async () => {
    const host = await create("연결방장");
    const second = await join(host.roomCode, "연결둘째");
    await join(host.roomCode, "연결셋째");
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    const secondSocket = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(second.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(secondSocket.status).toBe(101);
    secondSocket.webSocket?.accept();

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
    secondSocket.webSocket?.close(1000, "test complete");
  });

  it("keeps a disconnected host when replacements only joined over HTTP", async () => {
    const host = await create("단독연결방장");
    const joinOnly = await join(host.roomCode, "웹소켓없는참가자");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance, state) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: host.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "solo disconnect");
      state.storage.sql.exec(
        `UPDATE due_events SET due_at_ms = ?
          WHERE event_kind = 'PROTOTYPE_HOST_TRANSFER' AND scope_id = ?`,
        Date.now() - 1,
        host.participantId,
      );
      await state.storage.setAlarm(Date.now() + 1_000);
    });

    await expect(runDurableObjectAlarm(room)).resolves.toBe(true);
    const afterGrace = await roomSnapshot(host);
    expect(afterGrace.body.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          participantId: host.participantId,
          isHost: true,
          connected: false,
        }),
        expect.objectContaining({
          participantId: joinOnly.participantId,
          isHost: false,
          connected: true,
        }),
      ]),
    );

    const late = await join(host.roomCode, "늦게온참가자");
    expect(late.snapshot.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: host.participantId, isHost: true }),
        expect.objectContaining({ participantId: late.participantId, isHost: false }),
      ]),
    );
    expect((await action(host, "start", { gameId: "PIC" })).response.status).toBe(200);
  });

  it("preserves a successor when the host explicitly leaves while everyone is disconnected", async () => {
    const host = await create("퇴장방장");
    const second = await join(host.roomCode, "끊긴후임");
    const room = prototypeRoomHandle(env as Env, host.roomCode);

    await runInDurableObject(room, async (instance) => {
      const socket = {
        deserializeAttachment: () => ({
          participantId: second.participantId,
          socketGeneration: 0,
        }),
        close: () => undefined,
      } as unknown as WebSocket;
      await instance.webSocketClose(socket, 1000, "successor disconnect");
    });

    expect((await action(host, "leave")).body).toEqual({ left: true });
    const transferred = await roomSnapshot(second);
    expect(transferred.body.participants).toEqual([
      expect.objectContaining({
        participantId: second.participantId,
        isHost: true,
        connected: false,
      }),
    ]);
    const reconnected = await exports.default.fetch(
      `https://prototype.test/dev/api/rooms/${host.roomCode}/ws?token=${encodeURIComponent(second.token)}`,
      { headers: { Upgrade: "websocket" } },
    );
    expect(reconnected.status).toBe(101);
    reconnected.webSocket?.accept();
    expect((await action(second, "start", { gameId: "ACT" })).response.status).toBe(200);
    reconnected.webSocket?.close(1000, "test complete");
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
        `INSERT INTO prototype_scoring_roster(score_epoch, participant_id, seat_ordinal)
         SELECT 1, participant_id, seat_ordinal FROM participants
          WHERE participant_id IN (?, ?, ?) ORDER BY seat_ordinal`,
        host.participantId,
        second.participantId,
        third.participantId,
      );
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
    expect((await action(host, "start", { gameId: "PIC" })).body).toEqual({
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

    expect((await action(second, "leave")).body).toEqual({ left: true });
    const afterFinalLeave = await api(`/dev/api/rooms/${host.roomCode}/snapshot`, {
      headers: { Authorization: `Bearer ${third.token}` },
    });
    expect(afterFinalLeave.response.status).toBe(200);
    expect(afterFinalLeave.body.participants.some(
      (participant: any) => participant.participantId === second.participantId,
    )).toBe(false);
    expect(afterFinalLeave.body.standings.some(
      (standing: any) => standing.participantId === second.participantId,
    )).toBe(false);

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

  it.each(["ACT", "OBJ"])("does not queue %s judging or results behind slow photo cleanup and durably retries", async (gameId) => {
    const host = await create("사진속도방장");
    const second = await join(host.roomCode, "사진속도둘째");
    await join(host.roomCode, "사진미제출");
    expect((await action(host, "start", { gameId })).response.status).toBe(200);
    await advanceActPreparation(host);
    for (const participant of [host, second]) {
      await photoConsent(participant);
      expect((await uploadPhoto(participant)).response.status).toBe(200);
    }
    const room = prototypeRoomHandle(env as Env, host.roomCode);
    await runInDurableObject(room, async (instance, state) => {
      const mutable = instance as unknown as { env: Env; prototypePhotoCleanupInFlight: Promise<void> | null; prototypePhotoCleanupContinuation: Promise<void> | null };
      const originalEnv = mutable.env;
      mutable.env = { ...originalEnv, PROTOTYPE_JUDGE_MODE: "gemini", GEMINI_API_KEY: "test-only-key" };
      const objectKey = `cleanup-backlog-${gameId}`;
      await env.PROTOTYPE_PHOTOS.put(objectKey, tinyJpeg);
      state.storage.sql.exec(
        `INSERT INTO prototype_photos(round_id, participant_id, upload_id, object_key, byte_size, state, created_at_ms)
         VALUES ('old-round', ?, ?, ?, 4, 'DELETE_PENDING', ?)`,
        host.participantId, objectKey, objectKey, Date.now() - 100_000,
      );
      const now = Date.now();
      state.storage.sql.exec("UPDATE prototype_game SET started_at_ms = ?, deadline_ms = ?", now - 100_000, now - 1);
      state.storage.sql.exec("UPDATE due_events SET due_at_ms = ? WHERE event_kind = 'PROTOTYPE_ROUND_DEADLINE'", now - 1);
      let releaseDelete!: () => void;
      const blockedDelete = new Promise<void>((resolve) => { releaseDelete = resolve; });
      const originalDelete = env.PROTOTYPE_PHOTOS.delete.bind(env.PROTOTYPE_PHOTOS);
      let deleteCalls = 0;
      let providerCalls = 0;
      const deleteSpy = vi.spyOn(env.PROTOTYPE_PHOTOS, "delete").mockImplementation(async (key) => {
        if (key === objectKey) {
          deleteCalls += 1;
          if (deleteCalls === 1) {
            await blockedDelete;
            throw new Error("simulated R2 outage");
          }
        }
        return originalDelete(key);
      });
      vi.stubGlobal("fetch", async () => {
        providerCalls += 1;
        return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({
          scores: [host, second].map((participant) => gameId === "ACT" ? {
            participantId: participant.participantId, topicClear: 40, expression: 25, creativeFun: 8,
            observation: "자세와 시선이 주제를 향합니다.", feedback: "장면의 핵심이 전달됩니다.", safetyFlag: "ALLOW",
          } : {
            participantId: participant.participantId, objectName: "컵", englishName: "cup", objectKind: "컵",
            matchesCondition: false, reason: "조건과 다른 물건입니다.", safetyFlag: "ALLOW",
          }),
        }) }] } }] });
      });
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          instance.alarm(),
          new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(() => reject(new Error("photo cleanup blocked judging")), 2_000);
          }),
        ]);
        expect(providerCalls).toBe(1);
        expect(deleteCalls).toBe(1); // End-of-judge cleanup joins the same operation.
        expect(state.storage.sql.exec<{ state: string; round_outcome: string }>(
          "SELECT state, round_outcome FROM prototype_game",
        ).toArray()[0]).toMatchObject({ state: "RESULTS", round_outcome: "SCORED" });
        expect(await instance.getPrototypeSnapshot(host.participantId)).toMatchObject({ state: "RESULTS" });
        expect(await state.storage.getAlarm()).not.toBeNull();
        expect(state.storage.sql.exec<{ state: string }>(
          "SELECT state FROM prototype_photos WHERE object_key = ?", objectKey,
        ).toArray()[0]?.state).toBe("DELETE_PENDING");
        expect(await env.PROTOTYPE_PHOTOS.head(objectKey)).not.toBeNull();
        // Even if R2 still holds the bytes, a pending current-round photo is
        // inaccessible during its otherwise valid result visibility window.
        state.storage.sql.exec("UPDATE prototype_game SET judged_at_ms = ?", Date.now() - 100_000);
        state.storage.sql.exec("UPDATE prototype_photos SET state = 'DELETE_PENDING' WHERE participant_id = ? AND round_id != 'old-round'", host.participantId);
        expect(await instance.getPrototypePhotoObjectKey({
          requesterParticipantId: host.participantId, targetParticipantId: host.participantId, serverNowMs: Date.now(),
        })).toEqual({ status: "NOT_FOUND" });
        // A hung cleanup must not delay the durable judge deadline either.
        // Force that boundary while retaining the same unresolved R2 request.
        const cleanupContinuation = mutable.prototypePhotoCleanupContinuation;
        const expiredAtMs = Date.now() - 1;
        state.storage.sql.exec("UPDATE prototype_game SET state = 'JUDGING', deadline_ms = ?", expiredAtMs);
        state.storage.sql.exec(
          `UPDATE due_events SET event_kind = 'PROTOTYPE_ACT_JUDGE_DEADLINE',
            canonical_priority = 50, ordinal = 1, due_at_ms = ?
            WHERE event_kind = 'PROTOTYPE_PHOTO_EXPIRE'`, expiredAtMs,
        );
        if (timeout !== undefined) clearTimeout(timeout);
        await Promise.race([
          (async () => {
            await instance.alarm();
            // Repeated RESULTS alarms neither await the hanging request nor
            // attach additional waitUntil continuations to it.
            await instance.alarm();
          })(),
          new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(() => reject(new Error("cleanup blocked judge deadline")), 2_000);
          }),
        ]);
        expect(await instance.getPrototypeSnapshot(host.participantId)).toMatchObject({
          state: "RESULTS", roundOutcome: "VOID_PHOTO_AI_FAILURE",
        });
        expect(await state.storage.getAlarm()).not.toBeNull();
        expect(mutable.prototypePhotoCleanupContinuation).toBe(cleanupContinuation);
        expect(deleteCalls).toBe(1);
        releaseDelete();
        await mutable.prototypePhotoCleanupContinuation;
        expect(state.storage.sql.exec<{ state: string }>(
          "SELECT state FROM prototype_photos WHERE object_key = ?", objectKey,
        ).toArray()[0]?.state).toBe("DELETE_PENDING");
        // The next durable alarm retries after the failed background attempt.
        await instance.alarm();
        await mutable.prototypePhotoCleanupContinuation;
        expect(deleteCalls).toBe(2);
        expect(await env.PROTOTYPE_PHOTOS.head(objectKey)).toBeNull();
        expect(state.storage.sql.exec<{ state: string }>(
          "SELECT state FROM prototype_photos WHERE object_key = ?", objectKey,
        ).toArray()[0]?.state).toBe("DELETED");
      } finally {
        if (timeout !== undefined) clearTimeout(timeout);
        releaseDelete();
        await mutable.prototypePhotoCleanupContinuation;
        deleteSpy.mockRestore();
        vi.unstubAllGlobals();
        mutable.env = originalEnv;
      }
    });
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
