"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { usePublicBranches } from "@/lib/use-public-branches";

export default function BranchesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const { branches: allBranches, error, isDemo } = usePublicBranches();
  const branches = useMemo(() => allBranches.filter((branch) => {
    const searchable = `${branch.name} ${branch.city} ${branch.region} ${branch.address}`;
    return searchable.toLowerCase().includes(searchTerm.toLowerCase());
  }), [allBranches, searchTerm]);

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
        <span>{branches.length} {isDemo ? "sample" : "active"} branches</span>
      </div>
      <div className="branch-grid">
        {branches.map((branch, index) => (
          <article className="branch-card" key={branch.id}>
            <div className={`branch-map-art branch-art-${(index % 3) + 1}`}><MapPin aria-hidden="true" size={22} /><span>{branch.region.toUpperCase()}</span></div>
            <div className="branch-card-body">
              {isDemo && <span className="sample-tag">SAMPLE LOCATION</span>}
              <h2>{branch.name}</h2>
              <p>{branch.city} · {branch.address}</p>
              <dl><div><dt>Hours</dt><dd>{branch.hoursLabel}</dd></div><div><dt>Contact</dt><dd>{branch.phone}</dd></div></dl>
              <div className="branch-card-actions">
                <Link href={`/inquiry?branch=${encodeURIComponent(branch.id)}&type=visit`}>Plan a visit <ArrowRight aria-hidden="true" size={15} /></Link>
                {branch.mapUrl && <a href={branch.mapUrl} target="_blank" rel="noreferrer">Map <MapPin aria-hidden="true" size={14} /></a>}
              </div>
            </div>
          </article>
        ))}
      </div>
      {branches.length === 0 && <p className="location-disclosure">{error || "No active branches are published yet. Please check back soon."}</p>}
      {branches.length > 0 && <div className="location-disclosure">{isDemo
        ? "These sample records are not verified dealership locations. Configure confirmed addresses, phone numbers, hours, and map links in the admin dashboard before launch."
        : "Branch information is managed by dealership staff. Contact a branch to confirm current opening hours before travelling."}</div>}
    </main>
  );
}