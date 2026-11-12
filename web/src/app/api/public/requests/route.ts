import { NextRequest, NextResponse } from "next/server";
import { ClientSession, type Db } from "mongodb";
import { getAvailableSlotTimes, isDateWithinBookingHorizon } from "@/lib/branch-scheduling";
import { createRecordId, type BranchRecord } from "@/lib/admin-data";
import { publicLeadSchema, publicServiceSchema } from "@/lib/admin-validation";
import { sendDealershipEmail, sendStaffNotification } from "@/lib/email-notifications";
import { getMongoClient, getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredPublicRecord = Record<string, unknown> & { _id: string };
type ServiceSlotLock = { _id: string; branchId: string; date: string; time: string; slotIndex: number; serviceId: string; createdAt: Date };

class SlotNoLongerAvailableError extends Error {}
class BranchNotBookableError extends Error {}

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
    const rateLimit = await consumeRateLimit(request, "public-request", 5, 10 * 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait before submitting again." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    if (type === "lead") {
      const parsed = publicLeadSchema.safeParse((body as { record?: unknown }).record);
      if (!parsed.success) return NextResponse.json({ error: "Inquiry details are invalid.", details: parsed.error.issues }, { status: 400 });
      if (parsed.data.branch !== "Not specified") {
        const branch = await db.collection<BranchRecord & { _id: string }>("branches")
          .findOne({ name: parsed.data.branch, isActive: true }, { projection: { _id: 1 } });
        if (!branch) return NextResponse.json({ error: "Choose an active branch or select no preference." }, { status: 409 });
      }
      const record = {
        ...parsed.data,
        ...(parsed.data.request === "Financing" ? { financeStatus: "Pending" } : {}),
        id: createRecordId("LEAD"),
        status: "New",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      await db.collection<StoredPublicRecord>("leads").insertOne({ ...record, _id: record.id });
      const notification = await sendStaffNotification({
        subject: `New dealership enquiry: ${record.request}`,
        text: [
          `Inquiry ID: ${record.id}`,
          `Customer: ${record.customer}`,
          `Contact: ${record.contact}`,
          `Email: ${record.email ?? "Not provided"}`,
          `Request: ${record.request}`,
          `Motorcycle: ${record.motorcycle}`,
          `Branch: ${record.branch}`,
          `Message: ${record.message ?? "No additional message"}`,
        ].join("\n"),
      });
      if (notification === "failed") console.error("Inquiry saved, but the staff email notification failed.", { leadId: record.id });
      return NextResponse.json({ saved: true, id: record.id, notification }, { status: 201 });
    }

    if (type === "service") {
      const parsed = publicServiceSchema.safeParse((body as { record?: unknown }).record);
      if (!parsed.success) return NextResponse.json({ error: "Service request details are invalid.", details: parsed.error.issues }, { status: 400 });
      if (!isDateWithinBookingHorizon(parsed.data.preferredDate)) {
        return NextResponse.json({ error: "Choose an appointment date within the next 30 days." }, { status: 400 });
      }

      const branch = await db.collection<BranchRecord & { _id: string }>("branches")
        .findOne({ _id: parsed.data.branchId, isActive: true });
      if (!branch) return NextResponse.json({ error: "That branch is not accepting service appointments." }, { status: 409 });

      const locks = await db.collection<ServiceSlotLock>("service_slot_locks")
        .find({ branchId: branch.id, date: parsed.data.preferredDate }, { projection: { _id: 0, time: 1 } })
        .toArray();
      if (!getAvailableSlotTimes(branch, parsed.data.preferredDate, locks.map((lock) => lock.time)).includes(parsed.data.preferredTime)) {
        return NextResponse.json({ error: "That appointment time is no longer available. Choose another time." }, { status: 409 });
      }

      const record = {
        ...parsed.data,
        branch: branch.name,
        id: createRecordId("SRV"),
        status: "Requested",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      const bookingSlotId = await insertServiceBooking(db, record, branch);
      const notificationText = [
        `Service request ID: ${record.id}`,
        `Customer: ${record.customer}`,
        `Contact: ${record.contact}`,
        `Email: ${record.email ?? "Not provided"}`,
        `Motorcycle: ${record.motorcycle}`,
        `Branch: ${branch.name}`,
        `Requested slot: ${record.preferredDate} ${record.preferredTime} (${branch.timezone})`,
        `Service: ${record.service}`,
      ].join("\n");
      const [staffNotification, customerNotification] = await Promise.all([
        sendStaffNotification({ subject: "New service appointment request", text: notificationText }),
        record.email
          ? sendDealershipEmail({
              to: record.email,
              subject: "Service request received",
              text: `We received service request ${record.id} for ${record.preferredDate} at ${record.preferredTime} (${branch.timezone}) at ${branch.name}. The appointment is not confirmed until dealership staff contact you.`,
            })
          : Promise.resolve("not_configured" as const),
      ]);
      if (staffNotification === "failed" || customerNotification === "failed") {
        console.error("Service booking saved, but at least one email notification failed.", { serviceId: record.id });
      }
      return NextResponse.json({
        saved: true,
        id: record.id,
        bookingSlotId,
        notification: { staff: staffNotification, customer: customerNotification },
      }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported request type." }, { status: 400 });
  } catch (error) {
    if (error instanceof SlotNoLongerAvailableError || isDuplicateKeyError(error)) {
      return NextResponse.json({ error: "That appointment time was just booked. Choose another time." }, { status: 409 });
    }
    if (error instanceof BranchNotBookableError) {
      return NextResponse.json({ error: "That branch is no longer accepting service appointments." }, { status: 409 });
    }
    console.error("Public request could not be saved.", error);
    return NextResponse.json({ error: "The request could not be saved." }, { status: 503 });
  }
}

async function insertServiceBooking(
  db: Db,
  record: Record<string, unknown> & { id: string; branchId: string; preferredDate: string; preferredTime: string },
  branch: BranchRecord,
) {
  const client = await getMongoClient();
  const session: ClientSession = client.startSession();
  const lockCollection = db.collection<ServiceSlotLock>("service_slot_locks");
  let bookingSlotId = "";

  try {
    for (let attempt = 0; attempt < branch.capacityPerSlot; attempt += 1) {
      try {
        await session.withTransaction(async () => {
          const currentBranch = await db.collection<BranchRecord & { _id: string }>("branches")
            .findOne({ _id: branch.id, isActive: true }, { session });
          if (!currentBranch) throw new BranchNotBookableError();

          const occupied = await lockCollection.find(
            { branchId: branch.id, date: record.preferredDate, time: record.preferredTime },
            { projection: { _id: 0, slotIndex: 1 }, session },
          ).toArray();
          const usedIndices = new Set(occupied.map((lock) => lock.slotIndex));
          const slotIndex = Array.from({ length: currentBranch.capacityPerSlot }, (_, index) => index)
            .find((index) => !usedIndices.has(index));
          if (slotIndex === undefined) throw new SlotNoLongerAvailableError();

          bookingSlotId = `${branch.id}:${record.preferredDate}:${record.preferredTime}:${slotIndex}`;
          await lockCollection.insertOne({
            _id: bookingSlotId,
            branchId: branch.id,
            date: record.preferredDate,
            time: record.preferredTime,
            slotIndex,
            serviceId: record.id,
            createdAt: new Date(),
          }, { session });
          await db.collection<StoredPublicRecord>("services").insertOne({
            ...record,
            bookingSlotId,
            _id: record.id,
          }, { session });
        });
        return bookingSlotId;
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt + 1 >= branch.capacityPerSlot) throw error;
      }
    }
  } finally {
    await session.endSession();
  }
  throw new SlotNoLongerAvailableError();
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
