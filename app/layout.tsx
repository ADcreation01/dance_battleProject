import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { Toaster } from "@/components/ui/toast";
import { THEME_COLOR } from "@/lib/theme";
import "./globals.css";

// next/font downloads these at build time and serves them from our own domain.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  variable: "--font-barlow-condensed",
  weight: ["700", "800"],
  style: ["normal", "italic"],
});

// Only used for ticket codes, UTR numbers and times, so it is not preloaded.
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Battlekrew", template: "%s · Battlekrew" },
  description: "Dance battles, stage rounds and tickets. One app for the whole jam.",
  applicationName: "Battlekrew",
  appleWebApp: { capable: true, title: "Battlekrew", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${barlowCondensed.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
