import { NextRequest, NextResponse } from "next/server";
import { isValidAdminSession } from "@/lib/admin-auth";
import { sendDealershipEmail } from "@/lib/email-notifications";
import { getMongoDatabase } from "@/lib/mongodb";
import { markReservationRefundPending, releaseReservationHold, type ReservationStatus } from "@/lib/reservations";
import { getStripeClient } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredReservation = {
  _id: string;
  id: string;
  email: string;
  status: ReservationStatus;
  stripeCheckoutSessionId?: string;
  stripeRefundId?: string;
  paymentIntentId?: string;
  holdReleasedAt?: string;
  cancellationRequestedAt?: string;
};

export async function POST(request: NextRequest) {
  if (!isValidAdminSession(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("id" in body) || !("action" in body)) {
    return NextResponse.json({ error: "Reservation ID and action are required." }, { status: 400 });
  }

  const { id, action } = body as { id: unknown; action: unknown };
  if (typeof id !== "string" || !id.trim() || id.length > 120 || (action !== "confirm" && action !== "cancel")) {
    return NextResponse.json({ error: "Reservation action is invalid." }, { status: 400 });
  }

  try {
    const db = await getMongoDatabase();
    const reservations = db.collection<StoredReservation>("reservations");
    const reservation = await reservations.findOne({ _id: id });
    if (!reservation) return NextResponse.json({ error: "Reservation not found." }, { status: 404 });

    if (action === "confirm") {
      if (reservation.status === "Confirmed") return NextResponse.json({ status: "Confirmed" });
      if (reservation.status !== "Pending staff") {
        return NextResponse.json({ error: "Only paid reservations awaiting staff review can be confirmed." }, { status: 409 });
      }
      const now = new Date().toISOString();
      const result = await reservations.updateOne(
        { _id: id, status: "Pending staff" },
        { $set: { status: "Confirmed", confirmedAt: now, updatedAt: now } },
      );
      if (result.matchedCount !== 1) return NextResponse.json({ error: "Reservation status changed. Refresh and retry." }, { status: 409 });

      const notification = await sendDealershipEmail({
        to: reservation.email,
        subject: "Your motorcycle reservation is confirmed",
        text: `Reservation ${reservation.id} is confirmed by dealership staff. Please contact the dealership to arrange the remaining purchase steps.`,
      });
      if (notification === "failed") console.error("Reservation was confirmed, but the customer email failed.", { reservationId: id });
      return NextResponse.json({ status: "Confirmed", notification });
    }

    if (reservation.status !== "Pending payment" && reservation.status !== "Pending staff" && reservation.status !== "Refund pending") {
      return NextResponse.json({ error: "Only unpaid, staff-pending, or refund-pending reservations can be cancelled." }, { status: 409 });
    }

    let stripe: ReturnType<typeof getStripeClient>;
    try {
      stripe = getStripeClient();
    } catch {
      return NextResponse.json({ error: "Stripe is not configured, so the reservation cannot be safely cancelled." }, { status: 503 });
    }

    let paymentIntentId = reservation.paymentIntentId;
    if (reservation.status === "Pending payment") {
      if (!reservation.stripeCheckoutSessionId) {
        return NextResponse.json({ error: "Checkout is still being prepared. Refresh and retry shortly." }, { status: 409 });
      }
      let checkout = await stripe.checkout.sessions.retrieve(reservation.stripeCheckoutSessionId);
      if (checkout.status === "open") {
        try {
          checkout = await stripe.checkout.sessions.expire(reservation.stripeCheckoutSessionId);
        } catch {
          checkout = await stripe.checkout.sessions.retrieve(reservation.stripeCheckoutSessionId);
        }
        if (checkout.status === "open") {
          return NextResponse.json({ error: "Stripe checkout is still open. The inventory hold has not been released; retry shortly." }, { status: 503 });
        }
      }

      if (checkout.payment_status !== "paid") {
        await releaseReservationHold(db, id, ["Pending payment"], "Expired");
        const latest = await reservations.findOne({ _id: id });
        if (latest?.status === "Expired") {
          const notification = latest.email
            ? await sendDealershipEmail({
                to: latest.email,
                subject: "Your motorcycle checkout hold expired",
                text: `The checkout hold for reservation ${latest.id} has been released. No deposit was recorded.`,
              })
            : "not_configured";
          return NextResponse.json({ status: "Expired", notification });
        }
        if (latest?.status === "Refunded") return NextResponse.json({ status: "Refunded" });
        if (latest?.status !== "Pending staff" && latest?.status !== "Refund pending") {
          return NextResponse.json({ error: "Reservation status changed. Refresh and retry." }, { status: 409 });
        }
        paymentIntentId = latest.paymentIntentId ?? paymentIntentId;
      } else {
        paymentIntentId = getPaymentIntentId(checkout);
      }
    }

    const current = await reservations.findOne({ _id: id });
    if (!current) return NextResponse.json({ error: "Reservation disappeared while it was being updated." }, { status: 503 });
    if (current.status === "Confirmed") {
      return NextResponse.json({ error: "This reservation was confirmed before cancellation began. No refund was requested." }, { status: 409 });
    }
    if (current.status === "Refunded") return NextResponse.json({ status: "Refunded" });
    if (current.status === "Expired") {
      return NextResponse.json({ error: "This checkout expired and is being reconciled by Stripe. Refresh before taking further action." }, { status: 409 });
    }
    if (current.status !== "Pending payment" && current.status !== "Pending staff" && current.status !== "Refund pending") {
      return NextResponse.json({ error: "Reservation status changed. Refresh before retrying." }, { status: 409 });
    }
    paymentIntentId = current.paymentIntentId ?? paymentIntentId;

    if (!paymentIntentId && current.stripeCheckoutSessionId) {
      const checkout = await stripe.checkout.sessions.retrieve(current.stripeCheckoutSessionId);
      paymentIntentId = getPaymentIntentId(checkout);
    }
    if (!paymentIntentId) {
      return NextResponse.json({ error: "The paid reservation has no payment intent. Contact support before changing it." }, { status: 503 });
    }

    if (current.status === "Pending staff" || current.status === "Pending payment") {
      const preparedForRefund = await markReservationRefundPending(
        db,
        id,
        ["Pending payment", "Pending staff"],
        paymentIntentId,
      );
      const latest = await reservations.findOne({ _id: id });
      if (!latest) return NextResponse.json({ error: "Reservation disappeared while the refund was being prepared." }, { status: 503 });
      if (!preparedForRefund && latest?.status !== "Refund pending" && latest?.status !== "Refunded") {
        return NextResponse.json({ error: "Reservation status changed. Refresh and retry." }, { status: 409 });
      }
      if (latest?.status === "Refunded") return NextResponse.json({ status: "Refunded" });
    }

    let refund: Awaited<ReturnType<typeof stripe.refunds.create>>;
    if (current.status === "Refund pending" && current.stripeRefundId) {
      refund = await stripe.refunds.retrieve(current.stripeRefundId);
    } else if (current.status === "Refund pending" && !current.cancellationRequestedAt) {
      return NextResponse.json({ error: "The pending refund has no Stripe reference. Review it in Stripe before taking further action." }, { status: 503 });
    } else {
      refund = await stripe.refunds.create(
        { payment_intent: paymentIntentId, metadata: { reservationId: id, reason: "staff_cancelled_reservation" } },
        { idempotencyKey: `reservation-refund-${id}` },
      );
    }
    if (refund.status === "failed" || refund.status === "canceled") {
      const inventoryWasReleased = Boolean(current.holdReleasedAt)
        || (current.status === "Refund pending" && !current.cancellationRequestedAt);
      const inventoryMessage = inventoryWasReleased
        ? " The unit may already have been released; review the reservation and refund in Stripe."
        : " The unit remains reserved until the refund is resolved.";
      return NextResponse.json({ error: `Stripe could not issue the deposit refund.${inventoryMessage}` }, { status: 503 });
    }

    const refundStatus: ReservationStatus = refund.status === "succeeded" ? "Refunded" : "Refund pending";
    if (current.status === "Refund pending" && !current.cancellationRequestedAt) {
      await reservations.updateOne(
        { _id: id, status: "Refund pending", cancellationRequestedAt: { $exists: false } },
        {
          $set: {
            status: refundStatus,
            paymentIntentId,
            stripeRefundId: refund.id,
            updatedAt: new Date().toISOString(),
            ...(refundStatus === "Refunded" ? { refundedAt: new Date().toISOString() } : {}),
          },
        },
      );
    } else {
      await releaseReservationHold(db, id, ["Refund pending"], refundStatus, {
        paymentIntentId,
        stripeRefundId: refund.id,
        ...(refundStatus === "Refunded" ? { refundedAt: new Date().toISOString() } : {}),
      });
    }
    const latest = await reservations.findOne({ _id: id });
    if (!latest) return NextResponse.json({ error: "Reservation disappeared while it was being updated." }, { status: 503 });
    if (latest.status !== "Refund pending" && latest.status !== "Refunded") {
      return NextResponse.json({ error: "Reservation status changed. Refresh before retrying." }, { status: 409 });
    }

    const notification = latest.email
      ? await sendDealershipEmail({
          to: latest.email,
          subject: "Your motorcycle reservation was cancelled",
          text: `Reservation ${latest.id} was cancelled. The deposit refund status is ${latest.status.toLowerCase()}.`,
        })
      : "not_configured";
    if (notification === "failed") console.error("Reservation cancellation was saved, but the customer email failed.", { reservationId: id });
    return NextResponse.json({ status: latest.status, notification });
  } catch (error) {
    console.error("Admin reservation action failed.", error);
    return NextResponse.json({ error: "Could not safely update the reservation. Refresh and retry." }, { status: 503 });
  }
}

function getPaymentIntentId(session: { payment_intent: string | { id: string } | null }) {
  return typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
}
