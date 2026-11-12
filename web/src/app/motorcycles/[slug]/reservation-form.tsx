"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, CreditCard } from "lucide-react";
import { RESERVATION_DEPOSIT_AMOUNT_PHP } from "@/lib/reservation-constants";
import { usePublicBranches } from "@/lib/use-public-branches";

type ReservationFormProps = {
  inventoryId: string;
  motorcycleName: string;
  inventoryBranch: string;
};

export default function ReservationForm({ inventoryId, motorcycleName, inventoryBranch }: ReservationFormProps) {
  const { branches, error: branchError } = usePublicBranches();
  const branch = branches.find((item) => item.name === inventoryBranch);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!branch) {
      setError("This unit’s branch is not accepting online reservations. Please contact the dealership.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    setSubmitting(true);
    try {
      const response = await fetch("/api/public/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId,
          branchId: branch.id,
          customer: String(formData.get("customer") ?? "").trim(),
          contact: phone || email,
          email,
        }),
      });
      const result = await response.json() as { checkoutUrl?: string; error?: string };
      if (!response.ok || !result.checkoutUrl) {
        setError(result.error ?? "Checkout could not be started. Please try again.");
        return;
      }
      const checkoutUrl = new URL(result.checkoutUrl);
      if (checkoutUrl.protocol !== "https:") throw new Error("Checkout returned an invalid secure URL.");
      window.location.assign(checkoutUrl.toString());
    } catch {
      setError("Checkout could not be started or verified. Please contact the dealership before retrying.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!branch) {
    return <div className="reservation-form reservation-unavailable">
      <p className="eyebrow eyebrow-muted">ONLINE RESERVATION</p>
      <p>{branchError || `Online reservations are not active for ${inventoryBranch} yet. Contact the dealership to confirm availability.`}</p>
    </div>;
  }

  return <form className="reservation-form" onSubmit={handleSubmit}>
    <div><p className="eyebrow eyebrow-muted">SECURE A UNIT</p><h2>Reserve {motorcycleName}</h2></div>
    <p>A <strong>₱{RESERVATION_DEPOSIT_AMOUNT_PHP.toLocaleString("en-PH")}</strong> deposit temporarily holds this unit at {branch.name}. The remaining purchase price is arranged with dealership staff.</p>
    <label className="form-field"><span>Your name *</span><input name="customer" autoComplete="name" maxLength={160} required /></label>
    <label className="form-field"><span>Mobile number (optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={30} /></label>
    <label className="form-field"><span>Email for payment and reservation updates *</span><input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
    <label className="consent-field"><input type="checkbox" required /><span>I understand the deposit is refundable until staff confirms the reservation. Checkout holds the unit for 30 minutes; this is not payment of the motorcycle’s full price.</span></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button button-dark" type="submit" disabled={submitting}><CreditCard aria-hidden="true" size={16} /> {submitting ? "Opening secure checkout..." : `Pay ₱${RESERVATION_DEPOSIT_AMOUNT_PHP.toLocaleString("en-PH")} deposit`} <ArrowRight aria-hidden="true" size={15} /></button>
    <small>Pickup branch: {branch.city} · {branch.address}</small>
  </form>;
}
