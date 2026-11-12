"use client";

import { useEffect, useState } from "react";
import { demoBranches } from "@/lib/motorcycles";
import type { PublicBranch } from "@/lib/public-branches";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPublicBranch(value: unknown): PublicBranch | null {
  if (!isRecord(value)) return null;
  const requiredTextFields = ["id", "name", "city", "region", "address", "phone", "hoursLabel"] as const;
  if (!requiredTextFields.every((field) => typeof value[field] === "string" && value[field].trim())) return null;
  if (value.mapUrl !== undefined && typeof value.mapUrl !== "string") return null;
  return {
    id: value.id as string,
    name: value.name as string,
    city: value.city as string,
    region: value.region as string,
    address: value.address as string,
    phone: value.phone as string,
    ...(typeof value.mapUrl === "string" && value.mapUrl ? { mapUrl: value.mapUrl } : {}),
    hoursLabel: value.hoursLabel as string,
  };
}

const demoPublicBranches: PublicBranch[] = demoBranches.map((branch) => ({
  ...branch,
  hoursLabel: branch.hours,
}));

export function usePublicBranches() {
  const [branches, setBranches] = useState<PublicBranch[]>(() => process.env.NODE_ENV === "production" ? [] : demoPublicBranches);
  const [error, setError] = useState("");
  const [isDemo, setIsDemo] = useState(process.env.NODE_ENV !== "production");

  useEffect(() => {
    let active = true;

    async function loadBranches() {
      try {
        const response = await fetch("/api/public/branches", { cache: "no-store" });
        const payload: unknown = await response.json();
        if (!isRecord(payload)) throw new Error("Branch response was invalid.");
        if (payload.code === "DATABASE_NOT_CONFIGURED") {
          if (process.env.NODE_ENV === "production" && active) {
            setBranches([]);
            setIsDemo(false);
            setError("Live branch information is not configured yet.");
          }
          return;
        }
        if (!response.ok || !Array.isArray(payload.branches)) throw new Error("Branch information could not be loaded.");
        const nextBranches = payload.branches.flatMap((branch) => {
          const parsed = toPublicBranch(branch);
          return parsed ? [parsed] : [];
        });
        if (active) {
          setBranches(nextBranches);
          setIsDemo(payload.mode === "demo");
          setError("");
        }
      } catch {
        if (!active) return;
        setBranches([]);
        setIsDemo(false);
        setError("Live branch information could not be loaded.");
      }
    }

    void loadBranches();
    return () => { active = false; };
  }, []);

  return { branches, error, isDemo };
}
