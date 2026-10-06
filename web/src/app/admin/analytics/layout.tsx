import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Staff analytics demo | Fieldwork Motors",
  description: "Illustrative motorcycle dealership analytics preview. No live business data is connected.",
};

export default function AnalyticsLayout({ children }: LayoutProps<"/admin/analytics">) {
  return children;
}