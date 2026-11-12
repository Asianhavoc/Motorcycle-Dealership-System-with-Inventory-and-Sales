import type { Metadata } from "next";
import InquiryForm from "./inquiry-form";

export const metadata: Metadata = {
  title: "Contact the dealership | Fieldwork Motors",
  description: "Ask about a motorcycle, request a test ride, or plan a showroom visit.",
};

type InquiryPageProps = {
  searchParams: Promise<{ bike?: string; branch?: string; type?: string }>;
};

export default async function InquiryPage({ searchParams }: InquiryPageProps) {
  const defaults = await searchParams;
  return (
    <main className="content-page inquiry-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> LET&apos;S TALK RIDES</p>
        <h1>Start a<br /><em>conversation.</em></h1>
        <p>Tell us what you&apos;re looking for. With MongoDB configured, requests are saved for staff follow-up; otherwise they stay in this browser demo.</p>
      </div>
      <InquiryForm defaults={defaults} />
    </main>
  );
}