import { NextRequest, NextResponse } from "next/server";
import type { ClientSession } from "mongodb";
import { createSampleAdminData } from "@/lib/admin-data";
import { isValidAdminSession } from "@/lib/admin-auth";
import { getMongoClient } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const collectionNames = ["inventory", "leads", "sales", "services"] as const;
type StoredSampleRecord = Record<string, unknown> & { _id: string };

class DatabaseNotEmptyError extends Error {}

export async function POST(request: NextRequest) {
  if (!isValidAdminSession(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });

  const sampleData = createSampleAdminData();
  let session: ClientSession | undefined;
  try {
    const client = await getMongoClient();
    const db = client.db(process.env.MONGODB_DATABASE || "motorcycle_dealership_dev");
    session = client.startSession();
    await session.withTransaction(async () => {
      const counts = await Promise.all(collectionNames.map((name) => db.collection(name).countDocuments({}, { session })));
      if (counts.some((count) => count > 0)) throw new DatabaseNotEmptyError();

      for (const name of collectionNames) {
        const records = sampleData[name].map((record) => ({ ...record, _id: record.id }));
        await db.collection<StoredSampleRecord>(name).insertMany(records, { session });
      }
    });

    return NextResponse.json({ seeded: true });
  } catch (error) {
    if (error instanceof DatabaseNotEmptyError) {
      return NextResponse.json({ error: "Sample data can only be imported into an empty database." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not import sample data. Refresh the admin data and try again." }, { status: 503 });
  } finally {
    await session?.endSession();
  }
}
