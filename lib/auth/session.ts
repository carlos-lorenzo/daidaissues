import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "lab_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("Missing SESSION_SECRET env var (generate one with: openssl rand -base64 32).");
  }
  return new TextEncoder().encode(secret);
}

function getTtlSeconds(): number {
  const hours = Number(process.env.SESSION_TTL_HOURS || 168);
  return hours * 60 * 60;
}

/**
 * There are no user accounts in this app (shared team password only), so the
 * session payload carries no identity — just standard JWT claims. Its mere
 * validity (signature + expiry) is the access grant.
 */
async function encryptSession(): Promise<string> {
  const ttlSeconds = getTtlSeconds();
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(getSecretKey());
}

async function verifySession(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

/** Call from a Route Handler after a successful password check. */
export async function createSessionCookie(): Promise<void> {
  const token = await encryptSession();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: getTtlSeconds(),
  });
}

/** Call from a Route Handler on logout. */
export async function deleteSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/** For use in Server Components/Route Handlers that need to check auth themselves (proxy.ts does its own check on the request cookie directly). */
export async function hasValidSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return false;
  return verifySession(token);
}

/** Exported for proxy.ts, which reads the cookie off the NextRequest rather than next/headers. */
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  return verifySession(token);
}
