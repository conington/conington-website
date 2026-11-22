export function DoodleMark() {
  return (
    <span className="wd-mark" aria-hidden="true">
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
