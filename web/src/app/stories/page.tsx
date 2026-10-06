import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Compass, ShieldCheck } from "lucide-react";
import { motorcycles } from "@/lib/motorcycles";

export const metadata: Metadata = {
  title: "Stories and rider events | Fieldwork Motors",
  description: "Sample rider guides and event concepts for the Fieldwork Motors community.",
};

const editorialIdeas = [
  {
    number: "01",
    label: "RIDING GUIDE",
    title: "A motorcycle walkaround before your first ride",
    description: "A draft guide to checking the controls, lights, tyres, and visible condition. Always follow the checks in the owner’s manual for your exact motorcycle.",
    icon: ShieldCheck,
  },
  {
    number: "02",
    label: "BUYER NOTES",
    title: "New or pre-owned: questions worth asking",
    description: "A draft checklist for asking about service history, documents, warranty terms, included accessories, and the final on-road price.",
    icon: BookOpen,
  },
  {
    number: "03",
    label: "RIDER COMMUNITY",
    title: "Choose a bike around the ride you actually do",
    description: "Compare riding position, passenger needs, route length, storage, service access, and budget before focusing on engine size alone.",
    icon: Compass,
  },
];

const eventIdeas = [
  { title: "New rider Q&A", format: "Sample event concept", detail: "An informal showroom session covering first-bike questions." },
  { title: "Try-a-bike day", format: "Sample event concept", detail: "A supervised test-ride day, subject to branch, licensing, and insurance requirements." },
  { title: "Owner care clinic", format: "Sample event concept", detail: "A basic motorcycle-care demonstration led by a qualified technician." },
];

const sampleBrands = [...new Set(motorcycles.map((motorcycle) => motorcycle.brand))].sort();

export default function StoriesPage() {
  return (
    <main className="content-page stories-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> NOTES FROM THE ROAD</p>
        <h1>Better rides<br /><em>start with good questions.</em></h1>
        <p>Rider guides and community-event ideas. These are editorial drafts, not published dealership news or scheduled events.</p>
      </div>

      <section className="stories-section">
        <div className="stories-section-heading"><div><p className="eyebrow eyebrow-muted">FIELD NOTES</p><h2>Useful before you ride.</h2></div><span>EDITORIAL DRAFTS</span></div>
        <div className="story-grid">
          {editorialIdeas.map(({ number, label, title, description, icon: Icon }) => (
            <article className="story-card" key={number}>
              <div className="story-card-top"><span>{number}</span><Icon aria-hidden="true" size={18} /></div>
              <p className="eyebrow eyebrow-muted">{label}</p>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link href="/inquiry">Ask a rider <ArrowRight aria-hidden="true" size={14} /></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="events-section">
        <div className="stories-section-heading"><div><p className="eyebrow eyebrow-muted">MEET UP & RIDE</p><h2>Ideas for getting together.</h2></div><CalendarDays aria-hidden="true" size={19} /></div>
        <div className="event-list">
          {eventIdeas.map((event, index) => (
            <article className="event-row" key={event.title}>
              <span className="event-number">0{index + 1}</span>
              <div><span className="sample-tag">{event.format}</span><h3>{event.title}</h3><p>{event.detail}</p></div>
              <span className="event-date">Date to be announced</span>
            </article>
          ))}
        </div>
      </section>

      <section className="brand-directory">
        <div><p className="eyebrow">MAKES IN THE SAMPLE CATALOGUE</p><h2>Explore by marque.</h2><p>These are brands in the current sample inventory only, not a claim of authorized dealership status.</p></div>
        <div className="brand-list">{sampleBrands.map((brand) => <Link href="/#inventory" key={brand}>{brand}<ArrowRight aria-hidden="true" size={13} /></Link>)}</div>
      </section>
      <p className="legal-note">All articles and events shown here are sample content concepts. Add verified editorial copy, event dates, registration links, and safety requirements before publishing real activities.</p>
    </main>
  );
}