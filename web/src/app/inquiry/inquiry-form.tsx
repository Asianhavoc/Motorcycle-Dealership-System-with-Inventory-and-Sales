"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Send } from "lucide-react";
import { demoBranches, findMotorcycle, motorcycles } from "@/lib/motorcycles";
import { createRecordId, LeadRecord } from "@/lib/admin-data";
import { updateAdminData } from "@/lib/admin-store";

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
  const requestedBranch = demoBranches.find((branch) => branch.id === defaults.branch || branch.name === defaults.branch);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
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
    };
    const branchValue = String(formData.get("branch") ?? "");
    const branch = demoBranches.find((item) => item.id === branchValue || item.name === branchValue)?.name ?? demoBranches[0].name;
    const motorcycleValue = String(formData.get("motorcycle") ?? "");
    const motorcycle = motorcycles.find((item) => item.slug === motorcycleValue);
    let savedToDatabase = false;
    try {
      const response = await fetch("/api/public/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lead",
          record: {
            customer: name,
            contact: phone || email,
            request: requestLabels[String(formData.get("requestType"))] ?? "Availability",
            motorcycle: motorcycle ? `${motorcycle.brand} ${motorcycle.name}` : motorcycleValue || "Not specified",
            branch,
          },
        }),
      });
      if (response.status === 201) savedToDatabase = true;
      else {
        const result = await response.json() as { code?: string; error?: string };
        if (result.code !== "DATABASE_NOT_CONFIGURED") {
          setError(result.error ?? "Could not deliver this inquiry. Try again later.");
          return;
        }
      }
    } catch {
      setError("Could not reach the request service. Try again later.");
      return;
    }

    if (!savedToDatabase) {
      const lead: LeadRecord = {
        id: createRecordId("LEAD"),
        customer: name,
        contact: phone || email,
        request: requestLabels[String(formData.get("requestType"))] ?? "Availability",
        motorcycle: motorcycle ? `${motorcycle.brand} ${motorcycle.name}` : motorcycleValue || "Not specified",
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

    const destination = process.env.NEXT_PUBLIC_DEALERSHIP_EMAIL;
    if (destination) {
      const details = Array.from(formData.entries())
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join("\n");
      const subject = encodeURIComponent(`Dealership enquiry: ${formData.get("requestType")}`);
      window.location.href = `mailto:${destination}?subject=${subject}&body=${encodeURIComponent(details)}`;
      setSubmitted(true);
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <section className="inquiry-confirmation" aria-live="polite">
        <span className="confirmation-icon"><Check aria-hidden="true" size={22} /></span>
        <p className="eyebrow">REQUEST CHECKED</p>
        <h2>{process.env.NEXT_PUBLIC_DEALERSHIP_EMAIL ? "Your email draft is ready." : "The demo request is ready."}</h2>
        <p>{process.env.NEXT_PUBLIC_DEALERSHIP_EMAIL ? "Your email app should open with the request details. Send it there to contact the dealership." : "The request was saved to this browser demo only. No staff member will see it until database mode is configured."}</p>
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
        <select name="motorcycle" defaultValue={requestedBike?.slug ?? ""}>
          <option value="">No specific bike</option>
          {motorcycles.map((motorcycle) => <option key={motorcycle.slug} value={motorcycle.slug}>{motorcycle.brand} {motorcycle.name}</option>)}
        </select>
      </label>
      <label className="form-field">
        <span>Preferred branch</span>
        <select name="branch" defaultValue={requestedBranch?.id ?? ""}>
          <option value="">Not sure yet</option>
          {demoBranches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · sample</option>)}
        </select>
      </label>
      <div className="form-two-columns">
        <label className="form-field"><span>Your name *</span><input name="name" autoComplete="name" required maxLength={100} /></label>
        <label className="form-field"><span>Mobile number</span><input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} placeholder="e.g. 09xx xxx xxxx" /></label>
      </div>
      <label className="form-field"><span>Email address</span><input name="email" type="email" autoComplete="email" maxLength={254} /></label>
      <label className="form-field"><span>Anything else we should know?</span><textarea name="message" rows={4} maxLength={1000} placeholder="Preferred date, questions, or riding plans" /></label>
      <label className="consent-field"><input type="checkbox" required /> <span>I agree to be contacted about this request. Do not include sensitive financial or identity documents in this form.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="form-privacy">Your contact details are only placed in an email draft when a dealership email is configured. Otherwise this demo does not transmit or retain them.</p>
      <button className="button button-dark" type="submit">Prepare my request <Send aria-hidden="true" size={15} /></button>
    </form>
  );
}