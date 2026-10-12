import type { CSSProperties } from "react";

/** Whole dauber blots. Each path stays inside the viewBox so the stamp is a full splotch. */
const BLOTS = [
  "M50 14c11-1 20 3 27 11 7 8 10 16 9 27-1 12-6 20-15 27-9 7-18 9-28 8-12-1-21-7-28-16-7-9-9-18-8-29 1-12 7-21 16-27 8-5 17-2 27-1z",
  "M48 12c13 1 22 5 28 14 6 9 8 17 7 28-1 11-6 21-15 27-10 6-19 8-30 6-11-2-20-8-26-17-6-10-7-19-5-30 2-11 8-20 17-26 7-4 15-3 24-2z",
  "M52 13c10 0 19 4 26 12 6 8 9 17 8 27-1 11-7 20-15 26-9 7-18 9-29 8-11-1-20-7-26-16-6-9-8-18-6-29 2-11 8-20 17-26 8-4 16-3 25-2z",
  "M49 15c12-2 21 2 28 10 7 8 9 16 8 27-1 12-7 21-16 27-9 6-18 8-29 7-11-1-20-8-26-17-6-9-7-18-5-29 2-12 9-21 18-26 8-4 14-1 22 1z",
  "M51 12c11 1 20 5 26 13 6 9 8 17 7 28-2 11-7 20-16 26-9 6-18 8-29 7-12-2-21-8-27-17-6-9-7-18-5-29 2-12 9-21 18-27 8-4 16-2 26-1z",
] as const;

export function Dauber({ index, tick = false }: { index: number; tick?: boolean }) {
  const rot = ((index * 47) % 13) - 6;
  const scale = 0.94 + ((index * 5) % 6) / 100;
  return (
    <svg
      className={tick ? "bb-blot bb-tick" : "bb-blot"}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      style={
        {
          "--bb-rot": `${rot}deg`,
          "--bb-sc": scale,
        } as CSSProperties
      }
    >
      <path d={BLOTS[index % BLOTS.length]} />
    </svg>
  );
}

/** One small cage, used once on the caller's count. */
export function CageMark() {
  return (
    <svg className="bb-cage" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="17" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M16 6.5v21M9.2 10.5c1.8 3.6 1.8 8.4 0 12M22.8 10.5c-1.8 3.6-1.8 8.4 0 12M8 17h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M13 7.5h6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="13.2" cy="19" r="1.35" />
      <circle cx="18.4" cy="15.2" r="1.35" />
    </svg>
  );
}
