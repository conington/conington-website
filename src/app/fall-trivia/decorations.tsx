import type { CSSProperties } from "react";

type LeafStyle = CSSProperties & {
  "--ft-left": string;
  "--ft-delay": string;
  "--ft-duration": string;
  "--ft-rest": string;
  "--ft-rot": string;
  "--ft-size": string;
  "--ft-color": string;
};

const LEAVES: LeafStyle[] = [
  { "--ft-left": "6%", "--ft-delay": "0s", "--ft-duration": "16s", "--ft-rest": "16%", "--ft-rot": "-18deg", "--ft-size": "28px", "--ft-color": "#e36b2c" },
  { "--ft-left": "24%", "--ft-delay": "-4s", "--ft-duration": "19s", "--ft-rest": "62%", "--ft-rot": "14deg", "--ft-size": "22px", "--ft-color": "#e2b33c" },
  { "--ft-left": "46%", "--ft-delay": "-9s", "--ft-duration": "17s", "--ft-rest": "30%", "--ft-rot": "8deg", "--ft-size": "26px", "--ft-color": "#c4552a" },
  { "--ft-left": "68%", "--ft-delay": "-2s", "--ft-duration": "21s", "--ft-rest": "74%", "--ft-rot": "-12deg", "--ft-size": "20px", "--ft-color": "#2f6b4f" },
  { "--ft-left": "84%", "--ft-delay": "-7s", "--ft-duration": "15s", "--ft-rest": "42%", "--ft-rot": "22deg", "--ft-size": "24px", "--ft-color": "#f3e2c4" },
];

export function Decorations() {
  return (
    <div className="ft-sky" aria-hidden="true">
      {LEAVES.map((style) => (
        <div key={style["--ft-left"]} className="ft-leaf" style={style}>
          <Leaf />
        </div>
      ))}
      <div className="ft-bat ft-bat-a">
        <div className="ft-flap">
          <Bat />
        </div>
      </div>
      <div className="ft-bat ft-bat-b">
        <div className="ft-flap">
          <Bat />
        </div>
      </div>
      <div className="ft-ghost">
        <div className="ft-float">
          <Ghost />
        </div>
      </div>
      <div className="ft-pumpkin ft-pumpkin-left">
        <div className="ft-sway">
          <Pumpkin />
        </div>
      </div>
      <div className="ft-pumpkin ft-pumpkin-right">
        <div className="ft-sway ft-sway-late">
          <Pumpkin carved />
        </div>
      </div>
    </div>
  );
}

export function PumpkinMark() {
  return (
    <span className="ft-mark" aria-hidden="true">
      <Pumpkin carved />
    </span>
  );
}

export function Leaf() {
  return (
    <svg viewBox="0 0 32 40" width="100%" height="100%">
      <path
        d="M16 38C16 24 6 16 4 4c12 2 22 8 24 22-6 2-10 6-12 12z"
        fill="currentColor"
      />
      <path
        d="M15 36C15 22 14 12 12 6"
        fill="none"
        stroke="#2a1428"
        strokeWidth="1.2"
        opacity="0.35"
      />
    </svg>
  );
}

export function Ghost() {
  return (
    <svg viewBox="0 0 64 80" width="72" height="90">
      <path
        d="M10 36C10 18 22 8 32 8s22 10 22 28v30l-7-7-6 7-6-7-6 7-6-7-7 7V36z"
        fill="#fff6e8"
      />
      <circle cx="24" cy="36" r="3.2" fill="#2a1428" />
      <circle cx="40" cy="36" r="3.2" fill="#2a1428" />
      <ellipse cx="32" cy="48" rx="4" ry="3.2" fill="#e36b2c" />
      <path d="M22 46c2 2 4 2 6 0M36 46c2 2 4 2 6 0" fill="none" stroke="#2a1428" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Bat() {
  return (
    <svg viewBox="0 0 96 40" width="84" height="36">
      <path
        d="M48 22c-6-10-16-14-28-10 8 2 10 8 8 14-8 2-16 0-22-6 6 10 16 14 28 10 4 6 8 8 14 8s10-2 14-8c12 4 22 0 28-10-6 6-14 8-22 6-2-6 0-12 8-14-12-4-22 0-28 10z"
        fill="#241226"
      />
      <circle cx="42" cy="22" r="1.6" fill="#e2b33c" />
      <circle cx="54" cy="22" r="1.6" fill="#e2b33c" />
    </svg>
  );
}

export function Pumpkin({ carved = false }: { carved?: boolean }) {
  return (
    <svg viewBox="0 0 88 80" width="78" height="72">
      <path d="M44 14c2-8 10-10 12-4" fill="none" stroke="#2f6b4f" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="30" cy="46" rx="16" ry="22" fill="#f0843a" />
      <ellipse cx="44" cy="44" rx="18" ry="26" fill="#e36b2c" />
      <ellipse cx="58" cy="46" rx="16" ry="22" fill="#c44e12" />
      <path d="M44 22v44" stroke="#c44e12" strokeWidth="2" opacity="0.7" />
      {carved ? (
        <>
          <path d="M32 40h8l-4 7zM48 40h8l-4 7z" fill="#2a1428" />
          <path d="M34 56c6 6 14 6 20 0" fill="none" stroke="#2a1428" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="36" cy="44" r="2.4" fill="#2a1428" />
          <circle cx="52" cy="44" r="2.4" fill="#2a1428" />
          <path d="M40 56h8" stroke="#2a1428" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
