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
      <p className="ft-onair">
        <span className="ft-bulb" aria-hidden="true" />
        On air
      </p>
      <div className="ft-mast-copy">
        <div className="ft-showline">
          <svg className="ft-candle" viewBox="0 0 72 112" aria-hidden="true">
            <path fill="#e4572e" d="M36 6c10 12 14 22 6 34-3 4-10 6-8-2 1-10 1-20 2-32z" />
            <path fill="#f3ece4" d="M33 36c3 8 8 10 7 18 0 8-5 14-8 14s-8-6-8-14c0-8 5-10 9-18z" />
            <path fill="#f3ece4" d="M22 62h28v36c0 6-6 8-14 8s-14-2-14-8z" />
            <path fill="#e4572e" d="M26 64c3 12 1 22-3 32 8-2 12 2 18-2-3-10 0-20 3-30z" />
            <path fill="#9a3018" d="M16 98h40v8H16z" />
          </svg>
          <div>
            <p className="ft-show">Fall Trivia</p>
            <p className="ft-eyebrow">{eyebrow}</p>
          </div>
        </div>
      </div>
      <div className="ft-plate-slot">{plate}</div>
    </header>
  );
}
