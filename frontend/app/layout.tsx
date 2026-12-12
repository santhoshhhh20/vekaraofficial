import type { Metadata } from "next";
import { AmbientPageBackground } from "@/components/ui/background-components";
import { isStagingDemo } from "@/lib/demo-mode";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Vekara | Men's Multibrand Showroom", template: "%s | Vekara" },
  description: "Vekara Men's Multibrand Showroom, RM Towers, Dhali Road, Udumalpet, Tamil Nadu.",
  openGraph: { title: "Vekara | Men's Multibrand Showroom", description: "Vekara Men's Multibrand Showroom, Udumalpet, Tamil Nadu.", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", images: ["/twitter-image"] },
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://vekara.in"),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-white text-brand-navy antialiased">
        <AmbientPageBackground />
        <div className="relative z-10 min-h-screen">
          {isStagingDemo(process.env.VERCEL, process.env.VEKARA_DEMO_MODE) && (
            <div role="status" className="bg-brand-navy px-4 py-2 text-center text-sm font-semibold text-white">
              Noncommercial preview · Accounts, checkout, and payments are unavailable
            </div>
          )}
          {children}
        </div>
      </body>
    </html>
  );
}
