import { ArrowRight, Compass, MapPin, Phone } from "lucide-react";
import Link from "next/link";

export function SiteHeader() {
  return (
    <>
      <div className="announcement-bar">
        <span className="announcement-dot" />
        <span>Good roads start here. Find your next ride.</span>
        <Link href="/branches">Find your nearest branch <ArrowRight aria-hidden="true" size={14} /></Link>
      </div>
      <header className="site-header">
        <Link className="brand-lockup" href="/" aria-label="Fieldwork Motors home">
          <span className="brand-mark"><Compass aria-hidden="true" size={20} /></span>
          <span className="brand-name">FIELDWORK<span>MOTORS</span></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/#inventory">Motorcycles</Link>
          <Link href="/financing">Financing</Link>
          <Link href="/branches">Branches</Link>
          <Link href="/after-sales">After-sales</Link>
        </nav>
        <Link className="header-contact" href="/inquiry">
          Talk to a rider <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="brand-lockup footer-brand" href="/">
        <span className="brand-mark"><Compass aria-hidden="true" size={20} /></span>
        <span className="brand-name">FIELDWORK<span>MOTORS</span></span>
      </Link>
      <p>Independent by nature. Riders by choice.</p>
      <div className="footer-links">
        <Link href="/branches"><MapPin aria-hidden="true" size={14} /> Branches</Link>
        <Link href="/stories">Stories & events</Link>
        <Link href="/inquiry"><Phone aria-hidden="true" size={14} /> Contact</Link>
        <Link href="/admin">Staff dashboard · demo</Link>
      </div>
      <span className="footer-legal">© 2026 Fieldwork Motors · Demo inventory, locations, and contact details</span>
    </footer>
  );
}