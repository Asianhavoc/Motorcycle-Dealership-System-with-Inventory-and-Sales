import { z } from "zod";

const id = z.string().trim().min(1).max(120);
const shortText = z.string().trim().min(1).max(160);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD dates.");

export const inventoryRecordSchema = z.object({
  id,
  name: shortText,
  brand: shortText,
  year: z.number().int().min(1950).max(2100),
  pricePhp: z.number().positive().max(100_000_000),
  engine: shortText,
  condition: z.enum(["New", "Pre-owned"]),
  category: shortText,
  branch: shortText,
  stock: z.number().int().min(0).max(100_000),
  status: z.enum(["Available", "Reserved", "Sold", "Service"]),
  updatedAt: date,
}).strict();

export const leadRecordSchema = z.object({
  id,
  customer: shortText,
  contact: shortText,
  request: z.enum(["Availability", "Test ride", "Financing", "Visit"]),
  motorcycle: shortText,
  branch: shortText,
  status: z.enum(["New", "Contacted", "Qualified", "Closed"]),
  createdAt: date,
}).strict();

export const saleRecordSchema = z.object({
  id,
  customer: shortText,
  motorcycle: shortText,
  branch: shortText,
  amountPhp: z.number().positive().max(100_000_000),
  status: z.enum(["Completed", "Pending", "Refunded"]),
  soldAt: date,
}).strict();

export const serviceRecordSchema = z.object({
  id,
  customer: shortText,
  contact: shortText,
  motorcycle: shortText,
  branch: shortText,
  service: shortText,
  preferredDate: date,
  odometerKm: z.number().int().min(0).max(2_000_000).nullable(),
  status: z.enum(["Requested", "Confirmed", "In progress", "Completed", "Cancelled"]),
  createdAt: date,
}).strict();

export const publicLeadSchema = z.object({
  customer: shortText,
  contact: shortText,
  request: z.enum(["Availability", "Test ride", "Financing", "Visit"]),
  motorcycle: shortText,
  branch: shortText,
}).strict();

export const publicServiceSchema = z.object({
  customer: shortText,
  contact: shortText,
  motorcycle: shortText,
  branch: shortText,
  service: shortText,
  preferredDate: date,
  odometerKm: z.number().int().min(0).max(2_000_000).nullable(),
}).strict();

export const adminSyncSchema = z.object({
  changes: z.array(z.object({
    collection: z.enum(["inventory", "leads", "sales", "services"]),
    action: z.enum(["insert", "replace", "delete"]),
    id,
    record: z.unknown().optional(),
  }).strict()).min(1).max(250),
}).strict();
