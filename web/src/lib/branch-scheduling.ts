import type { BranchRecord } from "@/lib/admin-data";

export const BRANCH_TIME_ZONE = "Asia/Manila";
export const BOOKING_HORIZON_DAYS = 30;

export function getManilaDateString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BRANCH_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function isValidCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isDateWithinBookingHorizon(value: string, now = new Date()) {
  if (!isValidCalendarDate(value)) return false;
  const today = getManilaDateString(now);
  const selected = new Date(`${value}T00:00:00.000Z`).getTime();
  const firstDay = new Date(`${today}T00:00:00.000Z`).getTime();
  const lastDay = firstDay + BOOKING_HORIZON_DAYS * 24 * 60 * 60 * 1000;
  return selected >= firstDay && selected <= lastDay;
}

export function getAvailableSlotTimes(
  branch: BranchRecord,
  date: string,
  occupiedTimes: readonly string[],
  now = new Date(),
) {
  if (!branch.isActive || !isDateWithinBookingHorizon(date, now)) return [];

  const selectedDate = new Date(`${date}T00:00:00.000Z`);
  const dayHours = branch.hours.find((hours) => hours.day === selectedDate.getUTCDay());
  if (!dayHours || dayHours.closed) return [];

  const openMinutes = parseMinutes(dayHours.openTime);
  const closeMinutes = parseMinutes(dayHours.closeTime);
  if (openMinutes === undefined || closeMinutes === undefined || openMinutes >= closeMinutes) return [];

  const occupiedCounts = new Map<string, number>();
  for (const time of occupiedTimes) {
    occupiedCounts.set(time, (occupiedCounts.get(time) ?? 0) + 1);
  }

  const currentTime = getManilaTime(now);
  const today = getManilaDateString(now);
  const slots: string[] = [];
  for (let start = openMinutes; start + branch.slotDurationMinutes <= closeMinutes; start += branch.slotDurationMinutes) {
    const time = formatMinutes(start);
    if (date === today && time <= currentTime) continue;
    if ((occupiedCounts.get(time) ?? 0) < branch.capacityPerSlot) slots.push(time);
  }
  return slots;
}

function getManilaTime(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BRANCH_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

function parseMinutes(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatMinutes(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}
