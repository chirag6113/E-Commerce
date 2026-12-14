import type { Metadata } from "next";

export const instant = false;
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Rasayana admin" }, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#f6f8f5]">{children}</div>;
}
