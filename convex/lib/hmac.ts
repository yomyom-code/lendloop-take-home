const encoder = new TextEncoder();

function toHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hmacHex(secret: string, value: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

export function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

export async function verifySignedRequest(request: Request, rawBody: string) {
  const secret = process.env.N8N_WEBHOOK_HMAC_SECRET;
  const timestamp = request.headers.get("x-lendloop-timestamp");
  const supplied = request.headers.get("x-lendloop-signature") ?? "";
  if (!secret || !timestamp || !/^\d{10,13}$/.test(timestamp)) return false;
  const timestampMs = timestamp.length === 10 ? Number(timestamp) * 1000 : Number(timestamp);
  if (Math.abs(Date.now() - timestampMs) > 5 * 60 * 1000) return false;
  const expected = await hmacHex(secret, `${timestamp}.${rawBody}`);
  return constantTimeEqual(expected, supplied.toLowerCase());
}
