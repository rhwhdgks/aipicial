const JSON_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
} as const;

export function jsonResponse(
  payload: Readonly<Record<string, unknown>>,
  status: number,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: JSON_HEADERS,
  });
}

export function serviceNotReady(): Response {
  return jsonResponse({ error: "SERVICE_NOT_READY" }, 503);
}
