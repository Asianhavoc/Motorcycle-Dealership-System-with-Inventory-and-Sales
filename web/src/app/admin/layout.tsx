import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dealer Desk | Fieldwork Motors",
  description: "Local prototype for motorcycle inventory, sales, enquiries, service operations, and business reporting.",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}