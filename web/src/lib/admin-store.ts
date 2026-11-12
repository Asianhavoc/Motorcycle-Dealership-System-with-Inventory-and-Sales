"use client";

import { useSyncExternalStore } from "react";
import { ADMIN_DATA_KEY, AdminData, createSampleAdminData } from "@/lib/admin-data";

const UPDATE_EVENT = "fieldwork-admin-data-updated";
const serverSnapshot = createSampleAdminData();
let clientSnapshot: AdminData | null = null;

function getSnapshot(): AdminData {
  if (clientSnapshot) return clientSnapshot;
  try {
    const saved = window.localStorage.getItem(ADMIN_DATA_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AdminData>;
      if (Array.isArray(parsed.inventory) && Array.isArray(parsed.leads) && Array.isArray(parsed.sales) && Array.isArray(parsed.services)) {
        const sample = createSampleAdminData();
        clientSnapshot = {
          ...sample,
          ...parsed,
          branches: Array.isArray(parsed.branches) ? parsed.branches : sample.branches,
          reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
        };
        return clientSnapshot;
      }
    }
  } catch {
    clientSnapshot = createSampleAdminData();
    return clientSnapshot;
  }
  clientSnapshot = createSampleAdminData();
  return clientSnapshot;
}

function subscribe(callback: () => void) {
  const onStorage = () => {
    clientSnapshot = null;
    callback();
  };
  window.addEventListener(UPDATE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(UPDATE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAdminData() {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
}

export function updateAdminData(updater: (current: AdminData) => AdminData) {
  const next = updater(getSnapshot());
  clientSnapshot = next;
  window.localStorage.setItem(ADMIN_DATA_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function resetAdminData() {
  const sample = createSampleAdminData();
  clientSnapshot = sample;
  window.localStorage.setItem(ADMIN_DATA_KEY, JSON.stringify(sample));
  window.dispatchEvent(new Event(UPDATE_EVENT));
}
