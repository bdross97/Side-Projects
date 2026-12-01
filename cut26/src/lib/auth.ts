// Single-user auth. The cookie value is "<expiresAtMs>.<hmac>" signed with
// AUTH_SECRET using HMAC-SHA256. Web Crypto only, so it runs in the proxy and
// in route handlers alike.

export const AUTH_COOKIE = "cut26_auth";
export const AUTH_MAX_AGE_SEC = 180 * 24 * 60 * 60;

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Constant-time string compare. */
export function safeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set (16+ chars)");
  return s;
}

export async function createToken(now = Date.now()): Promise<string> {
  const exp = String(now + AUTH_MAX_AGE_SEC * 1000);
  return `${exp}.${await hmac(secret(), exp)}`;
}

export async function verifyToken(token: string | undefined, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(exp) || Number(exp) < now) return false;
  try {
    return safeEqual(sig, await hmac(secret(), exp));
  } catch {
    return false;
  }
}

export function passcodeMatches(input: string): boolean {
  const expected = process.env.APP_PASSCODE;
  if (!expected) return false;
  return safeEqual(input, expected);
}
