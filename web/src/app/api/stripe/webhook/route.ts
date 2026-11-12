import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getMongoDatabase } from "@/lib/mongodb";
import { releaseReservationHold } from "@/lib/reservations";
import { getStripeClient, getStripeWebhookSecret } from "@/lib/stripe";
import { sendDealershipEmail, sendStaffNotification } from "@/lib/email-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredReservation = {
  _id: string;
  id: string;
  inventoryId: string;
  customer: string;
  contact: string;
  email: string;
  motorcycle: string;
  branch: string;
  status: string;
  stripeCheckoutSessionId?: string;
  paymentIntentId?: string;
  cancellationRequestedAt?: string;
};

export async function POST(request: NextRequest) {
  let stripe: ReturnType<typeof getStripeClient>;
  let webhookSecret: string;
  try {
    stripe = getStripeClient();
    webhookSecret = getStripeWebhookSecret();
  } catch {
    return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch (error) {
    console.error("Stripe webhook signature verification failed.", error);
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  try {
    const db = await getMongoDatabase();
    if (event.type === "checkout.session.completed") {
      await handleCheckoutCompleted(db, stripe, event.data.object as Stripe.Checkout.Session);
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      const reservationId = session.metadata?.reservationId;
      if (reservationId) {
        await releaseReservationHold(db, reservationId, ["Pending payment"], "Expired");
      }
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      if (paymentIntentId) {
        const reservations = db.collection<StoredReservation>("reservations");
        const reservation = await reservations.findOne(
          { paymentIntentId, status: "Refund pending" },
          { projection: { _id: 1, cancellationRequestedAt: 1 } },
        );
        if (reservation && !reservation.cancellationRequestedAt) {
          await reservations.updateOne(
            { _id: reservation._id, status: "Refund pending", cancellationRequestedAt: { $exists: false } },
            { $set: { status: "Refunded", refundedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } },
          );
        } else if (reservation) {
          await releaseReservationHold(db, reservation._id, ["Refund pending"], "Refunded", {
            refundedAt: new Date().toISOString(),
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed; Stripe may retry this event.", { eventId: event.id, eventType: event.type, error });
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}

async function handleCheckoutCompleted(
  db: Awaited<ReturnType<typeof getMongoDatabase>>,
  stripe: ReturnType<typeof getStripeClient>,
  checkout: Stripe.Checkout.Session,
) {
  if (checkout.payment_status !== "paid") return;
  const reservationId = checkout.metadata?.reservationId;
  if (!reservationId) {
    console.error("Paid Stripe checkout did not include a reservation ID.", { checkoutSessionId: checkout.id });
    return;
  }

  const paymentIntentId = typeof checkout.payment_intent === "string"
    ? checkout.payment_intent
    : checkout.payment_intent?.id;
  const now = new Date().toISOString();
  const result = await db.collection<StoredReservation>("reservations").updateOne(
    { _id: reservationId, stripeCheckoutSessionId: checkout.id, status: "Pending payment" },
    {
      $set: {
        status: "Pending staff",
        ...(paymentIntentId ? { paymentIntentId } : {}),
        paidAt: now,
        updatedAt: now,
      },
    },
  );

  if (result.matchedCount === 1) {
    const reservation = await db.collection<StoredReservation>("reservations").findOne({ _id: reservationId });
    if (reservation) {
      const text = [
        `Reservation ID: ${reservation.id}`,
        `Customer: ${reservation.customer}`,
        `Contact: ${reservation.contact}`,
        `Email: ${reservation.email}`,
        `Motorcycle: ${reservation.motorcycle}`,
        `Pickup branch: ${reservation.branch}`,
        "Status: deposit paid; awaiting staff confirmation",
      ].join("\n");
      const notifications = await Promise.all([
        sendStaffNotification({ subject: "Paid motorcycle reservation needs review", text }),
        sendDealershipEmail({ to: reservation.email, subject: "We received your motorcycle deposit", text: `${text}\n\nYour reservation is not confirmed until dealership staff contact you.` }),
      ]);
      if (notifications.includes("failed")) console.error("Reservation was saved but an email notification failed.", { reservationId });
    }
    return;
  }

  const reservation = await db.collection<StoredReservation>("reservations").findOne({ _id: reservationId });
  if (reservation?.stripeCheckoutSessionId !== checkout.id) {
    console.error("Paid Stripe checkout could not be matched to its reservation.", { reservationId, checkoutSessionId: checkout.id });
    return;
  }

  if (reservation.status === "Expired") {
    if (!paymentIntentId) throw new Error("Late paid checkout has no payment intent to refund.");
    const refund = await stripe.refunds.create(
      { payment_intent: paymentIntentId, metadata: { reservationId, reason: "late_payment_after_hold_expired" } },
      { idempotencyKey: `late-reservation-refund-${reservationId}` },
    );
    const status = refund.status === "succeeded" ? "Refunded" : "Refund pending";
    await db.collection<StoredReservation>("reservations").updateOne(
      { _id: reservationId, status: "Expired" },
      { $set: { status, paymentIntentId, stripeRefundId: refund.id, updatedAt: new Date().toISOString() } },
    );
    console.error("A paid checkout arrived after its inventory hold expired; a refund was initiated.", { reservationId, stripeRefundId: refund.id });
  }
}
