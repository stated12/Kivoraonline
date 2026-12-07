import type { Metadata, Viewport } from "next";
import { Sora, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.online";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Kivora Travel: affordable stays across India", template: "%s | Kivora Travel" },
  description: "Budget homestays, hostels and guesthouses with the full price shown up front, taxes included. No hidden fees.",
  openGraph: { siteName: "Kivora Travel", type: "website" },
};
export const viewport: Viewport = { themeColor: "#0e2441", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en-IN" className={`${sora.variable} ${jakarta.variable}`}><body className="min-h-screen flex flex-col">
    <Header /><main className="flex-1">{children}</main><Footer /><Analytics /></body></html>);
}
