import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Source_Code_Pro } from "next/font/google";
import "./globals.css";
import { GitHubCorner } from "@/components/github-corner";

// Open Runde: the PostHog handbook's typeface (SIL OFL 1.1, based on Inter), self-hosted.
const openRunde = localFont({
  variable: "--font-open-runde",
  display: "swap",
  src: [
    { path: "./fonts/open-runde/OpenRunde-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/open-runde/OpenRunde-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/open-runde/OpenRunde-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/open-runde/OpenRunde-Bold.woff2", weight: "700", style: "normal" },
  ],
});
// PostHog's code font.
const sourceCodePro = Source_Code_Pro({ variable: "--font-code", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Cloud Native Passport · New Delhi", template: "%s · Cloud Native Passport" },
  description: "Community Passports for the Cloud Native New Delhi community.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Passport", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html data-scroll-behavior="smooth" lang="en" className={`${openRunde.variable} ${sourceCodePro.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <GitHubCorner />
      </body>
    </html>
  );
}
