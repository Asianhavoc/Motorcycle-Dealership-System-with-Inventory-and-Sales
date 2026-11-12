import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import ReservationCompletion from "./reservation-completion";

export const metadata: Metadata = {
  title: "Reservation status | Fieldwork Motors",
  robots: { index: false, follow: false },
};

type ReservationCompletePageProps = {
  searchParams: Promise<{ session_id?: string }>;
};

export default async function ReservationCompletePage({ searchParams }: ReservationCompletePageProps) {
  const { session_id: sessionId } = await searchParams;
  return (
    <main className="reservation-complete-page">
      <section>
        <span className="confirmation-icon"><Check aria-hidden="true" size={22} /></span>
        <p className="eyebrow eyebrow-muted">RESERVATION CHECKOUT</p>
        <h1>We’re checking your deposit.</h1>
        <ReservationCompletion sessionId={sessionId ?? ""} />
        <Link className="button button-dark" href="/">Return to motorcycles <ArrowRight aria-hidden="true" size={15} /></Link>
      </section>
    </main>
  );
}
