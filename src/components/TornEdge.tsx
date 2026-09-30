/**
 * A jagged, torn-paper strip used as a section divider instead of a clean
 * straight rule -- the zine/show-flyer aesthetic rips through the page
 * rather than lining it up neatly.
 *
 * Usage: drop as the FIRST child of a section, full-bleed (outside any
 * max-w/px wrapper), with `fill` matching that section's own background
 * color. The jagged edge overlaps the boundary with whatever section came
 * before it, reading as a torn/photocopied tear between the two blocks.
 */

type TornEdgeFill = "ink" | "paper" | "pink";

type TornEdgeProps = {
  fill: TornEdgeFill;
  /** "down": flat bottom edge (default, use at the top of a section).
   *  "up": flat top edge (use at the bottom of a section instead). */
  direction?: "down" | "up";
  className?: string;
};

// Hand-tuned irregular tooth heights (0-10) -- deliberately uneven, like
// paper actually torn by hand rather than a uniform zigzag.
const JAG = [10, 2, 8, 0, 9, 3, 10, 1, 7, 2, 9, 0, 10, 4, 8, 1, 9, 2, 10, 0, 7, 3, 9, 1, 10, 2];

const FILL_VAR: Record<TornEdgeFill, string> = {
  ink: "var(--ink)",
  paper: "var(--paper)",
  pink: "var(--pink)",
};

export function TornEdge({ fill, direction = "down", className = "" }: TornEdgeProps) {
  const heights = direction === "down" ? JAG : JAG.map((h) => 10 - h);
  const step = 100 / (heights.length - 1);
  const jagPoints = heights
    .map((h, i) => `${(i * step).toFixed(2)},${h}`)
    .join(" L");
  const path =
    direction === "down"
      ? `M0,10 L${jagPoints} L100,10 Z`
      : `M0,0 L${jagPoints} L100,0 Z`;

  return (
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block h-5 w-full sm:h-6 ${className}`}
    >
      <path d={path} fill={FILL_VAR[fill]} />
    </svg>
  );
}
