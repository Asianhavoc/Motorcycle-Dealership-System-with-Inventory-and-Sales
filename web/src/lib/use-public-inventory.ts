"use client";

import { useEffect, useState } from "react";
import { motorcycles } from "@/lib/motorcycles";

export type PublicMotorcycleOption = {
  slug: string;
  brand: string;
  name: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toMotorcycleOption(value: unknown): PublicMotorcycleOption | null {
  if (!isRecord(value)) return null;
  if (typeof value.slug !== "string" || typeof value.brand !== "string" || typeof value.name !== "string") return null;
  if (!value.slug.trim() || !value.brand.trim() || !value.name.trim()) return null;
  return { slug: value.slug, brand: value.brand, name: value.name };
}

export function usePublicInventory() {
  const [inventory, setInventory] = useState<PublicMotorcycleOption[]>(() => process.env.NODE_ENV === "production"
    ? []
    : motorcycles.map(({ slug, brand, name }) => ({ slug, brand, name })));
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadInventory() {
      try {
        const response = await fetch("/api/public/inventory", { cache: "no-store" });
        const payload: unknown = await response.json();
        if (!isRecord(payload)) throw new Error("Inventory response was invalid.");
        if (payload.code === "DATABASE_NOT_CONFIGURED") {
          if (process.env.NODE_ENV === "production" && active) {
            setInventory([]);
            setError("Live motorcycle inventory is not configured yet.");
          }
          return;
        }
        if (!response.ok) throw new Error("Inventory could not be loaded.");
        if (!Array.isArray(payload.motorcycles)) throw new Error("Inventory response was missing motorcycles.");

        const options = payload.motorcycles.flatMap((item) => {
          const option = toMotorcycleOption(item);
          return option ? [option] : [];
        });
        if (active) setInventory(options);
      } catch {
        if (!active) return;
        setInventory([]);
        setError("Live motorcycle inventory could not be loaded. You can still enter the make and model.");
      }
    }

    void loadInventory();
    return () => { active = false; };
  }, []);

  return { inventory, error };
}
