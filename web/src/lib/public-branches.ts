import type { BranchRecord } from "@/lib/admin-data";

export type PublicBranch = Pick<BranchRecord, "id" | "name" | "city" | "region" | "address" | "phone" | "mapUrl"> & {
  hoursLabel: string;
};
