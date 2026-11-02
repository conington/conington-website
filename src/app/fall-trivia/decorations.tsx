import type { ReactNode } from "react";

/**
 * The soundstage around the desk: lighting grid, painted cyclorama,
 * side flats, and a board floor. Nothing here is a floating sticker.
 */
function Bat() {
  return (
    <svg viewBox="0 0 100 50" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
      />
    </svg>
  );
}

export function Decorations() {
  return (
    <div className="ft-set" aria-hidden="true">
      <div className="ft-grid" />
      <div className="ft-cyc" />
      <div className="ft-flat ft-flat-left" />
      <div className="ft-flat ft-flat-right" />
      <span className="ft-bat ft-bat-left">
        <Bat />
      </span>
      <span className="ft-bat ft-bat-right">
        <Bat />
      </span>
      <div className="ft-floor" />
    </div>
  );
}

export function ShowMast({ eyebrow, plate }: { eyebrow: string; plate: ReactNode }) {
  return (
    <header className="ft-mast">
      <div className="ft-haunt" aria-hidden="true">
        <svg className="ft-lantern" viewBox="0 0 120 132">
          <path fill="#2c4034" d="M62 28c1-14 16-22 22-12-8 2-14 10-14 18" />
          <path
            fill="#e4572e"
            d="M60 30c-18 2-32 16-34 32-14 0-24 12-20 28 4 18 22 32 40 28 4 8 14 12 24 10 10 1 18-4 22-12 18 4 36-8 40-26 4-16-8-28-22-28-4-16-18-32-34-32-6 0-10 0-16 0z"
          />
          <path
            fill="none"
            stroke="#9a3018"
            strokeWidth="3"
            strokeLinecap="round"
            d="M40 52c-2 14 0 30 6 48M62 36c-2 22 0 44 3 66M86 52c2 14 0 30-6 48"
          />
          <path fill="#0c0a0c" d="M44 62 56 74 40 80zM80 62 68 74 84 80zM46 96c8 10 22 12 32 2-10 8-22 8-32-2z" />
        </svg>
        <Bat />
      </div>
      <p className="ft-onair">
        <span className="ft-bulb" aria-hidden="true" />
        On air
      </p>
      <div className="ft-mast-copy">
        <p className="ft-show">Fall Trivia</p>
        <p className="ft-eyebrow">{eyebrow}</p>
      </div>
      <div className="ft-plate-slot">{plate}</div>
    </header>
  );
}
