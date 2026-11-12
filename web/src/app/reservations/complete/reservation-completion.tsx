"use client";

import { useEffect, useState } from "react";

type CheckoutStatus = "Processing" | "Pending payment" | "Pending staff" | "Confirmed" | "Refund pending" | "Refunded" | "Expired";

const statusMessages: Record<CheckoutStatus, string> = {
  Processing: "Payment verification is still in progress. This page will check again shortly.",
  "Pending payment": "The deposit is not yet confirmed. Keep this page open while Stripe completes the checkout.",
  "Pending staff": "Your deposit was received. The reservation is awaiting confirmation from dealership staff.",
  Confirmed: "Your reservation has been confirmed by dealership staff.",
  "Refund pending": "The reservation was cancelled and the deposit refund is being processed.",
  Refunded: "Your deposit refund has been processed.",
  Expired: "The checkout hold expired. No reservation is active; contact the dealership if you already completed payment.",
};

export default function ReservationCompletion({ sessionId }: { sessionId: string }) {
  const [message, setMessage] = useState("Payment verification is still in progress.");
  const validSessionId = /^cs_(?:test_|live_)?[A-Za-z0-9]+$/.test(sessionId);

  useEffect(() => {
    if (!validSessionId) return;

    let active = true;
    let attempts = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    async function checkStatus() {
      try {
        const response = await fetch(`/api/public/reservations/status?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        const result = await response.json() as { status?: string; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Reservation status is unavailable.");
        const status = result.status as CheckoutStatus | undefined;
        if (status && status in statusMessages) {
          if (active) setMessage(statusMessages[status]);
          if (status !== "Processing" && status !== "Pending payment") return;
        }
      } catch {
        if (active) setMessage("Payment status is temporarily unavailable. Contact the dealership if you completed payment.");
      }

      attempts += 1;
      if (active && attempts < 8) timeout = setTimeout(() => void checkStatus(), 3000);
    }
    void checkStatus();
    return () => {
      active = false;
      if (timeout) clearTimeout(timeout);
    };
  }, [sessionId, validSessionId]);

  return <p className="reservation-complete-status" aria-live="polite">
    {validSessionId ? message : "The checkout session could not be verified. Contact the dealership if you completed payment."}
  </p>;
}
