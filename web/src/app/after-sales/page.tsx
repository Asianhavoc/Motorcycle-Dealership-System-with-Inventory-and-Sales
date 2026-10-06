import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, ClipboardCheck, Wrench } from "lucide-react";
import ServiceRequest from "./service-request";

export const metadata: Metadata = {
  title: "After-sales support | Fieldwork Motors",
  description: "Plan routine motorcycle care and ask the dealership about service and warranty support.",
};

const careSteps = [
  { icon: ClipboardCheck, title: "Keep your records", body: "Save purchase documents, service receipts, and the owner’s manual. Ask the selling branch which documents apply to your motorcycle." },
  { icon: Wrench, title: "Follow the service schedule", body: "Use the maintenance schedule for your exact model and market variant. Confirm service intervals and approved service locations with the manufacturer or dealer." },
  { icon: BookOpenCheck, title: "Check warranty terms", body: "Warranty coverage, exclusions, and claim steps vary by brand, model, and local distributor. Request the current written terms before purchase." },
];

export default function AfterSalesPage() {
  return (
    <main className="content-page after-sales-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> GOOD RIDES KEEP GOING</p>
        <h1>Care for<br /><em>the long run.</em></h1>
        <p>Useful ownership reminders, with no invented warranty promises. Ask the dealer or manufacturer for model-specific guidance.</p>
      </div>
      <section className="care-grid">
        {careSteps.map(({ icon: Icon, title, body }, index) => (
          <article className="care-card" key={title}>
            <span className="care-number">0{index + 1}</span>
            <Icon aria-hidden="true" size={21} />
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <ServiceRequest />
      <section className="service-cta">
        <div><p className="eyebrow">NEED A HAND?</p><h2>Have a different ownership question?</h2><p>Ask about parts, warranty terms, or servicing for your model.</p></div>
        <Link className="button button-light" href="/inquiry?type=service">Ask about service <ArrowRight aria-hidden="true" size={16} /></Link>
      </section>
      <p className="legal-note">This page is general information only, not a maintenance manual or warranty statement. Always follow the official owner’s manual and written terms for your exact motorcycle and market.</p>
    </main>
  );
}