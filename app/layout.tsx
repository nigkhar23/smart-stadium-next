import type { Metadata } from "next";
import "./globals.css";

// Deliberately using the system font stack (defined in globals.css): it needs no
// build-time font download and no external <link>, so the build is fast, works
// offline, and raises no `no-page-custom-font` lint. One less thing to break on
// hackathon-venue wifi — a swap to next/font is trivial later if desired.

export const metadata: Metadata = {
  title: "Smart Stadium — WC2026",
  description:
    "FIFA World Cup 2026 Smart Stadium: a multilingual fan assistant and an operations command center over live telemetry.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Skip link — keyboard users jump straight to content (WCAG 2.4.1). */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-brand focus:px-3 focus:py-2 focus:text-ink"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
