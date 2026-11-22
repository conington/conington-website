import type { ReactNode } from "react";

export function ShowMast({ eyebrow, plate }: { eyebrow: string; plate: ReactNode }) {
  return (
    <header className="wt-mast">
      <p className="wt-onair">
        <span className="wt-bulb" aria-hidden="true" />
        Live
      </p>
      <div className="wt-mast-copy">
        <div className="wt-showline">
          <svg className="wt-candle" viewBox="0 0 72 112" aria-hidden="true">
            <path fill="#0e6e37" d="M36 8 60 46H48l18 30H50l16 22H6l16-22H6l18-30H12z" />
            <path fill="#1aaa55" d="M36 18 52 44H20z" />
            <rect x="30" y="98" width="12" height="10" fill="#6b4a3a" />
            <circle cx="30" cy="58" r="4" fill="#e1063a" />
            <circle cx="44" cy="70" r="4" fill="#3b82f6" />
            <circle cx="28" cy="84" r="4" fill="#ff4fa3" />
            <circle cx="46" cy="88" r="4" fill="#f7f7f7" />
            <path fill="#f7f7f7" d="M36 0l3 6 6 1-5 4 2 6-6-3-6 3 2-6-5-4 6-1z" />
          </svg>
          <div>
            <p className="wt-show">Holiday Trivia</p>
            <p className="wt-eyebrow">{eyebrow}</p>
          </div>
        </div>
      </div>
      <div className="wt-plate-slot">{plate}</div>
    </header>
  );
}
