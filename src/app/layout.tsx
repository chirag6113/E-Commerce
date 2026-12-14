import type { Metadata, Viewport } from "next";
import { Anybody, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const anybody = Anybody({ subsets: ["latin"], variable: "--font-anybody", axes: ["wdth"] });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  title: { default: "Rasayana — Fresh juice delivered in Vadodara", template: "%s · Rasayana" },
  description: "Order Rasayana juices in 200 ml bottles. Delivery across Vadodara, pay by UPI, card or cash on delivery.",
};

export const viewport: Viewport = { themeColor: "#1e5631", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${anybody.variable} ${hanken.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
