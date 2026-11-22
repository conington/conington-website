/**
 * Redis keys for the Winter Games. Production uses the live key. Every other
 * deploy (previews, local `next start`) uses a separate preview key, so a
 * play-test never touches the real game.
 */
export function winterKey(game: "winter-trivia" | "winter-doodles" | "winter-board" | "winter-play"): string {
  return process.env.VERCEL_ENV === "production" ? `${game}:v1` : `${game}:preview:v1`;
}
