import { geminiPhotoPolicy, photoGamesPaused } from "./photo-policy";
import { prototypePage } from "./web-page";
import { PROTOTYPE_PIC_CARDS } from "./naming-cards";
import {
  bearerToken,
  prototypeOpaqueKey,
  verifyPrototypeToken,
} from "./auth";
import {
  createPrototypeRoom,
  joinPrototypeRoom,
  normalizePrototypeCode,
  prototypeRoomHandle,
  prototypeSafetyHandle,
} from "./orchestrator";
import { prototypePrivacyPage, prototypeTermsPage } from "./legal-pages";
import {
  handlePrototypeReportPage,
  handlePrototypeTelegramWebhook,
  sendPrototypeReportAlert,
} from "./safety";
import { PROTOTYPE_REPORT_REASONS, type PrototypeReportReason } from "../evidence/evidence-coordinator-do";
import { signSessionReceipt } from "../shared/receipt-signing";

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

class PrototypeBodyReadError extends Error {
  constructor(readonly code: "PAYLOAD_TOO_LARGE" | "BODY_TIMEOUT") {
    super(code);
  }
}

async function bodyObject(request: Request): Promise<Record<string, unknown> | null> {
  const declaredLength = request.headers.get("Content-Length");
  if (
    declaredLength !== null &&
    (!/^\d+$/.test(declaredLength) || Number(declaredLength) > 4_096)
  ) {
    throw new PrototypeBodyReadError("PAYLOAD_TOO_LARGE");
  }
  try {
    const bytes = await boundedBody(request, 4_096, Date.now() + 2_000);
    if (bytes === null) return null;
    const value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes),
    );
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch (error) {
    if (error instanceof PrototypeBodyReadError) throw error;
    return null;
  }
}

