import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import HomeCatalogue from "@/components/home-catalogue";
import { motorcycles } from "@/lib/motorcycles";
import { isMongoConfigured } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export default function Home() {
  const databaseConfigured = isMongoConfigured();
  const showDemoInventory = process.env.NODE_ENV !== "production" && !databaseConfigured;

  return (
    <main>
      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow"><span /> INDEPENDENT MOTORCYCLE HOUSE</p>
          <h1>Made for the<br />long <em>way around.</em></h1>
          <p className="hero-description">
            Good bikes. Good people. Find a machine that makes the everyday feel like a day off.
          </p>
          <div className="hero-actions">
            <a className="button button-dark" href="#inventory">
              Find your motorcycle <ArrowRight aria-hidden="true" size={16} />
            </a>
            <Link className="text-link" href="/branches">A proper shop, just down the road</Link>
          </div>
          <div className="hero-proof">
            <span><ShieldCheck aria-hidden="true" size={16} /> Ask for a full walkaround</span>
            <span><Check aria-hidden="true" size={16} /> Details before you decide</span>
          </div>
        </div>
        <div className="hero-visual" role="img" aria-label="Motorcycle ready for an open-road ride">
          <div className="hero-image-wash" />
          <div className="hero-image-label"><span>01 / 03</span><span>THE OPEN ROAD LOOKS GOOD ON YOU</span></div>
          <div className="hero-stamp"><span>RIDE</span><span>YOUR</span><span>OWN</span><span>WAY</span></div>
        </div>
        <div className="hero-index"><span>01</span><span className="index-line" /><span>03</span></div>
      </section>

      <HomeCatalogue
        initialMotorcycles={showDemoInventory ? motorcycles : []}
        databaseConfigured={databaseConfigured}
      />

      <section className="journey-band">
        <Link href="/financing"><span>01</span><strong>Explore financing</strong><small>Estimate a sample monthly payment</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/branches"><span>02</span><strong>Find a branch</strong><small>Choose where you want to visit</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/after-sales"><span>03</span><strong>After-sales care</strong><small>Plan for service after the ride</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/stories"><span>04</span><strong>Stories & rides</strong><small>Ideas for showroom events and rider guides</small><ArrowRight aria-hidden="true" size={17} /></Link>
      </section>

      <div className="demo-disclosure">
        {databaseConfigured
          ? "Prices and availability reflect current public inventory and should be confirmed with the dealership."
          : showDemoInventory
            ? "Sample motorcycle listings and prices are for demonstration only. Confirm current price and availability with your dealership."
            : "Live inventory is temporarily unavailable. Please contact the dealership for current availability."}
      </div>
    </main>
  );
}
