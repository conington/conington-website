import type { CSSProperties } from "react";

type StarStyle = CSSProperties & {
  "--md-left": string;
  "--md-top": string;
  "--md-delay": string;
  "--md-duration": string;
  "--md-size": string;
};

const STARS: { style: StarStyle; dot?: boolean; warm?: boolean }[] = [
  { style: { "--md-left": "4%", "--md-top": "7%", "--md-delay": "0s", "--md-duration": "3.1s", "--md-size": "11px" } },
  { style: { "--md-left": "11%", "--md-top": "16%", "--md-delay": "0.6s", "--md-duration": "3.8s", "--md-size": "6px" }, dot: true },
  { style: { "--md-left": "16%", "--md-top": "4%", "--md-delay": "1.2s", "--md-duration": "2.7s", "--md-size": "9px" }, warm: true },
  { style: { "--md-left": "24%", "--md-top": "12%", "--md-delay": "0.3s", "--md-duration": "4.1s", "--md-size": "5px" }, dot: true },
  { style: { "--md-left": "31%", "--md-top": "6%", "--md-delay": "1.5s", "--md-duration": "3.3s", "--md-size": "8px" } },
  { style: { "--md-left": "40%", "--md-top": "14%", "--md-delay": "0.8s", "--md-duration": "3.6s", "--md-size": "6px" }, dot: true },
  { style: { "--md-left": "47%", "--md-top": "3%", "--md-delay": "1.1s", "--md-duration": "2.9s", "--md-size": "10px" } },
  { style: { "--md-left": "55%", "--md-top": "11%", "--md-delay": "0.4s", "--md-duration": "4.4s", "--md-size": "5px" }, warm: true },
  { style: { "--md-left": "63%", "--md-top": "20%", "--md-delay": "1.7s", "--md-duration": "3.2s", "--md-size": "7px" } },
  { style: { "--md-left": "71%", "--md-top": "5%", "--md-delay": "0.2s", "--md-duration": "2.6s", "--md-size": "8px" }, dot: true },
  { style: { "--md-left": "84%", "--md-top": "28%", "--md-delay": "1.4s", "--md-duration": "3.9s", "--md-size": "6px" } },
  { style: { "--md-left": "91%", "--md-top": "18%", "--md-delay": "0.9s", "--md-duration": "3.4s", "--md-size": "9px" } },
  { style: { "--md-left": "8%", "--md-top": "34%", "--md-delay": "1.6s", "--md-duration": "4s", "--md-size": "5px" }, dot: true },
  { style: { "--md-left": "93%", "--md-top": "46%", "--md-delay": "0.5s", "--md-duration": "3s", "--md-size": "7px" }, warm: true },
];

