"use client";

import { useFollowedHosts } from "@/lib/calendar-saved";

// Follow button for a store or group's own page. Kept on this device only.
export function FollowHostButton({ hostKey, label }: { hostKey: string; label: string }) {
  const { isFollowing, toggle } = useFollowedHosts();
  const on = isFollowing(hostKey);
  return (
    <button
      type="button"
      onClick={() => toggle(hostKey)}
      aria-pressed={on}
      aria-label={`Follow ${label}`}
      className={`border-2 px-5 py-2 font-display text-sm tracking-widest uppercase ${
        on ? "border-pink bg-pink text-paper" : "border-paper text-paper hover:bg-paper/10"
      }`}
    >
      {on ? "Following" : "Follow"}
    </button>
  );
}
