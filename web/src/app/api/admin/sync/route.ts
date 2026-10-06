import { NextRequest, NextResponse } from "next/server";
import { ClientSession, Collection } from "mongodb";
import { isValidAdminSession } from "@/lib/admin-auth";
import { adminSyncSchema, inventoryRecordSchema, leadRecordSchema, saleRecordSchema, serviceRecordSchema } from "@/lib/admin-validation";
import { getMongoClient } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recordSchemas = {
  inventory: inventoryRecordSchema,
  leads: leadRecordSchema,
  sales: saleRecordSchema,
  services: serviceRecordSchema,
} as const;

type PreparedChange = {
  collection: "inventory" | "leads" | "sales" | "services";
  action: "insert" | "replace" | "delete";
  id: string;
  record?: Record<string, unknown>;
};

type StoredAdminRecord = Record<string, unknown> & { _id: string };

export async function PUT(request: NextRequest) {
  if (!isValidAdminSession(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });

  let parsedBody;
  try {
    parsedBody = adminSyncSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!parsedBody.success) return NextResponse.json({ error: "Invalid record changes.", details: parsedBody.error.issues }, { status: 400 });

  const prepared: PreparedChange[] = [];
  for (const change of parsedBody.data.changes) {
    if (change.action === "delete") {
      prepared.push({ ...change, record: undefined });
      continue;
    }
    const validatedRecord = recordSchemas[change.collection].safeParse(change.record);
    if (!validatedRecord.success || validatedRecord.data.id !== change.id) {
      return NextResponse.json({ error: `Invalid ${change.collection} record.` }, { status: 400 });
    }
    prepared.push({ ...change, record: validatedRecord.data });
  }

  let session: ClientSession | undefined;
  try {
    const client = await getMongoClient();
    const db = client.db(process.env.MONGODB_DATABASE || "motorcycle_dealership_dev");
    session = client.startSession();
    await session.withTransaction(async () => {
      for (const change of prepared) {
        const collection = db.collection<StoredAdminRecord>(change.collection) as Collection<StoredAdminRecord>;
        if (change.action === "delete") {
          await collection.deleteOne({ _id: change.id }, { session });
          continue;
        }
        const document = { ...change.record, _id: change.id };
        if (change.action === "insert") await collection.insertOne(document, { session });
        else {
          const result = await collection.replaceOne({ _id: change.id }, document, { session });
          if (result.matchedCount !== 1) throw new Error("Record no longer exists.");
        }
      }
    });
    return NextResponse.json({ saved: prepared.length });
  } catch {
    return NextResponse.json({ error: "MongoDB could not save these changes. Refresh the admin data and try again." }, { status: 503 });
  } finally {
    await session?.endSession();
  }
}
