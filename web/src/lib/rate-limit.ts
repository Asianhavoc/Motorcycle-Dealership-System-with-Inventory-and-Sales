import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { getMongoDatabase } from "@/lib/mongodb";

type RateLimitDocument = {
  _id: string;
  count: number;
  expiresAt: Date;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

let ttlIndexPromise: Promise<string> | undefined;

export async function consumeRateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowNumber = Math.floor(now / windowMs);
  const retryAfterSeconds = Math.max(1, Math.ceil(((windowNumber + 1) * windowMs - now) / 1000));
  const address = getClientAddress(request);
  const addressHash = createHash("sha256").update(address).digest("hex");
  const id = createHash("sha256").update(`${scope}:${addressHash}:${windowNumber}`).digest("hex");
  const collection = (await getMongoDatabase()).collection<RateLimitDocument>("rate_limits");

  if (!ttlIndexPromise) {
    ttlIndexPromise = collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "rate_limit_expiry" })
      .catch((error: unknown) => {
        ttlIndexPromise = undefined;
        throw error;
      });
  }
  await ttlIndexPromise;

  try {
    await collection.updateOne(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((windowNumber + 2) * windowMs) } },
      { upsert: true },
    );
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    await collection.updateOne({ _id: id }, { $inc: { count: 1 } });
  }

  const entry = await collection.findOne({ _id: id }, { projection: { count: 1 } });
  if (!entry) throw new Error("Rate-limit counter was not available after the update.");
  return { allowed: entry.count <= limit, retryAfterSeconds };
}

function getClientAddress(request: NextRequest) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedIp || "unknown";
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
