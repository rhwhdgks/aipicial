import { prototypePage } from "./web-page";
import {
  bearerToken,
  verifyPrototypeToken,
} from "./auth";
import {
  createPrototypeRoom,
  joinPrototypeRoom,
  normalizePrototypeCode,
  prototypeRoomHandle,
} from "./orchestrator";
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

async function bodyObject(request: Request): Promise<Record<string, unknown> | null> {
  const declaredLength = request.headers.get("Content-Length");
  if (
    declaredLength !== null &&
    (!/^\d+$/.test(declaredLength) || Number(declaredLength) > 4_096)
  ) {
    return null;
  }
  try {
    const value = await request.json();
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function boundedBody(request: Request, maximumBytes: number): Promise<Uint8Array | null> {
  if (request.body === null) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      total += next.value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel("prototype-photo-too-large");
        return null;
      }
      chunks.push(next.value);
    }
  } catch {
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

function publicError(error: unknown): Response {
  const code = error instanceof Error ? error.message : "PROTOTYPE_ERROR";
  const known = new Set([
    "ROOM_NOT_FOUND",
    "ROOM_FULL",
    "ROOM_CLOSED",
    "INVALID_DISPLAY_NAME",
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
    "INVALID_RHYTHM_INPUT",
    "NOT_HOST",
    "INVALID_STATE",
  ]);
  return json({ error: known.has(code) ? code : "PROTOTYPE_ERROR" }, code === "ROOM_NOT_FOUND" ? 404 : 400);
}

function prototypeGameIsEnabled(env: Env, gameId: unknown): boolean {
  if (
    gameId !== "SAL" && gameId !== "ACT" && gameId !== "LIAR" &&
    gameId !== "BAL" && gameId !== "RHY"
  ) {
    return false;
  }
  const configured = (env as Env & { readonly PROTOTYPE_ENABLED_GAME_IDS?: string })
    .PROTOTYPE_ENABLED_GAME_IDS;
  if (configured === undefined) return true;
  return configured.split(",").map((value) => value.trim()).includes(gameId);
}

export async function handlePrototypeRequest(
  request: Request,
  env: Env,
): Promise<Response | null> {
  if (env.ENVIRONMENT_MODE !== "development") return null;
  const url = new URL(request.url);
  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/dev")) {
    return new Response(prototypePage(), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'",
        "Permissions-Policy": "camera=(self), microphone=()",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  if (!url.pathname.startsWith("/dev/api/")) return null;

  if (request.method === "POST" && url.pathname === "/dev/api/rooms") {
    const body = await bodyObject(request);
    if (typeof body?.displayName !== "string" || typeof body.installId !== "string") {
      return json({ error: "INVALID_REQUEST" }, 400);
    }
    if (body.ageConfirmed !== true || body.aiConsentAccepted !== true) {
      return json({ error: "PLAYTEST_CONSENT_REQUIRED" }, 400);
    }
    try {
      return json(await createPrototypeRoom(env, body.displayName, body.installId), 201);
    } catch (error) {
      return publicError(error);
    }
  }

  const joinMatch = /^\/dev\/api\/rooms\/([^/]+)\/join$/u.exec(url.pathname);
  if (request.method === "POST" && joinMatch !== null) {
    const body = await bodyObject(request);
    if (typeof body?.displayName !== "string" || typeof body.installId !== "string") {
      return json({ error: "INVALID_REQUEST" }, 400);
    }
    if (body.ageConfirmed !== true || body.aiConsentAccepted !== true) {
      return json({ error: "PLAYTEST_CONSENT_REQUIRED" }, 400);
    }
    try {
      return json(await joinPrototypeRoom(env, joinMatch[1]!, body.displayName, body.installId));
    } catch (error) {
      return publicError(error);
    }
  }

  const actionMatch = /^\/dev\/api\/rooms\/([^/]+)\/(snapshot|start|skip-card|choice|answer|liar-vote|liar-guess|photo-consent|photo|rhythm-ready|rhythm-tap|judge|lobby|end|leave|ws)$/u.exec(url.pathname);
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
        gameId !== "SAL" &&
        gameId !== "ACT" &&
        gameId !== "LIAR" &&
        gameId !== "BAL" &&
        gameId !== "RHY"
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
      result = await room.startPrototypeRound({
        participantId: auth.participantId,
        serverNowMs: Date.now(),
        gameId,
      });
    } else if (action === "skip-card") {
      result = await room.skipPrototypeCard({
        participantId: auth.participantId,
        serverNowMs: Date.now(),
      });
    } else if (action === "rhythm-ready") {
      const body = await bodyObject(request);
      if (typeof body?.ready !== "boolean") {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.setPrototypeRhythmReady({
        participantId: auth.participantId,
        ready: body.ready,
      });
    } else if (action === "rhythm-tap") {
      const body = await bodyObject(request);
      const fruit = body?.fruit;
      if (
        typeof body?.turnId !== "string" ||
        !Number.isSafeInteger(body.sequenceNo) ||
        !Number.isSafeInteger(body.inputAtMs) ||
        (fruit !== "STRAWBERRY" && fruit !== "CARROT" &&
          fruit !== "WATERMELON" && fruit !== "KOREAN_MELON" &&
          fruit !== "MELON")
      ) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.submitPrototypeRhythmTap({
        participantId: auth.participantId,
        turnId: body.turnId,
        fruit,
        sequenceNo: body.sequenceNo as number,
        inputAtMs: body.inputAtMs as number,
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
    } else if (action === "liar-vote") {
      const body = await bodyObject(request);
      if (typeof body?.targetParticipantId !== "string") {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      result = await room.submitPrototypeLiarVote({
        participantId: auth.participantId,
        targetParticipantId: body.targetParticipantId,
        serverNowMs: Date.now(),
      });
    } else if (action === "liar-guess") {
      const body = await bodyObject(request);
      if (typeof body?.guess !== "string") return json({ error: "INVALID_REQUEST" }, 400);
      result = await room.submitPrototypeLiarGuess({
        participantId: auth.participantId,
        guess: body.guess,
        serverNowMs: Date.now(),
      });
    } else if (action === "photo-consent") {
      const body = await bodyObject(request);
      if (body?.accepted !== true) return json({ error: "INVALID_REQUEST" }, 400);
      result = await room.acceptPrototypePhotoConsent({
        participantId: auth.participantId,
      });
    } else if (action === "photo") {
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
      const claim = await room.claimPrototypePhotoUpload({
        participantId: auth.participantId,
        byteSize: declaredSize,
        serverNowMs: Date.now(),
      });
      if (claim.status !== "OK") return json({ error: claim.status }, 400);
      try {
        const bytes = await boundedBody(request, 512_000);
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
          await room.abortPrototypePhotoUpload(claim.uploadId);
          return json({ error: "INVALID_PHOTO" }, 400);
        }
        await env.PROTOTYPE_PHOTOS.put(claim.objectKey, bytes, {
          httpMetadata: { contentType: "image/jpeg", cacheControl: "no-store" },
          customMetadata: { purpose: "prototype-photo-playtest" },
        });
        result = await room.finalizePrototypePhotoUpload({
          participantId: auth.participantId,
          uploadId: claim.uploadId,
          serverNowMs: Date.now(),
        });
        if (result.status !== "OK") {
          await room.abortPrototypePhotoUpload(claim.uploadId);
        }
      } catch {
        await room.abortPrototypePhotoUpload(claim.uploadId);
        return json({ error: "INVALID_PHOTO" }, 400);
      }
    } else if (action === "judge") {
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
