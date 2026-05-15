import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";

import "../styles/globals.css";

/* Display serif — high contrast, a little wonky. Carries the project's voice. */
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

/* Body / UI grotesque. Used sparingly. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/* Mono — word labels on the map, the airline-schedule numerals. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Latent Tourism",
  description:
    "A travel app for the embedding space. Book a journey between two concepts and walk the route.",
  openGraph: {
    title: "Latent Tourism",
    description:
      "A travel app for the embedding space. Book a journey between two concepts and walk the route.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Latent Tourism",
    description:
      "A travel app for the embedding space. Book a journey between two concepts and walk the route.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
