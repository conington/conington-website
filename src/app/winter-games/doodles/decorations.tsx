export function DoodleMark() {
  return (
    <span className="wd-mark" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="88" height="88">
        <rect x="3" y="3" width="90" height="90" fill="#100e12" stroke="#f3ece4" strokeWidth="6" />
        <path stroke="#f3ece4" strokeWidth="5" d="M48 3v90M3 48h90" />
        <g fill="none" stroke="#f3ece4" strokeWidth="2.6" strokeLinecap="round">
          <path d="M25 10v30M12 17l26 16M12 33l26-16" />
          <path d="M21 12l4 3 4-3M21 38l4-3 4 3" />
        </g>
        <path d="M71 8 60 26h6l-9 14h28l-9-14h6z" fill="#1aaa55" />
        <circle cx="66" cy="66" r="9" fill="#e1063a" />
        <path d="M18 60c6-6 14 6 20 0M18 76c6-6 14 6 20 0" fill="none" stroke="#5bc8f5" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function PrizeRibbon() {
  return (
    <span className="wd-ribbon" aria-hidden="true">
      <svg viewBox="0 0 64 86" width="46" height="62">
        <path d="M22 32 14 82l18-16 18 16-8-50" fill="#0e6e37" />
        <path d="M24 32 19 76l13-12 13 12-5-44" fill="#1aaa55" />
        <circle cx="32" cy="24" r="14" fill="#f3ece4" stroke="#1a1214" strokeWidth="2.4" />
        <circle cx="32" cy="24" r="5.5" fill="#e1063a" stroke="#1a1214" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

export function BinderClip({ brass = false }: { brass?: boolean }) {
  const metal = brass ? "#d7cfc4" : "#b7bcc1";
  return (
    <span className={`wd-clip${brass ? " is-brass" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 56 32" width="52" height="30">
        <path d="M12 14V6h8v8M36 14V6h8v8" fill="none" stroke="#1a1214" strokeWidth="2.2" />
        <rect x="8" y="12" width="40" height="16" rx="1.5" fill={metal} stroke="#1a1214" strokeWidth="2" />
        <rect x="24" y="14" width="8" height="12" fill="#f3ece4" stroke="#1a1214" strokeWidth="1.2" />
      </svg>
    </span>
  );
}
