import { NextRequest, NextResponse } from "next/server";
import type { ClientSession } from "mongodb";
import { createRecordId, type BranchRecord, type InventoryRecord } from "@/lib/admin-data";
import { publicReservationSchema } from "@/lib/admin-validation";
import { RESERVATION_DEPOSIT_AMOUNT_PHP, RESERVATION_HOLD_MINUTES } from "@/lib/reservation-constants";
import { releaseReservationHold } from "@/lib/reservations";
import { getMongoClient, getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getSiteOrigin, getStripeClient } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredInventory = InventoryRecord & { _id: string; slug?: string };
type StoredBranch = BranchRecord & { _id: string };
type StoredReservation = Record<string, unknown> & { _id: string; status: string };

class InventoryUnavailableError extends Error {}
class BranchUnavailableError extends Error {}

function isValidSlug(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(value);
}

export async function POST(request: NextRequest) {
  if (!isMongoConfigured()) {
    return NextResponse.json({ code: "DATABASE_NOT_CONFIGURED", error: "Online reservations are not available." }, { status: 503 });
  }

  let parsed;
  try {
    parsed = publicReservationSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ error: "Reservation details are invalid.", details: parsed.error.issues }, { status: 400 });

  let siteOrigin: string;
  let stripe: ReturnType<typeof getStripeClient>;
  try {
    siteOrigin = getSiteOrigin(request.nextUrl.origin);
    stripe = getStripeClient();
  } catch {
    return NextResponse.json({ error: "Online reservations are not configured. Please contact the dealership." }, { status: 503 });
  }

  try {
    const rateLimit = await consumeRateLimit(request, "public-reservation", 3, 15 * 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many reservation attempts. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const db = await getMongoDatabase();
    const [branch, inventory] = await Promise.all([
      db.collection<StoredBranch>("branches").findOne({ _id: parsed.data.branchId, isActive: true }),
      db.collection<StoredInventory>("inventory").findOne({ _id: parsed.data.inventoryId }),
    ]);
    if (!branch) return NextResponse.json({ error: "That branch is not accepting reservations." }, { status: 409 });
    if (!inventory || inventory.status !== "Available" || inventory.stock <= 0 || inventory.branch !== branch.name) {
      return NextResponse.json({ error: "That motorcycle is no longer available at the selected branch." }, { status: 409 });
    }

    const reservationId = createRecordId("RSV");
    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + RESERVATION_HOLD_MINUTES * 60_000);
    const reservation = {
      id: reservationId,
      inventoryId: inventory.id,
      branchId: branch.id,
      customer: parsed.data.customer,
      contact: parsed.data.contact,
      email: parsed.data.email,
      motorcycle: `${inventory.brand} ${inventory.name}`,
      branch: branch.name,
      depositAmountPhp: RESERVATION_DEPOSIT_AMOUNT_PHP,
      status: "Pending payment",
      holdExpiresAt: holdExpiresAt.toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const client = await getMongoClient();
    const transaction: ClientSession = client.startSession();
    let holdCreated = false;
    let checkoutSessionId: string | undefined;
    try {
      await transaction.withTransaction(async () => {
        const currentBranch = await db.collection<StoredBranch>("branches").findOne(
          { _id: branch.id, isActive: true },
          { session: transaction },
        );
        if (!currentBranch) throw new BranchUnavailableError();
        const currentInventory = await db.collection<StoredInventory>("inventory").findOne(
          { _id: inventory.id, branch: branch.name, status: "Available", stock: { $gt: 0 } },
          { session: transaction },
        );
        if (!currentInventory) throw new InventoryUnavailableError();

        const stockUpdate = await db.collection<StoredInventory>("inventory").updateOne(
          { _id: currentInventory._id, branch: branch.name, status: "Available", stock: currentInventory.stock },
          {
            $inc: { stock: -1 },
            $set: {
              status: currentInventory.stock === 1 ? "Reserved" : "Available",
              updatedAt: now.toISOString().slice(0, 10),
            },
          },
          { session: transaction },
        );
        if (stockUpdate.matchedCount !== 1) throw new InventoryUnavailableError();
        await db.collection<StoredReservation>("reservations").insertOne({ ...reservation, _id: reservationId }, { session: transaction });
        holdCreated = true;
      });
    } finally {
      await transaction.endSession();
    }

    try {
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ["card"],
        client_reference_id: reservationId,
        customer_email: reservation.email,
        metadata: { reservationId, inventoryId: inventory.id, branchId: branch.id },
        payment_intent_data: {
          metadata: { reservationId, inventoryId: inventory.id, branchId: branch.id },
        },
        expires_at: Math.floor(holdExpiresAt.getTime() / 1000),
        success_url: `${siteOrigin}/reservations/complete?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteOrigin}/motorcycles/${encodeURIComponent(isValidSlug(inventory.slug) ? inventory.slug : inventory.id)}?reservation=cancelled`,
        line_items: [{
          quantity: 1,
          price_data: {
            currency: "php",
            unit_amount: RESERVATION_DEPOSIT_AMOUNT_PHP * 100,
            product_data: {
              name: `Refundable deposit: ${inventory.brand} ${inventory.name}`,
              description: `₱${RESERVATION_DEPOSIT_AMOUNT_PHP.toLocaleString("en-PH")} reservation deposit for pickup at ${branch.name}.`,
            },
          },
        }],
      }, { idempotencyKey: `reservation-checkout-${reservationId}` });
      checkoutSessionId = session.id;
      if (!session.url) throw new Error("Stripe did not return a checkout URL.");

      const savedSession = await db.collection<StoredReservation>("reservations").updateOne(
        { _id: reservationId, status: "Pending payment" },
        { $set: { stripeCheckoutSessionId: session.id, updatedAt: new Date().toISOString() } },
      );
      if (savedSession.matchedCount !== 1) throw new Error("Reservation state changed before checkout could be saved.");
      return NextResponse.json({ checkoutUrl: session.url }, { status: 201, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (checkoutSessionId) {
        try {
          await stripe.checkout.sessions.expire(checkoutSessionId);
        } catch (expireError) {
          console.error("Could not expire an unreturned Stripe checkout session.", { reservationId, expireError });
        }
      }

      if (holdCreated) {
        try {
          await releaseReservationHold(db, reservationId, ["Pending payment"], "Expired");
        } catch (releaseError) {
          console.error("Could not release a failed reservation checkout hold.", { reservationId, releaseError });
        }
      }
      throw error;
    }
  } catch (error) {
    if (error instanceof InventoryUnavailableError) {
      return NextResponse.json({ error: "That motorcycle has just been reserved. Choose another available listing." }, { status: 409 });
    }
    if (error instanceof BranchUnavailableError) {
      return NextResponse.json({ error: "That branch is no longer accepting reservations." }, { status: 409 });
    }
    console.error("Could not create a motorcycle reservation.", error);
    return NextResponse.json({ error: "Checkout could not be started. Please try again or contact the dealership." }, { status: 503 });
  }
}
