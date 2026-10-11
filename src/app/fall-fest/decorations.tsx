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
    <div className="ff-landscape" aria-hidden="true">
      <div className="ff-leaf-layer">
        <span className="ff-star ff-star-a" />
        <span className="ff-star ff-star-b" />
        {LEAVES.map((leaf) => (
          <span key={leaf.id} className="ff-leaf" style={leaf.style}>
            <Leaf />
          </span>
        ))}
      </div>
      <svg className="ff-hills" viewBox="0 0 1200 320" preserveAspectRatio="none">
        <path d="M0 28 C170 0 300 78 490 34 C690 0 830 52 1040 16 C1120 4 1160 22 1200 8 V320 H0 Z" fill="#6a4568" />
        <path d="M0 96 C190 58 340 140 560 92 C780 48 920 86 1200 62 V320 H0 Z" fill="#3d4a34" />
        <path d="M0 168 C180 132 360 198 560 156 C790 112 980 168 1200 132 V320 H0 Z" fill="#24301f" />
        <circle cx="168" cy="188" r="16" fill="#e07a2f" />
        <rect x="164" y="174" width="6" height="12" rx="2" fill="#6ea318" />
        <circle cx="220" cy="204" r="12" fill="#ff8a3d" />
        <rect x="217" y="192" width="5" height="10" rx="2" fill="#6ea318" />
        <circle cx="840" cy="176" r="18" fill="#e36a22" />
        <rect x="835" y="160" width="7" height="14" rx="2" fill="#6ea318" />
        <circle cx="900" cy="196" r="11" fill="#f3a04a" />
        <rect x="897" y="184" width="5" height="10" rx="2" fill="#6ea318" />
        <circle cx="1040" cy="46" r="26" fill="#ffe7c2" />
        <circle cx="1052" cy="40" r="22" fill="#6a4568" />
      </svg>
      <div className="ff-ghost">
        <Ghost />
      </div>
    </div>
  );
}

export function BoothDrawing({ tone }: { tone: "bingo" | "trivia" | "doodles" | "escape" }) {
  if (tone === "bingo") {
    return (
      <svg viewBox="0 0 88 88" className="ff-drawing ff-drawing-bingo" aria-hidden="true">
        <circle cx="44" cy="46" r="30" fill="#eadcc4" />
        <circle cx="44" cy="46" r="18" fill="#d0122d" />
        <circle cx="44" cy="46" r="7" fill="#d6ee7a" />
      </svg>
    );
  }
  if (tone === "trivia") {
    return (
      <svg viewBox="0 0 72 72" className="ff-drawing ff-drawing-trivia" aria-hidden="true">
        <circle cx="36" cy="40" r="22" fill="#e07a2f" />
        <rect x="32" y="16" width="8" height="16" rx="3" fill="#6ea318" />
      </svg>
    );
  }
  if (tone === "doodles") {
    return (
      <svg viewBox="0 0 80 90" className="ff-drawing ff-drawing-doodles" aria-hidden="true">
        <path d="M40 8c16 0 26 14 26 30v28l-8-6-6 8-6-8-6 8-6-8-6 8-8-6V38C20 22 28 8 40 8z" fill="#2a2140" />
        <circle cx="32" cy="36" r="3" fill="#fff8ef" />
        <circle cx="50" cy="36" r="3" fill="#fff8ef" />
        <path d="M34 48c3 4 9 4 12 0" stroke="#fff8ef" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 70 88" className="ff-drawing ff-drawing-escape" aria-hidden="true">
      <path d="M8 86V34C8 16 22 6 35 6s27 10 27 28v52H8z" fill="#14342f" />
      <path d="M28 28c6 0 10 5 10 12v10l-3-2-2 3-2-3-3 3-2-3-2 3-3-2V40c0-7 3-12 7-12z" fill="#fff8ef" />
    </svg>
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