async function boundedBody(
  request: Request,
  maximumBytes: number,
  deadlineMs: number,
): Promise<Uint8Array | null> {
  if (request.body === null) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs <= 0) throw new PrototypeBodyReadError("BODY_TIMEOUT");
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const next = await Promise.race([
        reader.read(),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(
            () => reject(new PrototypeBodyReadError("BODY_TIMEOUT")),
            remainingMs,
          );
        }),
      ]).finally(() => {
        if (timeout !== undefined) clearTimeout(timeout);
      });
      if (next.done) break;
      total += next.value.byteLength;
      if (total > maximumBytes) {
        void reader.cancel("prototype-body-too-large").catch(() => undefined);
        throw new PrototypeBodyReadError("PAYLOAD_TOO_LARGE");
      }
      chunks.push(next.value);
    }
  } catch (error) {
    void reader.cancel("prototype-body-read-aborted").catch(() => undefined);
    if (error instanceof PrototypeBodyReadError) throw error;
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

type PrototypeGateKind = "REQUEST" | "CREATE" | "JOIN" | "PHOTO" | "JUDGE";

export function prototypeStrictLimit(kind: PrototypeGateKind): {
  readonly ip: number;
  readonly room?: number;
  readonly install?: number;
  readonly global: number;
  readonly windowMs: number;
} {
  switch (kind) {
    case "REQUEST": return { ip: 240, global: 10_000, windowMs: 60_000 };
    case "CREATE": return { ip: 12, install: 6, global: 400, windowMs: 60 * 60 * 1_000 };
    case "JOIN": return { ip: 120, install: 40, global: 4_000, windowMs: 60 * 60 * 1_000 };
    case "PHOTO": return { ip: 1_000, room: 1_000, global: 1_000, windowMs: 60 * 60 * 1_000 };
    case "JUDGE": return { ip: 60, room: 120, global: 1_000, windowMs: 60 * 60 * 1_000 };
  }
}

function prototypeIpPrefix(rawValue: string | null): string {
  const raw = rawValue?.trim() ?? "";
  const ipv4 = raw.split(".");
  if (
    ipv4.length === 4 && ipv4.every((part) =>
      /^(0|[1-9][0-9]{0,2})$/u.test(part) && Number(part) <= 255
    )
  ) {
    return `${ipv4[0]}.${ipv4[1]}.${ipv4[2]}.0/24`;
  }

  if (/^[0-9a-f:]+$/iu.test(raw) && raw.includes(":")) {
    const halves = raw.toLowerCase().split("::");
    if (halves.length <= 2) {
      const left = halves[0] === "" ? [] : halves[0]!.split(":");
      const right = halves.length === 1 || halves[1] === "" ? [] : halves[1]!.split(":");
      if (
        [...left, ...right].every((part) => /^[0-9a-f]{1,4}$/u.test(part)) &&
        (halves.length === 1 ? left.length === 8 : left.length + right.length < 8)
      ) {
        const expanded = halves.length === 1
          ? left
          : [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
        return `${expanded.slice(0, 4).map((part) => Number.parseInt(part, 16).toString(16)).join(":")}::/64`;
      }
    }
  }
  return "unknown-client";
}

async function prototypeIpKey(request: Request, env: Env): Promise<string> {
  const prefix = prototypeIpPrefix(request.headers.get("CF-Connecting-IP"));
  return prototypeOpaqueKey(env.SESSION_RECEIPT_HMAC_KEY, "RATE_IP_PREFIX", prefix);
}

async function reservePrototypeRequest(
  env: Env,
  kind: PrototypeGateKind,
  ipKey: string,
  options: {
    readonly roomId?: string;
    readonly installId?: string;
    readonly includeBaseRequest?: boolean;
  } = {},
): Promise<Response | null> {
  // Keep test buckets generous without exceeding the CostGate's validated
  // per-rule ceiling (the REQUEST global limit is 10,000 before scaling).
  const multiplier = env.PROTOTYPE_LIMIT_PROFILE === "test" ? 100 : 1;
  const installKey = options.installId === undefined
    ? undefined
    : await prototypeOpaqueKey(env.SESSION_RECEIPT_HMAC_KEY, "RATE_INSTALL", options.installId);
  const kinds: PrototypeGateKind[] = options.includeBaseRequest && kind !== "REQUEST"
    ? ["REQUEST", kind]
    : [kind];
  const rules = kinds.flatMap((ruleKind) => {
    const base = prototypeStrictLimit(ruleKind);
    return [
      {
        key: `${ruleKind}:ip:${ipKey}`,
        limit: base.ip * multiplier,
        windowMs: base.windowMs,
      },
      {
        key: `${ruleKind}:global`,
        limit: base.global * multiplier,
        windowMs: base.windowMs,
      },
      ...(base.room === undefined || options.roomId === undefined ? [] : [{
        key: `${ruleKind}:room:${options.roomId}`,
        limit: base.room * multiplier,
        windowMs: base.windowMs,
      }]),
      ...(base.install === undefined || installKey === undefined ? [] : [{
        key: `${ruleKind}:install:${installKey}`,
        limit: base.install * multiplier,
        windowMs: base.windowMs,
      }]),
    ];
  });
  const gate = env.COST_GATE_DO.get(env.COST_GATE_DO.idFromName("prototype-global-v1"));
  const result = await gate.reservePrototypeQuota({ serverNowMs: Date.now(), rules });
  if (result.allowed) return null;
  return new Response(JSON.stringify({ error: "RATE_LIMITED" }), {
    status: 429,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": String(Math.max(1, Math.ceil(result.retryAfterMs / 1_000))),
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function publicError(error: unknown): Response {
  if (error instanceof PrototypeBodyReadError) {
    return json(
      { error: error.code },
      error.code === "PAYLOAD_TOO_LARGE" ? 413 : 408,
    );
  }
  const code = error instanceof Error ? error.message : "PROTOTYPE_ERROR";
  const known = new Set([
    "ROOM_NOT_FOUND",
    "ROOM_FULL",
    "ROOM_CLOSED",
    "INVALID_DISPLAY_NAME",
    "NAME_NOT_ALLOWED",
    "ROOM_UNAVAILABLE",
    "ACCESS_SUSPENDED",
    "MIN_PLAYERS",
    "INVALID_GAME",
    "INVALID_CHOICE",
    "INVALID_VOTE",
    "PHOTO_CONSENT_REQUIRED",
    "INVALID_PHOTO",
    "INVALID_ANSWER",
    "ALREADY_SUBMITTED",
    "DEADLINE_EXPIRED",
    "WAITING_FOR_ANSWERS",
    "MIN_VALID_ANSWERS",
    "NOT_READY",
    "NOT_YOUR_TURN",
    "STALE_TURN",
    "NOT_HOST",
    "INVALID_STATE",
  ]);
  return json({ error: known.has(code) ? code : "PROTOTYPE_ERROR" }, code === "ROOM_NOT_FOUND" ? 404 : 400);
}

/** Keeps the reported line (and photo, copied out of the room) for the operator, then alerts them. */
async function recordPrototypeReport(
  env: Env,
  origin: string,
  room: ReturnType<typeof prototypeRoomHandle>,
  auth: { readonly participantId: string; readonly roomCode: string },
  targetParticipantId: string,
  reason: PrototypeReportReason,
): Promise<Response> {
  const evidence = await room.collectPrototypeReportEvidence({
    participantId: auth.participantId,
    targetParticipantId,
  });
  if (evidence.status !== "OK") return json({ error: evidence.status }, 400);
  const reportId = crypto.randomUUID();
  let photoKey: string | null = null;
  if (evidence.photoObjectKey !== null) {
    const object = await env.PROTOTYPE_PHOTOS.get(evidence.photoObjectKey);
    if (object !== null) {
      photoKey = `reports/${reportId}.jpg`;
      await env.PROTOTYPE_PHOTOS.put(photoKey, await object.arrayBuffer(), {
        httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
      });
    }
  }
  const recorded = await prototypeSafetyHandle(env).recordPrototypeReport({
    reportId,
    reason,
    roomCode: auth.roomCode,
    gameId: evidence.gameId,
    roundNumber: evidence.roundNumber,
    reporterInstallKey: evidence.reporterInstallKey,
    targetInstallKey: evidence.targetInstallKey,
    targetName: evidence.targetName,
    contentText: evidence.contentText,
    feedbackText: evidence.feedbackText,
    photoKey,
    serverNowMs: Date.now(),
  });
  if (recorded.status === "RATE_LIMITED") {
    if (photoKey !== null) await env.PROTOTYPE_PHOTOS.delete(photoKey);
    return json({ error: "REPORT_LIMIT" }, 429);
  }
  await sendPrototypeReportAlert(env, origin, {
    reportId,
    reason,
    gameId: evidence.gameId,
    roundNumber: evidence.roundNumber,
    roomCode: auth.roomCode,
  });
  return json({ reported: true });
}

function prototypeGameIsEnabled(env: Env, gameId: unknown): boolean {
  if (
    (gameId !== "ACT" && gameId !== "OBJ") &&
    gameId !== "BAL" && gameId !== "COOK" && gameId !== "NAM" && gameId !== "PIC" && gameId !== "WHO" && gameId !== "FIND"
  ) {
    return false;
  }
  const configured = (env as Env & { readonly PROTOTYPE_ENABLED_GAME_IDS?: string })
    .PROTOTYPE_ENABLED_GAME_IDS;
  if (configured === undefined) return true;
  return configured.split(",").map((value) => value.trim()).includes(gameId);
}

function prototypeAdmissionIsOpen(env: Env, serverNowMs: number): boolean {
  const untilMs = Number(env.PROTOTYPE_ADMISSION_UNTIL_MS ?? "0");
  return env.PROTOTYPE_ADMISSION_MODE === "open" &&
    Number.isSafeInteger(untilMs) && untilMs > serverNowMs;
}

export async function handlePrototypeRequest(
  request: Request,
  env: Env,
): Promise<Response | null> {
  if (env.ENVIRONMENT_MODE !== "development") return null;
  const url = new URL(request.url);
  if ((request.method === "GET" || request.method === "HEAD") &&
      (PROTOTYPE_PIC_CARDS.some((card) => card.imageUrl === url.pathname) ||
       ["/dev/assets/app/manifest.webmanifest", "/dev/assets/app/apple-touch-icon.png",
        "/dev/assets/app/icon-192.png", "/dev/assets/app/icon-512.png",
        "/dev/assets/fonts/BlackHanSans-Regular.woff2"].includes(url.pathname))) {
    return env.STATIC_ASSETS.fetch(request);
  }
  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/dev")) {
    return new Response(prototypePage(geminiPhotoPolicy(env) === "review"), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'",
        "Permissions-Policy": "camera=(self), microphone=()",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  if (request.method === "GET" && (url.pathname === "/terms" || url.pathname === "/privacy")) {
    return new Response(
      url.pathname === "/terms" ? prototypeTermsPage(env.SUPPORT_EMAIL) : prototypePrivacyPage(env.SUPPORT_EMAIL, env.PRIVACY_OFFICER_NAME, geminiPhotoPolicy(env)),
      {
        headers: {
          "Cache-Control": "public, max-age=300",
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
  if (request.method === "POST" && url.pathname === "/telegram/webhook") {
    return handlePrototypeTelegramWebhook(request, env);
  }
  const reportPage = await handlePrototypeReportPage(request, env, url);
  if (reportPage !== null) return reportPage;
  if (!url.pathname.startsWith("/dev/api/")) return null;
  if (!prototypeAdmissionIsOpen(env, Date.now())) {
    return json({ error: "PLAYTEST_CLOSED" }, 403);
  }
  const ipKey = await prototypeIpKey(request, env);
  const createRequest = request.method === "POST" && url.pathname === "/dev/api/rooms";
  const joinMatch = /^\/dev\/api\/rooms\/([^/]+)\/join$/u.exec(url.pathname);
  const joinRequest = request.method === "POST" && joinMatch !== null;
  if (!createRequest && !joinRequest) {
    const requestLimited = await reservePrototypeRequest(env, "REQUEST", ipKey);
    if (requestLimited !== null) return requestLimited;
  }

  if (createRequest) {
    let body: Record<string, unknown> | null;
    try {
      body = await bodyObject(request);
    } catch (error) {
      return publicError(error);
    }
    if (typeof body?.displayName !== "string" || typeof body.installId !== "string") {
      return json({ error: "INVALID_REQUEST" }, 400);
    }
    if (body.ageConfirmed !== true || body.aiConsentAccepted !== true) {
      return json({ error: "PLAYTEST_CONSENT_REQUIRED" }, 400);
    }
    const limited = await reservePrototypeRequest(env, "CREATE", ipKey, {
      installId: body.installId,
      includeBaseRequest: true,
    });
    if (limited !== null) return limited;
    try {
      return json(await createPrototypeRoom(env, body.displayName, body.installId), 201);
    } catch (error) {
      return publicError(error);
    }
  }

  if (joinRequest) {
    let body: Record<string, unknown> | null;
    try {
      body = await bodyObject(request);
    } catch (error) {
      return publicError(error);
    }
    if (typeof body?.displayName !== "string" || typeof body.installId !== "string") {
      return json({ error: "INVALID_REQUEST" }, 400);
    }
    if (body.ageConfirmed !== true || body.aiConsentAccepted !== true) {
      return json({ error: "PLAYTEST_CONSENT_REQUIRED" }, 400);
    }
    const limited = await reservePrototypeRequest(env, "JOIN", ipKey, {
      installId: body.installId,
      includeBaseRequest: true,
    });
    if (limited !== null) return limited;
    try {
      return json(await joinPrototypeRoom(env, joinMatch[1]!, body.displayName, body.installId));
    } catch (error) {
      return publicError(error);
    }
  }

  const actionMatch = /^\/dev\/api\/rooms\/([^/]+)\/(snapshot|start|choice|answer|vote|photo-consent|photo-delete|photo|judge|lobby|end|leave|report|kick|ws)$/u.exec(url.pathname);
  const photoMatch = /^\/dev\/api\/rooms\/([^/]+)\/photos\/([^/]+)$/u.exec(url.pathname);
  if (actionMatch === null && photoMatch === null) return json({ error: "NOT_FOUND" }, 404);
  const roomCode = normalizePrototypeCode((actionMatch ?? photoMatch)![1]!);
  const action = actionMatch?.[2] ?? "photo-read";
  const token = bearerToken(request, url);
  if (roomCode === null || token === null) return json({ error: "UNAUTHORIZED" }, 401);
  const auth = await verifyPrototypeToken(env.SESSION_RECEIPT_HMAC_KEY, token, Date.now());
  if (auth === null || auth.roomCode !== roomCode) return json({ error: "UNAUTHORIZED" }, 401);
  const room = prototypeRoomHandle(env, roomCode);

  if (request.method === "GET" && photoMatch !== null) {
    const access = await room.getPrototypePhotoObjectKey({
      requesterParticipantId: auth.participantId,
      targetParticipantId: photoMatch[2]!,
      serverNowMs: Date.now(),
    });
    if (access.status !== "OK") return json({ error: "NOT_FOUND" }, 404);
    const object = await env.PROTOTYPE_PHOTOS.get(access.objectKey);
    if (object === null) return json({ error: "NOT_FOUND" }, 404);
    return new Response(object.body, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Type": "image/jpeg",
        "Content-Length": String(object.size),
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (request.method === "GET" && action === "snapshot") {
    const snapshot = await room.getPrototypeSnapshot(auth.participantId);
    return snapshot === null ? json({ error: "NOT_FOUND" }, 404) : json(snapshot);
  }
  if (request.method === "GET" && action === "ws") {
    if (request.headers.get("Upgrade") !== "websocket") {
      return json({ error: "UPGRADE_REQUIRED" }, 426);
    }
    const guard = await signSessionReceipt(
      env.SESSION_RECEIPT_HMAC_KEY,
      "PROTOTYPE_WS",
      [auth.roomId, auth.participantId],
    );
    return room.fetch(
      new Request("https://room.internal/__prototype/ws", {
        headers: {
          Upgrade: "websocket",
          "X-Aipicial-Prototype-Participant": auth.participantId,
          "X-Aipicial-Prototype-Guard": guard,
        },
      }),
    );
  }
  if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    let result;
    if (action === "start") {
      const body = await bodyObject(request);
      const gameId = body?.gameId;
      if (
        gameId !== undefined &&
        (gameId !== "ACT" && gameId !== "OBJ") &&
        gameId !== "BAL" &&
        gameId !== "COOK" &&
        gameId !== "NAM" && gameId !== "PIC" && gameId !== "WHO" && gameId !== "FIND"
      ) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      if (
        (env as Env & { readonly PROTOTYPE_ENABLED_GAME_IDS?: string })
            .PROTOTYPE_ENABLED_GAME_IDS !== undefined &&
        !prototypeGameIsEnabled(env, gameId)
      ) {
        return json({ error: "INVALID_GAME" }, 400);
      }
      if (
        env.PROTOTYPE_JUDGE_MODE === "gemini" &&
        ((gameId === "ACT" || gameId === "OBJ") || gameId === "BAL" || gameId === "COOK" || gameId === "NAM" || gameId === "PIC" || gameId === "WHO" || gameId === "FIND") &&
        env.PROTOTYPE_AI_ENABLED !== "true"
      ) {
        return json({ error: "AI_DISABLED" }, 503);
      }
      if ((gameId === "ACT" || gameId === "OBJ") && photoGamesPaused(env)) {
        return json({ error: "PHOTO_GAMES_PAUSED" }, 503);
      }
      result = await room.startPrototypeRound({
        participantId: auth.participantId,
        serverNowMs: Date.now(),
        gameId,
      });
    } else if (action === "vote") {
      const body = await bodyObject(request);
      if (typeof body?.roundId !== "string" ||
          typeof body.turn !== "number" || !Number.isSafeInteger(body.turn)) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      const matches = body.matches;
      const single = typeof body.optionId === "string" && matches === undefined;
      if (!single && (body.optionId !== undefined || !matches || typeof matches !== "object" ||
          Array.isArray(matches) || Object.values(matches).some(value => typeof value !== "string"))) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.votePrototypeGuess({
        participantId: auth.participantId, roundId: body.roundId, turn: body.turn,
        ...(single ? { optionId: body.optionId as string } : { matches: matches as Record<string, string> }),
        serverNowMs: Date.now(),
      });
    } else if (action === "choice") {
      const body = await bodyObject(request);
      if (body?.side !== "A" && body?.side !== "B") {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.submitPrototypeBalanceChoice({
        participantId: auth.participantId,
        side: body.side,
        serverNowMs: Date.now(),
      });
    } else if (action === "answer") {
      const body = await bodyObject(request);
      if (typeof body?.answer !== "string") return json({ error: "INVALID_REQUEST" }, 400);
      result = await room.submitPrototypeAnswer({
        participantId: auth.participantId,
        answer: body.answer,
        serverNowMs: Date.now(),
      });
    } else if (action === "photo-consent") {
      const body = await bodyObject(request);
      if (typeof body?.accepted !== "boolean" || typeof body.roundId !== "string" ||
          (body.gameId !== "ACT" && body.gameId !== "OBJ")) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.respondToPrototypePhotoConsent({
        participantId: auth.participantId,
        accepted: body.accepted,
        gameId: body.gameId,
        roundId: body.roundId,
        serverNowMs: Date.now(),
      });
    } else if (action === "photo") {
      if (photoGamesPaused(env)) return json({ error: "PHOTO_GAMES_PAUSED" }, 503);
      const photoLimited = await reservePrototypeRequest(env, "PHOTO", ipKey, {
        roomId: auth.roomId,
      });
      if (photoLimited !== null) return photoLimited;
      if (request.headers.get("Content-Type") !== "image/jpeg") {
        return json({ error: "INVALID_PHOTO" }, 400);
      }
      const declaredSizeText = request.headers.get("X-Photo-Bytes") ?? "";
      if (!/^[1-9][0-9]{0,5}$/u.test(declaredSizeText)) {
        return json({ error: "INVALID_PHOTO" }, 400);
      }
      const declaredSize = Number(declaredSizeText);
      const contentLengthText = request.headers.get("Content-Length");
      if (
        declaredSize > 512_000 ||
        (contentLengthText !== null && Number(contentLengthText) !== declaredSize)
      ) {
        return json({ error: "INVALID_PHOTO" }, 400);
      }
      const reviewedRound = request.headers.get("X-Photo-Reviewed-Round");
      const claim = await room.claimPrototypePhotoUpload({
        reviewedRound,
        participantId: auth.participantId,
        byteSize: declaredSize,
        serverNowMs: Date.now(),
      });
      if (claim.status !== "OK") return json({ error: claim.status }, 400);
      let r2WriterStarted = false;
      try {
        const bodyPermit = await room.beginPrototypePhotoBody({
          uploadId: claim.uploadId,
          serverNowMs: Date.now(),
        });
        if (bodyPermit.status !== "OK") {
          await room.finishPrototypePhotoWriter({
            uploadId: claim.uploadId,
            serverNowMs: Date.now(),
          });
          await room.abortPrototypePhotoUpload(claim.uploadId);
          return json({ error: bodyPermit.status }, 400);
        }
        const bytes = await boundedBody(request, 512_000, bodyPermit.writeDeadlineMs);
        if (
          bytes === null ||
          bytes.length !== declaredSize ||
          bytes.length > 512_000 ||
          bytes.length < 4 ||
          bytes[0] !== 0xff ||
          bytes[1] !== 0xd8 ||
          bytes[bytes.length - 2] !== 0xff ||
          bytes[bytes.length - 1] !== 0xd9
        ) {
          await room.finishPrototypePhotoWriter({
            uploadId: claim.uploadId,
            serverNowMs: Date.now(),
          });
          await room.abortPrototypePhotoUpload(claim.uploadId);
          return json({ error: "INVALID_PHOTO" }, 400);
        }
        if (Date.now() >= bodyPermit.writeDeadlineMs) {
          await room.finishPrototypePhotoWriter({
            uploadId: claim.uploadId,
            serverNowMs: Date.now(),
          });
          await room.abortPrototypePhotoUpload(claim.uploadId);
          return json({ error: "DEADLINE_EXPIRED" }, 400);
        }
        let putTimeout: ReturnType<typeof setTimeout> | undefined;
        r2WriterStarted = true;
        const putAndReceipt = env.PROTOTYPE_PHOTOS.put(claim.objectKey, bytes, {
            httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
            customMetadata: { purpose: "prototype-photo-playtest", ...(claim.reviewed ? { review: "non-personal" } : {}) },
          }).then(
            async () => {
              await room.finishPrototypePhotoWriter({
                uploadId: claim.uploadId,
                serverNowMs: Date.now(),
              });
            },
            async (error: unknown) => {
              await room.finishPrototypePhotoWriter({
                uploadId: claim.uploadId,
                serverNowMs: Date.now(),
              });
              throw error;
            },
          );
        await Promise.race([
          putAndReceipt,
          new Promise<never>((_resolve, reject) => {
            putTimeout = setTimeout(
              () => reject(new PrototypeBodyReadError("BODY_TIMEOUT")),
              Math.max(1, bodyPermit.writeDeadlineMs - Date.now()),
            );
          }),
        ]).finally(() => {
          if (putTimeout !== undefined) clearTimeout(putTimeout);
        });
        result = await room.finalizePrototypePhotoUpload({
          participantId: auth.participantId,
          uploadId: claim.uploadId,
          serverNowMs: Date.now(),
        });
        if (result.status !== "OK") {
          await room.abortPrototypePhotoUpload(claim.uploadId);
        }
      } catch (error) {
        if (!r2WriterStarted) {
          await room.finishPrototypePhotoWriter({
            uploadId: claim.uploadId,
            serverNowMs: Date.now(),
          });
        }
        await room.abortPrototypePhotoUpload(claim.uploadId);
        return error instanceof PrototypeBodyReadError
          ? publicError(error)
          : json({ error: "INVALID_PHOTO" }, 400);
      }
    } else if (action === "judge") {
      const judgeLimited = await reservePrototypeRequest(env, "JUDGE", ipKey, {
        roomId: auth.roomId,
      });
      if (judgeLimited !== null) return judgeLimited;
      result = await room.judgePrototypeRound({
        participantId: auth.participantId,
        serverNowMs: Date.now(),
      });
    } else if (action === "lobby") {
      result = await room.returnPrototypeToLobby({
        participantId: auth.participantId,
      });
    } else if (action === "end") {
      result = await room.endPrototypeParty({
        participantId: auth.participantId,
      });
    } else if (action === "leave") {
      result = await room.leavePrototypeRoom({
        participantId: auth.participantId,
      });
    } else if (action === "photo-delete") {
      result = await room.deleteOwnPrototypePhoto({ participantId: auth.participantId });
    } else if (action === "kick" || action === "report") {
      const body = await bodyObject(request);
      const targetParticipantId = body?.targetParticipantId;
      if (typeof targetParticipantId !== "string" || targetParticipantId.length > 64) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      if (action === "kick") {
        result = await room.kickPrototypeParticipant({ participantId: auth.participantId, targetParticipantId });
      } else {
        const reason = body?.reason;
        if (typeof reason !== "string" || !(PROTOTYPE_REPORT_REASONS as readonly string[]).includes(reason)) {
          return json({ error: "INVALID_REQUEST" }, 400);
        }
        return await recordPrototypeReport(env, url.origin, room, auth, targetParticipantId, reason as PrototypeReportReason);
      }
    } else {
      return json({ error: "NOT_FOUND" }, 404);
    }
    if (result.status === "OK") return json(result.snapshot);
    if (result.status === "LEFT") return json({ left: true });
    return json({ error: result.status }, 400);
  } catch (error) {
    return publicError(error);
  }
}
