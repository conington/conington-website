/**
 * Night above the invitation: a corner cobweb, and one bat crossing the moon.
 * The band is its own row so the art never lands on the type or the links.
 */
export function Decorations() {
  return (
    <div className="ff-sky" aria-hidden="true">
      <svg className="ff-web" viewBox="0 0 100 100">
        <g fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
          <path d="M2 2 98 8" />
          <path d="M2 2 92 42" />
          <path d="M2 2 70 92" />
          <path d="M2 2 28 98" />
          <path d="M2 2 2 98" />
          <path d="M22 2c4 12-6 18-18 22" />
          <path d="M40 3c8 19-12 31-34 41" />
          <path d="M58 6c14 26-16 46-48 60" />
          <path d="M76 12c18 32-22 58-60 76" />
        </g>
      </svg>
      <svg className="ff-moon" viewBox="0 0 80 80">
        <path fill="#e6e1d6" d="M40 6c16 1 28 14 29 30 1 18-12 34-30 35-16 1-31-11-33-27C4 26 18 7 40 6z" />
      </svg>
      <svg className="ff-bat" viewBox="0 0 100 50">
        <path
          fill="currentColor"
          d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
        />
      </svg>
    </div>
  );
}
