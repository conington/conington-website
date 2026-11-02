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
      <svg viewBox="0 0 80 80" width="72" height="72">
        <rect x="6" y="6" width="68" height="68" fill="#141018" stroke="#f3ece4" strokeWidth="3" />
        <path stroke="#f3ece4" strokeWidth="2" d="M40 6v68M6 40h68" />
        <g fill="none" stroke="#d9d3c8" strokeWidth="1.15" strokeLinecap="round">
          <path d="M8 8 38 12" />
          <path d="M8 8 36 38" />
          <path d="M8 8 12 38" />
          <path d="M20 8c3 8-2 14-10 16" />
          <path d="M30 9c6 12-4 20-18 24" />
        </g>
        <circle cx="58" cy="22" r="7" fill="#f3ece4" />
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
