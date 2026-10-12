export function Decorations() {
  return (
    <div className="md-lamp" aria-hidden="true">
      <svg viewBox="0 0 200 140" width="168" height="118">
        <path d="M36 0v34h78" fill="none" stroke="#8a7044" strokeWidth="7" strokeLinecap="square" />
        <circle cx="36" cy="8" r="5" fill="#6e5834" />
        <path d="M86 30h78l-12 58H98z" fill="#c6a15a" stroke="#2a2118" strokeWidth="3" strokeLinejoin="miter" />
        <path d="M104 34h42l-4 16H108z" fill="#e6c56a" opacity="0.85" />
        <path d="M102 88h62" fill="none" stroke="#f0c56a" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="132" cy="102" rx="34" ry="7" fill="#f0c56a" opacity="0.55" />
      </svg>
    </div>
  );
}

export function DoodleMark() {
  return (
    <span className="md-mark" aria-hidden="true">
      <svg viewBox="0 0 64 28" width="52" height="23">
        <path d="M6 22 18 6l4 4L14 24z" fill="#e7d59a" stroke="#1c1612" strokeWidth="2" strokeLinejoin="round" />
        <path d="M18 6 22 4l4 6-4 2z" fill="#f4efe4" stroke="#1c1612" strokeWidth="2" strokeLinejoin="round" />
        <path d="M22 4 26 2l2 3-4 1z" fill="#2a241c" stroke="#1c1612" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M8 20h28" fill="none" stroke="#1c1612" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M34 16c8 1 14 2 22 0" fill="none" stroke="#5c5348" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function GoldRibbon() {
  return (
    <span className="md-ribbon" aria-hidden="true">
      <svg viewBox="0 0 64 86" width="46" height="62">
        <path d="M22 32 14 82l18-16 18 16-8-50" fill="#7a5a1c" />
        <path d="M24 32 19 76l13-12 13 12-5-44" fill="#e4c56a" />
        <circle cx="32" cy="24" r="14" fill="#e4c56a" stroke="#2a2118" strokeWidth="2.4" />
        <circle cx="32" cy="24" r="5.5" fill="#f6e7b0" stroke="#2a2118" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

export function BinderClip({ brass = false }: { brass?: boolean }) {
  const metal = brass ? "#c6a15a" : "#b7bcc1";
  return (
    <span className={`md-clip${brass ? " is-brass" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 56 32" width="52" height="30">
        <path d="M12 14V6h8v8M36 14V6h8v8" fill="none" stroke="#1c1612" strokeWidth="2.2" />
        <rect x="8" y="12" width="40" height="16" rx="1.5" fill={metal} stroke="#1c1612" strokeWidth="2" />
        <rect x="24" y="14" width="8" height="12" fill="#eceae6" stroke="#1c1612" strokeWidth="1.2" />
      </svg>
    </span>
  );
}
