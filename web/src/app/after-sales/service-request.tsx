"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Check, Send } from "lucide-react";
import { usePublicBranches } from "@/lib/use-public-branches";
import { usePublicInventory } from "@/lib/use-public-inventory";
import { createRecordId, ServiceRecord } from "@/lib/admin-data";
import { updateAdminData } from "@/lib/admin-store";
import { BOOKING_HORIZON_DAYS, getManilaDateString } from "@/lib/branch-scheduling";
import type { EmailDeliveryResult } from "@/lib/email-notifications";

function getLastBookingDate(today: string) {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + BOOKING_HORIZON_DAYS);
  return date.toISOString().slice(0, 10);
}

export default function ServiceRequest() {
  const { inventory, error: inventoryError } = usePublicInventory();
  const { branches, error: branchError } = usePublicBranches();
  const today = getManilaDateString();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [savedToDatabase, setSavedToDatabase] = useState(false);
  const [branchSelection, setBranchSelection] = useState("");
  const [preferredDate, setPreferredDate] = useState(today);
  const [preferredTime, setPreferredTime] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [notification, setNotification] = useState<{ staff: EmailDeliveryResult; customer: EmailDeliveryResult } | null>(null);

  useEffect(() => {
    if (!branchSelection || !preferredDate) return;

    const controller = new AbortController();
    async function loadSlots() {
      try {
        const query = new URLSearchParams({ branchId: branchSelection, date: preferredDate });
        const response = await fetch(`/api/public/service-slots?${query}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json() as { slots?: unknown; error?: string };
        if (!response.ok || !Array.isArray(result.slots) || !result.slots.every((slot) => typeof slot === "string")) {
          throw new Error(result.error ?? "Live appointment times could not be loaded.");
        }
        setSlots(result.slots);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setSlotsError(loadError instanceof Error ? loadError.message : "Live appointment times could not be loaded.");
        setSlots([]);
      } finally {
        if (!controller.signal.aborted) setSlotsLoading(false);
      }
    }
    void loadSlots();
    return () => controller.abort();
  }, [branchSelection, preferredDate]);

  function updateSlotQuery(nextBranch: string, nextDate: string) {
    setPreferredTime("");
    setSlots([]);
    setSlotsError("");
    setSlotsLoading(Boolean(nextBranch && nextDate));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSavedToDatabase(false);
    setNotification(null);
    const formData = new FormData(event.currentTarget);
    const customerName = String(formData.get("customerName") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    if (!customerName || (!phone && !email)) {
      setError("Enter your name and at least one contact method.");
      return;
    }

    const branch = branches.find((item) => item.id === branchSelection);
    if (!branch) {
      setError("Choose an active branch to see its available appointment times.");
      return;
    }
    if (!preferredTime || !slots.includes(preferredTime)) {
      setError("Choose an available appointment time. Availability can change, so please try again.");
      return;
    }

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
      branch: branch.name,
      branchId: branch.id,
      service: serviceLabels[String(formData.get("serviceType"))] ?? "Routine maintenance",
      preferredDate,
      preferredTime,
      odometerKm: formData.get("odometerKm") ? Number(formData.get("odometerKm")) : null,
    };

    let persistedToDatabase = false;
    let emailStatus: { staff: EmailDeliveryResult; customer: EmailDeliveryResult } | null = null;
    try {
      const response = await fetch("/api/public/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "service", record: serviceDetails }),
      });
      const result = await response.json() as {
        code?: string;
        error?: string;
        notification?: { staff?: EmailDeliveryResult; customer?: EmailDeliveryResult };
      };
      if (response.status === 201) {
        persistedToDatabase = true;
        emailStatus = {
          staff: result.notification?.staff ?? "not_configured",
          customer: result.notification?.customer ?? "not_configured",
        };
      } else if (result.code !== "DATABASE_NOT_CONFIGURED" || process.env.NODE_ENV === "production") {
        setError(result.error ?? "Could not deliver this service request. Try again later.");
        return;
      }
    } catch {
      setError("Could not reach the service request endpoint. Try again later.");
      return;
    }

    if (!persistedToDatabase && process.env.NODE_ENV === "production") {
      setError("Live service booking is not configured. Please call the dealership instead.");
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
    setNotification(emailStatus);
    setSubmitted(true);
  }

  if (submitted) {
    const deliveryMessage = notification?.staff === "sent"
      ? "The branch was notified."
      : notification?.staff === "failed"
        ? "The branch email notification failed; please call to follow up."
        : savedToDatabase
          ? "Branch email notifications are not configured; please call to follow up."
          : "This development demo request was not shared with a branch.";
    const customerMessage = notification?.customer === "sent"
      ? " A receipt was also emailed to you."
      : notification?.customer === "failed"
        ? " The customer email could not be sent."
        : "";
    return (
      <section className="service-request-confirmation" aria-live="polite">
        <span className="confirmation-icon"><Check aria-hidden="true" size={21} /></span>
        <div><p className="eyebrow">REQUEST RECEIVED</p><h3>{savedToDatabase ? "Your request was saved." : "Your demo request is ready."}</h3><p>{savedToDatabase
          ? `${deliveryMessage}${customerMessage} Your appointment is not confirmed until dealership staff contact you.`
          : `${deliveryMessage} This does not confirm an appointment.`}</p></div>
        <button className="button button-outline" type="button" onClick={() => setSubmitted(false)}>Edit request</button>
      </section>
    );
  }

  return (
    <form className="service-request-form" onSubmit={handleSubmit}>
      <div className="service-form-heading"><span className="service-form-icon"><CalendarDays aria-hidden="true" size={19} /></span><div><p className="eyebrow eyebrow-muted">AFTER-SALES</p><h3>Request a service appointment</h3><p>Choose an available branch, date, and time. The branch must confirm your booking. Times are shown in Asia/Manila.</p></div></div>
      <div className="service-form-grid">
        <label className="form-field"><span>Motorcycle *</span><input name="motorcycle" list="service-motorcycles" maxLength={160} autoComplete="off" placeholder="Make and model" required /><datalist id="service-motorcycles">{inventory.map((motorcycle) => <option key={motorcycle.slug} value={`${motorcycle.brand} ${motorcycle.name}`} />)}</datalist></label>
        <label className="form-field"><span>Preferred branch *</span><select name="branch" value={branchSelection} onChange={(event) => { const value = event.target.value; setBranchSelection(value); updateSlotQuery(value, preferredDate); }} required><option value="">Choose an active branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.city}</option>)}</select></label>
        <label className="form-field"><span>Service needed *</span><select name="serviceType" required defaultValue="routine"><option value="routine">Routine maintenance</option><option value="inspection">Inspection / concern</option><option value="warranty">Warranty question</option><option value="repair">Repair request</option><option value="other">Other</option></select></label>
        <label className="form-field"><span>Preferred date * (Manila time)</span><input type="date" name="preferredDate" min={today} max={getLastBookingDate(today)} value={preferredDate} onChange={(event) => { const value = event.target.value; setPreferredDate(value); updateSlotQuery(branchSelection, value); }} required /></label>
        <label className="form-field"><span>Available time * (Manila time)</span><select name="preferredTime" value={preferredTime} onChange={(event) => setPreferredTime(event.target.value)} required disabled={!branchSelection || slotsLoading || slots.length === 0}><option value="">{slotsLoading ? "Loading available times..." : "Choose an available time"}</option>{slots.map((time) => <option key={time} value={time}>{time}</option>)}</select></label>
        <label className="form-field"><span>Current odometer (optional)</span><input type="number" name="odometerKm" min="0" max="2000000" inputMode="numeric" placeholder="Kilometers" /></label>
        <label className="form-field"><span>Your name *</span><input type="text" name="customerName" autoComplete="name" maxLength={100} required /></label>
        <label className="form-field"><span>Mobile number</span><input type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={30} placeholder="09xx xxx xxxx" /></label>
        <label className="form-field"><span>Email address</span><input type="email" name="email" autoComplete="email" maxLength={254} /></label>
      </div>
      {branchError && <p className="form-error" role="status">{branchError}</p>}
      {inventoryError && <p className="form-error" role="alert">{inventoryError}</p>}
      {slotsError && <p className="form-error" role="alert">{slotsError}</p>}
      {!slotsError && branchSelection && !slotsLoading && slots.length === 0 && <p className="form-privacy" role="status">No appointments are available for this branch and date. Choose another date or branch.</p>}
      <label className="consent-field"><input type="checkbox" required /><span>I agree to be contacted about this service request. Do not include identity documents or payment details.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="service-form-actions"><p className="form-privacy">Requests are saved for staff review. Online appointment times are live, but your appointment is not confirmed until the branch approves it.</p><button className="button button-dark" type="submit" disabled={slotsLoading || !preferredTime}><span>Submit appointment request</span><Send aria-hidden="true" size={15} /></button></div>
    </form>
  );
}
