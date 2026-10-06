"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArchiveRestore,
  ArrowRight,
  Banknote,
  Bike,
  BriefcaseBusiness,
  Check,
  ClipboardList,
  ContactRound,
  Download,
  LayoutDashboard,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  AdminData,
  adminBranches,
  createRecordId,
  InventoryRecord,
  LeadRecord,
  SaleRecord,
  ServiceRecord,
} from "@/lib/admin-data";
import { motorcycles, peso } from "@/lib/motorcycles";
import { resetAdminData, updateAdminData, useAdminData } from "@/lib/admin-store";

type View = "overview" | "inventory" | "sales" | "leads" | "services";
type EditableRecord = InventoryRecord | LeadRecord | SaleRecord | ServiceRecord;
type ModalState = { kind: "inventory" | "sale" | "lead" | "service"; record?: EditableRecord } | null;

const viewTitles: Record<View, { title: string; eyebrow: string }> = {
  overview: { title: "Business overview", eyebrow: "TODAY AT A GLANCE" },
  inventory: { title: "Motorcycle inventory", eyebrow: "STOCK CONTROL" },
  sales: { title: "Sales register", eyebrow: "TRANSACTIONS" },
  leads: { title: "Customer enquiries", eyebrow: "LEAD PIPELINE" },
  services: { title: "After-sales queue", eyebrow: "SERVICE OPERATIONS" },
};

const requestStatuses: LeadRecord["status"][] = ["New", "Contacted", "Qualified", "Closed"];
const saleStatuses: SaleRecord["status"][] = ["Completed", "Pending", "Refunded"];
const serviceStatuses: ServiceRecord["status"][] = ["Requested", "Confirmed", "In progress", "Completed", "Cancelled"];

