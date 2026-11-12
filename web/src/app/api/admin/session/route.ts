import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, createAdminSessionToken, isAdminAuthConfigured, isValidAdminSession, verifyAdminPassword } from "@/lib/admin-auth";
import { isMongoConfigured } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isMongoConfigured()) {
    if (process.env.NODE_ENV !== "production") return NextResponse.json({ mode: "local" }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({
      mode: "setup",
      authenticated: false,
      message: "Production setup is incomplete. Configure MONGODB_URI and MONGODB_DATABASE on the server.",
    }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!isAdminAuthConfigured()) {
    return NextResponse.json({
      mode: "setup",
      authenticated: false,
      message: process.env.NODE_ENV === "production"
        ? "Production setup is incomplete. Configure an admin password of at least 16 characters and an ADMIN_SESSION_SECRET of at least 32 characters."
        : "Configure ADMIN_PASSWORD and an ADMIN_SESSION_SECRET of at least 32 characters.",
    }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ mode: "database", authenticated: isValidAdminSession(request) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isMongoConfigured()) return NextResponse.json({ error: "Database mode is not configured." }, { status: 503 });
  if (!isAdminAuthConfigured()) return NextResponse.json({ error: "Admin authentication is not configured safely." }, { status: 503 });

  let password: unknown;
  try {
    password = (await request.json()).password;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const rateLimit = await consumeRateLimit(request, "admin-login", 8, 15 * 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again after the rate-limit window." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds), "Cache-Control": "no-store" } },
      );
    }
  } catch {
    return NextResponse.json({ error: "Admin sign-in is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  if (!verifyAdminPassword(password)) return NextResponse.json({ error: "Password not recognized." }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const { token, maxAge } = createAdminSessionToken();
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
