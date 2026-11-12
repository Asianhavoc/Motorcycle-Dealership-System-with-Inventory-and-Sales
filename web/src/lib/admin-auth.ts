import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "fieldwork_admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export function isAdminAuthConfigured() {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  const productionPasswordIsStrongEnough = process.env.NODE_ENV !== "production" || Boolean(password && password.length >= 16);
  return Boolean(password && productionPasswordIsStrongEnough && secret && secret.length >= 32);
}

export function verifyAdminPassword(candidate: unknown) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof candidate !== "string") return false;
  const expectedHash = createHash("sha256").update(expected).digest();
  const candidateHash = createHash("sha256").update(candidate).digest();
  return timingSafeEqual(expectedHash, candidateHash);
}

export function createAdminSessionToken() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS;
  const payload = `${expiresAt}.${randomUUID()}`;
  const signature = signPayload(payload);
  return { token: `${payload}.${signature}`, maxAge: SESSION_DURATION_SECONDS };
}

export function isValidAdminSession(request: NextRequest) {
  if (!isAdminAuthConfigured()) return false;
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  const [expiresAtText, nonce, signature, extra] = token.split(".");
  if (!expiresAtText || !nonce || !signature || extra) return false;
  const expiresAt = Number(expiresAtText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;
  const payload = `${expiresAtText}.${nonce}`;
  const expected = Buffer.from(signPayload(payload));
  const supplied = Buffer.from(signature);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function signPayload(payload: string) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET ?? "").update(payload).digest("base64url");
}