export function Decorations() {
  return (
    <div className="md-sky" aria-hidden="true">
      <div className="md-moon">
        <div className="md-moon-glow" />
        <Moon />
      </div>
      {STARS.map((star) => (
        <span
          key={`${star.style["--md-left"]}-${star.style["--md-top"]}`}
          className={`md-star${star.dot ? " is-dot" : ""}${star.warm ? " is-warm" : ""}`}
          style={star.style}
        />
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
      <div className="md-bat md-bat-c">
        <div className="md-flap">
          <Bat />
        </div>
      </div>
      <div className="md-ghost md-ghost-a">
        <div className="md-float">
          <HolidayGhost />
        </div>
      </div>
      <div className="md-ghost md-ghost-b">
        <div className="md-float md-float-late">
          <SketchGhost />
        </div>
      </div>
      <div className="md-ghost md-ghost-c">
        <div className="md-float md-float-slow">
          <SketchGhost small />
        </div>
      </div>
      <div className="md-pencil">
        <div className="md-pencil-tilt">
          <Pencil />
        </div>
      </div>
    </div>
  );
}

export function DoodleMark() {
  return (
    <span className="md-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="32" height="32">
        <path
          d="M14 30c1-16 10-22 18-21 11-2 20 8 19 22 1 8-1 16-3 22-4-5-7 4-11 1-4 5-8-3-12 2-4-4-6 5-10 1-2-6-3-14-1-27z"
          fill="#f7f4ff"
          stroke="#241a4a"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="32" r="2.2" fill="#241a4a" />
        <circle cx="40" cy="31" r="2.2" fill="#241a4a" />
        <path d="M28 40c3 3 7 3 10 0" fill="none" stroke="#241a4a" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function Moon() {
  return (
    <svg className="md-moon-face" viewBox="0 0 200 200" width="100%" height="100%">
      <circle cx="100" cy="100" r="78" fill="#ffe9a3" stroke="#e6b43a" strokeWidth="5" />
      <circle
        cx="100"
        cy="100"
        r="70"
        fill="none"
        stroke="#fff6cf"
        strokeWidth="2"
        strokeDasharray="7 13"
        opacity="0.8"
      />
      <ellipse cx="74" cy="78" rx="16" ry="11" fill="none" stroke="#e0a82e" strokeWidth="2.4" />
      <ellipse cx="128" cy="98" rx="11" ry="8" fill="none" stroke="#e0a82e" strokeWidth="2.2" />
      <ellipse cx="96" cy="132" rx="18" ry="10" fill="none" stroke="#e0a82e" strokeWidth="2.2" />
      <circle cx="150" cy="66" r="4.5" fill="#f6d36a" stroke="#e0a82e" strokeWidth="1.5" />
      <path d="M58 112c10 8 18 8 28 1" fill="none" stroke="#d79a22" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M112 58c6 2 8 8 4 12" fill="none" stroke="#f8e7a2" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

function Bat() {
  return (
    <svg viewBox="0 0 140 56" width="118" height="48">
      <path
        d="M70 30 L56 16 L40 24 L22 8 L30 26 L12 18 L22 32 L8 30 L24 40 L42 34 L56 44 L70 36 L84 44 L98 34 L116 40 L132 30 L118 32 L128 18 L110 26 L118 8 L100 24 L84 16 Z"
        fill="#140e32"
        stroke="#f4f1ff"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="62" cy="30" r="2.1" fill="#ffe56a" />
      <circle cx="78" cy="30" r="2.1" fill="#ffe56a" />
    </svg>
  );
}

function SketchGhost({ small = false }: { small?: boolean }) {
  const width = small ? 68 : 92;
  return (
    <svg viewBox="0 0 90 120" width={width} height={small ? 90 : 122}>
      <path
        d="M18 50c2-26 16-38 28-36 18-4 32 12 30 38 2 16-2 30-5 44-6-10-11 8-18 2-6 9-12-6-19 3-7-8-9 10-16 2-3-12-4-30 0-53z"
        fill="#f7f4ff"
        stroke="#241a4a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="52" r="3.1" fill="#241a4a" />
      <circle cx="56" cy="50" r="3.1" fill="#241a4a" />
      <path d="M38 66c5 5 12 4 16-1" fill="none" stroke="#241a4a" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 78c8-6 14 2 22-2" fill="none" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

function HolidayGhost() {
  return (
    <svg viewBox="0 0 130 140" width="118" height="128">
      <path
        d="M22 58c2-30 18-44 34-42 20-6 38 14 36 44 2 18-2 34-6 50-7-12-13 8-21 2-8 11-14-6-22 4-8-9-11 12-18 2-4-14-6-36-3-60z"
        fill="#f7f4ff"
        stroke="#241a4a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="60" r="3.3" fill="#241a4a" />
      <circle cx="64" cy="58" r="3.3" fill="#241a4a" />
      <path d="M44 76c6 5 14 4 18-1" fill="none" stroke="#241a4a" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M24 84c16 8 36 6 52-6" fill="none" stroke="#ff7a2f" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 84c16 8 36 6 52-6" fill="none" stroke="#241a4a" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M86 96h30v24H86z" fill="#f7f4ff" stroke="#241a4a" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M96 96v-7c0-4 8-4 8 0v7" fill="none" stroke="#241a4a" strokeWidth="2.2" />
      <path d="M86 108h30" stroke="#ff7a2f" strokeWidth="2.6" />
      <circle cx="108" cy="114" r="1.6" fill="#241a4a" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg viewBox="0 0 48 168" width="34" height="118">
      <path d="M14 40h20l2 92-10 22-12-22z" fill="#ffe56a" stroke="#241a4a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M14 40 16 18h16l2 22" fill="#f7f4ff" stroke="#241a4a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16 18 24 4l8 14" fill="#2a2158" stroke="#241a4a" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M13 112h22v12H13z" fill="#c4b5fd" stroke="#241a4a" strokeWidth="2.2" />
      <path d="M20 58c7 3 9 10 4 14" fill="none" stroke="#e0a82e" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
