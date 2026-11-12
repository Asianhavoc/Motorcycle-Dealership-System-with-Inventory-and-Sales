import { NextRequest, NextResponse } from "next/server";
import { getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "Reservation status is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const sessionId = request.nextUrl.searchParams.get("session_id")?.trim() ?? "";
  if (!/^cs_(?:test_|live_)?[A-Za-z0-9]+$/.test(sessionId) || sessionId.length > 255) {
    return NextResponse.json({ error: "Checkout session is invalid." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const reservation = await (await getMongoDatabase()).collection<{ status: string }>("reservations")
      .findOne({ stripeCheckoutSessionId: sessionId }, { projection: { _id: 0, status: 1 } });
    if (!reservation) return NextResponse.json({ status: "Processing" }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ status: reservation.status }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Reservation status is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
