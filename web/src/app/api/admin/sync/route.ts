import { NextRequest, NextResponse } from "next/server";
import type { ClientSession } from "mongodb";
import { isValidAdminSession } from "@/lib/admin-auth";
import { adminSyncSchema, branchRecordSchema, inventoryRecordSchema, leadRecordSchema, saleRecordSchema, serviceRecordSchema } from "@/lib/admin-validation";
import { getMongoClient, getMongoDatabaseName } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recordSchemas = {
  inventory: inventoryRecordSchema,
  leads: leadRecordSchema,
  sales: saleRecordSchema,
  services: serviceRecordSchema,
  branches: branchRecordSchema,
} as const;

type PreparedChange = {
  collection: "inventory" | "leads" | "sales" | "services" | "branches";
  action: "insert" | "replace" | "delete";
  id: string;
  record?: Record<string, unknown>;
};

type StoredAdminRecord = Record<string, unknown> & { _id: string };
type StoredLeadRecord = { _id: string; request: string; financeStatus?: string; convertedSaleId?: string };
type StoredSaleRecord = { _id: string; leadId?: string };
type StoredBranchRecord = { _id: string; name: string };
type StoredServiceRecord = { _id: string; branch: string; branchId?: string; bookingSlotId?: string; status: string };
type StoredBranchReference = { _id: string; branch?: string; branchId?: string };
type StoredReservationReference = { _id: string; inventoryId?: string; branch?: string; branchId?: string };
type StoredServiceSlotLock = { _id: string; serviceId: string };

