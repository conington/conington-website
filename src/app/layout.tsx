import type { Metadata } from "next";
import { Bebas_Neue, Inter, Pirata_One, Space_Mono } from "next/font/google";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import "./globals.css";
import "@/styles/v14-home.css";

// Blackletter/gothic face that matches the "CONington" wordmark on the logo
// badge itself. Reserved for the wordmark/masthead treatment and very short
// punchy labels only -- it does not read well at body-copy sizes or in long
// headlines.
const pirataOne = Pirata_One({
  variable: "--font-pirata",
  subsets: ["latin"],
  weight: "400",
});

// Tall, condensed, high-contrast display face for headlines, labels, and
// nav -- the show-flyer voice, paired with the blackletter wordmark.
const bebasNeue = Bebas_Neue({
  variable: "--font-bebas",
  subsets: ["latin"],
  weight: "400",
});

// Typewriter-style monospace for dateline strips, stamps, and press-style
// annotations -- reinforces the newspaper/zine feel.
const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// Clean, readable body face for everything else.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CONington",
  description:
    "CONington is an indie tabletop gaming convention in Covington, KY.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${pirataOne.variable} ${bebasNeue.variable} ${spaceMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="h-full">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
