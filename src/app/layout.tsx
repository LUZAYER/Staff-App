import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { getLangFromCookie } from "@/lib/auth";
import { LanguageProvider } from "@/components/LanguageProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { PwaInstaller } from "@/components/PwaInstaller";
import { NavigationLoader } from "@/components/NavigationLoader";
import { NotificationCenter } from "@/components/NotificationCenter";
import { ensureBootstrapped } from "@/lib/bootstrap";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-bengali",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  themeColor: "#14452f",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "স্টাফ কল্যাণ সমিতি | Staff Kollan Shomiti",
  description:
    "Digital Management, Public Announcement Feed & Member Welfare Platform for Staff Kollan Shomiti (স্টাফ কল্যাণ সমিতি), Bangladesh.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SKS Shomiti",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  ensureBootstrapped();
  const lang = await getLangFromCookie();

  return (
    <html lang={lang} className={`${inter.variable} ${notoBengali.variable}`}>
      <body className="min-h-screen flex flex-col bg-[#f7f8f6] text-[#1b241f]">
        <ThemeProvider>
          <LanguageProvider initialLang={lang}>
            <Suspense fallback={null}>
              <NavigationLoader />
            </Suspense>
            {children}
            <NotificationCenter />
            <PwaInstaller />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
