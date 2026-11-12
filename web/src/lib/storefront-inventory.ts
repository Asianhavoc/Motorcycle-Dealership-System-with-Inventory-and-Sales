import "server-only";

import type { Document } from "mongodb";
import { getMongoDatabase, isMongoConfigured } from "@/lib/mongodb";
import { findMotorcycle, type PublicMotorcycle, type MotorcycleImage } from "@/lib/motorcycles";

type InventoryDocument = Document & {
  id?: string;
  slug?: string;
  branch?: unknown;
  name?: unknown;
  brand?: unknown;
  category?: unknown;
  year?: unknown;
  pricePhp?: unknown;
  engine?: unknown;
  condition?: unknown;
  color?: unknown;
  mileage?: unknown;
  description?: unknown;
  image?: unknown;
  imageAlt?: unknown;
  images?: unknown;
  status?: string;
  stock?: number;
};

const publicInventoryProjection = {
  _id: 0,
  id: 1,
  slug: 1,
  branch: 1,
  name: 1,
  brand: 1,
  category: 1,
  year: 1,
  pricePhp: 1,
  engine: 1,
  condition: 1,
  color: 1,
  mileage: 1,
  description: 1,
  image: 1,
  imageAlt: 1,
  images: 1,
};

const publicAvailabilityFilter = {
  status: "Available",
  stock: { $gt: 0 },
};

export type StorefrontMotorcycleResult = {
  mode: "sample" | "database" | "unavailable";
  motorcycle: PublicMotorcycle | undefined;
};

export async function listPublicMotorcycles(): Promise<PublicMotorcycle[]> {
  if (!isMongoConfigured()) return [];

  const database = await getMongoDatabase();
  const records = await database
    .collection<InventoryDocument>("inventory")
    .find(publicAvailabilityFilter, { projection: publicInventoryProjection })
    .sort({ brand: 1, name: 1, year: -1, id: 1 })
    .limit(2000)
    .toArray();

  const seenSlugs = new Set<string>();
  const motorcycles: PublicMotorcycle[] = [];

  for (const record of records) {
    const motorcycle = toPublicMotorcycle(record);
    if (!motorcycle || seenSlugs.has(motorcycle.slug)) continue;
    seenSlugs.add(motorcycle.slug);
    motorcycles.push(motorcycle);
  }

  return motorcycles;
}

export async function getStorefrontMotorcycle(slug: string): Promise<StorefrontMotorcycleResult> {
  if (!isMongoConfigured()) {
    if (process.env.NODE_ENV === "production") return { mode: "unavailable", motorcycle: undefined };
    return { mode: "sample", motorcycle: findMotorcycle(slug) };
  }

  const database = await getMongoDatabase();
  const records = await database
    .collection<InventoryDocument>("inventory")
    .find(
      {
        ...publicAvailabilityFilter,
        $or: [{ slug }, { id: slug }],
      },
      { projection: publicInventoryProjection },
    )
    .toArray();

  const motorcycle = records
    .map(toPublicMotorcycle)
    .find((record) => record?.slug === slug);

  return { mode: "database", motorcycle };
}

function toPublicMotorcycle(record: InventoryDocument): PublicMotorcycle | undefined {
  const id = safeText(record.id, 120);
  const slug = safeSlug(record.slug) ?? (id ? safeSlug(id) : undefined);
  const name = safeText(record.name, 160);
  const brand = safeText(record.brand, 160);
  const category = safeText(record.category, 160);
  const engine = safeText(record.engine, 160);
  const condition = record.condition === "New" || record.condition === "Pre-owned"
    ? record.condition
    : undefined;
  const year = safeNumber(record.year);
  const pricePhp = safeNumber(record.pricePhp);

  if (
    !slug ||
    !name ||
    !brand ||
    !category ||
    !engine ||
    !condition ||
    !Number.isInteger(year) ||
    year < 1950 ||
    year > 2100 ||
    !Number.isFinite(pricePhp) ||
    pricePhp <= 0
  ) {
    return undefined;
  }

  const fallbackAlt = `${brand} ${name} motorcycle`;
  const suppliedImages = readPublicImages(record.images, fallbackAlt);
  const image = safeImageUrl(record.image) ?? suppliedImages[0]?.url;
  if (!image) return undefined;

  const imageAlt = safeText(record.imageAlt, 500)
    ?? suppliedImages.find((candidate) => candidate.url === image)?.alt
    ?? fallbackAlt;
  const images: MotorcycleImage[] = [{ url: image, alt: imageAlt }];
  const imageUrls = new Set([image]);

  for (const candidate of suppliedImages) {
    if (imageUrls.has(candidate.url)) continue;
    imageUrls.add(candidate.url);
    images.push(candidate);
  }

  return {
    slug,
    ...(id ? { inventoryId: id } : {}),
    ...(safeText(record.branch, 160) ? { branch: safeText(record.branch, 160) } : {}),
    name,
    brand,
    category,
    year,
    pricePhp,
    engine,
    condition,
    mileage: safeText(record.mileage, 160)
      ?? (condition === "New" ? "Brand new" : "Mileage details on request"),
    color: safeText(record.color, 160) ?? "Color details on request",
    availability: "Available inventory",
    badge: condition === "Pre-owned" ? "Pre-owned · available" : "Available",
    image,
    imageAlt,
    images,
    description: safeText(record.description, 2000)
      ?? `${condition} ${brand} ${name}. Contact the dealership to confirm specifications and condition.`,
  };
}

function readPublicImages(value: unknown, fallbackAlt: string): MotorcycleImage[] {
  if (!Array.isArray(value)) return [];

  const images: MotorcycleImage[] = [];
  for (const candidate of value.slice(0, 30)) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;

    const imageRecord = candidate as Record<string, unknown>;
    const url = safeImageUrl(imageRecord.url);
    if (!url) continue;

    const alt = safeText(imageRecord.alt, 500) ?? fallbackAlt;
    const caption = safeText(imageRecord.caption, 250);
    images.push(caption ? { url, alt, caption } : { url, alt });
  }

  return images;
}

function safeText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, maxLength);
  return text || undefined;
}

function safeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : Number.NaN;
}

function safeSlug(value: unknown): string | undefined {
  const slug = safeText(value, 120);
  return slug && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(slug) ? slug : undefined;
}

function safeImageUrl(value: unknown): string | undefined {
  const text = safeText(value, 2048);
  if (!text) return undefined;

  try {
    const url = new URL(text);
    if (url.username || url.password) return undefined;
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
