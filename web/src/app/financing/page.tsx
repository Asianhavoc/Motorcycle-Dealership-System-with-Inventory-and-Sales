import type { Metadata } from "next";
import { findMotorcycle } from "@/lib/motorcycles";
import FinancingCalculator from "./financing-calculator";

export const metadata: Metadata = {
  title: "Financing estimate | Fieldwork Motors",
  description: "Adjust a sample motorcycle financing estimate. Final terms depend on lender approval.",
};

type FinancingPageProps = {
  searchParams: Promise<{ bike?: string }>;
};

export default async function FinancingPage({ searchParams }: FinancingPageProps) {
  const { bike } = await searchParams;
  const motorcycle = bike ? findMotorcycle(bike) : undefined;

  return (
    <main className="content-page finance-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> MAKE THE NUMBERS YOURS</p>
        <h1>A plan for<br /><em>the ride ahead.</em></h1>
        <p>Adjust the assumptions to explore a monthly payment range before talking with a financing provider.</p>
      </div>
      <FinancingCalculator initialPrice={motorcycle?.pricePhp ?? 350000} selectedName={motorcycle?.name} />
      <p className="legal-note">Illustration only, not a credit offer or guarantee of approval. The estimate excludes lender fees, insurance, taxes, registration, and other charges. Actual down payment, rates, eligibility, and payment schedules are set by the financing provider.</p>
    </main>
  );
}