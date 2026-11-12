import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlotTimes, isDateWithinBookingHorizon } from "@/lib/branch-scheduling";
import { getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";
import type { BranchRecord } from "@/lib/admin-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isMongoConfigured()) {
    return NextResponse.json({ code: "DATABASE_NOT_CONFIGURED", slots: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const branchId = request.nextUrl.searchParams.get("branchId")?.trim() ?? "";
  const date = request.nextUrl.searchParams.get("date")?.trim() ?? "";
  if (!branchId || !isDateWithinBookingHorizon(date)) {
    return NextResponse.json({ error: "Choose a valid branch and a date within the next 30 days." }, { status: 400 });
  }

  try {
    const db = await getMongoDatabase();
    const branch = await db.collection<BranchRecord & { _id: string }>("branches").findOne({ _id: branchId, isActive: true });
    if (!branch) return NextResponse.json({ slots: [], slotDurationMinutes: 60, timeZone: "Asia/Manila" }, { headers: { "Cache-Control": "no-store" } });

    const lockedSlots = await db.collection<{ time: string }>("service_slot_locks")
      .find({ branchId, date }, { projection: { _id: 0, time: 1 } })
      .toArray();
    const slots = getAvailableSlotTimes(branch, date, lockedSlots.map((slot) => slot.time));
    return NextResponse.json({ slots, slotDurationMinutes: 60, timeZone: "Asia/Manila" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Live service availability is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
