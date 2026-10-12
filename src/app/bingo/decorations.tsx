import type { CSSProperties } from "react";

/** Irregular ink-dauber blots. Each path is a hand-drawn stamp, not a circle. */
const BLOTS = [
  "M49 8c12 1 24 7 29 19 5 13 2 22 6 34-5 13-18 22-33 24-16 2-30-4-38-16-7-12-4-24-7-36 3-14 16-22 31-25 4-1 8 0 12 0z",
  "M54 11c11 3 20 8 24 20 4 13-1 22 2 34-6 12-19 19-34 21-15 2-28-3-36-15-8-12-5-25-7-37 2-13 14-22 29-25 7-1 15 0 22 2z",
  "M46 7c14 0 26 8 31 21 4 12 1 21 5 33-6 14-20 23-36 24-17 1-31-6-38-19-6-12-2-23-6-35 3-15 18-24 33-25 3 0 8 0 11 1z",
  "M51 9c13 2 22 9 26 22 4 12 0 20 3 32-5 13-17 21-32 23-16 2-29-2-37-14-8-13-6-26-8-38 2-13 15-23 30-26 6-1 12 0 18 1z",
  "M48 10c12 2 23 6 28 18 6 13 3 23 6 35-4 12-16 20-31 22-16 3-31-2-39-15-7-12-3-24-6-36 2-14 15-23 30-26 4-1 8 0 12 2z",
] as const;

export function Dauber({ index, tick = false }: { index: number; tick?: boolean }) {
  const rot = ((index * 47) % 17) - 8;
  const x = ((index * 13) % 7) - 3;
  const y = ((index * 11) % 5) - 2;
  const scale = 0.94 + ((index * 5) % 8) / 100;
  return (
    <svg
      className={tick ? "bb-blot bb-tick" : "bb-blot"}
      viewBox="0 0 100 100"
      aria-hidden="true"
      style={
        {
          "--bb-rot": `${rot}deg`,
          "--bb-x": `${x}%`,
          "--bb-y": `${y}%`,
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
