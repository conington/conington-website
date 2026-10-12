import type { ReactNode } from "react";

/**
 * The soundstage around the desk: lighting grid, painted cyclorama,
 * side flats, and a board floor. Nothing here is a floating sticker.
 */
export function Decorations() {
  return (
    <div className="ft-set" aria-hidden="true">
      <div className="ft-grid" />
      <div className="ft-cyc" />
      <div className="ft-flat ft-flat-left" />
      <div className="ft-flat ft-flat-right" />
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
