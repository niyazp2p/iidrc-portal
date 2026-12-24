import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import "./globals.css";

const interFallback = Inter({
  subsets: ["latin"],
  variable: "--font-inter-fallback",
  display: "swap",
});

export const metadata: Metadata = {
  title: "IIDRC ODR | Sign In & Registration",
  description:
    "Operational CRM and Online Dispute Resolution portal for IIDRC staff, claimants, arbitrators, and borrowers.",
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={interFallback.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <QueryProvider>
        <SmoothScrollProvider>
          {children}
          <Toaster position="top-right" richColors />
        </SmoothScrollProvider>
        </QueryProvider>
      </body>
    </html>
  );
}