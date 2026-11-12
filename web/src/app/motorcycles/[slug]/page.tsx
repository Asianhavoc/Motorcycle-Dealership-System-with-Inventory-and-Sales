import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Gauge, MapPin, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import MotorcycleGallery from "@/components/motorcycle-gallery";
import ReservationForm from "./reservation-form";
import { getStorefrontMotorcycle } from "@/lib/storefront-inventory";
import { peso } from "@/lib/motorcycles";

type MotorcyclePageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: MotorcyclePageProps): Promise<Metadata> {
  const { slug } = await params;
  const { motorcycle } = await getStorefrontMotorcycle(slug);
  if (!motorcycle) return { title: "Motorcycle not found | Fieldwork Motors" };
  return {
    title: `${motorcycle.brand} ${motorcycle.name} | Fieldwork Motors`,
    description: motorcycle.description,
  };
}

export default async function MotorcyclePage({ params }: MotorcyclePageProps) {
  const { slug } = await params;
  const { motorcycle, mode } = await getStorefrontMotorcycle(slug);
  if (!motorcycle) notFound();

  const galleryImages = motorcycle.images.length ? motorcycle.images : [{ url: motorcycle.image, alt: motorcycle.imageAlt }];
  const isSample = mode === "sample";

  return (
    <main className="detail-page">
      <div className="detail-breadcrumb">
        <Link href="/#inventory"><ArrowLeft aria-hidden="true" size={14} /> Browse motorcycles</Link>
        <span>/</span><span>{motorcycle.brand}</span><span>/</span><strong>{motorcycle.name}</strong>
      </div>
      <section className="detail-layout">
        <MotorcycleGallery
          images={galleryImages}
          motorcycleName={`${motorcycle.brand} ${motorcycle.name}`}
          badge={motorcycle.badge}
          isSample={isSample}
        />
        <div className="detail-copy">
          <p className="eyebrow eyebrow-muted">{motorcycle.brand} · {motorcycle.year} · {motorcycle.category}</p>
          <h1>{motorcycle.name}</h1>
          <p className="detail-condition">{motorcycle.condition} · {motorcycle.mileage}</p>
          <div className="detail-price">
            <span>{isSample ? "Illustrative sample price" : "Listed price"}</span>
            <strong>{peso.format(motorcycle.pricePhp)}</strong>
          </div>
          <p className="detail-description">{motorcycle.description}</p>
          <div className="detail-highlights">
            <span><Gauge aria-hidden="true" size={17} /> {motorcycle.engine}</span>
            <span><Check aria-hidden="true" size={17} /> {motorcycle.color}</span>
            <span><MapPin aria-hidden="true" size={17} /> {motorcycle.availability}</span>
          </div>
          <div className="detail-actions">
            <Link className="button button-dark" href={`/inquiry?bike=${motorcycle.slug}&type=availability`}>
              Ask about this bike <ArrowRight aria-hidden="true" size={16} />
            </Link>
            <Link className="button button-outline" href={`/inquiry?bike=${motorcycle.slug}&type=test-ride`}>
              Request a test ride
            </Link>
          </div>
          {!isSample && motorcycle.inventoryId && motorcycle.branch && <ReservationForm inventoryId={motorcycle.inventoryId} motorcycleName={`${motorcycle.brand} ${motorcycle.name}`} inventoryBranch={motorcycle.branch} />}
          <div className="detail-trust"><ShieldCheck aria-hidden="true" size={17} /> Ask the dealer to confirm current price, unit condition, warranty, and branch availability.</div>
        </div>
      </section>
      <section className="detail-followups">
        <Link href={`/financing?bike=${motorcycle.slug}`}><span>PLAN YOUR BUDGET</span><strong>Estimate financing for this model <ArrowRight aria-hidden="true" size={16} /></strong></Link>
        <Link href="/branches"><span>COME SEE IT</span><strong>Choose a showroom <ArrowRight aria-hidden="true" size={16} /></strong></Link>
        <Link href="/after-sales"><span>OWNERSHIP</span><strong>Explore after-sales support <ArrowRight aria-hidden="true" size={16} /></strong></Link>
      </section>
      <p className="demo-disclosure">
        {isSample
          ? "Demo content only. This listing is not a live offer or confirmation of stock. Photos may not show the exact local variant."
          : "Current public inventory listing. Confirm unit-specific details, condition, price, and availability with the dealership."}
      </p>
    </main>
  );
}