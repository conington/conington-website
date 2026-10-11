import type { CSSProperties } from "react";

const BALLS = [
  { letter: "B", className: "bb-orb bb-orb-a", tone: "red" },
  { letter: "I", className: "bb-orb bb-orb-b", tone: "lime" },
  { letter: "N", className: "bb-orb bb-orb-c", tone: "bone" },
  { letter: "G", className: "bb-orb bb-orb-d", tone: "red" },
  { letter: "O", className: "bb-orb bb-orb-e", tone: "lime" },
] as const;

export function Decorations() {
  return (
    <div className="bb-sky" aria-hidden="true">
      <div className="bb-awning" />
      <div className="bb-marquee">
        {Array.from({ length: 16 }, (_, index) => (
          <span key={index} className="bb-bulb" style={{ "--bb-delay": `${index * 0.14}s` } as CSSProperties} />
        ))}
      </div>
      {BALLS.map((ball) => (
        <div key={ball.letter + ball.className} className={`${ball.className} bb-tone-${ball.tone}`}>
          <span className="bb-orb-spin" />
          <span className="bb-orb-letter">{ball.letter}</span>
        </div>
      ))}
      <div className="bb-lantern bb-lantern-a">
        <Lantern />
      </div>
      <div className="bb-lantern bb-lantern-b">
        <Lantern />
      </div>
      <div className="bb-hat">
        <WitchHat />
      </div>
    </div>
  );
}

export function PumpkinMark() {
  return (
    <svg className="bb-pumpkin" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 8c1.2 0 2.2 2.4 2.6 5.2 2.2-.8 4.4-2.6 5.2-1.2.6 1.2-1.4 3.2-3.6 4.2 4.8 1.6 8.2 5.2 8.2 9.2 0 8-6.4 16-14.4 16S16 33.4 16 25.4c0-4 3.2-7.6 8-9.2-1.6-1-3-2.8-2.4-3.8.8-1.2 3 .2 5 1.2C27.2 10.2 29.6 8 32 8z" fill="#ff7a1a" />
      <path d="M32 14c.4 4 .4 8 0 14" stroke="#c2410c" strokeWidth="2" fill="none" />
      <path d="M24 28h6l-3 5zM34 28h6l-3 5z" fill="#1a100e" />
      <path d="M26 38c2 3 4 4 6 4s4-1 6-4c-2 2-4 2.4-6 2.4S28 40 26 38z" fill="#1a100e" />
      <path d="M30 6h4l-1 8h-2z" fill="#6ea318" />
    </svg>
  );
}

function Lantern() {
  return (
    <svg viewBox="0 0 72 80" className="bb-lantern-svg">
      <path d="M36 6h4l-1 10h-2z" fill="#6ea318" />
      <path d="M36 16c10 1 22 12 22 28 0 16-10 28-22 30C24 72 14 60 14 44 14 28 26 17 36 16z" fill="#ff7a1a" />
      <path d="M36 18c2 10 2 22 0 40" stroke="#c2410c" strokeWidth="2" fill="none" />
      <path className="bb-lantern-glow" d="M28 36h8l-4 7zM40 36h8l-4 7zM30 52c3 5 5 6 8 6s5-1 8-6c-3 3-5 4-8 4s-5-1-8-4z" fill="#f6d56b" />
    </svg>
  );
}

function WitchHat() {
  return (
    <svg viewBox="0 0 120 90" className="bb-hat-svg">
      <ellipse cx="60" cy="70" rx="46" ry="12" fill="#1a100e" />
      <path d="M60 8 86 66H34z" fill="#241816" />
      <path d="M42 58h36l-4 8H46z" fill="#b6f24a" />
      <path d="M58 10c6 8 8 16 6 28" stroke="#3a2a24" strokeWidth="2" fill="none" />
    </svg>
  );
}
