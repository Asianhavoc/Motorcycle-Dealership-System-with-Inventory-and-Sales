import { NextRequest, NextResponse } from "next/server";
import type { Document } from "mongodb";
import { isValidAdminSession } from "@/lib/admin-auth";
import { motorcycles } from "@/lib/motorcycles";
import { getMongoDatabase } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const collections = ["inventory", "leads", "sales", "services", "branches", "reservations"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeInventoryRecord(record: Document) {
  const condition = record.condition === "Pre-owned" ? "Pre-owned" : "New";
  const fallbackImage = isHttpUrl(record.image) ? record.image : motorcycles[0].image;
  const fallbackAlt = typeof record.imageAlt === "string" && record.imageAlt.trim() ? record.imageAlt : motorcycles[0].imageAlt;
  const gallery = Array.isArray(record.images)
    ? record.images.flatMap((image: unknown) => {
        if (!isRecord(image) || !isHttpUrl(image.url) || typeof image.alt !== "string" || !image.alt.trim()) return [];
        return [{
          url: image.url,
          alt: image.alt,
          ...(typeof image.caption === "string" && image.caption.trim() ? { caption: image.caption } : {}),
        }];
      })
    : [];
  const images = gallery.length ? gallery : [{ url: fallbackImage, alt: fallbackAlt }];
  const primaryImage = images[0];

  return {
    ...record,
    image: primaryImage.url,
    imageAlt: primaryImage.alt,
    images,
    mileage: typeof record.mileage === "string" && record.mileage.trim() ? record.mileage : condition === "New" ? "Brand new" : "Not specified",
    color: typeof record.color === "string" && record.color.trim() ? record.color : "Not specified",
    description: typeof record.description === "string" && record.description.trim() ? record.description : "Contact the dealership for more information.",
  };
}

export async function GET(request: NextRequest) {
  if (!isValidAdminSession(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });

  try {
    const db = await getMongoDatabase();
    const [inventoryDocuments, leads, sales, services, branches, reservations] = await Promise.all([
      db.collection("inventory").find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).limit(2000).toArray(),
      db.collection("leads").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
      db.collection("sales").find({}, { projection: { _id: 0 } }).sort({ soldAt: -1 }).limit(2000).toArray(),
      db.collection("services").find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
      db.collection("branches").find({}, { projection: { _id: 0 } }).sort({ name: 1 }).limit(500).toArray(),
      db.collection("reservations").find({}, { projection: { _id: 0, stripeCheckoutSessionId: 0, paymentIntentId: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
    ]);
    const inventory = inventoryDocuments.map(normalizeInventoryRecord);

    return NextResponse.json({ inventory, leads, sales, services, branches, reservations, collections }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load dealership records. Check the MongoDB connection and database access." }, { status: 503 });
  }
}
