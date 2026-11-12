"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Gauge,
  MapPin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { peso, type PublicMotorcycle } from "@/lib/motorcycles";

const defaultCategories = ["Roadster", "Sport", "Adventure", "Cruiser"];

type HomeCatalogueProps = {
  initialMotorcycles: PublicMotorcycle[];
  databaseConfigured: boolean;
};

export default function HomeCatalogue({ initialMotorcycles, databaseConfigured }: HomeCatalogueProps) {
  const [motorcycles, setMotorcycles] = useState(initialMotorcycles);
  const [activeCategory, setActiveCategory] = useState("All bikes");
  const [activeBrand, setActiveBrand] = useState("All makes");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("featured");
  const [loading, setLoading] = useState(databaseConfigured);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!databaseConfigured) return;

    let active = true;

    async function loadInventory() {
      try {
        const response = await fetch("/api/public/inventory", { cache: "no-store" });
        const payload = await response.json() as { motorcycles?: unknown };
        if (!response.ok || !Array.isArray(payload.motorcycles)) {
          throw new Error("Public inventory request failed.");
        }

        if (active) setMotorcycles(payload.motorcycles as PublicMotorcycle[]);
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInventory();
    return () => {
      active = false;
    };
  }, [databaseConfigured]);

  const brands = [...new Set(motorcycles.map((motorcycle) => motorcycle.brand))].sort();
  const categories = [
    "All bikes",
    ...defaultCategories,
    ...new Set(
      motorcycles
        .map((motorcycle) => motorcycle.category)
        .filter((category) => !defaultCategories.includes(category)),
    ),
  ];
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
            <span className="results-location">
              <MapPin aria-hidden="true" size={13} />
              {databaseConfigured ? "Available dealership inventory" : "Sample listings, branch availability not connected"}
            </span>
          </div>
          {loading ? (
            <div className="empty-state" role="status">
              <Search aria-hidden="true" size={22} />
              <h3>Loading available motorcycles.</h3>
              <p>Please wait while the current inventory is retrieved.</p>
            </div>
          ) : loadError ? (
            <div className="empty-state" role="alert">
              <Search aria-hidden="true" size={22} />
              <h3>Inventory is temporarily unavailable.</h3>
              <p>Please try again later.</p>
            </div>
          ) : visibleMotorcycles.length > 0 ? (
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
                        <span className="price-label">
                          {databaseConfigured ? "LISTED PRICE" : motorcycle.condition === "New" ? "SAMPLE PRICE" : "PRE-OWNED SAMPLE"}
                        </span>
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
          ) : motorcycles.length === 0 && databaseConfigured ? (
            <div className="empty-state">
              <Search aria-hidden="true" size={22} />
              <h3>No motorcycles are currently available.</h3>
              <p>Please check back for new inventory.</p>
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
  );
}
