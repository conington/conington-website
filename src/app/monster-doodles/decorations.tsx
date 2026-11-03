/**
 * The attic around the sketchbook. The moon and the ink bat stay in the
 * wood margin on wide screens. The sheet covers them if they would touch it.
 */
export function Decorations() {
  return (
    <div className="md-attic" aria-hidden="true">
      <svg className="md-moon" viewBox="0 0 80 80">
        <path
          fill="#e4e6e1"
          d="M40 5c17 1 30 15 30 32 0 18-14 33-32 34C20 72 6 58 6 40 6 20 22 5 40 5z"
        />
      </svg>
      <svg className="md-inkbat" viewBox="0 0 100 50">
        <path
          fill="#d7d2c8"
          d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
        />
      </svg>
    </div>
  );
}

export function DoodleMark() {
  return (
    <span className="md-mark" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="88" height="88">
        <rect x="3" y="3" width="90" height="90" fill="#100e12" stroke="#f3ece4" strokeWidth="6" />
        <path stroke="#f3ece4" strokeWidth="5" d="M48 3v90M3 48h90" />
        <g fill="none" stroke="#f3ece4" strokeWidth="2.2" strokeLinecap="round">
          <path d="M8 8 44 14" />
          <path d="M8 8 42 44" />
          <path d="M8 8 14 44" />
          <path d="M22 8c5 12-2 18-14 20" />
          <path d="M34 10c8 16-6 26-24 30" />
        </g>
        <circle cx="70" cy="24" r="10" fill="#f3ece4" />
      </svg>
    </span>
  );
}

export function GoldRibbon() {
  return (
    <span className="md-ribbon" aria-hidden="true">
      <svg viewBox="0 0 64 86" width="46" height="62">
        <path d="M22 32 14 82l18-16 18 16-8-50" fill="#4a1018" />
        <path d="M24 32 19 76l13-12 13 12-5-44" fill="#7c1c28" />
        <circle cx="32" cy="24" r="14" fill="#f3ece4" stroke="#1a1214" strokeWidth="2.4" />
        <circle cx="32" cy="24" r="5.5" fill="#7c1c28" stroke="#1a1214" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

export function BinderClip({ brass = false }: { brass?: boolean }) {
  const metal = brass ? "#d7cfc4" : "#b7bcc1";
  return (
    <span className={`md-clip${brass ? " is-brass" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 56 32" width="52" height="30">
        <path d="M12 14V6h8v8M36 14V6h8v8" fill="none" stroke="#1a1214" strokeWidth="2.2" />
        <rect x="8" y="12" width="40" height="16" rx="1.5" fill={metal} stroke="#1a1214" strokeWidth="2" />
        <rect x="24" y="14" width="8" height="12" fill="#f3ece4" stroke="#1a1214" strokeWidth="1.2" />
      </svg>
    </span>
  );
}
