import type { Metadata } from "next";
import { Cinzel } from "next/font/google";

// Deliberately outside the `(site)` route group -- this is a standalone
// Castles & Crusades utility, not a CONington-branded page, so it gets none
// of the site's header/footer/punk-zine styling. It loads its own display
// font instead of reusing the site's blackletter/Bebas Neue wordmark faces.
const cinzel = Cinzel({
  variable: "--font-cs-heading",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "Castles & Crusades Character Sheet",
  description: "A free, interactive Castles & Crusades character sheet -- fill it in, print it, or save it as a PDF.",
};

export default function CharacterSheetLayout({ children }: { children: React.ReactNode }) {
  return <div className={cinzel.variable}>{children}</div>;
}
