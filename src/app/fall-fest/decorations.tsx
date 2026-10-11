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

export function BingoMark() {
  return (
    <svg viewBox="0 0 64 64" className="ff-glyph" aria-hidden="true">
      <circle cx="32" cy="32" r="22" fill="#f6f0e4" stroke="#d0122d" strokeWidth="4" />
      <circle cx="32" cy="32" r="15" fill="none" stroke="#b6e04a" strokeWidth="3" />
      <text x="32" y="40" textAnchor="middle" fontSize="22" fontWeight="700" fill="#d0122d" fontFamily="Georgia, serif">
        B
      </text>
    </svg>
  );
}

export function TriviaMark() {
  return (
    <svg viewBox="0 0 64 64" className="ff-glyph" aria-hidden="true">
      <path
        d="M32 14c1.6 0 2.4 3.2 1.6 6 7.2 1.6 12.4 8.2 12.4 15.2 0 10-6.6 16.8-14 16.8s-14-6.8-14-16.8c0-7 5.2-13.6 12.4-15.2-.8-2.8 0-6 1.6-6z"
        fill="#e36b2c"
      />
      <path d="M30.2 11h4.2l-.8 8h-2.6z" fill="#2f6b4f" />
      <path d="M24 30c2-4 6-6 8-6s6 2 8 6" fill="none" stroke="#fff6ee" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function DoodleMark() {
  return (
    <svg viewBox="0 0 64 64" className="ff-glyph" aria-hidden="true">
      <path
        d="M32 12c8 0 14 6 14 14v12l-4-3-3 4-3-4-4 4-3-4-3 4-4-3V26c0-8 5-14 10-14z"
        fill="none"
        stroke="#d7e6ff"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="27" cy="26" r="1.7" fill="#d7e6ff" />
      <circle cx="37" cy="26" r="1.7" fill="#d7e6ff" />
      <path d="M42 40l12 12" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
      <path d="M52 50l4 6-6-2z" fill="#f2c14e" />
    </svg>
  );
}

export function EscapeMark() {
  return (
    <svg viewBox="0 0 64 64" className="ff-glyph" aria-hidden="true">
      <path
        d="M33 8c5 0 8 4 8 9v6l-2.4-1.6-2 2.4-2-2.4-2.6 2.4-2-2.4-2 2.4L26 21v-4c0-5 3-9 7-9z"
        fill="#fff6ee"
      />
      <rect x="14" y="30" width="36" height="20" rx="3" fill="#d9fff0" />
      <rect x="18" y="35" width="22" height="3.2" rx="1" fill="#14342f" />
      <rect x="18" y="41" width="22" height="3.2" rx="1" fill="#14342f" />
      <circle cx="44" cy="36.6" r="1.6" fill="#1f8f62" />
      <circle cx="44" cy="42.6" r="1.6" fill="#7dffa1" />
    </svg>
  );
}