class AdminChangeConflictError extends Error {}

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
    const db = client.db(getMongoDatabaseName());
    session = client.startSession();
    await session.withTransaction(async () => {
      for (const saleChange of prepared.filter((change) => change.collection === "sales" && change.action === "insert" && typeof change.record?.leadId === "string")) {
        const sale = saleChange.record ?? {};
        const leadId = sale.leadId as string;
        const lead = await db.collection<StoredLeadRecord>("leads").findOne({ _id: leadId }, { session });
        if (!lead) throw new AdminChangeConflictError("The inquiry for this sale no longer exists.");
        if ((lead.request === "Financing" || sale.saleType === "Financing") && lead.financeStatus !== "Approved") {
          throw new AdminChangeConflictError("Finance approval is required before this inquiry can be added as a sale.");
        }
        if (lead.convertedSaleId || await db.collection<StoredSaleRecord>("sales").findOne({ leadId }, { session, projection: { _id: 1 } })) {
          throw new AdminChangeConflictError("This inquiry already has a linked sale.");
        }

        const leadChange = prepared.find((change) => change.collection === "leads" && change.id === leadId && change.action === "replace");
        if (!leadChange?.record) throw new AdminChangeConflictError("A sale from an inquiry must close and link that inquiry.");
        const claim = await db.collection<StoredLeadRecord>("leads").updateOne(
          { _id: leadId, convertedSaleId: { $exists: false } },
          { $set: { status: "Closed", convertedSaleId: saleChange.id } },
          { session },
        );
        if (claim.matchedCount !== 1) throw new AdminChangeConflictError("This inquiry was updated by another user. Refresh and retry.");
        leadChange.record = { ...leadChange.record, status: "Closed", convertedSaleId: saleChange.id };
      }

      for (const change of prepared) {
        const collection = db.collection<StoredAdminRecord>(change.collection);
        if (change.action === "delete") {
          if (change.collection === "leads") {
            const lead = await db.collection<StoredLeadRecord>("leads").findOne({ _id: change.id }, { session });
            const sale = await db.collection<StoredSaleRecord>("sales").findOne({ leadId: change.id }, { session, projection: { _id: 1 } });
            if (lead?.convertedSaleId || sale) throw new AdminChangeConflictError("This inquiry is linked to a sale and cannot be deleted.");
          }
          if (change.collection === "sales") {
            const sale = await db.collection<StoredSaleRecord>("sales").findOne({ _id: change.id }, { session });
            if (sale?.leadId) throw new AdminChangeConflictError("This sale is linked to an inquiry and cannot be deleted.");
          }
          if (change.collection === "branches") {
            const branch = await db.collection<StoredBranchRecord>("branches").findOne({ _id: change.id }, { session });
            if (branch) {
              const inventoryReference = await db.collection<StoredBranchReference>("inventory").findOne({ branch: branch.name }, { session, projection: { _id: 1 } });
              const leadReference = await db.collection<StoredBranchReference>("leads").findOne({ branch: branch.name }, { session, projection: { _id: 1 } });
              const saleReference = await db.collection<StoredBranchReference>("sales").findOne({ branch: branch.name }, { session, projection: { _id: 1 } });
              const serviceReference = await db.collection<StoredServiceRecord>("services")
                .findOne({ $or: [{ branch: branch.name }, { branchId: change.id }] }, { session, projection: { _id: 1 } });
              const reservationReference = await db.collection<StoredReservationReference>("reservations")
                .findOne({ $or: [{ branch: branch.name }, { branchId: change.id }] }, { session, projection: { _id: 1 } });
              const slotReference = await db.collection<StoredServiceSlotLock>("service_slot_locks").findOne({ branchId: change.id }, { session, projection: { _id: 1 } });
              if (inventoryReference || leadReference || saleReference || serviceReference || reservationReference || slotReference) {
                throw new AdminChangeConflictError("This branch has linked records or bookings. Deactivate it instead of deleting it.");
              }
            }
          }
          if (change.collection === "inventory") {
            const reservation = await db.collection<StoredReservationReference>("reservations")
              .findOne({ inventoryId: change.id }, { session, projection: { _id: 1 } });
            if (reservation) throw new AdminChangeConflictError("This motorcycle has reservation history and cannot be deleted.");
          }
          if (change.collection === "services") {
            const service = await db.collection<StoredServiceRecord>("services").findOne({ _id: change.id }, { session });
            if (service?.bookingSlotId) {
              await db.collection<StoredServiceSlotLock>("service_slot_locks").deleteOne(
                { _id: service.bookingSlotId, serviceId: change.id },
                { session },
              );
            }
          }
          await collection.deleteOne({ _id: change.id }, { session });
          continue;
        }
        let record = change.record ?? {};
        if (change.collection === "leads") {
          const currentLead = await db.collection<StoredLeadRecord>("leads").findOne({ _id: change.id }, { session });
          if (currentLead?.convertedSaleId && record.convertedSaleId !== currentLead.convertedSaleId) {
            throw new AdminChangeConflictError("The sale link for this inquiry cannot be removed.");
          }
        }
        if (change.collection === "sales") {
          const currentSale = await db.collection<StoredSaleRecord>("sales").findOne({ _id: change.id }, { session });
          if (currentSale?.leadId && record.leadId !== currentSale.leadId) {
            throw new AdminChangeConflictError("The inquiry link for this sale cannot be removed.");
          }
        }
        if (change.collection === "services") {
          const currentService = await db.collection<StoredServiceRecord>("services").findOne({ _id: change.id }, { session });
          if (currentService?.bookingSlotId) {
            const isTerminal = record.status === "Completed" || record.status === "Cancelled";
            const wasTerminal = currentService.status === "Completed" || currentService.status === "Cancelled";
            if (wasTerminal && !isTerminal) {
              throw new AdminChangeConflictError("A completed or cancelled appointment cannot be reactivated. Create a new service request instead.");
            }
            const branchUpdate = prepared.find((item) => item.collection === "branches" && item.id === currentService.branchId && item.action === "replace");
            const branchName = branchUpdate?.record?.name;
            if (record.branch !== currentService.branch && (typeof branchName !== "string" || record.branch !== branchName)) {
              throw new AdminChangeConflictError("The branch for an existing appointment cannot be changed here. Cancel it and create a new request.");
            }
            record = {
              ...record,
              branch: typeof branchName === "string" ? branchName : currentService.branch,
              branchId: currentService.branchId,
              bookingSlotId: currentService.bookingSlotId,
            };
            if (isTerminal) {
              await db.collection<StoredServiceSlotLock>("service_slot_locks").deleteOne(
                { _id: currentService.bookingSlotId, serviceId: change.id },
                { session },
              );
            }
          }
        }
        const document = { ...record, _id: change.id };
        if (change.action === "insert") await collection.insertOne(document, { session });
        else {
          const result = await collection.replaceOne({ _id: change.id }, document, { session });
          if (result.matchedCount !== 1) throw new Error("Record no longer exists.");
        }
      }
    });
    return NextResponse.json({ saved: prepared.length });
  } catch (error) {
    if (error instanceof AdminChangeConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: "MongoDB could not save these changes. Refresh the admin data and try again." }, { status: 503 });
  } finally {
    await session?.endSession();
  }
}
