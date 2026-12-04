/**
 * Test mode (a snowball or a surprise event on demand) is for previews and local runs only. The
 * API checks this on the server, so a production board can never be poked, whatever a page sends.
 */
export function testModeAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV !== "production";
}
