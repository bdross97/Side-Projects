import type { Metadata, Viewport } from "next";
import { Anton, Grenze_Gotisch, Inter, JetBrains_Mono } from "next/font/google";
import { AppRuntime } from "@/components/AppRuntime";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const grenze = Grenze_Gotisch({ variable: "--font-grenze", subsets: ["latin"], weight: ["700"] });
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jbm = JetBrains_Mono({ variable: "--font-jbm", subsets: ["latin"], weight: ["700", "800"] });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "13 weeks. Cut the fat, keep the muscle.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${grenze.variable} ${anton.variable} ${inter.variable} ${jbm.variable} antialiased`}
    >
      <body className="min-h-dvh">
        {/* Edge roughening for big blackletter headers (the `ink` utility). */}
        <svg width="0" height="0" aria-hidden className="absolute">
          <filter id="ink-bleed" x="-5%" y="-10%" width="110%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="1.6" />
          </filter>
        </svg>
        {children}
        <AppRuntime />
      </body>
    </html>
  );
}
