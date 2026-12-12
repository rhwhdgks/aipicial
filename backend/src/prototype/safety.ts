// Report alerts on Telegram, the operator's report page, and the alert buttons.
// Telegram only ever receives the report reason, the game and the room code; the
// reported nickname, answer and photo stay on the server behind a signed link.

import {
  PROTOTYPE_SANCTION_MS,
  type PrototypeReportReason,
  type PrototypeReportRecord,
} from "../evidence/evidence-coordinator-do";
import { signSessionReceipt, verifySessionReceipt } from "../shared/receipt-signing";
import { prototypeRoomHandle, prototypeSafetyHandle } from "./orchestrator";

const REPORT_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1_000;

const REASON_LABELS: Record<PrototypeReportReason, string> = {
  ABUSE: "욕설·혐오",
  SEXUAL: "성적인 내용",
  PRIVACY: "개인정보",
  HARASSMENT: "괴롭힘",
  AI_FEEDBACK: "AI 한마디",
  OTHER: "기타",
};

const GAME_LABELS: Record<string, string> = {
  ACT: "AI 연기대결",
  OBJ: "그거 찍어와",
  BAL: "지옥의 밸런스게임",
  COOK: "오늘은 내가 요리사",
  NAM: "이름 짓기",
  PIC: "그림 제목 짓기",
  WHO: "이거 누가 씀?",
  FIND: "AI를 찾아라",
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function reportSignature(env: Env, reportId: string, expiresAtMs: number): Promise<string> {
  return signSessionReceipt(env.SESSION_RECEIPT_HMAC_KEY, "PROTOTYPE_REPORT_VIEW", [reportId, expiresAtMs]);
}

async function reportLinkQuery(env: Env, reportId: string): Promise<string> {
  const expiresAtMs = Date.now() + REPORT_LINK_TTL_MS;
  return `exp=${expiresAtMs}&sig=${await reportSignature(env, reportId, expiresAtMs)}`;
}

async function reportLinkIsValid(env: Env, reportId: string, url: URL): Promise<boolean> {
  const expiresAtMs = Number(url.searchParams.get("exp"));
  const signature = url.searchParams.get("sig") ?? "";
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= Date.now()) return false;
  return verifySessionReceipt(env.SESSION_RECEIPT_HMAC_KEY, "PROTOTYPE_REPORT_VIEW", [reportId, expiresAtMs], signature);
}

async function telegram(env: Env, method: string, body: unknown): Promise<void> {
  if (env.TELEGRAM_BOT_TOKEN === undefined || env.TELEGRAM_BOT_TOKEN === "") return;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4_000),
    });
  } catch {
    // An alert that fails to send leaves the report stored; nothing for the player to see.
  }
}

export async function sendPrototypeReportAlert(env: Env, origin: string, report: {
  readonly reportId: string;
  readonly reason: PrototypeReportReason;
  readonly gameId: string | null;
  readonly roundNumber: number;
  readonly roomCode: string;
}): Promise<void> {
  if (env.TELEGRAM_CHAT_ID === undefined || env.TELEGRAM_CHAT_ID === "") return;
  const game = report.gameId === null ? "대기실" : `${GAME_LABELS[report.gameId] ?? report.gameId} · ${report.roundNumber}라운드`;
  await telegram(env, "sendMessage", {
    chat_id: env.TELEGRAM_CHAT_ID,
    text: `새 신고 · ${REASON_LABELS[report.reason]}\n${game} · 방 ${report.roomCode}`,
    reply_markup: {
      inline_keyboard: [
        [{ text: "내용 보기", url: `${origin}/admin/reports/${report.reportId}?${await reportLinkQuery(env, report.reportId)}` }],
        [
          { text: "이용 정지", callback_data: `s:${report.reportId}` },
          { text: "문제없음", callback_data: `d:${report.reportId}` },
        ],
      ],
    },
  });
}

