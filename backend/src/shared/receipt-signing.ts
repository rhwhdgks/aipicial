const encoder = new TextEncoder();

function hexToBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/.test(value)) return null;
  const bytes = new Uint8Array(32);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function receiptKey(secret: string): Promise<CryptoKey> {
  if (encoder.encode(secret).byteLength < 32) {
    throw new Error("SESSION_RECEIPT_HMAC_KEY_TOO_SHORT");
  }
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function message(
  kind: string,
  fields: readonly (string | number)[],
): Uint8Array {
  return encoder.encode(
    JSON.stringify(["AIPICIAL_SESSION_RECEIPT_V1", kind, ...fields]),
  );
}

export async function signSessionReceipt(
  secret: string,
  kind: string,
  fields: readonly (string | number)[],
): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await receiptKey(secret),
    message(kind, fields),
  );
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifySessionReceipt(
  secret: string,
  kind: string,
  fields: readonly (string | number)[],
  receiptMac: string,
): Promise<boolean> {
  const signature = hexToBytes(receiptMac);
  return (
    signature !== null &&
    crypto.subtle.verify(
      "HMAC",
      await receiptKey(secret),
      signature,
      message(kind, fields),
    )
  );
}
