"use client";

import { useState } from "react";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Gauge,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

const motorcycles = [
  {
    name: "Bonneville T120",
    brand: "Triumph",
    category: "Roadster",
    year: 2025,
    price: 12450,
    engine: "1200 cc",
    mileage: "New",
    color: "Jet Black",
    badge: "Just arrived",
    image:
      "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Classic black motorcycle parked outdoors",
  },
  {
    name: "Ninja 650",
    brand: "Kawasaki",
    category: "Sport",
    year: 2025,
    price: 8399,
    engine: "649 cc",
    mileage: "New",
    color: "Lime Green",
    badge: "In stock",
    image:
      "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Sport motorcycle photographed from the side",
  },
  {
    name: "R 1300 GS",
    brand: "BMW Motorrad",
    category: "Adventure",
    year: 2024,
    price: 18995,
    engine: "1300 cc",
    mileage: "1,240 mi",
    color: "Racing Blue",
    badge: "Low mileage",
    image:
      "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Adventure motorcycle ready for a ride",
  },
  {
    name: "Classic 350",
    brand: "Royal Enfield",
    category: "Cruiser",
    year: 2025,
    price: 4899,
    engine: "349 cc",
    mileage: "New",
    color: "Emerald",
    badge: "In stock",
    image:
      "https://images.unsplash.com/photo-1449426468159-d96dbf08f19f?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Vintage-inspired motorcycle on a country road",
  },
  {
    name: "MT-07",
    brand: "Yamaha",
    category: "Roadster",
    year: 2025,
    price: 8199,
    engine: "689 cc",
    mileage: "New",
    color: "Storm Fluo",
    badge: "Just arrived",
    image:
      "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Modern roadster motorcycle in a studio setting",
  },
  {
    name: "Rebel 500",
    brand: "Honda",
    category: "Cruiser",
    year: 2024,
    price: 6799,
    engine: "471 cc",
    mileage: "860 mi",
    color: "Matte Gunpowder",
    badge: "Certified used",
    image:
      "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Dark cruiser motorcycle at golden hour",
  },
];

