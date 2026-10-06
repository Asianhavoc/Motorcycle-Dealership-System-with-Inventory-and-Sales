"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { demoBranches } from "@/lib/motorcycles";

export default function BranchesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const branches = useMemo(() => demoBranches.filter((branch) => {
    const searchable = `${branch.name} ${branch.city} ${branch.region} ${branch.address}`;
    return searchable.toLowerCase().includes(searchTerm.toLowerCase());
  }), [searchTerm]);

  return (
    <main className="content-page branches-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> COME SAY HELLO</p>
        <h1>Good bikes.<br /><em>Close by.</em></h1>
        <p>Choose a showroom to plan a visit. Location details below are placeholders until your real branches are added.</p>
      </div>
      <div className="branch-search">
        <Search aria-hidden="true" size={18} />
        <label className="sr-only" htmlFor="branch-search">Search city, region, or branch</label>
        <input id="branch-search" type="search" placeholder="Search city, region, or branch" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
        <span>{branches.length} sample branches</span>
      </div>
      <div className="branch-grid">
        {branches.map((branch, index) => (
          <article className="branch-card" key={branch.id}>
            <div className={`branch-map-art branch-art-${index + 1}`}><MapPin aria-hidden="true" size={22} /><span>{branch.region.toUpperCase()}</span></div>
            <div className="branch-card-body">
              <span className="sample-tag">SAMPLE LOCATION</span>
              <h2>{branch.name}</h2>
              <p>{branch.city} · {branch.address}</p>
              <dl><div><dt>Hours</dt><dd>{branch.hours}</dd></div><div><dt>Contact</dt><dd>{branch.phone}</dd></div></dl>
              <Link href={`/inquiry?branch=${branch.id}&type=visit`}>Plan a visit <ArrowRight aria-hidden="true" size={15} /></Link>
            </div>
          </article>
        ))}
      </div>
      <div className="location-disclosure">These are sample records, not verified dealership locations. Replace them with confirmed addresses, phone numbers, hours, and map links before launch. No motorcycle stock is assigned to a branch yet.</div>
    </main>
  );
}