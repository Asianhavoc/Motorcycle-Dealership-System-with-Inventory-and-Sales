"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Check,
  Gauge,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { motorcycles, peso } from "@/lib/motorcycles";

const categories = ["All bikes", "Roadster", "Sport", "Adventure", "Cruiser"];
const brands = [...new Set(motorcycles.map((motorcycle) => motorcycle.brand))].sort();

export default function Home() {
  const [activeCategory, setActiveCategory] = useState("All bikes");
  const [activeBrand, setActiveBrand] = useState("All makes");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("featured");

  const visibleMotorcycles = motorcycles
    .filter((motorcycle) => {
      const matchesCategory = activeCategory === "All bikes" || motorcycle.category === activeCategory;
      const matchesBrand = activeBrand === "All makes" || motorcycle.brand === activeBrand;
      const searchText = `${motorcycle.brand} ${motorcycle.name} ${motorcycle.category}`;
      return matchesCategory && matchesBrand && searchText.toLowerCase().includes(searchTerm.toLowerCase());
    })
    .sort((first, second) => {
      if (sortOrder === "price-low") return first.pricePhp - second.pricePhp;
      if (sortOrder === "price-high") return second.pricePhp - first.pricePhp;
      return 0;
    });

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

      <section className="inventory-section" id="inventory">
        <div className="section-heading">
          <div>
            <p className="eyebrow eyebrow-muted">THE CURRENT LINEUP</p>
            <h2>Find your kind of <em>freedom.</em></h2>
          </div>
          <Link className="inventory-note" href="/branches">
            <MapPin aria-hidden="true" size={16} />
            <span>Choose a showroom<br /><strong>Branch details are demo data</strong></span>
          </Link>
        </div>

        <div className="catalogue-tools">
          <label className="search-box">
            <Search aria-hidden="true" size={18} />
            <span className="sr-only">Search by make, model, or style</span>
            <input
              type="search"
              placeholder="Search make, model, style..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
          <div className="sort-control">
            <ArrowDownWideNarrow aria-hidden="true" size={16} />
            <label htmlFor="sort-order">Sort</label>
            <select id="sort-order" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="featured">Featured</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
          </div>
          <label className="make-control">
            <span>Make</span>
            <select value={activeBrand} onChange={(event) => setActiveBrand(event.target.value)} aria-label="Filter by make">
              <option>All makes</option>
              {brands.map((brand) => <option key={brand}>{brand}</option>)}
            </select>
          </label>
        </div>

        <div className="catalogue-content">
          <aside className="filter-rail" aria-label="Motorcycle categories">
            <div className="filter-title"><SlidersHorizontal aria-hidden="true" size={16} /> BROWSE BY STYLE</div>
            {categories.map((category) => (
              <button
                className={`filter-option ${activeCategory === category ? "filter-selected" : ""}`}
                key={category}
                onClick={() => setActiveCategory(category)}
                type="button"
              >
                <span>{category}</span>
                {activeCategory === category && <ArrowRight aria-hidden="true" size={15} />}
              </button>
            ))}
            <div className="filter-aside-note">
              <span className="note-rule" />
              <p>Not sure where to start?</p>
              <Link href="/inquiry">Tell us how you ride <ArrowRight aria-hidden="true" size={13} /></Link>
            </div>
          </aside>

          <div className="bike-grid-wrap">
            <div className="results-line">
              <span><strong>{visibleMotorcycles.length.toString().padStart(2, "0")}</strong> motorcycles to make yours</span>
              <span className="results-location"><MapPin aria-hidden="true" size={13} /> Sample listings, branch availability not connected</span>
            </div>
            {visibleMotorcycles.length > 0 ? (
              <div className="bike-grid">
                {visibleMotorcycles.map((motorcycle, index) => (
                  <article className="bike-card" key={motorcycle.slug}>
                    <Link
                      className={`bike-photo bike-photo-${(index % 4) + 1}`}
                      href={`/motorcycles/${motorcycle.slug}`}
                      aria-label={`View ${motorcycle.brand} ${motorcycle.name}`}
                      style={{ backgroundImage: `url("${motorcycle.image}")` }}
                    >
                      <span className="bike-badge">{motorcycle.badge}</span>
                      <span className="photo-index">FW / {String(index + 1).padStart(2, "0")}</span>
                    </Link>
                    <div className="bike-info">
                      <div className="bike-meta"><span>{motorcycle.brand}</span><span>{motorcycle.year}</span></div>
                      <h3><Link href={`/motorcycles/${motorcycle.slug}`}>{motorcycle.name}</Link></h3>
                      <div className="bike-specs">
                        <span><Gauge aria-hidden="true" size={14} /> {motorcycle.engine}</span>
                        <span><span className="color-dot" /> {motorcycle.color}</span>
                      </div>
                      <div className="bike-card-bottom">
                        <div>
                          <span className="price-label">{motorcycle.condition === "New" ? "SAMPLE PRICE" : "PRE-OWNED SAMPLE"}</span>
                          <strong>{peso.format(motorcycle.pricePhp)}</strong>
                        </div>
                        <Link className="card-arrow" href={`/motorcycles/${motorcycle.slug}`} aria-label={`View ${motorcycle.brand} ${motorcycle.name}`}>
                          <ArrowRight aria-hidden="true" size={18} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Search aria-hidden="true" size={22} />
                <h3>No bikes found just yet.</h3>
                <p>Try a different make, model, or style.</p>
                <button type="button" onClick={() => { setSearchTerm(""); setActiveCategory("All bikes"); setActiveBrand("All makes"); }}>Clear filters</button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="journey-band">
        <Link href="/financing"><span>01</span><strong>Explore financing</strong><small>Estimate a sample monthly payment</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/branches"><span>02</span><strong>Find a branch</strong><small>Choose where you want to visit</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/after-sales"><span>03</span><strong>After-sales care</strong><small>Plan for service after the ride</small><ArrowRight aria-hidden="true" size={17} /></Link>
        <Link href="/stories"><span>04</span><strong>Stories & rides</strong><small>Ideas for showroom events and rider guides</small><ArrowRight aria-hidden="true" size={17} /></Link>
      </section>

      <div className="demo-disclosure">Sample motorcycle listings and prices are for demonstration only. Confirm current price and availability with your dealership.</div>
    </main>
  );
}