const categories = ["All bikes", "Roadster", "Sport", "Adventure", "Cruiser"];
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function Home() {
  const [activeCategory, setActiveCategory] = useState("All bikes");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("featured");

  const visibleMotorcycles = motorcycles
    .filter((motorcycle) => {
      const matchesCategory =
        activeCategory === "All bikes" || motorcycle.category === activeCategory;
      const searchText = `${motorcycle.brand} ${motorcycle.name} ${motorcycle.category}`;
      return (
        matchesCategory && searchText.toLowerCase().includes(searchTerm.toLowerCase())
      );
    })
    .sort((first, second) => {
      if (sortOrder === "price-low") return first.price - second.price;
      if (sortOrder === "price-high") return second.price - first.price;
      return 0;
    });

  return (
    <main>
      <div className="announcement-bar">
        <span className="announcement-dot" />
        <span>Good roads start here. Find your next ride.</span>
        <a href="#inventory">
          Explore the collection <ArrowRight aria-hidden="true" size={14} />
        </a>
      </div>

      <header className="site-header">
        <a className="brand-lockup" href="#top" aria-label="Fieldwork Motors home">
          <span className="brand-mark"><Compass aria-hidden="true" size={20} /></span>
          <span className="brand-name">FIELDWORK<span>MOTORS</span></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-active" href="#inventory">Motorcycles</a>
          <a href="#financing">Financing</a>
          <a href="#visit">Visit us</a>
        </nav>
        <a className="header-contact" href="mailto:hello@fieldworkmotors.example">
          Talk to a rider <ArrowRight aria-hidden="true" size={15} />
        </a>
      </header>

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
            <a className="text-link" href="#visit">A proper shop, just down the road</a>
          </div>
          <div className="hero-proof">
            <span><ShieldCheck aria-hidden="true" size={16} /> Carefully checked</span>
            <span><Check aria-hidden="true" size={16} /> Straightforward buying</span>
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
          <a className="inventory-note" href="#visit">
            <MapPin aria-hidden="true" size={16} />
            <span>On the floor now<br /><strong>Come see for yourself</strong></span>
          </a>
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
            <kbd> / </kbd>
          </label>
          <div className="sort-control">
            <ArrowDownWideNarrow aria-hidden="true" size={16} />
            <label htmlFor="sort-order">Sort</label>
            <select
              id="sort-order"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
            </select>
            <ChevronDown aria-hidden="true" size={14} />
          </div>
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
              <a href="mailto:hello@fieldworkmotors.example">Tell us how you ride <ArrowRight aria-hidden="true" size={13} /></a>
            </div>
          </aside>

          <div className="bike-grid-wrap">
            <div className="results-line">
              <span><strong>{visibleMotorcycles.length.toString().padStart(2, "0")}</strong> motorcycles to make yours</span>
              <span className="results-location"><MapPin aria-hidden="true" size={13} /> All bikes at our main showroom</span>
            </div>
            {visibleMotorcycles.length > 0 ? (
              <div className="bike-grid">
                {visibleMotorcycles.map((motorcycle, index) => (
                  <article className="bike-card" key={motorcycle.name}>
                    <div
                      className={`bike-photo bike-photo-${index + 1}`}
                      role="img"
                      aria-label={motorcycle.imageAlt}
                      style={{ backgroundImage: `url("${motorcycle.image}")` }}
                    >
                      <span className="bike-badge">{motorcycle.badge}</span>
                      <span className="photo-index">FW / {String(index + 1).padStart(2, "0")}</span>
                    </div>
                    <div className="bike-info">
                      <div className="bike-meta"><span>{motorcycle.brand}</span><span>{motorcycle.year}</span></div>
                      <h3>{motorcycle.name}</h3>
                      <div className="bike-specs">
                        <span><Gauge aria-hidden="true" size={14} /> {motorcycle.engine}</span>
                        <span><span className="color-dot" /> {motorcycle.color}</span>
                      </div>
                      <div className="bike-card-bottom">
                        <div><span className="price-label">{motorcycle.mileage === "New" ? "NEW FROM" : "PRE-OWNED"}</span><strong>{currency.format(motorcycle.price)}</strong></div>
                        <a className="card-arrow" href={`mailto:hello@fieldworkmotors.example?subject=${encodeURIComponent(`Tell me about the ${motorcycle.brand} ${motorcycle.name}`)}`} aria-label={`Enquire about ${motorcycle.brand} ${motorcycle.name}`}>
                          <ArrowRight aria-hidden="true" size={18} />
                        </a>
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
                <button type="button" onClick={() => { setSearchTerm(""); setActiveCategory("All bikes"); }}>Clear filters</button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="visit-band" id="financing">
        <div className="visit-mark"><CalendarDays aria-hidden="true" size={22} /></div>
        <div><p className="eyebrow">THE BEST BIT IS THE TEST RIDE</p><h2>Come by. Take the long way home.</h2></div>
        <a className="button button-light" href="mailto:hello@fieldworkmotors.example?subject=Book%20a%20test%20ride">Book a test ride <ArrowRight aria-hidden="true" size={16} /></a>
      </section>

      <footer className="site-footer" id="visit">
        <a className="brand-lockup footer-brand" href="#top">
          <span className="brand-mark"><Compass aria-hidden="true" size={20} /></span>
          <span className="brand-name">FIELDWORK<span>MOTORS</span></span>
        </a>
        <p>Independent by nature. Riders by choice.</p>
        <a className="footer-email" href="mailto:hello@fieldworkmotors.example">hello@fieldworkmotors.example <ArrowRight aria-hidden="true" size={14} /></a>
        <span className="footer-legal">© 2026 Fieldwork Motors · Demo inventory and contact details</span>
      </footer>
    </main>
  );
}
