import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, createAdminSessionToken, isAdminAuthConfigured, isValidAdminSession, verifyAdminPassword } from "@/lib/admin-auth";
import { isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isMongoConfigured()) return NextResponse.json({ mode: "local" });
  if (!isAdminAuthConfigured()) return NextResponse.json({ mode: "setup", authenticated: false });
  return NextResponse.json({ mode: "database", authenticated: isValidAdminSession(request) });
}

export async function POST(request: NextRequest) {
  if (!isMongoConfigured()) return NextResponse.json({ error: "Database mode is not configured." }, { status: 409 });
  if (!isAdminAuthConfigured()) return NextResponse.json({ error: "Set ADMIN_PASSWORD and a 32-character ADMIN_SESSION_SECRET in the local environment first." }, { status: 503 });

  let password: unknown;
  try {
    password = (await request.json()).password;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!verifyAdminPassword(password)) return NextResponse.json({ error: "Password not recognized." }, { status: 401 });

  const { token, maxAge } = createAdminSessionToken();
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
