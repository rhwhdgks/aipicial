const encoder = new TextEncoder();

function uint32BigEndian(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, false);
  return bytes;
}

function append(target: number[], bytes: Uint8Array): void {
  for (const byte of bytes) {
    target.push(byte);
  }
}

export function stableDueEventIdHex(fields: readonly string[]): string {
  const encoded: number[] = [];
  for (const field of fields) {
    const bytes = encoder.encode(field);
    append(encoded, uint32BigEndian(bytes.length));
    append(encoded, bytes);
  }
  return [...encoded]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
