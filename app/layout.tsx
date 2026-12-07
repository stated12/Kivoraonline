import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";
const sora = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-serif", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.online";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Kivora Travel: luxury stays at honest prices", template: "%s | Kivora Travel" },
  description: "Hotels, resorts, villas and homestays across India at honest prices. The full price is shown up front, taxes included. No hidden fees.",
  openGraph: { siteName: "Kivora Travel", type: "website" },
};
export const viewport: Viewport = { themeColor: "#3b1530", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en-IN" className={`${sora.variable} ${jakarta.variable}`}><body className="min-h-screen flex flex-col">
    <Header /><main className="flex-1">{children}</main><Footer /><Analytics /></body></html>);
}
