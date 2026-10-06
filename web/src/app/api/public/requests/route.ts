import { NextRequest, NextResponse } from "next/server";
import { createRecordId } from "@/lib/admin-data";
import { publicLeadSchema, publicServiceSchema } from "@/lib/admin-validation";
import { getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredPublicRecord = Record<string, unknown> & { _id: string };

export async function POST(request: NextRequest) {
  if (!isMongoConfigured()) return NextResponse.json({ code: "DATABASE_NOT_CONFIGURED", error: "MongoDB is not configured." }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("type" in body)) return NextResponse.json({ error: "Request type is required." }, { status: 400 });
  const type = String((body as { type: unknown }).type);
  const db = await getMongoDatabase().catch(() => null);
  if (!db) return NextResponse.json({ error: "The dealership database is temporarily unavailable." }, { status: 503 });

  try {
    if (type === "lead") {
      const parsed = publicLeadSchema.safeParse((body as { record?: unknown }).record);
      if (!parsed.success) return NextResponse.json({ error: "Inquiry details are invalid.", details: parsed.error.issues }, { status: 400 });
      const record = { ...parsed.data, id: createRecordId("LEAD"), status: "New", createdAt: new Date().toISOString().slice(0, 10) };
      await db.collection<StoredPublicRecord>("leads").insertOne({ ...record, _id: record.id });
      return NextResponse.json({ saved: true, id: record.id }, { status: 201 });
    }

    if (type === "service") {
      const parsed = publicServiceSchema.safeParse((body as { record?: unknown }).record);
      if (!parsed.success) return NextResponse.json({ error: "Service request details are invalid.", details: parsed.error.issues }, { status: 400 });
      const record = { ...parsed.data, id: createRecordId("SRV"), status: "Requested", createdAt: new Date().toISOString().slice(0, 10) };
      await db.collection<StoredPublicRecord>("services").insertOne({ ...record, _id: record.id });
      return NextResponse.json({ saved: true, id: record.id }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported request type." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "The request could not be saved." }, { status: 503 });
  }
}
