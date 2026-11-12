import type { ClientSession, Db } from "mongodb";
import { getMongoClient } from "@/lib/mongodb";

export type ReservationStatus =
  | "Pending payment"
  | "Pending staff"
  | "Confirmed"
  | "Refund pending"
  | "Refunded"
  | "Expired";

type StoredReservation = {
  _id: string;
  inventoryId: string;
  status: ReservationStatus;
  holdReleasedAt?: string;
};

type StoredInventory = {
  _id: string;
  stock?: number;
  status?: string;
  updatedAt?: string;
};

export async function markReservationRefundPending(
  db: Db,
  reservationId: string,
  allowedStatuses: ReservationStatus[],
  paymentIntentId: string,
) {
  const now = new Date().toISOString();
  const result = await db.collection<StoredReservation & { paymentIntentId?: string; cancellationRequestedAt?: string }>("reservations").updateOne(
    { _id: reservationId, status: { $in: allowedStatuses } },
    {
      $set: {
        status: "Refund pending",
        paymentIntentId,
        cancellationRequestedAt: now,
        updatedAt: now,
      },
    },
  );
  return result.matchedCount === 1;
}

export async function releaseReservationHold(
  db: Db,
  reservationId: string,
  allowedStatuses: ReservationStatus[],
  nextStatus: ReservationStatus,
  additionalFields: Record<string, unknown> = {},
) {
  const client = await getMongoClient();
  const session: ClientSession = client.startSession();
  let released = false;

  try {
    await session.withTransaction(async () => {
      released = false;
      const reservations = db.collection<StoredReservation>("reservations");
      const reservation = await reservations.findOne(
        { _id: reservationId, status: { $in: allowedStatuses } },
        { session },
      );
      if (!reservation) return;

      const now = new Date().toISOString();
      const holdWasAlreadyReleased = Boolean(reservation.holdReleasedAt);
      const update = await reservations.updateOne(
        { _id: reservationId, status: reservation.status },
        {
          $set: {
            status: nextStatus,
            updatedAt: now,
            ...additionalFields,
            ...(!holdWasAlreadyReleased ? { holdReleasedAt: now } : {}),
          },
        },
        { session },
      );
      if (update.matchedCount !== 1) return;

      if (holdWasAlreadyReleased) {
        released = true;
        return;
      }

      const stockUpdate = await db.collection<StoredInventory>("inventory").updateOne(
        { _id: reservation.inventoryId },
        [{
          $set: {
            stock: { $add: [{ $ifNull: ["$stock", 0] }, 1] },
            status: { $cond: [{ $eq: ["$status", "Reserved"] }, "Available", "$status"] },
            updatedAt: now.slice(0, 10),
          },
        }],
        { session },
      );
      if (stockUpdate.matchedCount !== 1) {
        throw new Error(`Inventory record for reservation ${reservationId} no longer exists.`);
      }
      released = true;
    });
    return released;
  } finally {
    await session.endSession();
  }
}
