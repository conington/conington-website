import type { CSSProperties } from "react";

const LEAVES: { id: string; style: CSSProperties }[] = [
  { id: "a", style: { left: "8%", animationDelay: "0s", animationDuration: "16s" } },
  { id: "b", style: { left: "22%", animationDelay: "-4s", animationDuration: "19s" } },
  { id: "c", style: { left: "41%", animationDelay: "-9s", animationDuration: "15s" } },
  { id: "d", style: { left: "63%", animationDelay: "-2s", animationDuration: "21s" } },
  { id: "e", style: { left: "78%", animationDelay: "-7s", animationDuration: "17s" } },
  { id: "f", style: { left: "90%", animationDelay: "-11s", animationDuration: "18s" } },
];

export function Decorations() {
  return (
    <>
      <div className="ff-sky" aria-hidden="true">
        <span className="ff-star ff-star-a" />
        <span className="ff-star ff-star-b" />
        <span className="ff-star ff-star-c" />
        {LEAVES.map((leaf) => (
          <span key={leaf.id} className="ff-leaf" style={leaf.style}>
            <Leaf />
          </span>
        ))}
      </div>
      <div className="ff-landscape" aria-hidden="true">
        <svg className="ff-hills" viewBox="0 0 1200 360" preserveAspectRatio="none">
          <path d="M0 150 C180 90 280 210 460 150 C640 90 760 40 980 120 C1080 156 1140 140 1200 110 V360 H0 Z" fill="#6a4568" />
          <path d="M0 210 C200 150 320 250 520 200 C740 146 860 170 1040 150 C1120 140 1160 160 1200 150 V360 H0 Z" fill="#3d4a34" />
          <path d="M0 260 C160 220 300 300 480 250 C700 190 860 250 1200 210 V360 H0 Z" fill="#24301f" />
          <circle cx="180" cy="250" r="16" fill="#e07a2f" />
          <rect x="176" y="236" width="6" height="12" rx="2" fill="#6ea318" />
          <circle cx="230" cy="262" r="12" fill="#ff8a3d" />
          <rect x="227" y="250" width="5" height="10" rx="2" fill="#6ea318" />
          <circle cx="860" cy="230" r="18" fill="#e36a22" />
          <rect x="855" y="214" width="7" height="14" rx="2" fill="#6ea318" />
          <circle cx="920" cy="246" r="11" fill="#f3a04a" />
          <rect x="917" y="234" width="5" height="10" rx="2" fill="#6ea318" />
          <circle cx="980" cy="70" r="28" fill="#ffe7c2" />
          <circle cx="992" cy="64" r="24" fill="#6a4568" />
        </svg>
        <div className="ff-ghost">
          <Ghost />
        </div>
      </div>
    </>
  );
}

function Leaf() {
  return (
    <svg viewBox="0 0 32 32" className="ff-leaf-svg">
      <path d="M16 2 C22 8 28 12 26 20 C22 28 12 30 6 24 C2 16 8 8 16 2 Z" fill="#e07a4a" />
      <path d="M16 4 C16 14 14 22 8 26" stroke="#8a3b22" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

function Ghost() {
  return (
    <svg viewBox="0 0 120 140" className="ff-ghost-svg">
      <path d="M60 12c28 0 42 22 42 48v52l-12-10-10 12-10-12-10 12-10-12-10 12-10-12-12 10V60C8 34 32 12 60 12z" fill="#fff8ef" />
      <circle cx="46" cy="58" r="5" fill="#2a2140" />
      <circle cx="74" cy="58" r="5" fill="#2a2140" />
      <path d="M52 74c4 6 12 6 16 0" stroke="#2a2140" strokeWidth="3" fill="none" strokeLinecap="round" />
      <g className="ff-ghost-arm">
        <path d="M92 70c12-2 22 6 20 16" stroke="#fff8ef" strokeWidth="10" fill="none" strokeLinecap="round" />
        <circle cx="112" cy="88" r="7" fill="#fff8ef" />
      </g>
    </svg>
  );
}

export function TriviaPumpkin() {
  return (
    <svg viewBox="0 0 64 64" className="ff-mini" aria-hidden="true">
      <path d="M32 10c2 0 3 4 2 7 8 2 14 10 14 18 0 12-8 20-16 20S16 47 16 35c0-8 6-16 14-18 0-3 1-7 2-7z" fill="#e36b2c" />
      <path d="M30 8h5l-1 8h-3z" fill="#2f6b4f" />
    </svg>
  );
}

export function DoodleMoon() {
  return (
    <svg viewBox="0 0 64 64" className="ff-mini" aria-hidden="true">
      <circle cx="32" cy="32" r="18" fill="none" stroke="#d7e6ff" strokeWidth="3" />
      <circle cx="40" cy="26" r="14" fill="#10203f" />
      <path d="M18 46c6 4 14 4 22-2" stroke="#d7e6ff" strokeWidth="2" fill="none" />
    </svg>
  );
}
