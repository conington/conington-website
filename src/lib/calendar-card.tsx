import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Listing } from "@/data/gaming-listings";
import { hostOf } from "@/lib/listing-host";

// Shareable picture of one calendar listing: "og" is the link preview when
// someone shares a listing link, "story" is a portrait image to post. Fonts
// are bundled in src/assets/fonts so drawing a card never fetches anything.

export type CardSize = "og" | "story";

const SIZES: Record<CardSize, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  story: { width: 1080, height: 1350 },
};

const INK = "#000000";
const PAPER = "#f2ede2";
const PINK = "#ea4383";

let fontsPromise: Promise<{ name: string; data: Buffer; weight: 400 | 700; style: "normal" }[]> | null = null;

function loadFonts() {
  fontsPromise ??= (async () => {
    // Literal paths so the build traces these files into the function.
    const [bebas, mono, monoBold] = await Promise.all([
      readFile(join(process.cwd(), "src/assets/fonts/BebasNeue-Regular.ttf")),
      readFile(join(process.cwd(), "src/assets/fonts/SpaceMono-Regular.ttf")),
      readFile(join(process.cwd(), "src/assets/fonts/SpaceMono-Bold.ttf")),
    ]);
    return [
      { name: "Bebas", data: bebas, weight: 400 as const, style: "normal" as const },
      { name: "Mono", data: mono, weight: 400 as const, style: "normal" as const },
      { name: "Mono", data: monoBold, weight: 700 as const, style: "normal" as const },
    ];
  })().catch((err) => {
    fontsPromise = null;
    throw err;
  });
  return fontsPromise;
}

function kindLabel(listing: Listing): string {
  if (listing.gameTypes?.includes("larp")) return "LARP";
  if (listing.category === "convention") return "Convention";
  if (listing.category === "store") return "Game store night";
  return "Community game night";
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Who runs it, said plainly so a card never reads as a CONington event
 *  unless CONington really hosts it. */
function hostLine(listing: Listing): string {
  if (listing.coningtonHosted) return "Hosted by CONington";
  const host = hostOf(listing).label;
  return host && host !== listing.name ? `Run by ${host}` : "Run by its host, not CONington";
}

export async function renderListingCard(listing: Listing, size: CardSize): Promise<ImageResponse> {
  const { width, height } = SIZES[size];
  const story = size === "story";
  const where = `${listing.venue ? `${listing.venue}, ` : ""}${listing.city}`;
  const name = clip(listing.name, story ? 70 : 60);
  const nameSize = name.length > 40 ? (story ? 104 : 84) : story ? 132 : 104;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: INK,
          padding: story ? 56 : 36,
          fontFamily: "Mono",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            backgroundColor: PAPER,
            border: `6px solid ${INK}`,
            boxShadow: `16px 16px 0 ${PINK}`,
            padding: story ? 64 : 44,
            color: INK,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: story ? "column" : "row",
              justifyContent: "space-between",
              alignItems: story ? "flex-start" : "center",
            }}
          >
            <div style={{ display: "flex", whiteSpace: "nowrap", fontSize: story ? 26 : 24, fontWeight: 700, letterSpacing: story ? 4 : 6, color: PINK }}>
              CONINGTON GAMING CALENDAR
            </div>
            <div
              style={{
                display: "flex",
                backgroundColor: INK,
                color: PAPER,
                fontSize: story ? 26 : 20,
                fontWeight: 700,
                letterSpacing: 3,
                padding: "8px 16px",
                marginTop: story ? 20 : 0,
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              {kindLabel(listing).toUpperCase()}
            </div>
          </div>

          {/* The middle takes what room is left and clips there, so the footer
              (with who runs the night) is never pushed off the card. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              overflow: "hidden",
              justifyContent: story ? "center" : "flex-start",
            }}
          >
          <div
            style={{
              display: "flex",
              marginTop: story ? 0 : 28,
              fontFamily: "Bebas",
              fontSize: nameSize,
              lineHeight: 0.95,
              textTransform: "uppercase",
            }}
          >
            {name}
          </div>

          <div style={{ display: "flex", marginTop: story ? 40 : 20, fontSize: story ? 40 : 30, lineHeight: 1.3 }}>
            {clip(listing.schedule, story ? 140 : 90)}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: story ? 28 : 12,
              fontSize: story ? 30 : 22,
              color: "#555555",
              textTransform: "uppercase",
              lineHeight: 1.3,
            }}
          >
            {clip(where, story ? 110 : 80)}
          </div>
          {listing.cost && (
            <div style={{ display: "flex", marginTop: story ? 28 : 12, fontSize: story ? 32 : 24, fontWeight: 700, color: PINK }}>
              {clip(listing.cost, 60)}
            </div>
          )}

          </div>

          <div
            style={{
              display: "flex",
              flexDirection: story ? "column" : "row",
              justifyContent: "space-between",
              alignItems: story ? "flex-start" : "flex-end",
              flexShrink: 0,
              marginTop: story ? 0 : 16,
              borderTop: `4px solid ${INK}`,
              paddingTop: story ? 28 : 16,
              fontSize: story ? 26 : 20,
            }}
          >
            <div style={{ display: "flex" }}>{hostLine(listing)}</div>
            {story && (
              <div style={{ display: "flex", marginTop: 28, fontFamily: "Bebas", fontSize: 56, lineHeight: 1 }}>
                MORE GAME NIGHTS NEAR YOU
              </div>
            )}
            <div style={{ display: "flex", fontWeight: 700, color: story ? PINK : INK, fontSize: story ? 34 : 20, marginTop: story ? 8 : 0 }}>
              conington.org/gaming-calendar
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: await loadFonts(),
      headers: { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" },
    },
  );
}