export default function AdminDashboard() {
  const data = useAdminData();
  const [view, setView] = useState<View>("overview");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const filteredInventory = useMemo(() => data.inventory.filter((item) => `${item.id} ${item.brand} ${item.name} ${item.branch} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.inventory, search]);
  const filteredSales = useMemo(() => data.sales.filter((item) => `${item.id} ${item.customer} ${item.motorcycle} ${item.branch} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.sales, search]);
  const filteredLeads = useMemo(() => data.leads.filter((item) => `${item.id} ${item.customer} ${item.motorcycle} ${item.branch} ${item.request} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.leads, search]);
  const filteredServices = useMemo(() => data.services.filter((item) => `${item.id} ${item.customer} ${item.motorcycle} ${item.branch} ${item.service} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.services, search]);

  const stats = useMemo(() => {
    const completedSales = data.sales.filter((sale) => sale.status === "Completed");
    const now = new Date();
    const thisMonth = completedSales.filter((sale) => {
      const date = new Date(`${sale.soldAt}T00:00:00`);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    const availableUnits = data.inventory.filter((item) => item.status === "Available").reduce((sum, item) => sum + item.stock, 0);
    return {
      revenue: thisMonth.reduce((sum, sale) => sum + sale.amountPhp, 0),
      completedCount: thisMonth.length,
      saleCount: completedSales.length,
      averageTicket: completedSales.length ? Math.round(completedSales.reduce((sum, sale) => sum + sale.amountPhp, 0) / completedSales.length) : 0,
      pendingSales: data.sales.filter((sale) => sale.status === "Pending").length,
      openLeads: data.leads.filter((lead) => lead.status !== "Closed").length,
      newLeads: data.leads.filter((lead) => lead.status === "New").length,
      availableUnits,
      reservedUnits: data.inventory.filter((item) => item.status === "Reserved").reduce((sum, item) => sum + item.stock, 0),
      serviceQueue: data.services.filter((service) => service.status === "Requested" || service.status === "Confirmed" || service.status === "In progress").length,
      conversion: data.leads.length ? Math.round((completedSales.length / data.leads.length) * 100) : 0,
    };
  }, [data]);

  const title = viewTitles[view];

  function notify(message: string) {
    setToast(message);
  }

  function updateData(updater: (current: AdminData) => AdminData) {
    try {
      updateAdminData(updater);
    } catch {
      notify("Could not save to this browser. Export a backup before leaving.");
    }
  }

  function removeRecord(kind: Exclude<ModalState, null>["kind"], id: string) {
    if (!window.confirm(`Delete ${id}? This only changes data saved in this browser.`)) return;
    updateData((current) => {
      const removedSale = kind === "sale" ? current.sales.find((record) => record.id === id) : undefined;
      let inventory = kind === "inventory" ? current.inventory.filter((record) => record.id !== id) : current.inventory;
      if (removedSale?.status === "Completed") inventory = adjustInventoryForSale(inventory, removedSale, 1);
      return {
        ...current,
        inventory,
        leads: kind === "lead" ? current.leads.filter((record) => record.id !== id) : current.leads,
        sales: kind === "sale" ? current.sales.filter((record) => record.id !== id) : current.sales,
        services: kind === "service" ? current.services.filter((record) => record.id !== id) : current.services,
      };
    });
    notify(`${id} deleted from this browser.`);
  }

  function submitRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const form = new FormData(event.currentTarget);
    const editing = modal.record;
    const id = editing?.id ?? createRecordId(modal.kind === "inventory" ? "UNIT" : modal.kind === "lead" ? "LEAD" : modal.kind === "sale" ? "SALE" : "SRV");
    const today = new Date().toISOString().slice(0, 10);

    if (modal.kind === "inventory") {
      const record: InventoryRecord = {
        id,
        name: String(form.get("name") ?? "").trim(),
        brand: String(form.get("brand") ?? "").trim(),
        year: Number(form.get("year")),
        pricePhp: Number(form.get("pricePhp")),
        engine: String(form.get("engine") ?? "").trim(),
        condition: String(form.get("condition")) as InventoryRecord["condition"],
        category: String(form.get("category") ?? "Roadster"),
        branch: String(form.get("branch") ?? adminBranches[0]),
        stock: Math.max(0, Number(form.get("stock"))),
        status: String(form.get("status")) as InventoryRecord["status"],
        updatedAt: today,
      };
      updateData((current) => ({ ...current, inventory: editing ? current.inventory.map((item) => item.id === id ? record : item) : [record, ...current.inventory] }));
    }

    if (modal.kind === "lead") {
      const record: LeadRecord = {
        id,
        customer: String(form.get("customer") ?? "").trim(),
        contact: String(form.get("contact") ?? "").trim(),
        request: String(form.get("request")) as LeadRecord["request"],
        motorcycle: String(form.get("motorcycle") ?? ""),
        branch: String(form.get("branch") ?? adminBranches[0]),
        status: String(form.get("status")) as LeadRecord["status"],
        createdAt: editing && "createdAt" in editing ? editing.createdAt : today,
      };
      updateData((current) => ({ ...current, leads: editing ? current.leads.map((item) => item.id === id ? record : item) : [record, ...current.leads] }));
    }

    if (modal.kind === "sale") {
      const record: SaleRecord = {
        id,
        customer: String(form.get("customer") ?? "").trim(),
        motorcycle: String(form.get("motorcycle") ?? ""),
        branch: String(form.get("branch") ?? adminBranches[0]),
        amountPhp: Number(form.get("amountPhp")),
        status: String(form.get("status")) as SaleRecord["status"],
        soldAt: String(form.get("soldAt") ?? today),
      };
      const previous = editing ? data.sales.find((item) => item.id === id) : undefined;
      const sameStockItem = previous?.motorcycle === record.motorcycle && previous.branch === record.branch;
      const consumesUnit = record.status === "Completed" && (previous?.status !== "Completed" || !sameStockItem);
      const availableAtBranch = data.inventory.some((item) => `${item.brand} ${item.name}` === record.motorcycle && item.branch === record.branch && item.status === "Available" && item.stock > 0);
      if (consumesUnit && !availableAtBranch) {
        notify("No available unit for this motorcycle at the selected branch. Choose an available stock item or another branch.");
        return;
      }
      updateData((current) => {
        const previousSale = editing ? current.sales.find((item) => item.id === id) : undefined;
        const sameStockItem = previousSale?.motorcycle === record.motorcycle && previousSale.branch === record.branch;
        let inventory = current.inventory;
        if (previousSale?.status === "Completed" && (record.status !== "Completed" || !sameStockItem)) inventory = adjustInventoryForSale(inventory, previousSale, 1);
        if (record.status === "Completed" && (previousSale?.status !== "Completed" || !sameStockItem)) inventory = adjustInventoryForSale(inventory, record, -1);
        return { ...current, inventory, sales: editing ? current.sales.map((item) => item.id === id ? record : item) : [record, ...current.sales] };
      });
    }

    if (modal.kind === "service") {
      const record: ServiceRecord = {
        id,
        customer: String(form.get("customer") ?? "").trim(),
        contact: String(form.get("contact") ?? "").trim(),
        motorcycle: String(form.get("motorcycle") ?? ""),
        branch: String(form.get("branch") ?? adminBranches[0]),
        service: String(form.get("service") ?? "Routine maintenance"),
        preferredDate: String(form.get("preferredDate") ?? today),
        odometerKm: form.get("odometerKm") ? Number(form.get("odometerKm")) : null,
        status: String(form.get("status")) as ServiceRecord["status"],
        createdAt: editing && "createdAt" in editing ? editing.createdAt : today,
      };
      updateData((current) => ({ ...current, services: editing ? current.services.map((item) => item.id === id ? record : item) : [record, ...current.services] }));
    }

    setModal(null);
    setSearch("");
    notify(`${editing ? "Changes saved for" : "Created"} ${id}.`);
  }

  function resetDemoData() {
    if (!window.confirm("Reset all admin records in this browser to the original sample dataset?")) return;
    try {
      resetAdminData();
    } catch {
      notify("Could not reset browser storage.");
      return;
    }
    setSearch("");
    notify("Sample data restored in this browser.");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `fieldwork-demo-data-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify("Browser data exported as JSON.");
  }

  return (
    <main className="admin-app">
      <aside className="admin-sidebar">
        <Link href="/" className="admin-sidebar-brand"><span className="brand-mark"><Bike size={19} aria-hidden="true" /></span><span>FIELDWORK<small>DEALER DESK</small></span></Link>
        <div className="admin-sidebar-group"><span className="admin-sidebar-label">WORKSPACE</span>
          <SideButton icon={LayoutDashboard} label="Overview" active={view === "overview"} onClick={() => setView("overview")} />
          <SideButton icon={Bike} label="Inventory" count={data.inventory.length} active={view === "inventory"} onClick={() => setView("inventory")} />
          <SideButton icon={BriefcaseBusiness} label="Sales" count={data.sales.length} active={view === "sales"} onClick={() => setView("sales")} />
          <SideButton icon={ContactRound} label="Inquiries" count={data.leads.length} active={view === "leads"} onClick={() => setView("leads")} />
          <SideButton icon={Wrench} label="After-sales" count={data.services.length} active={view === "services"} onClick={() => setView("services")} />
        </div>
        <div className="admin-sidebar-bottom"><span className="demo-status-dot" /> PRIVATE TO THIS BROWSER</div>
      </aside>

      <section className="admin-workspace">
        <header className="admin-workspace-topbar">
          <span>DEALER DESK <span className="crumb-divider">/</span> {view.toUpperCase()}</span>
          <div><span className="browser-data-pill"><span className="demo-status-dot" /> LOCAL DEMO DATA</span><Link href="/">Public site <ArrowRight size={13} aria-hidden="true" /></Link></div>
        </header>

        <div className="admin-workspace-content">
          <div className="admin-page-heading">
            <div><p className="eyebrow eyebrow-muted">{title.eyebrow}</p><h1>{title.title}</h1><p>Changes are saved only in this browser and are not shared with other staff.</p></div>
            <div className="admin-heading-actions"><button type="button" className="admin-quiet-button" onClick={exportData}><Download size={15} aria-hidden="true" /> Export JSON</button><button type="button" className="admin-quiet-button" onClick={resetDemoData}><ArchiveRestore size={15} aria-hidden="true" /> Reset demo</button></div>
          </div>

          <div className="admin-data-notice"><Activity size={15} aria-hidden="true" /><span><strong>Prototype mode.</strong> No login, database, payment provider, or customer system is connected. The prefilled records are fictional examples.</span></div>

          {view === "overview" && <OverviewView data={data} stats={stats} setView={setView} />}
          {view === "inventory" && <InventoryView records={filteredInventory} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "inventory" })} onEdit={(record) => setModal({ kind: "inventory", record })} onDelete={(id) => removeRecord("inventory", id)} />}
          {view === "sales" && <SalesView records={filteredSales} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "sale" })} onEdit={(record) => setModal({ kind: "sale", record })} onDelete={(id) => removeRecord("sale", id)} />}
          {view === "leads" && <LeadsView records={filteredLeads} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "lead" })} onEdit={(record) => setModal({ kind: "lead", record })} onDelete={(id) => removeRecord("lead", id)} />}
          {view === "services" && <ServicesView records={filteredServices} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "service" })} onEdit={(record) => setModal({ kind: "service", record })} onDelete={(id) => removeRecord("service", id)} />}
        </div>
      </section>

      {modal && <RecordModal modal={modal} inventory={data.inventory} onClose={() => setModal(null)} onSubmit={submitRecord} />}
      {toast && <div className="admin-toast" role="status"><Check size={15} aria-hidden="true" /> {toast}</div>}
    </main>
  );
}

function adjustInventoryForSale(inventory: InventoryRecord[], sale: SaleRecord, quantityDelta: number) {
  const matchingIndex = inventory.findIndex((item) => `${item.brand} ${item.name}` === sale.motorcycle && item.branch === sale.branch);
  if (matchingIndex < 0) return inventory;
  const item = inventory[matchingIndex];
  if (quantityDelta < 0 && (item.status !== "Available" || item.stock <= 0)) return inventory;
  const stock = Math.max(0, item.stock + quantityDelta);
  const status: InventoryRecord["status"] = quantityDelta > 0 && item.status === "Sold" ? "Available" : quantityDelta < 0 && stock === 0 ? "Sold" : item.status;
  return inventory.map((record, index) => index === matchingIndex ? { ...record, stock, status, updatedAt: new Date().toISOString().slice(0, 10) } : record);
}

function SideButton({ icon: Icon, label, count, active, onClick }: { icon: typeof Bike; label: string; count?: number; active: boolean; onClick: () => void }) {
  return <button className={`admin-side-button ${active ? "active" : ""}`} type="button" onClick={onClick}><Icon size={17} aria-hidden="true" /><span>{label}</span>{count !== undefined && <small>{count}</small>}</button>;
}

function OverviewView({ data, stats, setView }: { data: AdminData; stats: { revenue: number; completedCount: number; saleCount: number; averageTicket: number; pendingSales: number; openLeads: number; newLeads: number; availableUnits: number; reservedUnits: number; serviceQueue: number; conversion: number }; setView: (view: View) => void }) {
  const revenueTrend = data.sales.filter((sale) => sale.status === "Completed").reduce((total, sale) => total + sale.amountPhp, 0);
  return <>
    <div className="admin-kpi-grid">
      <KpiCard icon={Banknote} label="Revenue this month" value={peso.format(stats.revenue)} sub={`${stats.completedCount} completed sale${stats.completedCount === 1 ? "" : "s"} this month`} />
      <KpiCard icon={BriefcaseBusiness} label="Completed sales" value={String(stats.saleCount)} sub={`${stats.pendingSales} pending transactions`} />
      <KpiCard icon={Banknote} label="Average sale value" value={peso.format(stats.averageTicket)} sub="Completed sample transactions" />
      <KpiCard icon={Bike} label="Available stock" value={String(stats.availableUnits)} sub={`${stats.reservedUnits} units reserved`} />
      <KpiCard icon={ContactRound} label="Open inquiries" value={String(stats.openLeads)} sub={`${stats.newLeads} new and awaiting follow-up`} />
      <KpiCard icon={Wrench} label="Service queue" value={String(stats.serviceQueue)} sub="Requested, confirmed, or in progress" />
    </div>
    <div className="admin-dashboard-grid">
      <section className="admin-panel revenue-panel">
        <div className="admin-panel-heading"><div><span>SALES PERFORMANCE</span><h2>Completed sales</h2></div><span className="admin-period-chip">ALL TIME · DEMO</span></div>
        <div className="admin-revenue-total"><strong>{peso.format(revenueTrend)}</strong><span>{stats.saleCount} completed records</span></div>
        <div className="admin-revenue-bars" role="img" aria-label="Illustrative revenue comparison by sample transaction">
          {data.sales.filter((sale) => sale.status === "Completed").slice(0, 8).map((sale) => {
            const maximum = Math.max(...data.sales.map((record) => record.amountPhp), 1);
            return <div className="admin-revenue-column" key={sale.id} title={`${sale.motorcycle}: ${peso.format(sale.amountPhp)}`}><span style={{ height: `${Math.max(9, sale.amountPhp / maximum * 100)}%` }} /><small>{sale.id.slice(-2)}</small></div>;
          })}
        </div>
        <p className="admin-panel-footnote">Revenue is the sum of records marked Completed. Pending and refunded transactions are excluded; no taxes, costs, or payment reconciliation are modeled.</p>
      </section>
      <section className="admin-panel breakdown-panel">
        <div className="admin-panel-heading"><div><span>OPERATIONS</span><h2>Business snapshot</h2></div><Activity size={17} aria-hidden="true" /></div>
        <SnapshotRow label="Inventory models" value={String(data.inventory.length)} onClick={() => setView("inventory")} />
        <SnapshotRow label="Units currently available" value={String(stats.availableUnits)} onClick={() => setView("inventory")} />
        <SnapshotRow label="Sales awaiting completion" value={String(stats.pendingSales)} onClick={() => setView("sales")} />
        <SnapshotRow label="Lead conversion" value={`${stats.conversion}%`} onClick={() => setView("leads")} />
        <SnapshotRow label="Upcoming/active service jobs" value={String(stats.serviceQueue)} onClick={() => setView("services")} />
        <p className="admin-panel-footnote">Conversion uses completed-sale count divided by all saved sample leads; it is directional only.</p>
      </section>
    </div>
    <div className="admin-dashboard-grid admin-dashboard-lower">
      <section className="admin-panel"><div className="admin-panel-heading"><div><span>FOLLOW-UP</span><h2>Latest inquiries</h2></div><button className="admin-text-action" type="button" onClick={() => setView("leads")}>View all <ArrowRight size={13} aria-hidden="true" /></button></div><div className="admin-recent-list">{data.leads.slice(0, 4).map((lead) => <div key={lead.id}><span className="admin-avatar">{lead.customer.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><span className="admin-recent-main"><strong>{lead.customer}</strong><small>{lead.request} · {lead.motorcycle}</small></span><StatusBadge value={lead.status} /></div>)}</div></section>
      <section className="admin-panel"><div className="admin-panel-heading"><div><span>AFTER-SALES</span><h2>Service appointments</h2></div><button className="admin-text-action" type="button" onClick={() => setView("services")}>Open queue <ArrowRight size={13} aria-hidden="true" /></button></div><div className="admin-recent-list">{data.services.slice(0, 4).map((service) => <div key={service.id}><span className="admin-service-icon"><Wrench size={15} aria-hidden="true" /></span><span className="admin-recent-main"><strong>{service.customer}</strong><small>{service.service} · {service.preferredDate}</small></span><StatusBadge value={service.status} /></div>)}</div></section>
    </div>
  </>;
}

function KpiCard({ icon: Icon, label, value, sub }: { icon: typeof Bike; label: string; value: string; sub: string }) {
  return <article className="admin-kpi-card"><div><span>{label}</span><Icon size={17} aria-hidden="true" /></div><strong>{value}</strong><small>{sub}</small></article>;
}

function SnapshotRow({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return <button className="snapshot-row" type="button" onClick={onClick}><span>{label}</span><strong>{value}</strong><ArrowRight size={13} aria-hidden="true" /></button>;
}

function SearchToolbar({ search, setSearch, buttonLabel, onAdd }: { search: string; setSearch: (value: string) => void; buttonLabel: string; onAdd: () => void }) {
  return <div className="admin-table-toolbar"><label className="admin-table-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search records</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." /></label><button className="admin-primary-button" type="button" onClick={onAdd}><Plus size={15} aria-hidden="true" /> {buttonLabel}</button></div>;
}

function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return <div className="admin-record-actions"><button type="button" title="Edit record" aria-label="Edit record" onClick={onEdit}><Pencil size={14} aria-hidden="true" /></button><button type="button" title="Delete record" aria-label="Delete record" onClick={onDelete}><Trash2 size={14} aria-hidden="true" /></button></div>;
}

function InventoryView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: InventoryRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: InventoryRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add motorcycle" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Motorcycle</th><th>Year / engine</th><th>Branch</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.brand} {item.name}</span><small>{item.id} · {item.condition}</small></td><td>{item.year}<small>{item.engine}</small></td><td>{item.branch}</td><td>{peso.format(item.pricePhp)}</td><td>{item.stock}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No motorcycles match your search." />}</div></section>;
}

function SalesView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: SaleRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: SaleRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Record sale" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Sale ID</th><th>Customer</th><th>Motorcycle</th><th>Branch</th><th>Sale date</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.id}</span></td><td>{item.customer}</td><td>{item.motorcycle}</td><td>{item.branch}</td><td>{item.soldAt}</td><td>{peso.format(item.amountPhp)}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No sales match your search." />}</div></section>;
}

function LeadsView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: LeadRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: LeadRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add inquiry" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Lead ID</th><th>Customer / contact</th><th>Request</th><th>Motorcycle</th><th>Branch</th><th>Received</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.id}</span></td><td><span className="table-primary">{item.customer}</span><small>{item.contact}</small></td><td>{item.request}</td><td>{item.motorcycle}</td><td>{item.branch}</td><td>{item.createdAt}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No inquiries match your search." />}</div></section>;
}

function ServicesView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: ServiceRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: ServiceRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add service job" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Request ID</th><th>Customer / contact</th><th>Motorcycle</th><th>Service</th><th>Branch</th><th>Preferred date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.id}</span></td><td><span className="table-primary">{item.customer}</span><small>{item.contact}</small></td><td>{item.motorcycle}</td><td>{item.service}{item.odometerKm !== null && <small>{item.odometerKm.toLocaleString()} km</small>}</td><td>{item.branch}</td><td>{item.preferredDate}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No service jobs match your search." />}</div></section>;
}

function EmptyTable({ message }: { message: string }) {
  return <div className="admin-empty-table"><ClipboardList size={21} aria-hidden="true" /><p>{message}</p></div>;
}

function StatusBadge({ value }: { value: string }) {
  const className = value.toLowerCase().replaceAll(" ", "-");
  return <span className={`admin-status-badge status-${className}`}>{value}</span>;
}

function RecordModal({ modal, inventory, onClose, onSubmit }: { modal: Exclude<ModalState, null>; inventory: InventoryRecord[]; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const editing = modal.record;
  const inventoryValues = editing as Partial<InventoryRecord> | undefined;
  const leadValues = editing as Partial<LeadRecord> | undefined;
  const saleValues = editing as Partial<SaleRecord> | undefined;
  const serviceValues = editing as Partial<ServiceRecord> | undefined;
  const title = `${editing ? "Edit" : "Add"} ${modal.kind === "inventory" ? "motorcycle" : modal.kind === "lead" ? "inquiry" : modal.kind === "sale" ? "sale" : "service job"}`;
  const motorcyclesInStock = [...new Set([...motorcycles.map((item) => `${item.brand} ${item.name}`), ...[]])];
  const selectedSaleMotorcycle = saleValues?.motorcycle ?? motorcyclesInStock[0];
  const assignedStockBranch = inventory.find((item) => `${item.brand} ${item.name}` === selectedSaleMotorcycle)?.branch;

  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="admin-record-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title"><header><div><p className="eyebrow eyebrow-muted">LOCAL DEMO RECORD</p><h2 id="admin-modal-title">{title}</h2></div><button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></header><form onSubmit={onSubmit}>
    {modal.kind === "inventory" && <>
      <FormField name="brand" label="Make" defaultValue={inventoryValues?.brand ?? ""} required />
      <FormField name="name" label="Model" defaultValue={inventoryValues?.name ?? ""} required />
      <div className="admin-form-row"><FormField name="year" label="Model year" type="number" min="1950" max="2100" defaultValue={inventoryValues?.year ?? new Date().getFullYear()} required /><FormField name="pricePhp" label="Price (PHP)" type="number" min="1" defaultValue={inventoryValues?.pricePhp ?? ""} required /></div>
      <div className="admin-form-row"><FormField name="engine" label="Engine size" defaultValue={inventoryValues?.engine ?? ""} required /><FormField name="stock" label="Stock units" type="number" min="0" defaultValue={inventoryValues?.stock ?? 1} required /></div>
      <div className="admin-form-row"><SelectField name="condition" label="Condition" defaultValue={inventoryValues?.condition ?? "New"} options={["New", "Pre-owned"]} /><SelectField name="category" label="Category" defaultValue={inventoryValues?.category ?? "Roadster"} options={["Roadster", "Sport", "Adventure", "Cruiser", "Scooter", "Commuter", "Other"]} /></div>
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={inventoryValues?.branch ?? adminBranches[0]} options={adminBranches} /><SelectField name="status" label="Status" defaultValue={inventoryValues?.status ?? "Available"} options={["Available", "Reserved", "Sold", "Service"]} /></div>
    </>}
    {modal.kind === "lead" && <>
      <FormField name="customer" label="Customer name" defaultValue={leadValues?.customer ?? ""} required /><FormField name="contact" label="Contact detail" defaultValue={leadValues?.contact ?? ""} required />
      <div className="admin-form-row"><SelectField name="request" label="Inquiry type" defaultValue={leadValues?.request ?? "Availability"} options={["Availability", "Test ride", "Financing", "Visit"]} /><SelectField name="status" label="Lead status" defaultValue={leadValues?.status ?? "New"} options={requestStatuses} /></div>
      <SelectField name="motorcycle" label="Motorcycle" defaultValue={leadValues?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} /><SelectField name="branch" label="Branch" defaultValue={leadValues?.branch ?? adminBranches[0]} options={adminBranches} />
    </>}
    {modal.kind === "sale" && <>
      <FormField name="customer" label="Customer name" defaultValue={saleValues?.customer ?? ""} required /><SelectField name="motorcycle" label="Motorcycle" defaultValue={saleValues?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} />
      <div className="admin-form-row"><FormField name="amountPhp" label="Sale amount (PHP)" type="number" min="1" defaultValue={saleValues?.amountPhp ?? ""} required /><FormField name="soldAt" label="Sale date" type="date" defaultValue={saleValues?.soldAt ?? new Date().toISOString().slice(0, 10)} required /></div>
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={saleValues?.branch ?? assignedStockBranch ?? adminBranches[0]} options={adminBranches} /><SelectField name="status" label="Status" defaultValue={saleValues?.status ?? "Completed"} options={saleStatuses} /></div>
    </>}
    {modal.kind === "service" && <>
      <FormField name="customer" label="Customer name" defaultValue={serviceValues?.customer ?? ""} required /><FormField name="contact" label="Contact detail" defaultValue={serviceValues?.contact ?? ""} required />
      <SelectField name="motorcycle" label="Motorcycle" defaultValue={serviceValues?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} /><FormField name="service" label="Service required" defaultValue={serviceValues?.service ?? "Routine maintenance"} required />
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={serviceValues?.branch ?? adminBranches[0]} options={adminBranches} /><FormField name="preferredDate" label="Preferred date" type="date" defaultValue={serviceValues?.preferredDate ?? new Date().toISOString().slice(0, 10)} required /></div>
      <div className="admin-form-row"><FormField name="odometerKm" label="Odometer (km)" type="number" min="0" defaultValue={serviceValues?.odometerKm ?? ""} /><SelectField name="status" label="Status" defaultValue={serviceValues?.status ?? "Requested"} options={serviceStatuses} /></div>
    </>}
    <p className="admin-modal-note">This record is only saved in this browser. Do not enter real customer data here.</p><footer><button type="button" className="admin-quiet-button" onClick={onClose}>Cancel</button><button className="admin-primary-button" type="submit"><Check size={15} aria-hidden="true" /> {editing ? "Save changes" : "Create record"}</button></footer>
  </form></section></div>;
}

function FormField({ name, label, defaultValue, type = "text", min, max, required = false }: { name: string; label: string; defaultValue: string | number; type?: string; min?: string; max?: string; required?: boolean }) {
  return <label className="admin-form-field"><span>{label}{required ? " *" : ""}</span><input name={name} type={type} min={min} max={max} defaultValue={defaultValue} required={required} /></label>;
}

function SelectField({ name, label, defaultValue, options }: { name: string; label: string; defaultValue: string; options: string[] }) {
  return <label className="admin-form-field"><span>{label}</span><select name={name} defaultValue={defaultValue}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}
