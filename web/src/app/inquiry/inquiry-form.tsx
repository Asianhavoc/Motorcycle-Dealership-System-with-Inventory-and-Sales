"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Send } from "lucide-react";
import { findMotorcycle } from "@/lib/motorcycles";
import { usePublicInventory } from "@/lib/use-public-inventory";
import { createRecordId, LeadRecord } from "@/lib/admin-data";
import { updateAdminData } from "@/lib/admin-store";
import { usePublicBranches } from "@/lib/use-public-branches";
import type { EmailDeliveryResult } from "@/lib/email-notifications";

type InquiryFormProps = {
  defaults: { bike?: string; branch?: string; type?: string };
};

const requestTypes = [
  ["availability", "Check availability or ask a question"],
  ["test-ride", "Request a test ride"],
  ["visit", "Plan a showroom visit"],
  ["financing", "Ask about financing"],
  ["service", "Ask about service or maintenance"],
];

export default function InquiryForm({ defaults }: InquiryFormProps) {
  const requestedBike = defaults.bike ? findMotorcycle(defaults.bike) : undefined;
  const initialBikeValue = requestedBike ? `${requestedBike.brand} ${requestedBike.name}` : "";
  const { inventory, error: inventoryError } = usePublicInventory();
  const { branches, error: branchError } = usePublicBranches();
  const requestedBranch = branches.find((branch) => branch.id === defaults.branch || branch.name === defaults.branch);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [savedToDatabase, setSavedToDatabase] = useState(false);
  const [emailNotification, setEmailNotification] = useState<EmailDeliveryResult>("not_configured");
  const [branchSelection, setBranchSelection] = useState<string | null>(null);
  const selectedBranchId = branchSelection ?? requestedBranch?.id ?? "";
  const [editedMotorcycleValue, setEditedMotorcycleValue] = useState<string | null>(null);

  const requestedInventoryBike = defaults.bike
    ? inventory.find((item) => item.slug === defaults.bike || `${item.brand} ${item.name}` === defaults.bike)
    : undefined;
  const motorcycleValue = editedMotorcycleValue
    ?? (requestedInventoryBike ? `${requestedInventoryBike.brand} ${requestedInventoryBike.name}` : initialBikeValue);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSavedToDatabase(false);
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    if (!name || (!phone && !email)) {
      setError("Add your name and at least one way for the dealership to contact you.");
      return;
    }

    const requestLabels: Record<string, LeadRecord["request"]> = {
      availability: "Availability",
      "test-ride": "Test ride",
      visit: "Visit",
      financing: "Financing",
      service: "Service",
    };
    const branchValue = String(formData.get("branch") ?? "").trim();
    const branch = branches.find((item) => item.id === branchValue)?.name ?? "Not specified";
    const submittedMotorcycle = String(formData.get("motorcycle") ?? "").trim();
    const motorcycle = inventory.find((item) => item.slug === submittedMotorcycle || `${item.brand} ${item.name}` === submittedMotorcycle);
    const motorcycleName = motorcycle ? `${motorcycle.brand} ${motorcycle.name}` : submittedMotorcycle || "Not specified";
    const request = requestLabels[String(formData.get("requestType"))] ?? "Availability";
    const message = String(formData.get("message") ?? "").trim();
    let persistedToDatabase = false;
    let delivery: EmailDeliveryResult = "not_configured";
    try {
      const response = await fetch("/api/public/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lead",
          record: {
            customer: name,
            contact: phone || email,
            email: email || undefined,
            message: message || undefined,
            request,
            motorcycle: motorcycleName,
            branch,
          },
        }),
      });
      const result = await response.json() as { code?: string; error?: string; notification?: EmailDeliveryResult };
      if (response.status === 201) {
        persistedToDatabase = true;
        delivery = result.notification ?? "not_configured";
      } else if (result.code !== "DATABASE_NOT_CONFIGURED" || process.env.NODE_ENV === "production") {
        setError(result.error ?? "Could not deliver this inquiry. Try again later.");
        return;
      }
    } catch {
      setError("Could not reach the request service. Try again later.");
      return;
    }

    if (!persistedToDatabase && process.env.NODE_ENV === "production") {
      setError("Live inquiry storage is not configured. Please call the dealership instead.");
      return;
    }

    if (!persistedToDatabase) {
      const lead: LeadRecord = {
        id: createRecordId("LEAD"),
        customer: name,
        contact: phone || email,
        email: email || undefined,
        message: message || undefined,
        request,
        motorcycle: motorcycleName,
        branch,
        status: "New",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      try {
        updateAdminData((current) => ({ ...current, leads: [lead, ...current.leads] }));
      } catch {
        setError("Could not save this demo request in browser storage. Please check available storage and try again.");
        return;
      }
    }
    setSavedToDatabase(persistedToDatabase);
    setEmailNotification(delivery);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <section className="inquiry-confirmation" aria-live="polite">
        <span className="confirmation-icon"><Check aria-hidden="true" size={22} /></span>
        <p className="eyebrow">REQUEST CHECKED</p>
        <h2>{savedToDatabase ? "Your request was saved." : "Your demo request is ready."}</h2>
        <p>{savedToDatabase
          ? `The request was saved to MongoDB. ${emailNotification === "sent" ? "The dealership was notified by email." : emailNotification === "failed" ? "The email notification failed; please call the dealership to follow up." : "Staff email notifications are not configured; please call the dealership to follow up."}`
          : "The request was saved only in this development browser demo. It is not shared with dealership staff."}</p>
        <div className="confirmation-actions">
          <button type="button" className="button button-outline" onClick={() => setSubmitted(false)}>Edit request</button>
          <Link className="button button-dark" href="/">Back to motorcycles <ArrowRight aria-hidden="true" size={16} /></Link>
        </div>
      </section>
    );
  }

  return (
    <form className="inquiry-form" onSubmit={handleSubmit}>
      <div className="form-topline"><span>YOUR REQUEST</span><span>Fields marked * are required</span></div>
      <label className="form-field">
        <span>What can we help with? *</span>
        <select name="requestType" defaultValue={requestTypes.some(([value]) => value === defaults.type) ? defaults.type : "availability"}>
          {requestTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <label className="form-field">
        <span>Motorcycle</span>
        <input name="motorcycle" list="inquiry-motorcycles" maxLength={160} value={motorcycleValue} onChange={(event) => setEditedMotorcycleValue(event.target.value)} placeholder="Enter a make and model or leave blank" />
        <datalist id="inquiry-motorcycles">{inventory.map((motorcycle) => <option key={motorcycle.slug} value={`${motorcycle.brand} ${motorcycle.name}`} />)}</datalist>
        {inventoryError && <span className="form-error" role="alert">{inventoryError}</span>}
      </label>
      <label className="form-field">
        <span>Preferred branch (optional)</span>
        <select name="branch" value={selectedBranchId} onChange={(event) => setBranchSelection(event.target.value)}>
          <option value="">No preference</option>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.city}</option>)}
        </select>
        {branchError && <span className="form-error" role="status">{branchError}</span>}
      </label>
      <div className="form-two-columns">
        <label className="form-field"><span>Your name *</span><input name="name" autoComplete="name" required maxLength={100} /></label>
        <label className="form-field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} placeholder="e.g. 09xx xxx xxxx" /></label>
      </div>
      <label className="form-field"><span>Email address</span><input name="email" type="email" autoComplete="email" maxLength={254} /></label>
      <label className="form-field"><span>Anything else we should know?</span><textarea name="message" rows={4} maxLength={1000} placeholder="Preferred date, questions, or riding plans" /></label>
      <label className="consent-field"><input type="checkbox" required /> <span>I agree to be contacted about this request. Do not include sensitive financial or identity documents in this form.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="form-privacy">Requests are stored in MongoDB for staff follow-up when the live database is available. Development-only browser demo requests are not sent to dealership staff.</p>
      <button className="button button-dark" type="submit">Prepare my request <Send aria-hidden="true" size={15} /></button>
    </form>
  );
}