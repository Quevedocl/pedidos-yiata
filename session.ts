import { SignJWT, jwtVerify } from "jose";
import type { Request, Response } from "express";
import { parse as parseCookieHeader } from "cookie";
import { ENV } from "./env";

export const SESSION_COOKIE = "altiro_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

type SessionPayload = {
  uid: number;
  oid: string;
};

function secretKey() {
  // The platform always injects MANUS_JWT_SECRET; the fallback keeps local
  // tooling usable when the variable is absent.
  const secret = ENV.cookieSecret || "altiro-local-development-secret";
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ uid: payload.uid, oid: payload.oid })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_TTL_SECONDS)
    .sign(secretKey());
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const uid = Number(payload.uid);
    const oid = typeof payload.oid === "string" ? payload.oid : "";
    if (!Number.isInteger(uid) || uid <= 0 || !oid) return null;
    return { uid, oid };
  } catch {
    return null;
  }
}

export function readSessionToken(req: Request): string | undefined {
  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  const fromCookie = cookies[SESSION_COOKIE];
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) return header.slice(7);
  return undefined;
}

export async function setSessionCookie(res: Response, userId: number, openId: string) {
  const token = await signSession({ uid: userId, oid: openId });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
  return token;
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/", sameSite: "none", secure: true });
}
