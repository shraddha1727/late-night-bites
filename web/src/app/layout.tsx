import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Moonbite — late-night food deals",
  description: "Rescue tonight's unsold food from restaurants near you at up to 70% off.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
          <footer className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
            Moonbite prototype · Payments and delivery are mocked · Less waste, cheaper midnight snacks
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
