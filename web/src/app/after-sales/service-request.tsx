"use client";

import { FormEvent, useState } from "react";
import { CalendarDays, Check, Send } from "lucide-react";
import { demoBranches, motorcycles } from "@/lib/motorcycles";
import { createRecordId, ServiceRecord } from "@/lib/admin-data";
import { updateAdminData } from "@/lib/admin-store";

function localDateValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export default function ServiceRequest() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    const customerName = String(formData.get("customerName") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    if (!customerName || (!phone && !email)) {
      setError("Enter your name and at least one contact method.");
      return;
    }

    const branchValue = String(formData.get("branch") ?? "");
    const branch = demoBranches.find((item) => item.id === branchValue || item.name === branchValue)?.name ?? demoBranches[0].name;
    const motorcycleValue = String(formData.get("motorcycle") ?? "");
    const motorcycle = motorcycles.find((item) => item.slug === motorcycleValue);
    const serviceDetails = {
      customer: customerName,
      contact: phone || email,
      motorcycle: motorcycle ? `${motorcycle.brand} ${motorcycle.name}` : motorcycleValue,
      branch,
      service: String(formData.get("serviceType") ?? "Routine maintenance"),
      preferredDate: String(formData.get("preferredDate") ?? ""),
      odometerKm: formData.get("odometerKm") ? Number(formData.get("odometerKm")) : null,
    };

    let savedToDatabase = false;
    try {
      const response = await fetch("/api/public/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "service", record: serviceDetails }),
      });
      if (response.status === 201) savedToDatabase = true;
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

    if (!savedToDatabase) {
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
        <div><p className="eyebrow">REQUEST PREPARED</p><h3>{emailConfigured ? "Your email draft is ready." : "Your demo request is ready."}</h3><p>{emailConfigured ? "Send the opened email to contact the dealership. This does not confirm an appointment." : "The request was saved to this browser demo only. No branch will receive it until database mode is configured."}</p></div>
        <button className="button button-outline" type="button" onClick={() => setSubmitted(false)}>Edit request</button>
      </section>
    );
  }

  return (
    <form className="service-request-form" onSubmit={handleSubmit}>
      <div className="service-form-heading"><span className="service-form-icon"><CalendarDays aria-hidden="true" size={19} /></span><div><p className="eyebrow eyebrow-muted">AFTER-SALES</p><h3>Request a service appointment</h3><p>Choose a preferred date. The branch must confirm your booking.</p></div></div>
      <div className="service-form-grid">
        <label className="form-field"><span>Motorcycle *</span><select name="motorcycle" required defaultValue=""><option value="" disabled>Select your motorcycle</option>{motorcycles.map((motorcycle) => <option key={motorcycle.slug} value={motorcycle.slug}>{motorcycle.brand} {motorcycle.name} (sample)</option>)}</select></label>
        <label className="form-field"><span>Preferred branch *</span><select name="branch" required defaultValue=""><option value="" disabled>Select a branch</option>{demoBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
        <label className="form-field"><span>Service needed *</span><select name="serviceType" required defaultValue="routine"><option value="routine">Routine maintenance</option><option value="inspection">Inspection / concern</option><option value="warranty">Warranty question</option><option value="repair">Repair request</option><option value="other">Other</option></select></label>
        <label className="form-field"><span>Preferred date *</span><input type="date" name="preferredDate" min={localDateValue()} required /></label>
        <label className="form-field"><span>Current odometer (optional)</span><input type="number" name="odometerKm" min="0" max="2000000" inputMode="numeric" placeholder="Kilometers" /></label>
        <label className="form-field"><span>Your name *</span><input type="text" name="customerName" autoComplete="name" maxLength={100} required /></label>
        <label className="form-field"><span>Mobile number</span><input type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={30} placeholder="09xx xxx xxxx" /></label>
        <label className="form-field"><span>Email address</span><input type="email" name="email" autoComplete="email" maxLength={254} /></label>
      </div>
      <label className="consent-field"><input type="checkbox" required /><span>I agree to be contacted about this service request. Do not include identity documents or payment details.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="service-form-actions"><p className="form-privacy">Demo only. Availability, branch details, and appointment times are not live.</p><button className="button button-dark" type="submit">Prepare service request <Send aria-hidden="true" size={15} /></button></div>
    </form>
  );
}