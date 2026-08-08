import { signSessionReceipt, verifySessionReceipt } from "../shared/receipt-signing";

export interface PrototypeAuthPayload {
  readonly version: 1;
  readonly roomCode: string;
  readonly roomId: string;
  readonly participantId: string;
  readonly expiresAtMs: number;
}

function base64UrlEncode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function base64UrlDecode(value: string): string | null {
  try {
    const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = atob(padded);
    return new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
  } catch {
    return null;
  }
}

export async function prototypeOpaqueKey(
  secret: string,
  kind: string,
  rawValue: string,
): Promise<string> {
  return signSessionReceipt(secret, `PROTOTYPE_${kind}`, [rawValue]);
}

export async function issuePrototypeToken(
  secret: string,
  payload: PrototypeAuthPayload,
): Promise<string> {
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const mac = await signSessionReceipt(secret, "PROTOTYPE_AUTH", [encoded]);
  return `${encoded}.${mac}`;
}

export async function verifyPrototypeToken(
  secret: string,
  token: string,
  serverNowMs: number,
): Promise<PrototypeAuthPayload | null> {
  const [encoded, mac, extra] = token.split(".");
  if (encoded === undefined || mac === undefined || extra !== undefined) return null;
  if (!(await verifySessionReceipt(secret, "PROTOTYPE_AUTH", [encoded], mac))) return null;
  const decoded = base64UrlDecode(encoded);
  if (decoded === null) return null;
  try {
    const payload = JSON.parse(decoded) as Partial<PrototypeAuthPayload>;
    if (
      payload.version !== 1 ||
      typeof payload.roomCode !== "string" ||
      typeof payload.roomId !== "string" ||
      typeof payload.participantId !== "string" ||
      !Number.isSafeInteger(payload.expiresAtMs) ||
      serverNowMs >= Number(payload.expiresAtMs)
    ) {
      return null;
    }
    return payload as PrototypeAuthPayload;
  } catch {
    return null;
  }
}

export function bearerToken(request: Request, url: URL): string | null {
  const authorization = request.headers.get("Authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice(7);
  return url.searchParams.get("token");
}
