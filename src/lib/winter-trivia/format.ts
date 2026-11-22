export function ordinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

/** Signed point display. The minus is a real minus glyph so it doesn't look like a hyphen. */
export function formatPoints(points: number): string {
  const absolute = Math.abs(points).toLocaleString("en-US");
  if (points > 0) return `+${absolute}`;
  if (points < 0) return `−${absolute}`;
  return "0";
}
