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
  CreditCard,
  Download,
  LayoutDashboard,
  MapPin,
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
  BranchRecord,
  BranchOpeningHours,
  createRecordId,
  InventoryRecord,
  LeadRecord,
  ReservationRecord,
  SaleRecord,
  ServiceRecord,
} from "@/lib/admin-data";
import { motorcycles, peso } from "@/lib/motorcycles";
import { resetAdminData, updateAdminData, useAdminData } from "@/lib/admin-store";

type View = "overview" | "inventory" | "sales" | "leads" | "services" | "branches" | "reservations";
type DatabaseMode = "checking" | "local" | "database" | "login" | "setup";
type ModalState =
  | { kind: "inventory"; record?: InventoryRecord }
  | { kind: "sale"; record?: SaleRecord; sourceLead?: LeadRecord }
  | { kind: "lead"; record?: LeadRecord }
  | { kind: "service"; record?: ServiceRecord }
  | { kind: "branch"; record?: BranchRecord }
  | null;
const emptyAdminData: AdminData = { inventory: [], leads: [], sales: [], services: [], branches: [], reservations: [] };

const viewTitles: Record<View, { title: string; eyebrow: string }> = {
  overview: { title: "Business overview", eyebrow: "TODAY AT A GLANCE" },
  inventory: { title: "Motorcycle inventory", eyebrow: "STOCK CONTROL" },
  sales: { title: "Sales register", eyebrow: "TRANSACTIONS" },
  leads: { title: "Customer enquiries", eyebrow: "LEAD PIPELINE" },
  services: { title: "After-sales queue", eyebrow: "SERVICE OPERATIONS" },
  branches: { title: "Branches & availability", eyebrow: "LOCATIONS & SCHEDULES" },
  reservations: { title: "Online reservations", eyebrow: "DEPOSIT REVIEW" },
};

const requestTypes: LeadRecord["request"][] = ["Availability", "Test ride", "Financing", "Visit", "Service"];
const requestStatuses: LeadRecord["status"][] = ["New", "Contacted", "Qualified", "Closed"];
const saleStatuses: SaleRecord["status"][] = ["Completed", "Pending", "Refunded"];
const serviceStatuses: ServiceRecord["status"][] = ["Requested", "Confirmed", "In progress", "Completed", "Cancelled"];

