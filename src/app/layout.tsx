import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Big_Shoulders, JetBrains_Mono, Titillium_Web } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const display = Titillium_Web({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["300", "400", "600", "700", "900"],
});

// Tall, condensed headline face for the big editorial type
const headline = Big_Shoulders({
  variable: "--font-headline",
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Eahiya A — AI/ML & Data | #13", template: "%s | Eahiya A #13" },
  description:
    "Portfolio of Eahiya A — AI & ML engineering student building data-driven systems, from motorsport telemetry analytics to ML race strategy.",
  openGraph: {
    title: "Eahiya A — AI/ML & Data",
    description: "Formula 1-inspired portfolio: telemetry, machine learning and race strategy.",
    type: "website",
    siteName: "Eahiya A #13",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" className={`${display.variable} ${headline.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
          <div className="page-grid" />
        </div>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
