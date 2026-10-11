import type { CSSProperties } from "react";

import { Bat, Ghost, Leaf, Pumpkin } from "../fall-trivia/decorations";

type LeafStyle = CSSProperties & {
  "--md-left": string;
  "--md-delay": string;
  "--md-duration": string;
  "--md-rest": string;
  "--md-rot": string;
  "--md-size": string;
  "--md-color": string;
};

const LEAVES: LeafStyle[] = [
  { "--md-left": "4%", "--md-delay": "0s", "--md-duration": "16s", "--md-rest": "18%", "--md-rot": "-18deg", "--md-size": "28px", "--md-color": "#e36b2c" },
  { "--md-left": "22%", "--md-delay": "-5s", "--md-duration": "19s", "--md-rest": "64%", "--md-rot": "12deg", "--md-size": "22px", "--md-color": "#e2b33c" },
  { "--md-left": "48%", "--md-delay": "-9s", "--md-duration": "17s", "--md-rest": "28%", "--md-rot": "8deg", "--md-size": "26px", "--md-color": "#c4552a" },
  { "--md-left": "70%", "--md-delay": "-3s", "--md-duration": "21s", "--md-rest": "72%", "--md-rot": "-14deg", "--md-size": "20px", "--md-color": "#2f6b4f" },
  { "--md-left": "88%", "--md-delay": "-7s", "--md-duration": "15s", "--md-rest": "40%", "--md-rot": "20deg", "--md-size": "24px", "--md-color": "#f3e2c4" },
];

export function Decorations() {
  return (
    <div className="md-sky" aria-hidden="true">
      {LEAVES.map((style) => (
        <div key={style["--md-left"]} className="md-leaf" style={style}>
          <Leaf />
        </div>
      ))}
      <div className="md-bat md-bat-a">
        <div className="md-flap">
          <Bat />
        </div>
      </div>
      <div className="md-bat md-bat-b">
        <div className="md-flap">
          <Bat />
        </div>
      </div>
      <div className="md-ghost">
        <div className="md-float">
          <Ghost />
          <Suitcase />
        </div>
      </div>
      <div className="md-pumpkin md-pumpkin-left">
        <div className="md-sway">
          <Pumpkin />
        </div>
      </div>
      <div className="md-pumpkin md-pumpkin-right">
        <div className="md-sway md-sway-late">
          <Pumpkin carved />
        </div>
      </div>
    </div>
  );
}

export function PumpkinMark() {
  return (
    <span className="md-mark" aria-hidden="true">
      <Pumpkin carved />
    </span>
  );
}

function Suitcase() {
  return (
    <svg className="md-suitcase" viewBox="0 0 36 32" width="34" height="30" aria-hidden="true">
      <path d="M12 8V5a4 4 0 0 1 8 0v3" fill="none" stroke="#2a1428" strokeWidth="2" />
      <rect x="4" y="8" width="28" height="20" rx="3" fill="#c44e12" />
      <path d="M4 16h28" stroke="#e2b33c" strokeWidth="2" />
      <circle cx="28" cy="19" r="1.6" fill="#fff6e8" />
    </svg>
  );
}
