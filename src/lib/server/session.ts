import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "./env";

const SESSION_COOKIE = "vd_session";
const OAUTH_COOKIE = "vd_oauth";
export const INVITE_COOKIE = "vd_invite";
const key = new TextEncoder().encode(env.sessionSecret);
const secure = process.env.NODE_ENV === "production";

export async function sign(payload: Record<string, unknown>, ttl: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).sign(key);
}

export async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as T;
  } catch {
    return null;
  }
}

export async function setSession(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await sign({ uid: userId }, "90d"), {
    httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 90,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionUserId(): Promise<string | null> {
  const jar = await cookies();
  const p = await verify<{ uid: string }>(jar.get(SESSION_COOKIE)?.value);
  return p?.uid ?? null;
}

export type OAuthState = { state: string; verifier?: string; returnTo: string; provider: string };

export async function setOAuthState(s: OAuthState) {
  (await cookies()).set(OAUTH_COOKIE, await sign(s, "15m"), {
    httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 900,
  });
}

export async function takeOAuthState(): Promise<OAuthState | null> {
  const jar = await cookies();
  const s = await verify<OAuthState>(jar.get(OAUTH_COOKIE)?.value);
  jar.delete(OAUTH_COOKIE);
  return s;
}

export async function setPendingInvite(code: string) {
  (await cookies()).set(INVITE_COOKIE, code, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 7 });
}
