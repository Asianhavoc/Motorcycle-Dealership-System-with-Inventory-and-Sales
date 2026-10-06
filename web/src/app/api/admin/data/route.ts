import { NextRequest, NextResponse } from "next/server";
import { isValidAdminSession } from "@/lib/admin-auth";
import { getMongoDatabase } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const collections = ["inventory", "leads", "sales", "services"] as const;

export async function GET(request: NextRequest) {
  if (!isValidAdminSession(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });

  try {
    const db = await getMongoDatabase();
    const [inventory, leads, sales, services] = await Promise.all([
      db.collection("inventory").find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).limit(2000).toArray(),
      db.collection("leads").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
      db.collection("sales").find({}, { projection: { _id: 0 } }).sort({ soldAt: -1 }).limit(2000).toArray(),
      db.collection("services").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
    ]);

    return NextResponse.json({ inventory, leads, sales, services, collections }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load dealership records. Check the MongoDB connection and database access." }, { status: 503 });
  }
}
