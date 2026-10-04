import type { Metadata } from "next";
import { HauntedServerRoom } from "./haunted-server-room";

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. No auth: it is just an unindexed public route.

export const metadata: Metadata = {
  title: "The Haunted Server Room",
  description:
    "The data center is haunted. Something is running on the servers that nobody deployed. Solve 5 puzzles, collect the code pieces, and exorcise the rogue process.",
  robots: { index: false, follow: false },
};

export default function HauntedServerRoomPage() {
  return <HauntedServerRoom />;
}