/** Button presses from the alert. Only the operator's chat, with the webhook secret, counts. */
export async function handlePrototypeTelegramWebhook(request: Request, env: Env): Promise<Response> {
  const secret = env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (secret === "" || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== secret) {
    return new Response(null, { status: 403 });
  }
  let update: {
    callback_query?: {
      id: string;
      data?: string;
      from?: { id?: number };
      message?: { message_id?: number; chat?: { id?: number }; text?: string };
    };
  };
  try {
    update = await request.json();
  } catch {
    return new Response(null, { status: 200 });
  }
  const query = update.callback_query;
  const chatId = String(env.TELEGRAM_CHAT_ID ?? "");
  if (
    query === undefined || chatId === "" ||
    String(query.from?.id ?? "") !== chatId || String(query.message?.chat?.id ?? "") !== chatId
  ) {
    return new Response(null, { status: 200 });
  }
  const match = /^([sd]):([0-9a-f-]{36})$/u.exec(query.data ?? "");
  if (match === null) return new Response(null, { status: 200 });
  const action = match[1] === "s" ? "SANCTION" : "DISMISS";
  const result = await prototypeSafetyHandle(env).resolvePrototypeReport({
    reportId: match[2]!,
    action,
    serverNowMs: Date.now(),
  });
  let answer = "찾을 수 없는 신고예요.";
  if (result.status === "ALREADY_RESOLVED") answer = "이미 처리한 신고예요.";
  if (result.status === "OK") {
    if (action === "SANCTION") {
      try {
        await prototypeRoomHandle(env, result.report.roomCode).kickPrototypeInstall(result.report.targetInstallKey);
      } catch {
        // The room may already be closed; the suspension still keeps them out of new rooms.
      }
      answer = `이용 정지했어요 (${Math.round(PROTOTYPE_SANCTION_MS / 86_400_000)}일).`;
    } else {
      answer = "문제없음으로 닫았어요.";
    }
    if (query.message?.message_id !== undefined) {
      await telegram(env, "editMessageText", {
        chat_id: chatId,
        message_id: query.message.message_id,
        text: `${query.message.text ?? "신고"}\n→ ${action === "SANCTION" ? "이용 정지" : "문제없음"}`,
      });
    }
  }
  await telegram(env, "answerCallbackQuery", { callback_query_id: query.id, text: answer });
  return new Response(null, { status: 200 });
}

/** GET /admin/reports/<id>[/photo]: the operator's view of one report, behind a signed link. */
export async function handlePrototypeReportPage(request: Request, env: Env, url: URL): Promise<Response | null> {
  const match = /^\/admin\/reports\/([0-9a-f-]{36})(\/photo)?$/u.exec(url.pathname);
  if (match === null || request.method !== "GET") return null;
  const reportId = match[1]!;
  if (!(await reportLinkIsValid(env, reportId, url))) {
    return new Response("링크가 만료됐거나 올바르지 않아요.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const report = await prototypeSafetyHandle(env).getPrototypeReport(reportId);
  if (report === null) {
    return new Response("보관 기간이 지나 삭제된 신고예요.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (match[2] !== undefined) {
    const object = report.photoKey === null ? null : await env.PROTOTYPE_PHOTOS.get(report.photoKey);
    if (object === null) return new Response(null, { status: 404 });
    return new Response(object.body, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return new Response(reportPageHtml(report, `${url.pathname}/photo?${url.searchParams.toString()}`), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}

function reportPageHtml(report: PrototypeReportRecord, photoPath: string): string {
  const status = report.status === "OPEN" ? "처리 전" : report.status === "SANCTIONED" ? "이용 정지함" : "문제없음";
  const row = (label: string, value: string | null) =>
    value === null || value === "" ? "" : `<div class="row"><b>${label}</b><p>${escapeHtml(value)}</p></div>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>신고 내용</title>
<style>body{margin:0;padding:24px 16px;background:#161325;color:#f8f8fc;font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.5}
main{max-width:520px;margin:0 auto;display:grid;gap:14px}h1{margin:0;font-size:22px}.meta{color:#b7b5c7;font-size:14px}
.row{padding:14px;border-radius:14px;background:#231f35}.row b{font-size:13px;color:#b7b5c7}.row p{margin:4px 0 0;font-size:16px;white-space:pre-wrap;word-break:break-word}
img{width:100%;border-radius:14px;display:block}.note{color:#b7b5c7;font-size:13px}</style></head><body><main>
<h1>${escapeHtml(REASON_LABELS[report.reason])} 신고</h1>
<div class="meta">${escapeHtml(report.gameId === null ? "대기실" : GAME_LABELS[report.gameId] ?? report.gameId)} · ${report.roundNumber}라운드 · 방 ${escapeHtml(report.roomCode)} · ${status}</div>
${row("닉네임", report.targetName)}${row("답", report.contentText)}${row("AI 한마디", report.feedbackText)}
${report.photoKey === null ? "" : `<img src="${escapeHtml(photoPath)}" alt="신고된 사진">`}
<p class="note">처리는 텔레그램 알림의 버튼으로 해요. 신고 내용은 30일, 사진은 7일 뒤 지워져요.</p>
</main></body></html>`;
}
