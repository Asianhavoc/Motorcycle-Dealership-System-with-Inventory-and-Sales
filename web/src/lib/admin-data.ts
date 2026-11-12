import { demoBranches, motorcycles, type MotorcycleImage } from "@/lib/motorcycles";

export type BranchOpeningHours = {
  day: number;
  openTime: string;
  closeTime: string;
  closed: boolean;
};

export type BranchRecord = {
  id: string;
  name: string;
  city: string;
  region: string;
  address: string;
  phone: string;
  email?: string;
  mapUrl?: string;
  isActive: boolean;
  timezone: "Asia/Manila";
  slotDurationMinutes: 60;
  capacityPerSlot: number;
  hours: BranchOpeningHours[];
};

export type InventoryRecord = {
  id: string;
  name: string;
  brand: string;
  year: number;
  pricePhp: number;
  engine: string;
  condition: "New" | "Pre-owned";
  category: string;
  mileage: string;
  color: string;
  description: string;
  branch: string;
  stock: number;
  status: "Available" | "Reserved" | "Sold" | "Service";
  image: string;
  imageAlt: string;
  images: MotorcycleImage[];
  updatedAt: string;
};

export type LeadRecord = {
  id: string;
  customer: string;
  contact: string;
  request: "Availability" | "Test ride" | "Financing" | "Visit" | "Service";
  motorcycle: string;
  branch: string;
  email?: string;
  message?: string;
  status: "New" | "Contacted" | "Qualified" | "Closed";
  financeStatus?: "Pending" | "Approved" | "Declined";
  convertedSaleId?: string;
  createdAt: string;
};

export type SaleRecord = {
  id: string;
  customer: string;
  motorcycle: string;
  branch: string;
  amountPhp: number;
  saleType?: "Cash" | "Financing" | "Other";
  leadId?: string;
  status: "Completed" | "Pending" | "Refunded";
  soldAt: string;
};

export type ServiceRecord = {
  id: string;
  customer: string;
  contact: string;
  email?: string;
  motorcycle: string;
  branch: string;
  branchId?: string;
  service: string;
  preferredDate: string;
  preferredTime?: string;
  bookingSlotId?: string;
  odometerKm: number | null;
  status: "Requested" | "Confirmed" | "In progress" | "Completed" | "Cancelled";
  createdAt: string;
};

export type ReservationRecord = {
  id: string;
  inventoryId: string;
  customer: string;
  contact: string;
  email: string;
  motorcycle: string;
  branch: string;
  depositAmountPhp: number;
  status: "Pending payment" | "Pending staff" | "Confirmed" | "Refund pending" | "Refunded" | "Expired";
  holdExpiresAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminData = {
  inventory: InventoryRecord[];
  leads: LeadRecord[];
  sales: SaleRecord[];
  services: ServiceRecord[];
  branches: BranchRecord[];
  reservations: ReservationRecord[];
};

export const ADMIN_DATA_KEY = "fieldwork-admin-data-v1";
export const adminBranches = ["North showroom (sample)", "Metro showroom (sample)", "South showroom (sample)"];
const closedWeek = Array.from({ length: 7 }, (_, day) => ({ day, openTime: "09:00", closeTime: "17:00", closed: true }));

export function createSampleAdminData(): AdminData {
  const today = new Date();
  const dateDaysAgo = (days: number) => {
    const date = new Date(today);
    date.setDate(date.getDate() - days);
    return date.toISOString().slice(0, 10);
  };

  return {
    inventory: motorcycles.map((bike, index) => ({
      id: `UNIT-${String(index + 1).padStart(4, "0")}`,
      name: bike.name,
      brand: bike.brand,
      year: bike.year,
      pricePhp: bike.pricePhp,
      engine: bike.engine,
      condition: bike.condition,
      category: bike.category,
      mileage: bike.mileage,
      color: bike.color,
      description: bike.description,
      branch: adminBranches[index % adminBranches.length],
      stock: index === 0 ? 2 : 1,
      status: "Available",
      image: bike.image,
      imageAlt: bike.imageAlt,
      images: bike.images.length ? bike.images : [{ url: bike.image, alt: bike.imageAlt }],
      updatedAt: dateDaysAgo(index + 1),
    })),
    leads: [
      { id: "LEAD-1001", customer: "Alex Reyes", contact: "09xx xxx 1201", request: "Test ride", motorcycle: "Kawasaki Ninja 650", branch: adminBranches[1], status: "New", createdAt: dateDaysAgo(0) },
      { id: "LEAD-1002", customer: "Jamie Cruz", contact: "09xx xxx 1202", request: "Financing", motorcycle: "Yamaha MT-07", branch: adminBranches[0], status: "Contacted", financeStatus: "Pending", createdAt: dateDaysAgo(1) },
      { id: "LEAD-1003", customer: "Taylor Santos", contact: "09xx xxx 1203", request: "Availability", motorcycle: "Honda Rebel 500", branch: adminBranches[2], status: "Qualified", createdAt: dateDaysAgo(2) },
      { id: "LEAD-1004", customer: "Morgan Dela Cruz", contact: "09xx xxx 1204", request: "Visit", motorcycle: "Royal Enfield Classic 350", branch: adminBranches[1], status: "New", createdAt: dateDaysAgo(4) },
    ],
    sales: [
      { id: "SALE-5001", customer: "Casey Mendoza", motorcycle: "Kawasaki Ninja 650", branch: adminBranches[1], amountPhp: 539000, status: "Completed", soldAt: dateDaysAgo(2) },
      { id: "SALE-5002", customer: "Riley Garcia", motorcycle: "Royal Enfield Classic 350", branch: adminBranches[0], amountPhp: 239000, status: "Completed", soldAt: dateDaysAgo(6) },
      { id: "SALE-5003", customer: "Jordan Lim", motorcycle: "BMW Motorrad R 1300 GS", branch: adminBranches[2], amountPhp: 1245000, status: "Pending", soldAt: dateDaysAgo(8) },
      { id: "SALE-5004", customer: "Avery Flores", motorcycle: "Yamaha MT-07", branch: adminBranches[1], amountPhp: 489000, status: "Completed", soldAt: dateDaysAgo(12) },
    ],
    services: [
      { id: "SRV-2001", customer: "Chris Navarro", contact: "09xx xxx 2211", motorcycle: "Kawasaki Ninja 650", branch: adminBranches[1], service: "Routine maintenance", preferredDate: dateDaysAgo(-2), odometerKm: 1000, status: "Requested", createdAt: dateDaysAgo(0) },
      { id: "SRV-2002", customer: "Sam Bautista", contact: "09xx xxx 2212", motorcycle: "Honda Rebel 500", branch: adminBranches[2], service: "Inspection / concern", preferredDate: dateDaysAgo(-4), odometerKm: 3200, status: "Confirmed", createdAt: dateDaysAgo(1) },
      { id: "SRV-2003", customer: "Drew Aquino", contact: "09xx xxx 2213", motorcycle: "Yamaha MT-07", branch: adminBranches[0], service: "Warranty question", preferredDate: dateDaysAgo(-1), odometerKm: null, status: "In progress", createdAt: dateDaysAgo(3) },
    ],
    branches: demoBranches.map((branch) => ({
      ...branch,
      isActive: false,
      timezone: "Asia/Manila",
      slotDurationMinutes: 60,
      capacityPerSlot: 1,
      hours: closedWeek.map((hours) => ({ ...hours })),
    })),
    reservations: [],
  };
}

export function createRecordId(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}