export default function AdminDashboard() {
  const localData = useAdminData();
  const [databaseMode, setDatabaseMode] = useState<DatabaseMode>("checking");
  const [databaseData, setDatabaseData] = useState<AdminData | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [accessError, setAccessError] = useState("");
  const [view, setView] = useState<View>("overview");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState("");
  const [seeding, setSeeding] = useState(false);

  const data = databaseMode === "database" ? databaseData ?? emptyAdminData : localData;

  useEffect(() => {
    let active = true;
    async function initializeDataMode() {
      try {
        const sessionResponse = await fetch("/api/admin/session", { cache: "no-store" });
        const session = await sessionResponse.json() as { mode: "local" | "database" | "setup"; authenticated?: boolean; message?: string };
        if (!active) return;
        if (session.mode === "local") {
          setDatabaseMode("local");
          return;
        }
        if (session.mode === "setup") {
          setAccessError(session.message ?? "");
          setDatabaseMode("setup");
          return;
        }
        if (!session.authenticated) {
          setDatabaseMode("login");
          return;
        }
        const dataResponse = await fetch("/api/admin/data", { cache: "no-store" });
        if (!dataResponse.ok) throw new Error("Could not read the dealership database.");
        setDatabaseData(await dataResponse.json() as AdminData);
        setDatabaseMode("database");
      } catch {
        if (active) {
          setAccessError("The admin data service could not be reached. Check MongoDB configuration and connection access.");
          setDatabaseMode("setup");
        }
      }
    }
    void initializeDataMode();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const filteredInventory = useMemo(() => data.inventory.filter((item) => `${item.id} ${item.brand} ${item.name} ${item.engine} ${item.condition} ${item.category} ${item.mileage} ${item.color} ${item.branch} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.inventory, search]);
  const filteredSales = useMemo(() => data.sales.filter((item) => `${item.id} ${item.customer} ${item.motorcycle} ${item.branch} ${item.status} ${item.saleType ?? "Cash"} ${item.leadId ?? ""} ${item.soldAt} ${item.amountPhp}`.toLowerCase().includes(search.toLowerCase())), [data.sales, search]);
  const filteredLeads = useMemo(() => data.leads.filter((item) => `${item.id} ${item.customer} ${item.contact} ${item.email ?? ""} ${item.message ?? ""} ${item.motorcycle} ${item.branch} ${item.request} ${item.status} ${item.financeStatus ?? ""}`.toLowerCase().includes(search.toLowerCase())), [data.leads, search]);
  const filteredServices = useMemo(() => data.services.filter((item) => `${item.id} ${item.customer} ${item.contact} ${item.email ?? ""} ${item.motorcycle} ${item.branch} ${item.service} ${item.preferredDate} ${item.preferredTime ?? ""} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.services, search]);
  const filteredBranches = useMemo(() => data.branches.filter((item) => `${item.id} ${item.name} ${item.city} ${item.region} ${item.address} ${item.phone}`.toLowerCase().includes(search.toLowerCase())), [data.branches, search]);
  const filteredReservations = useMemo(() => data.reservations.filter((item) => `${item.id} ${item.customer} ${item.contact} ${item.email} ${item.motorcycle} ${item.branch} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [data.reservations, search]);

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
      pendingReservations: data.reservations.filter((reservation) => reservation.status === "Pending staff").length,
      conversion: data.leads.length ? Math.round((completedSales.length / data.leads.length) * 100) : 0,
    };
  }, [data]);

  const title = viewTitles[view];

  function notify(message: string) {
    setToast(message);
  }

  function recordSaleFromLead(lead: LeadRecord) {
    const linkedSale = data.sales.find((sale) => sale.leadId === lead.id);
    if (lead.convertedSaleId || linkedSale) {
      notify("This inquiry already has a linked sale.");
      return;
    }
    if (lead.request === "Financing" && lead.financeStatus !== "Approved") {
      notify("Record finance approval before adding this inquiry to sales.");
      return;
    }
    setModal({ kind: "sale", sourceLead: lead });
  }

  function updateData(updater: (current: AdminData) => AdminData) {
    if (databaseMode === "database") {
      const previous = data;
      const next = updater(previous);
      const changes = buildAdminChanges(previous, next);
      setDatabaseData(next);
      if (changes.length === 0) return;
      void fetch("/api/admin/sync", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      }).then(async (response) => {
        if (!response.ok) {
          const result = await response.json() as { error?: string };
          throw new Error(result.error ?? "Database write failed.");
        }
      }).catch((error: unknown) => {
        setDatabaseData(previous);
        const message = error instanceof Error ? error.message : "MongoDB could not save that change.";
        notify(`${message} Data was reverted; refresh and retry.`);
      });
      return;
    }
    try {
      updateAdminData(updater);
    } catch {
      notify("Could not save to this browser. Export a backup before leaving.");
    }
  }

  function removeRecord(kind: Exclude<ModalState, null>["kind"], id: string) {
    const storageName = databaseMode === "database" ? "MongoDB" : "this browser";
    if (kind === "lead") {
      const lead = data.leads.find((record) => record.id === id);
      if (lead?.convertedSaleId || data.sales.some((sale) => sale.leadId === id)) {
        notify("This inquiry is linked to a sale and cannot be deleted. Keep it as part of the sales history.");
        return;
      }
    }
    if (kind === "sale" && data.sales.some((sale) => sale.id === id && sale.leadId)) {
      notify("This sale is linked to an inquiry and cannot be deleted. Update its status instead.");
      return;
    }
    if (kind === "branch") {
      const branch = data.branches.find((record) => record.id === id);
      if (!branch) return;
      const isReferenced = data.inventory.some((record) => record.branch === branch.name)
        || data.leads.some((record) => record.branch === branch.name)
        || data.sales.some((record) => record.branch === branch.name)
        || data.services.some((record) => record.branch === branch.name || record.branchId === id)
        || data.reservations.some((record) => record.branch === branch.name);
      if (isReferenced) {
        notify("This branch has linked records and cannot be deleted. Deactivate it instead.");
        return;
      }
    }
    if (!window.confirm(`Delete ${id}? This removes the record from ${storageName}.`)) return;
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
        branches: kind === "branch" ? current.branches.filter((record) => record.id !== id) : current.branches,
      };
    });
    notify(`${id} deleted from ${storageName}.`);
  }

  function setBranchActive(branchId: string, isActive: boolean) {
    updateData((current) => ({
      ...current,
      branches: current.branches.map((branch) => branch.id === branchId ? { ...branch, isActive } : branch),
    }));
    notify(isActive ? "Branch published." : "Branch unpublished; new bookings are disabled.");
  }

  async function updateReservationStatus(reservation: ReservationRecord, action: "confirm" | "cancel") {
    const actionLabel = action === "confirm"
      ? "confirm this paid reservation"
      : reservation.status === "Refund pending"
        ? "check the pending refund in Stripe"
        : "cancel this reservation";
    const actionDetails = action === "confirm"
      ? "The deposit will no longer be refundable through this dashboard."
      : reservation.status === "Refund pending"
        ? "This checks Stripe using the same idempotent refund request."
        : "A paid deposit will be refunded and the unit released.";
    if (!window.confirm(`Are you sure you want to ${actionLabel}? ${actionDetails}`)) return;

    try {
      const response = await fetch("/api/admin/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reservation.id, action }),
      });
      const result = await response.json() as { error?: string; notification?: string; status?: string };
      if (!response.ok) {
        notify(result.error ?? "Could not update this reservation.");
        return;
      }
      const dataResponse = await fetch("/api/admin/data", { cache: "no-store" });
      if (!dataResponse.ok) throw new Error("Reservation updated but admin data could not be reloaded.");
      setDatabaseData(await dataResponse.json() as AdminData);
      const statusMessage = action === "confirm"
        ? "Reservation confirmed."
        : result.status === "Expired"
          ? "Checkout expired and the inventory unit was released."
          : result.status === "Refund pending"
            ? "Inventory unit released; the Stripe refund is pending and needs follow-up."
            : "Reservation cancelled and the deposit refund is complete.";
      const emailMessage = result.notification === "failed"
        ? " Customer email delivery failed."
        : result.notification === "not_configured"
          ? " Email notifications are not configured."
          : "";
      notify(`${statusMessage}${emailMessage}`);
    } catch {
      notify("Could not verify the reservation update. Refresh the dashboard before retrying.");
    }
  }

  async function loadSampleData() {
    if (databaseMode !== "database" || seeding) return;
    const hasRecords = data.inventory.length + data.leads.length + data.sales.length + data.services.length + data.branches.length + data.reservations.length > 0;
    if (hasRecords) {
      notify("Sample data can only be imported into an empty database.");
      return;
    }
    if (!window.confirm("Import fictional sample records into the configured MongoDB database? This is intended for a test database.")) return;
    setSeeding(true);
    try {
      const response = await fetch("/api/admin/seed", { method: "POST" });
      if (response.status === 409) {
        notify("Sample data can only be imported into an empty database. Refresh to see the latest records.");
        return;
      }
      if (!response.ok) throw new Error("Sample import failed.");
      const dataResponse = await fetch("/api/admin/data", { cache: "no-store" });
      if (!dataResponse.ok) throw new Error("Could not reload the imported records.");
      setDatabaseData(await dataResponse.json() as AdminData);
      setView("inventory");
      notify("Fictional sample records imported into MongoDB.");
    } catch {
      notify("MongoDB could not import sample data. Refresh and retry.");
    } finally {
      setSeeding(false);
    }
  }

  function submitRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const form = new FormData(event.currentTarget);
    const editing = modal.record;
    const saleSourceLead = modal.kind === "sale" ? modal.sourceLead : undefined;
    const id = editing?.id ?? createRecordId(modal.kind === "inventory" ? "UNIT" : modal.kind === "lead" ? "LEAD" : modal.kind === "sale" ? "SALE" : modal.kind === "branch" ? "BRANCH" : "SRV");
    const today = new Date().toISOString().slice(0, 10);

    if (modal.kind === "inventory") {
      const rawImages = String(form.get("images") ?? "");
      const imageEntries = parseInventoryImages(rawImages);
      const imageLines = rawImages.split("\n").map((line) => line.trim()).filter(Boolean);
      if (imageLines.length !== imageEntries.length) {
        notify("Every gallery image must use a valid HTTP or HTTPS URL.");
        return;
      }
      if (imageEntries.length > 30 || imageEntries.some((image) => image.url.length > 2048 || image.alt.length > 500 || (image.caption?.length ?? 0) > 250)) {
        notify("Use at most 30 gallery images. URLs, alt text, and captions have maximum lengths of 2,048, 500, and 250 characters.");
        return;
      }
      const fallbackImage = String(form.get("image") ?? "").trim();
      const primaryImage = imageEntries[0]?.url || fallbackImage || motorcycles[0]?.image || "";
      if (!imageEntries.length && parseInventoryImages(`${primaryImage}|${String(form.get("imageAlt") ?? "Motorcycle image")}`).length !== 1) {
        notify("The primary image must use a valid HTTP or HTTPS URL.");
        return;
      }
      const primaryImageAlt = imageEntries[0]?.alt || String(form.get("imageAlt") ?? "Motorcycle image").trim() || "Motorcycle image";
      const condition = String(form.get("condition")) as InventoryRecord["condition"];
      const record: InventoryRecord = {
        id,
        name: String(form.get("name") ?? "").trim(),
        brand: String(form.get("brand") ?? "").trim(),
        year: Number(form.get("year")),
        pricePhp: Number(form.get("pricePhp")),
        engine: String(form.get("engine") ?? "").trim(),
        condition,
        category: String(form.get("category") ?? "Roadster"),
        mileage: String(form.get("mileage") ?? "").trim() || (condition === "New" ? "Brand new" : "Not specified"),
        color: String(form.get("color") ?? "").trim() || "Not specified",
        description: String(form.get("description") ?? "").trim() || "Contact the dealership for more information.",
        branch: String(form.get("branch") ?? adminBranches[0]),
        stock: Math.max(0, Number(form.get("stock"))),
        status: String(form.get("status")) as InventoryRecord["status"],
        image: primaryImage,
        imageAlt: primaryImageAlt,
        images: imageEntries.length ? imageEntries : [{ url: primaryImage, alt: primaryImageAlt }],
        updatedAt: today,
      };
      updateData((current) => ({ ...current, inventory: editing ? current.inventory.map((item) => item.id === id ? record : item) : [record, ...current.inventory] }));
    }

    if (modal.kind === "lead") {
      const existingLead = editing as LeadRecord | undefined;
      const request = String(form.get("request")) as LeadRecord["request"];
      const financeStatus = request === "Financing"
        ? String(form.get("financeStatus") ?? "Pending") as NonNullable<LeadRecord["financeStatus"]>
        : undefined;
      const record: LeadRecord = {
        id,
        customer: String(form.get("customer") ?? "").trim(),
        contact: String(form.get("contact") ?? "").trim(),
        email: String(form.get("email") ?? "").trim() || undefined,
        message: String(form.get("message") ?? "").trim() || undefined,
        request,
        motorcycle: String(form.get("motorcycle") ?? ""),
        branch: String(form.get("branch") ?? adminBranches[0]),
        status: existingLead?.convertedSaleId ? "Closed" : String(form.get("status")) as LeadRecord["status"],
        ...(financeStatus ? { financeStatus } : {}),
        ...(existingLead?.convertedSaleId ? { convertedSaleId: existingLead.convertedSaleId } : {}),
        createdAt: editing && "createdAt" in editing ? editing.createdAt : today,
      };
      updateData((current) => ({ ...current, leads: editing ? current.leads.map((item) => item.id === id ? record : item) : [record, ...current.leads] }));
    }

    if (modal.kind === "sale") {
      const saleValues = editing as SaleRecord | undefined;
      const linkedLead = saleSourceLead ? data.leads.find((lead) => lead.id === saleSourceLead.id) : undefined;
      const saleType = String(form.get("saleType")) as NonNullable<SaleRecord["saleType"]>;
      if (saleSourceLead) {
        if (!linkedLead || linkedLead.convertedSaleId || data.sales.some((sale) => sale.leadId === saleSourceLead.id)) {
          notify("This inquiry is no longer available for sale conversion. Refresh and retry.");
          return;
        }
        if ((linkedLead.request === "Financing" || saleType === "Financing") && linkedLead.financeStatus !== "Approved") {
          notify("Finance approval is required before recording this inquiry as a sale.");
          return;
        }
      }
      const leadId = saleSourceLead?.id ?? saleValues?.leadId;
      const record: SaleRecord = {
        id,
        customer: String(form.get("customer") ?? saleSourceLead?.customer ?? "").trim(),
        motorcycle: String(form.get("motorcycle") ?? saleSourceLead?.motorcycle ?? ""),
        branch: String(form.get("branch") ?? saleSourceLead?.branch ?? adminBranches[0]),
        amountPhp: Number(form.get("amountPhp")),
        saleType,
        ...(leadId ? { leadId } : {}),
        status: String(form.get("status")) as SaleRecord["status"],
        soldAt: String(form.get("soldAt") ?? today),
      };
      const previous = saleValues ? data.sales.find((item) => item.id === id) : undefined;
      const sameStockItem = previous?.motorcycle === record.motorcycle && previous.branch === record.branch;
      const consumesUnit = record.status === "Completed" && (previous?.status !== "Completed" || !sameStockItem);
      const availableAtBranch = data.inventory.some((item) => `${item.brand} ${item.name}` === record.motorcycle && item.branch === record.branch && item.status === "Available" && item.stock > 0);
      if (consumesUnit && !availableAtBranch) {
        notify("No available unit for this motorcycle at the selected branch. Choose an available stock item or another branch.");
        return;
      }
      updateData((current) => {
        const previousSale = saleValues ? current.sales.find((item) => item.id === id) : undefined;
        const sameStockItem = previousSale?.motorcycle === record.motorcycle && previousSale.branch === record.branch;
        let inventory = current.inventory;
        if (previousSale?.status === "Completed" && (record.status !== "Completed" || !sameStockItem)) inventory = adjustInventoryForSale(inventory, previousSale, 1);
        if (record.status === "Completed" && (previousSale?.status !== "Completed" || !sameStockItem)) inventory = adjustInventoryForSale(inventory, record, -1);
        return {
          ...current,
          inventory,
          leads: saleSourceLead
            ? current.leads.map((lead) => lead.id === saleSourceLead.id ? { ...lead, status: "Closed", convertedSaleId: id } : lead)
            : current.leads,
          sales: saleValues ? current.sales.map((item) => item.id === id ? record : item) : [record, ...current.sales],
        };
      });
    }

    if (modal.kind === "service") {
      const previousService = editing as ServiceRecord | undefined;
      const hasBookedSlot = Boolean(previousService?.bookingSlotId);
      const selectedBranchName = String(form.get("branch") ?? previousService?.branch ?? adminBranches[0]);
      const record: ServiceRecord = {
        id,
        customer: String(form.get("customer") ?? "").trim(),
        contact: String(form.get("contact") ?? "").trim(),
        email: String(form.get("email") ?? "").trim() || undefined,
        motorcycle: String(form.get("motorcycle") ?? ""),
        branch: hasBookedSlot ? previousService?.branch ?? selectedBranchName : selectedBranchName,
        branchId: previousService?.branchId ?? data.branches.find((branch) => branch.name === selectedBranchName)?.id,
        service: String(form.get("service") ?? "Routine maintenance"),
        preferredDate: hasBookedSlot ? previousService?.preferredDate ?? today : String(form.get("preferredDate") ?? today),
        preferredTime: previousService?.preferredTime,
        bookingSlotId: previousService?.bookingSlotId,
        odometerKm: form.get("odometerKm") ? Number(form.get("odometerKm")) : null,
        status: String(form.get("status")) as ServiceRecord["status"],
        createdAt: editing && "createdAt" in editing ? editing.createdAt : today,
      };
      updateData((current) => ({ ...current, services: editing ? current.services.map((item) => item.id === id ? record : item) : [record, ...current.services] }));
    }

    if (modal.kind === "branch") {
      const branchValues = editing as BranchRecord | undefined;
      const record: BranchRecord = {
        id,
        name: String(form.get("name") ?? "").trim(),
        city: String(form.get("city") ?? "").trim(),
        region: String(form.get("region") ?? "").trim(),
        address: String(form.get("address") ?? "").trim(),
        phone: String(form.get("phone") ?? "").trim(),
        email: String(form.get("email") ?? "").trim() || undefined,
        mapUrl: String(form.get("mapUrl") ?? "").trim() || undefined,
        isActive: form.get("isActive") === "on",
        timezone: "Asia/Manila",
        slotDurationMinutes: 60,
        capacityPerSlot: Number(form.get("capacityPerSlot")),
        hours: Array.from({ length: 7 }, (_, day) => ({
          day,
          openTime: String(form.get(`openTime-${day}`) ?? "09:00"),
          closeTime: String(form.get(`closeTime-${day}`) ?? "17:00"),
          closed: form.get(`closed-${day}`) === "on",
        })),
      };
      updateData((current) => {
        const oldName = branchValues?.name;
        const rename = oldName && oldName !== record.name;
        return {
          ...current,
          branches: editing ? current.branches.map((item) => item.id === id ? record : item) : [record, ...current.branches],
          inventory: rename ? current.inventory.map((item) => item.branch === oldName ? { ...item, branch: record.name } : item) : current.inventory,
          leads: rename ? current.leads.map((item) => item.branch === oldName ? { ...item, branch: record.name } : item) : current.leads,
          sales: rename ? current.sales.map((item) => item.branch === oldName ? { ...item, branch: record.name } : item) : current.sales,
          services: rename ? current.services.map((item) => item.branch === oldName ? { ...item, branch: record.name } : item) : current.services,
          reservations: rename ? current.reservations.map((item) => item.branch === oldName ? { ...item, branch: record.name } : item) : current.reservations,
        };
      });
    }

    setModal(null);
    setSearch("");
    notify(saleSourceLead
      ? `Sale ${id} added to sales and inquiry ${saleSourceLead.id} closed.`
      : `${editing ? "Changes saved for" : "Created"} ${id}.`);
  }

  function resetDemoData() {
    if (databaseMode === "database") {
      notify("Reset is disabled in database mode to protect dealership records.");
      return;
    }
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

  async function exportData() {
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Fieldwork Motors Dealer Desk";
      workbook.created = new Date();
      workbook.subject = "Dealership operations export";
      workbook.title = "Fieldwork Motors Operations";

      addWorkbookSheet(workbook, "Inventory", [
        ["Record ID", "Make", "Model", "Year", "Engine", "Condition", "Category", "Mileage", "Color", "Description", "Branch", "Stock units", "Status", "Price PHP", "Primary image URL", "Primary image alt", "Gallery images", "Updated"],
        ...data.inventory.map((item) => [
          item.id, item.brand, item.name, item.year, item.engine, item.condition, item.category, item.mileage, item.color,
          item.description, item.branch, item.stock, item.status, item.pricePhp, item.image, item.imageAlt,
          item.images.map((image) => `${image.url}|${image.alt}${image.caption ? `|${image.caption}` : ""}`).join("\n"), item.updatedAt,
        ]),
      ], [14, 20, 24, 10, 12, 14, 16, 18, 18, 42, 28, 12, 14, 16, 42, 30, 48, 14]);

      addWorkbookSheet(workbook, "Sales", [
        ["Sale ID", "Customer", "Motorcycle", "Branch", "Sale type", "Inquiry ID", "Amount PHP", "Status", "Sale date"],
        ...data.sales.map((item) => [item.id, item.customer, item.motorcycle, item.branch, item.saleType ?? "Cash", item.leadId ?? "", item.amountPhp, item.status, item.soldAt]),
      ], [16, 24, 30, 28, 16, 16, 18, 14, 14]);

      addWorkbookSheet(workbook, "Inquiries", [
        ["Lead ID", "Customer", "Contact", "Email", "Message", "Request", "Finance review", "Motorcycle", "Branch", "Status", "Sale ID", "Created"],
        ...data.leads.map((item) => [item.id, item.customer, item.contact, item.email ?? "", item.message ?? "", item.request, item.financeStatus ?? "", item.motorcycle, item.branch, item.status, item.convertedSaleId ?? "", item.createdAt]),
      ], [16, 24, 22, 28, 36, 18, 18, 30, 28, 14, 16, 14]);

      addWorkbookSheet(workbook, "Service jobs", [
        ["Request ID", "Customer", "Contact", "Email", "Motorcycle", "Branch", "Service", "Preferred date", "Odometer km", "Status", "Created"],
        ...data.services.map((item) => [item.id, item.customer, item.contact, item.email ?? "", item.motorcycle, item.branch, item.service, item.preferredDate, item.odometerKm ?? "", item.status, item.createdAt]),
      ], [16, 24, 22, 28, 30, 28, 25, 16, 16, 16, 14]);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `fieldwork-operations-${new Date().toISOString().slice(0, 10)}.xlsx`;
      anchor.click();
      URL.revokeObjectURL(url);
      notify("Excel workbook exported.");
    } catch {
      notify("Excel export failed. Check the browser console and retry.");
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccessError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      if (!response.ok) {
        const error = await response.json() as { error?: string };
        setAccessError(error.error ?? "Sign-in failed.");
        return;
      }
      const dataResponse = await fetch("/api/admin/data", { cache: "no-store" });
      if (!dataResponse.ok) throw new Error("The database session could not load data.");
      setDatabaseData(await dataResponse.json() as AdminData);
      setDatabaseMode("database");
      setAdminPassword("");
    } catch {
      setAccessError("Could not reach the admin API. Check this app’s server status.");
    }
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setDatabaseData(null);
    setDatabaseMode("login");
  }

  if (databaseMode === "checking") return <AdminAccessScreen title="Connecting admin workspace" message="Checking whether this app uses local demo data or MongoDB." />;
  if (databaseMode === "setup") return <AdminAccessScreen title="Database setup needed" message={accessError || "Configure MongoDB and secure admin authentication in the deployment environment."} />;
  if (databaseMode === "login") return <AdminLoginScreen password={adminPassword} error={accessError} onPasswordChange={setAdminPassword} onSubmit={signIn} />;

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
          <SideButton icon={MapPin} label="Branches" count={data.branches.length} active={view === "branches"} onClick={() => setView("branches")} />
          <SideButton icon={CreditCard} label="Reservations" count={stats.pendingReservations} active={view === "reservations"} onClick={() => setView("reservations")} />
        </div>
        <div className="admin-sidebar-bottom"><span className="demo-status-dot" /> {databaseMode === "database" ? "MONGODB · CONNECTED" : "PRIVATE TO THIS BROWSER"}</div>
      </aside>

      <section className="admin-workspace">
        <header className="admin-workspace-topbar">
          <span>DEALER DESK <span className="crumb-divider">/</span> {view.toUpperCase()}</span>
          <div>{databaseMode === "local" ? <span className="browser-data-pill"><span className="demo-status-dot" /> LOCAL DEMO DATA</span> : <button type="button" className="admin-text-action" onClick={signOut}>Sign out</button>}<Link href="/">Public site <ArrowRight size={13} aria-hidden="true" /></Link></div>
        </header>

        <div className="admin-workspace-content">
          <div className="admin-page-heading">
            <div><p className="eyebrow eyebrow-muted">{title.eyebrow}</p><h1>{title.title}</h1><p>{databaseMode === "database" ? "Changes are saved to the configured MongoDB database and are available to staff using this database." : "Changes are saved only in this browser and are not shared with other staff."}</p></div>
            <div className="admin-heading-actions">{databaseMode === "database" && process.env.NODE_ENV !== "production" && !data.inventory.length && !data.leads.length && !data.sales.length && !data.services.length && !data.branches.length && !data.reservations.length && <button type="button" className="admin-quiet-button" onClick={() => void loadSampleData()} disabled={seeding}><ArchiveRestore size={15} aria-hidden="true" /> {seeding ? "Loading samples..." : "Load sample data"}</button>}<button type="button" className="admin-quiet-button" onClick={() => void exportData()}><Download size={15} aria-hidden="true" /> Export Excel</button><button type="button" className="admin-quiet-button" onClick={resetDemoData} disabled={databaseMode === "database"} title={databaseMode === "database" ? "Disabled while using MongoDB" : "Restore local sample records"}><ArchiveRestore size={15} aria-hidden="true" /> Reset demo</button></div>
          </div>

          <div className="admin-data-notice"><Activity size={15} aria-hidden="true" /><span><strong>{databaseMode === "database" ? "MongoDB mode." : "Local prototype mode."}</strong> {databaseMode === "database" ? "Records are stored in the configured MongoDB database. Confirm this is a development database before testing writes." : "Records persist in this browser only; no shared database, login, payment provider, or customer system is connected. The prefilled records are fictional examples."}</span></div>

          {view === "overview" && <OverviewView data={data} stats={stats} setView={setView} isDatabaseMode={databaseMode === "database"} />}
          {view === "inventory" && <InventoryView records={filteredInventory} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "inventory" })} onEdit={(record) => setModal({ kind: "inventory", record })} onDelete={(id) => removeRecord("inventory", id)} canAdd={databaseMode !== "database" || data.branches.some((branch) => branch.isActive)} />}
          {view === "sales" && <SalesView records={filteredSales} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "sale" })} onEdit={(record) => setModal({ kind: "sale", record })} onDelete={(id) => removeRecord("sale", id)} />}
          {view === "leads" && <LeadsView records={filteredLeads} sales={data.sales} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "lead" })} onEdit={(record) => setModal({ kind: "lead", record })} onDelete={(id) => removeRecord("lead", id)} onRecordSale={recordSaleFromLead} />}
          {view === "services" && <ServicesView records={filteredServices} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "service" })} onEdit={(record) => setModal({ kind: "service", record })} onDelete={(id) => removeRecord("service", id)} />}
          {view === "branches" && <BranchesView records={filteredBranches} search={search} setSearch={setSearch} onAdd={() => setModal({ kind: "branch" })} onEdit={(record) => setModal({ kind: "branch", record })} onDelete={(id) => removeRecord("branch", id)} onToggleActive={(record) => setBranchActive(record.id, !record.isActive)} />}
          {view === "reservations" && <ReservationsView records={filteredReservations} search={search} setSearch={setSearch} onAction={updateReservationStatus} />}
        </div>
      </section>

      {modal && <RecordModal modal={modal} inventory={data.inventory} branches={data.branches} databaseMode={databaseMode} onClose={() => setModal(null)} onSubmit={submitRecord} />}
      {toast && <div className="admin-toast" role="status"><Check size={15} aria-hidden="true" /> {toast}</div>}
    </main>
  );
}

function buildAdminChanges(previous: AdminData, next: AdminData) {
  const collectionNames = ["inventory", "leads", "sales", "services", "branches"] as const;
  return collectionNames.flatMap((collection) => {
    const oldRecords = previous[collection] as Array<{ id: string }>;
    const newRecords = next[collection] as Array<{ id: string }>;
    const oldById = new Map(oldRecords.map((record) => [record.id, record]));
    const newById = new Map(newRecords.map((record) => [record.id, record]));
    const changes: Array<{ collection: typeof collection; action: "insert" | "replace" | "delete"; id: string; record?: unknown }> = [];
    for (const oldRecord of oldRecords) {
      if (!newById.has(oldRecord.id)) changes.push({ collection, action: "delete", id: oldRecord.id });
    }
    for (const newRecord of newRecords) {
      const oldRecord = oldById.get(newRecord.id);
      if (!oldRecord) changes.push({ collection, action: "insert", id: newRecord.id, record: newRecord });
      else if (JSON.stringify(oldRecord) !== JSON.stringify(newRecord)) changes.push({ collection, action: "replace", id: newRecord.id, record: newRecord });
    }
    return changes;
  });
}

function AdminAccessScreen({ title, message }: { title: string; message: string }) {
  return <main className="admin-gate"><section><span className="brand-mark"><Bike size={19} aria-hidden="true" /></span><p className="eyebrow eyebrow-muted">FIELDWORK DEALER DESK</p><h1>{title}</h1><p>{message}</p><Link href="/" className="button button-outline">Return to public site <ArrowRight size={14} aria-hidden="true" /></Link></section></main>;
}

function AdminLoginScreen({ password, error, onPasswordChange, onSubmit }: { password: string; error: string; onPasswordChange: (value: string) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <main className="admin-gate"><section><span className="brand-mark"><Bike size={19} aria-hidden="true" /></span><p className="eyebrow eyebrow-muted">DATABASE MODE</p><h1>Staff sign in</h1><p>This dashboard is connected to MongoDB. Sign in with the admin password configured on the server.</p><form className="admin-login-form" onSubmit={onSubmit}><label className="admin-form-field"><span>Admin password</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => onPasswordChange(event.target.value)} required /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="admin-primary-button" type="submit">Sign in <ArrowRight size={14} aria-hidden="true" /></button></form><p className="admin-login-footnote">Credentials are checked by the server and are not stored in browser storage.</p></section></main>;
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

function OverviewView({ data, stats, setView, isDatabaseMode }: { data: AdminData; stats: { revenue: number; completedCount: number; saleCount: number; averageTicket: number; pendingSales: number; openLeads: number; newLeads: number; availableUnits: number; reservedUnits: number; serviceQueue: number; pendingReservations: number; conversion: number }; setView: (view: View) => void; isDatabaseMode: boolean }) {
  const revenueTrend = data.sales.filter((sale) => sale.status === "Completed").reduce((total, sale) => total + sale.amountPhp, 0);
  return <>
    <div className="admin-kpi-grid">
      <KpiCard icon={Banknote} label="Revenue this month" value={peso.format(stats.revenue)} sub={`${stats.completedCount} completed sale${stats.completedCount === 1 ? "" : "s"} this month`} />
      <KpiCard icon={BriefcaseBusiness} label="Completed sales" value={String(stats.saleCount)} sub={`${stats.pendingSales} pending transactions`} />
      <KpiCard icon={Banknote} label="Average sale value" value={peso.format(stats.averageTicket)} sub={isDatabaseMode ? "Completed transactions" : "Completed sample transactions"} />
      <KpiCard icon={Bike} label="Available stock" value={String(stats.availableUnits)} sub={`${stats.reservedUnits} units reserved`} />
      <KpiCard icon={ContactRound} label="Open inquiries" value={String(stats.openLeads)} sub={`${stats.newLeads} new and awaiting follow-up`} />
      <KpiCard icon={Wrench} label="Service queue" value={String(stats.serviceQueue)} sub="Requested, confirmed, or in progress" />
      <KpiCard icon={CreditCard} label="Paid deposits to review" value={String(stats.pendingReservations)} sub="Awaiting staff confirmation" />
    </div>
    <div className="admin-dashboard-grid">
      <section className="admin-panel revenue-panel">
        <div className="admin-panel-heading"><div><span>SALES PERFORMANCE</span><h2>Completed sales</h2></div><span className="admin-period-chip">{isDatabaseMode ? "ALL TIME" : "ALL TIME · DEMO"}</span></div>
        <div className="admin-revenue-total"><strong>{peso.format(revenueTrend)}</strong><span>{stats.saleCount} completed records</span></div>
        <div className="admin-revenue-bars" role="img" aria-label={isDatabaseMode ? "Completed sales by transaction" : "Illustrative revenue comparison by sample transaction"}>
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
        <SnapshotRow label="Paid deposits awaiting staff" value={String(stats.pendingReservations)} onClick={() => setView("reservations")} />
        <p className="admin-panel-footnote">{isDatabaseMode ? "Conversion compares completed sales with all saved inquiries; it is directional and not cohort-based." : "Conversion uses completed-sale count divided by all saved sample leads; it is directional only."}</p>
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

function SearchToolbar({ search, setSearch, buttonLabel, onAdd, disabled = false }: { search: string; setSearch: (value: string) => void; buttonLabel: string; onAdd: () => void; disabled?: boolean }) {
  return <div className="admin-table-toolbar"><label className="admin-table-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search records</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." /></label><button className="admin-primary-button" type="button" onClick={onAdd} disabled={disabled}><Plus size={15} aria-hidden="true" /> {buttonLabel}</button></div>;
}

function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return <div className="admin-record-actions"><button type="button" title="Edit record" aria-label="Edit record" onClick={onEdit}><Pencil size={14} aria-hidden="true" /></button><button type="button" title="Delete record" aria-label="Delete record" onClick={onDelete}><Trash2 size={14} aria-hidden="true" /></button></div>;
}

function InventoryView({ records, search, setSearch, onAdd, onEdit, onDelete, canAdd }: { records: InventoryRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: InventoryRecord) => void; onDelete: (id: string) => void; canAdd: boolean }) {
  return <section className="admin-data-panel">{!canAdd && <p className="admin-panel-footnote">Create and publish an active branch before adding live inventory.</p>}<SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add motorcycle" onAdd={onAdd} disabled={!canAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Motorcycle</th><th>Year / engine</th><th>Branch</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.brand} {item.name}</span><small>{item.id} · {item.condition}</small></td><td>{item.year}<small>{item.engine}</small></td><td>{item.branch}</td><td>{peso.format(item.pricePhp)}</td><td>{item.stock}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No motorcycles match your search." />}</div></section>;
}

function SalesView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: SaleRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: SaleRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Record sale" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Sale ID</th><th>Customer</th><th>Motorcycle</th><th>Sale type</th><th>Branch</th><th>Sale date</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.id}</span>{item.leadId && <small>Inquiry {item.leadId}</small>}</td><td>{item.customer}</td><td>{item.motorcycle}</td><td>{item.saleType ?? "Cash"}</td><td>{item.branch}</td><td>{item.soldAt}</td><td>{peso.format(item.amountPhp)}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No sales match your search." />}</div></section>;
}

function LeadsView({ records, sales, search, setSearch, onAdd, onEdit, onDelete, onRecordSale }: { records: LeadRecord[]; sales: SaleRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: LeadRecord) => void; onDelete: (id: string) => void; onRecordSale: (record: LeadRecord) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add inquiry" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Lead ID</th><th>Customer / contact</th><th>Request</th><th>Motorcycle</th><th>Branch</th><th>Received</th><th>Status / finance</th><th>Actions</th></tr></thead><tbody>{records.map((item) => {
    const linkedSale = sales.find((sale) => sale.leadId === item.id);
    const saleId = item.convertedSaleId ?? linkedSale?.id;
    const financeNeedsApproval = item.request === "Financing" && item.financeStatus !== "Approved";
    return <tr key={item.id}>
      <td><span className="table-primary">{item.id}</span></td>
      <td><span className="table-primary">{item.customer}</span><small>{item.contact}{item.email ? ` · ${item.email}` : ""}</small>{item.message && <small>{item.message}</small>}</td>
      <td>{item.request}</td><td>{item.motorcycle}</td><td>{item.branch}</td><td>{item.createdAt}</td>
      <td><StatusBadge value={item.status} />{item.request === "Financing" && <small>Finance: {item.financeStatus ?? "Pending"}</small>}</td>
      <td><div className="lead-actions">
        {saleId
          ? <span className="table-secondary">Sale {saleId}</span>
          : financeNeedsApproval
            ? <span className="table-secondary">Finance approval required</span>
            : <button className="admin-text-action" type="button" onClick={() => onRecordSale(item)}>Add to sales</button>}
        <RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} />
      </div></td>
    </tr>;
  })}</tbody></table>{records.length === 0 && <EmptyTable message="No inquiries match your search." />}</div></section>;
}

function ServicesView({ records, search, setSearch, onAdd, onEdit, onDelete }: { records: ServiceRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: ServiceRecord) => void; onDelete: (id: string) => void }) {
  return <section className="admin-data-panel"><SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add service job" onAdd={onAdd} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Request ID</th><th>Customer / contact</th><th>Motorcycle</th><th>Service</th><th>Branch</th><th>Appointment</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((item) => <tr key={item.id}><td><span className="table-primary">{item.id}</span></td><td><span className="table-primary">{item.customer}</span><small>{item.contact}{item.email ? ` · ${item.email}` : ""}</small></td><td>{item.motorcycle}</td><td>{item.service}{item.odometerKm !== null && <small>{item.odometerKm.toLocaleString()} km</small>}</td><td>{item.branch}</td><td>{item.preferredDate}{item.preferredTime && <small>{item.preferredTime} · Asia/Manila</small>}</td><td><StatusBadge value={item.status} /></td><td><RecordActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item.id)} /></td></tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No service jobs match your search." />}</div></section>;
}

function BranchesView({ records, search, setSearch, onAdd, onEdit, onDelete, onToggleActive }: { records: BranchRecord[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onEdit: (record: BranchRecord) => void; onDelete: (id: string) => void; onToggleActive: (record: BranchRecord) => void }) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return <section className="admin-data-panel">
    <p className="admin-panel-footnote">Publish a branch only after verifying its address and hours. Service bookings are offered only during configured hours, in 60-minute slots, Asia/Manila time.</p>
    <SearchToolbar search={search} setSearch={setSearch} buttonLabel="Add branch" onAdd={onAdd} />
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Branch</th><th>Address / contact</th><th>Open days</th><th>Service capacity</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((branch) => {
      const openHours = branch.hours.filter((hours) => !hours.closed);
      return <tr key={branch.id}>
        <td><span className="table-primary">{branch.name}</span><small>{branch.city} · {branch.region}</small></td>
        <td>{branch.address}<small>{branch.phone}</small></td>
        <td>{openHours.length ? openHours.map((hours) => dayLabels[hours.day]).join(", ") : "No booking hours"}<small>{openHours[0] ? `${openHours[0].openTime}–${openHours[0].closeTime}` : "Configure hours to offer slots"}</small></td>
        <td>{branch.capacityPerSlot} booking{branch.capacityPerSlot === 1 ? "" : "s"} / hour</td>
        <td><StatusBadge value={branch.isActive ? "Active" : "Inactive"} /></td>
        <td><div className="admin-record-actions"><button type="button" title="Edit branch" aria-label="Edit branch" onClick={() => onEdit(branch)}><Pencil size={14} aria-hidden="true" /></button><button type="button" title={branch.isActive ? "Unpublish branch" : "Publish branch"} aria-label={branch.isActive ? "Unpublish branch" : "Publish branch"} onClick={() => onToggleActive(branch)}>{branch.isActive ? "Off" : "On"}</button><button type="button" title="Delete branch" aria-label="Delete branch" onClick={() => onDelete(branch.id)}><Trash2 size={14} aria-hidden="true" /></button></div></td>
      </tr>;
    })}</tbody></table>{records.length === 0 && <EmptyTable message="No branches match your search. Add a verified branch to publish it." />}</div>
  </section>;
}

function ReservationsView({ records, search, setSearch, onAction }: { records: ReservationRecord[]; search: string; setSearch: (value: string) => void; onAction: (reservation: ReservationRecord, action: "confirm" | "cancel") => void }) {
  return <section className="admin-data-panel">
    <p className="admin-panel-footnote">A ₱1,000 deposit is held separately from sales revenue. Paid reservations stay refundable until staff confirms them. Cancellation releases the unit and requests a Stripe refund; pending refunds require follow-up in Stripe.</p>
    <div className="admin-table-toolbar"><label className="admin-table-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search reservations</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reservations..." /></label></div>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Reservation</th><th>Customer / contact</th><th>Motorcycle</th><th>Pickup branch</th><th>Deposit</th><th>Created</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map((reservation) => <tr key={reservation.id}>
      <td><span className="table-primary">{reservation.id}</span>{reservation.holdExpiresAt && reservation.status === "Pending payment" && <small>Hold expires {new Date(reservation.holdExpiresAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</small>}</td>
      <td><span className="table-primary">{reservation.customer}</span><small>{reservation.contact} · {reservation.email}</small></td>
      <td>{reservation.motorcycle}</td><td>{reservation.branch}</td><td>{peso.format(reservation.depositAmountPhp)}</td><td>{new Date(reservation.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</td><td><StatusBadge value={reservation.status} /></td>
      <td>{reservation.status === "Pending staff" || reservation.status === "Pending payment" || reservation.status === "Refund pending"
        ? <div className="reservation-actions">{reservation.status === "Pending staff" && <button className="admin-text-action" type="button" onClick={() => onAction(reservation, "confirm")}>Confirm</button>}<button className="admin-text-action" type="button" onClick={() => onAction(reservation, "cancel")}>{reservation.status === "Pending payment" ? "Expire / cancel" : reservation.status === "Refund pending" ? "Check refund" : "Refund & cancel"}</button></div>
        : <span className="table-secondary">—</span>}</td>
    </tr>)}</tbody></table>{records.length === 0 && <EmptyTable message="No reservations match your search." />}</div>
  </section>;
}

function EmptyTable({ message }: { message: string }) {
  return <div className="admin-empty-table"><ClipboardList size={21} aria-hidden="true" /><p>{message}</p></div>;
}

function StatusBadge({ value }: { value: string }) {
  const className = value.toLowerCase().replaceAll(" ", "-");
  return <span className={`admin-status-badge status-${className}`}>{value}</span>;
}

function parseInventoryImages(rawValue: FormDataEntryValue | string) {
  const input = typeof rawValue === "string" ? rawValue.trim() : "";
  if (!input) return [] as Array<{ url: string; alt: string; caption?: string }>;
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [url, alt, ...captionParts] = line.split("|");
      const caption = captionParts.join("|").trim();
      return { url: url.trim(), alt: alt?.trim() || "Motorcycle image", ...(caption ? { caption } : {}) };
    })
    .filter((item) => {
      try {
        const url = new URL(item.url);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    });
}

function RecordModal({ modal, inventory, branches, databaseMode, onClose, onSubmit }: { modal: Exclude<ModalState, null>; inventory: InventoryRecord[]; branches: BranchRecord[]; databaseMode: DatabaseMode; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const editing = modal.record;
  const inventoryValues = editing as Partial<InventoryRecord> | undefined;
  const leadValues = editing as Partial<LeadRecord> | undefined;
  const saleValues = editing as Partial<SaleRecord> | undefined;
  const serviceValues = editing as Partial<ServiceRecord> | undefined;
  const branchValues = editing as Partial<BranchRecord> | undefined;
  const sourceLead = modal.kind === "sale" ? modal.sourceLead : undefined;
  const [leadRequest, setLeadRequest] = useState<LeadRecord["request"]>(leadValues?.request ?? "Availability");
  const title = sourceLead
    ? "Record sale from inquiry"
    : `${editing ? "Edit" : "Add"} ${modal.kind === "inventory" ? "motorcycle" : modal.kind === "lead" ? "inquiry" : modal.kind === "sale" ? "sale" : modal.kind === "branch" ? "branch" : "service job"}`;
  const motorcyclesInStock = [...new Set([...inventory.map((item) => `${item.brand} ${item.name}`), ...motorcycles.map((item) => `${item.brand} ${item.name}`)])];
  const selectedSaleMotorcycle = saleValues?.motorcycle ?? motorcyclesInStock[0];
  const assignedStockBranch = inventory.find((item) => `${item.brand} ${item.name}` === selectedSaleMotorcycle)?.branch;
  const branchOptions = [...new Set([
    ...branches.filter((branch) => branch.isActive).map((branch) => branch.name),
    ...inventory.map((item) => item.branch),
    ...(databaseMode === "local" ? adminBranches : []),
  ])];
  const inventoryImageEntries = (inventoryValues?.images ?? []).map((image) => `${image.url}|${image.alt}|${image.caption ?? ""}`).join("\n") || `${inventoryValues?.image ?? ""}|${inventoryValues?.imageAlt ?? ""}`;

  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="admin-record-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title"><header><div><p className="eyebrow eyebrow-muted">{databaseMode === "database" ? "MONGODB RECORD" : "LOCAL DEMO RECORD"}</p><h2 id="admin-modal-title">{title}</h2></div><button className="admin-modal-close" type="button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></header><form onSubmit={onSubmit}>
    {modal.kind === "inventory" && <>
      <FormField name="brand" label="Make" defaultValue={inventoryValues?.brand ?? ""} maxLength={160} required />
      <FormField name="name" label="Model" defaultValue={inventoryValues?.name ?? ""} maxLength={160} required />
      <div className="admin-form-row"><FormField name="year" label="Model year" type="number" min="1950" max="2100" defaultValue={inventoryValues?.year ?? new Date().getFullYear()} required /><FormField name="pricePhp" label="Price (PHP)" type="number" min="1" max="100000000" defaultValue={inventoryValues?.pricePhp ?? ""} required /></div>
      <div className="admin-form-row"><FormField name="engine" label="Engine size" defaultValue={inventoryValues?.engine ?? ""} maxLength={160} required /><FormField name="stock" label="Stock units" type="number" min="0" max="100000" defaultValue={inventoryValues?.stock ?? 1} required /></div>
      <div className="admin-form-row"><SelectField name="condition" label="Condition" defaultValue={inventoryValues?.condition ?? "New"} options={["New", "Pre-owned"]} /><SelectField name="category" label="Category" defaultValue={inventoryValues?.category ?? "Roadster"} options={["Roadster", "Sport", "Adventure", "Cruiser", "Scooter", "Commuter", "Other"]} /></div>
      <div className="admin-form-row"><FormField name="mileage" label="Mileage" defaultValue={inventoryValues?.mileage ?? (inventoryValues?.condition === "Pre-owned" ? "Not specified" : "Brand new")} maxLength={160} /><FormField name="color" label="Color" defaultValue={inventoryValues?.color ?? ""} maxLength={160} /></div>
      <label className="admin-form-field"><span>Description</span><textarea name="description" rows={3} maxLength={2000} defaultValue={inventoryValues?.description ?? "Contact the dealership for more information."} /></label>
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={inventoryValues?.branch ?? branchOptions[0] ?? ""} options={branchOptions} required /><SelectField name="status" label="Status" defaultValue={inventoryValues?.status ?? "Available"} options={["Available", "Reserved", "Sold", "Service"]} /></div>
      <FormField name="image" label="Primary image URL" type="url" defaultValue={inventoryValues?.image ?? motorcycles[0]?.image ?? ""} maxLength={2048} required />
      <FormField name="imageAlt" label="Primary image alt text" defaultValue={inventoryValues?.imageAlt ?? motorcycles[0]?.imageAlt ?? "Motorcycle image"} maxLength={500} required />
      <label className="admin-form-field admin-form-images"><span>Gallery images, one per line (URL|Alt text|Optional caption)</span><textarea name="images" defaultValue={inventoryImageEntries} rows={5} /><small>Use one public HTTP(S) image URL per line. The first gallery image is the primary image.</small></label>
    </>}
    {modal.kind === "lead" && <>
      <FormField name="customer" label="Customer name" defaultValue={leadValues?.customer ?? ""} maxLength={160} required /><FormField name="contact" label="Contact detail" defaultValue={leadValues?.contact ?? ""} maxLength={254} required />
      <FormField name="email" label="Email address" type="email" defaultValue={leadValues?.email ?? ""} maxLength={254} />
      <label className="admin-form-field"><span>Message</span><textarea name="message" rows={3} maxLength={1000} defaultValue={leadValues?.message ?? ""} /></label>
      <div className="admin-form-row"><SelectField name="request" label="Inquiry type" defaultValue={leadValues?.request ?? "Availability"} options={requestTypes} onChange={(value) => {
        const selectedRequest = requestTypes.find((request) => request === value);
        if (selectedRequest) setLeadRequest(selectedRequest);
      }} /><SelectField name="status" label="Lead status" defaultValue={leadValues?.status ?? "New"} options={requestStatuses} disabled={Boolean(leadValues?.convertedSaleId)} /></div>
      {leadValues?.convertedSaleId && <p className="admin-panel-footnote">This inquiry is linked to sale {leadValues.convertedSaleId} and will remain closed.</p>}
      {leadRequest === "Financing" && <>
        <SelectField name="financeStatus" label="Finance application review" defaultValue={leadValues?.financeStatus ?? "Pending"} options={["Pending", "Approved", "Declined"]} />
        <p className="admin-panel-footnote">Record the decision received from your finance provider. This dashboard does not submit or approve loan applications.</p>
      </>}
      <SelectField name="motorcycle" label="Motorcycle" defaultValue={leadValues?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} /><SelectField name="branch" label="Branch" defaultValue={leadValues?.branch ?? branchOptions[0] ?? ""} options={branchOptions} />
    </>}
    {modal.kind === "sale" && <>
      {sourceLead && <p className="admin-panel-footnote">This sale will stay linked to inquiry {sourceLead.id}, which will be marked closed. A financing inquiry must already be approved.</p>}
      <FormField name="customer" label="Customer name" defaultValue={saleValues?.customer ?? sourceLead?.customer ?? ""} maxLength={160} required /><SelectField name="motorcycle" label="Motorcycle" defaultValue={saleValues?.motorcycle ?? sourceLead?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} />
      <div className="admin-form-row"><FormField name="amountPhp" label="Sale amount (PHP)" type="number" min="1" max="100000000" defaultValue={saleValues?.amountPhp ?? ""} required /><FormField name="soldAt" label="Sale date" type="date" defaultValue={saleValues?.soldAt ?? new Date().toISOString().slice(0, 10)} required /></div>
      <div className="admin-form-row"><SelectField name="saleType" label="Sale type" defaultValue={saleValues?.saleType ?? (sourceLead?.request === "Financing" ? "Financing" : "Cash")} options={["Cash", "Financing", "Other"]} /><SelectField name="status" label="Status" defaultValue={saleValues?.status ?? (sourceLead ? "Pending" : "Completed")} options={saleStatuses} /></div>
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={saleValues?.branch ?? sourceLead?.branch ?? assignedStockBranch ?? branchOptions[0] ?? ""} options={branchOptions} /></div>
    </>}
    {modal.kind === "service" && <>
      <FormField name="customer" label="Customer name" defaultValue={serviceValues?.customer ?? ""} maxLength={160} required /><FormField name="contact" label="Contact detail" defaultValue={serviceValues?.contact ?? ""} maxLength={254} required />
      <FormField name="email" label="Email address" type="email" defaultValue={serviceValues?.email ?? ""} maxLength={254} />
      <SelectField name="motorcycle" label="Motorcycle" defaultValue={serviceValues?.motorcycle ?? motorcyclesInStock[0]} options={motorcyclesInStock} /><FormField name="service" label="Service required" defaultValue={serviceValues?.service ?? "Routine maintenance"} maxLength={160} required />
      <div className="admin-form-row"><SelectField name="branch" label="Branch" defaultValue={serviceValues?.branch ?? branchOptions[0] ?? ""} options={branchOptions} disabled={Boolean(serviceValues?.bookingSlotId)} /><FormField name="preferredDate" label="Preferred date" type="date" defaultValue={serviceValues?.preferredDate ?? new Date().toISOString().slice(0, 10)} required disabled={Boolean(serviceValues?.bookingSlotId)} /></div>
      {serviceValues?.bookingSlotId && <p className="admin-panel-footnote">The booked branch and time are locked to preserve live slot availability. Cancel this appointment to release its time slot.</p>}
      <div className="admin-form-row"><FormField name="odometerKm" label="Odometer (km)" type="number" min="0" defaultValue={serviceValues?.odometerKm ?? ""} /><SelectField name="status" label="Status" defaultValue={serviceValues?.status ?? "Requested"} options={serviceStatuses} /></div>
    </>}
    {modal.kind === "branch" && <>
      <FormField name="name" label="Branch name" defaultValue={branchValues?.name ?? ""} maxLength={160} required />
      <div className="admin-form-row"><FormField name="city" label="City" defaultValue={branchValues?.city ?? ""} maxLength={160} required /><FormField name="region" label="Region" defaultValue={branchValues?.region ?? ""} maxLength={160} required /></div>
      <FormField name="address" label="Street address" defaultValue={branchValues?.address ?? ""} maxLength={160} required />
      <div className="admin-form-row"><FormField name="phone" label="Branch phone" type="tel" defaultValue={branchValues?.phone ?? ""} maxLength={254} required /><FormField name="email" label="Branch email" type="email" defaultValue={branchValues?.email ?? ""} maxLength={254} /></div>
      <FormField name="mapUrl" label="Map URL (optional)" type="url" defaultValue={branchValues?.mapUrl ?? ""} maxLength={2048} />
      <div className="admin-form-row">
        <SelectField name="capacityPerSlot" label="Service capacity per hour" defaultValue={String(branchValues?.capacityPerSlot ?? 1)} options={["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]} />
        <label className="admin-form-field admin-branch-publish"><span>Publish branch on website</span><input name="isActive" type="checkbox" defaultChecked={branchValues?.isActive ?? false} /></label>
      </div>
      <BranchHoursFields hours={branchValues?.hours} />
      <p className="admin-panel-footnote">All appointment slots are 60 minutes and use Asia/Manila time. Closed days never offer service bookings.</p>
    </>}
    <p className="admin-modal-note">{databaseMode === "database" ? "This record is saved to the configured MongoDB database." : "This record is saved only in this browser."}</p><footer><button type="button" className="admin-quiet-button" onClick={onClose}>Cancel</button><button className="admin-primary-button" type="submit"><Check size={15} aria-hidden="true" /> {sourceLead ? "Add to sales" : editing ? "Save changes" : "Create record"}</button></footer>
  </form></section></div>;
}

function FormField({ name, label, defaultValue, type = "text", min, max, maxLength, required = false, disabled = false }: { name: string; label: string; defaultValue: string | number; type?: string; min?: string; max?: string; maxLength?: number; required?: boolean; disabled?: boolean }) {
  return <label className="admin-form-field"><span>{label}{required ? " *" : ""}</span><input name={name} type={type} min={min} max={max} maxLength={maxLength} defaultValue={defaultValue} required={required} disabled={disabled} /></label>;
}

function SelectField({ name, label, defaultValue, options, required = false, disabled = false, onChange }: { name: string; label: string; defaultValue: string; options: string[]; required?: boolean; disabled?: boolean; onChange?: (value: string) => void }) {
  const selectOptions = options.includes(defaultValue) ? options : [defaultValue, ...options];
  return <label className="admin-form-field"><span>{label}{required ? " *" : ""}</span><select name={name} defaultValue={defaultValue} required={required} disabled={disabled} onChange={onChange ? (event) => onChange(event.currentTarget.value) : undefined}>{selectOptions.length ? selectOptions.map((option) => <option key={option} value={option}>{option || "Select an active branch first"}</option>) : <option value="" disabled>Select an active branch first</option>}</select></label>;
}

function BranchHoursFields({ hours }: { hours?: BranchOpeningHours[] }) {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return <fieldset className="admin-branch-hours">
    <legend>Weekly opening hours</legend>
    {days.map((day, index) => {
      const current = hours?.find((item) => item.day === index);
      return <div className="admin-branch-hours-row" key={day}>
        <strong>{day}</strong>
        <label><input name={`closed-${index}`} type="checkbox" defaultChecked={current?.closed ?? true} /> Closed</label>
        <input aria-label={`${day} opening time`} name={`openTime-${index}`} type="time" defaultValue={current?.openTime ?? "09:00"} />
        <input aria-label={`${day} closing time`} name={`closeTime-${index}`} type="time" defaultValue={current?.closeTime ?? "17:00"} />
      </div>;
    })}
  </fieldset>;
}

function addWorkbookSheet(workbook: import("exceljs").Workbook, name: string, rows: Array<Array<string | number>>, widths: number[]) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = widths.map((width) => ({ width }));
  sheet.addRows(rows.map((row) => row.map((value) => safeWorkbookValue(value))));
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: widths.length } };
  const header = sheet.getRow(1);
  header.height = 24;
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF173D33" } };
  header.alignment = { vertical: "middle" };
}

function safeWorkbookValue(value: string | number) {
  if (typeof value === "string" && /^[=+@\-]/.test(value)) return `'${value}`;
  return value;
}
