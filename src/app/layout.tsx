import type { Metadata, Viewport } from "next";
import { Cinzel, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { SvgDefs } from "@/components/ui/SvgDefs";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", weight: ["500", "600", "700", "800"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "Gaetan Casino — Jeux de casino gratuits",
    template: "%s · Gaetan Casino",
  },
  description:
    "Blackjack et jeux de casino en ligne, 100 % gratuits, avec une monnaie virtuelle sans valeur réelle. Classements, profils et bonus quotidien.",
  applicationName: "Gaetan Casino",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
};

export const viewport: Viewport = {
  themeColor: "#090a11",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${cinzel.variable} ${inter.variable}`}>
      <body>
        <SvgDefs />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
