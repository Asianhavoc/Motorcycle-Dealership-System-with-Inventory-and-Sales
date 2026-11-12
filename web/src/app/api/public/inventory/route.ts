import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/mongodb";
import { listPublicMotorcycles } from "@/lib/storefront-inventory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      {
        code: "DATABASE_NOT_CONFIGURED",
        error: "Public inventory is unavailable because MongoDB is not configured.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const motorcycles = await listPublicMotorcycles();
    return NextResponse.json(
      { motorcycles },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        code: "INVENTORY_UNAVAILABLE",
        error: "Public inventory could not be loaded.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
