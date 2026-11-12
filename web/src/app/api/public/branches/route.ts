import { NextResponse } from "next/server";
import { getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";
import { demoBranches } from "@/lib/motorcycles";
import type { BranchRecord } from "@/lib/admin-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ code: "DATABASE_NOT_CONFIGURED", branches: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({
      mode: "demo",
      branches: demoBranches.map((branch) => ({ ...branch, hoursLabel: branch.hours })),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const records = await (await getMongoDatabase())
      .collection<BranchRecord & { _id: string }>("branches")
      .find({ isActive: true }, { projection: { _id: 0, id: 1, name: 1, city: 1, region: 1, address: 1, phone: 1, mapUrl: 1, hours: 1 } })
      .sort({ name: 1 })
      .limit(500)
      .toArray();
    const branches = records.map((branch) => ({
      id: branch.id,
      name: branch.name,
      city: branch.city,
      region: branch.region,
      address: branch.address,
      phone: branch.phone,
      ...(branch.mapUrl ? { mapUrl: branch.mapUrl } : {}),
      hoursLabel: formatHours(branch.hours),
    }));
    return NextResponse.json({ mode: "database", branches }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Live branch information is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

function formatHours(hours: BranchRecord["hours"]) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return [...hours]
    .sort((left, right) => left.day - right.day)
    .map((item) => `${dayLabels[item.day]} ${item.closed ? "Closed" : `${item.openTime}–${item.closeTime}`}`)
    .join(" · ");
}
