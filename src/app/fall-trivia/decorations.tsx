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
        <p className="ft-show">Fall Trivia</p>
        <p className="ft-eyebrow">{eyebrow}</p>
      </div>
      <div className="ft-plate-slot">{plate}</div>
    </header>
  );
}
