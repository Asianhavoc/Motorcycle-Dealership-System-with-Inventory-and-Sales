"use client";

import { FormEvent, useState } from "react";
import { CalendarDays, Check, Send } from "lucide-react";
import { demoBranches } from "@/lib/motorcycles";
import { usePublicInventory } from "@/lib/use-public-inventory";
import { createRecordId, ServiceRecord } from "@/lib/admin-data";
import { updateAdminData } from "@/lib/admin-store";

function localDateValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export default function ServiceRequest() {
  const { inventory, error: inventoryError } = usePublicInventory();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [savedToDatabase, setSavedToDatabase] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSavedToDatabase(false);
    const formData = new FormData(event.currentTarget);
    const customerName = String(formData.get("customerName") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    if (!customerName || (!phone && !email)) {
      setError("Enter your name and at least one contact method.");
      return;
    }

    const branchValue = String(formData.get("branch") ?? "").trim();
    const branch = demoBranches.find((item) => item.id === branchValue || item.name === branchValue)?.name ?? branchValue;
    const motorcycleValue = String(formData.get("motorcycle") ?? "").trim();
    const motorcycle = inventory.find((item) => item.slug === motorcycleValue || `${item.brand} ${item.name}` === motorcycleValue);
    const serviceLabels: Record<string, string> = {
      routine: "Routine maintenance",
      inspection: "Inspection / concern",
      warranty: "Warranty question",
      repair: "Repair request",
      other: "Other",
    };
    const serviceDetails = {
      customer: customerName,
      contact: phone || email,
      email: email || undefined,
      motorcycle: motorcycle ? `${motorcycle.brand} ${motorcycle.name}` : motorcycleValue,
      branch,
      service: serviceLabels[String(formData.get("serviceType"))] ?? "Routine maintenance",
      preferredDate: String(formData.get("preferredDate") ?? ""),
      odometerKm: formData.get("odometerKm") ? Number(formData.get("odometerKm")) : null,
    };

    let persistedToDatabase = false;
    try {
      const response = await fetch("/api/public/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "service", record: serviceDetails }),
      });
      if (response.status === 201) persistedToDatabase = true;
      else {
        const result = await response.json() as { code?: string; error?: string };
        if (result.code !== "DATABASE_NOT_CONFIGURED") {
          setError(result.error ?? "Could not deliver this service request. Try again later.");
          return;
        }
      }
    } catch {
      setError("Could not reach the service request endpoint. Try again later.");
      return;
    }

    if (!persistedToDatabase) {
      const serviceRecord: ServiceRecord = {
        ...serviceDetails,
        id: createRecordId("SRV"),
        status: "Requested",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      try {
        updateAdminData((current) => ({ ...current, services: [serviceRecord, ...current.services] }));
      } catch {
        setError("Could not save this demo request in browser storage. Please check available storage and try again.");
        return;
      }
    }
    setSavedToDatabase(persistedToDatabase);

    const destination = process.env.NEXT_PUBLIC_DEALERSHIP_EMAIL;
    if (destination) {
      const details = Array.from(formData.entries()).map(([key, value]) => `${key}: ${String(value)}`).join("\n");
      window.location.href = `mailto:${destination}?subject=${encodeURIComponent("Service appointment request")}&body=${encodeURIComponent(details)}`;
    }
    setSubmitted(true);
  }

  if (submitted) {
    const emailConfigured = Boolean(process.env.NEXT_PUBLIC_DEALERSHIP_EMAIL);
    return (
      <section className="service-request-confirmation" aria-live="polite">
        <span className="confirmation-icon"><Check aria-hidden="true" size={21} /></span>
        <div><p className="eyebrow">REQUEST PREPARED</p><h3>{emailConfigured ? "Your email draft is ready." : savedToDatabase ? "Your request was saved." : "Your demo request is ready."}</h3><p>{savedToDatabase ? `The request was saved to MongoDB.${emailConfigured ? " An email draft is also ready; send it to contact the dealership." : ""} This does not confirm an appointment.` : emailConfigured ? "Your request was saved only in this browser. Send the opened email draft to contact the dealership. This does not confirm an appointment." : "The request was saved only in this browser demo. It is not shared with a branch, and this does not confirm an appointment."}</p></div>
        <button className="button button-outline" type="button" onClick={() => setSubmitted(false)}>Edit request</button>
      </section>
    );
  }

  return (
    <form className="service-request-form" onSubmit={handleSubmit}>
      <div className="service-form-heading"><span className="service-form-icon"><CalendarDays aria-hidden="true" size={19} /></span><div><p className="eyebrow eyebrow-muted">AFTER-SALES</p><h3>Request a service appointment</h3><p>Choose a preferred date. The branch must confirm your booking.</p></div></div>
      <div className="service-form-grid">
        <label className="form-field"><span>Motorcycle *</span><input name="motorcycle" list="service-motorcycles" maxLength={160} autoComplete="off" placeholder="Make and model" required /><datalist id="service-motorcycles">{inventory.map((motorcycle) => <option key={motorcycle.slug} value={`${motorcycle.brand} ${motorcycle.name}`} />)}</datalist></label>
        <label className="form-field"><span>Preferred branch *</span><input name="branch" list="service-branches" maxLength={160} placeholder="Enter a branch name" required /><datalist id="service-branches">{demoBranches.map((branch) => <option key={branch.id} value={branch.name} />)}</datalist></label>
        <label className="form-field"><span>Service needed *</span><select name="serviceType" required defaultValue="routine"><option value="routine">Routine maintenance</option><option value="inspection">Inspection / concern</option><option value="warranty">Warranty question</option><option value="repair">Repair request</option><option value="other">Other</option></select></label>
        <label className="form-field"><span>Preferred date *</span><input type="date" name="preferredDate" min={localDateValue()} required /></label>
        <label className="form-field"><span>Current odometer (optional)</span><input type="number" name="odometerKm" min="0" max="2000000" inputMode="numeric" placeholder="Kilometers" /></label>
        <label className="form-field"><span>Your name *</span><input type="text" name="customerName" autoComplete="name" maxLength={100} required /></label>
        <label className="form-field"><span>Mobile number</span><input type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={30} placeholder="09xx xxx xxxx" /></label>
        <label className="form-field"><span>Email address</span><input type="email" name="email" autoComplete="email" maxLength={254} /></label>
      </div>
      {inventoryError && <p className="form-error" role="alert">{inventoryError}</p>}
      <label className="consent-field"><input type="checkbox" required /><span>I agree to be contacted about this service request. Do not include identity documents or payment details.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="service-form-actions"><p className="form-privacy">With MongoDB configured, your request is stored for staff follow-up. Otherwise it is saved only in this browser. Availability, branch details, and appointment times are not live.</p><button className="button button-dark" type="submit">Prepare service request <Send aria-hidden="true" size={15} /></button></div>
    </form>
  );
}