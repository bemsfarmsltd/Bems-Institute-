import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LMSProvider } from "@/context/LMSContext";
import { MotionProvider } from "@/components/MotionProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Not preloaded — font-mono only shows up on specific pages (sandbox, code
// snippets, the referral code, etc.), never the first thing painted, so
// eagerly preloading it on every page just trips the browser's "preloaded
// but unused within a few seconds" warning everywhere else.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  // Absolute base for share links and canonical URLs (e.g. /u/<handle> previews).
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.bemsinstitute.com"),
  title: {
    default: "BEMS Institute of Technology & Vocational Studies | FutureSkills Accelerator",
    template: "%s | BEMS Institute of Technology"
  },
  description: "BEMS FutureSkills Accelerator 2026: Hands-on tech training in AI & Automation, Web Development, UI/UX, and Cybersecurity in Umuahia & Online.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BEMS LMS"
  }
  // Tab and home-screen icons come from src/app/favicon.ico, icon.png and
  // apple-icon.png (the logo's emblem; the full logo's text is unreadable at 16px).
};

export const viewport: Viewport = {
  themeColor: "#303654",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased motion-safe:scroll-smooth`}
    >
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-white text-[#303654]">
        <LMSProvider>{children}</LMSProvider>
        <MotionProvider />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      // Some browsers and privacy settings block service workers and resolve with nothing.
                      if (registration) console.log('BEMS PWA ServiceWorker registered with scope: ', registration.scope);
                    },
                    function(err) {
                      console.log('BEMS PWA ServiceWorker registration failed: ', err);
                    }
                  );
                });
              }
            `
          }}
        />
      </body>
    </html>
  );
}
