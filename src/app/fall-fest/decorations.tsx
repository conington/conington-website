/**
 * Night above the invitation, plus the pumpkin that sits beside the heading.
 * The pumpkin is in normal flow so its right side is never clipped.
 */
export function Decorations() {
  return (
    <div className="ff-sky" aria-hidden="true">
      <svg className="ff-web" viewBox="0 0 100 100">
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M2 2 98 10" />
          <path d="M2 2 88 48" />
          <path d="M2 2 62 96" />
          <path d="M2 2 22 98" />
          <path d="M2 2 2 98" />
          <path d="M24 2c6 14-4 22-20 26" />
          <path d="M44 4c12 22-10 38-40 48" />
          <path d="M64 8c16 28-18 52-58 68" />
        </g>
      </svg>
      <svg className="ff-moon" viewBox="0 0 80 80">
        <path fill="#f3ece4" d="M40 6c16 1 30 14 30 32S56 72 40 74C22 72 8 58 8 38 8 18 22 6 40 6z" />
      </svg>
      <svg className="ff-bat" viewBox="0 0 100 50">
        <path
          fill="#070608"
          d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
        />
      </svg>
    </div>
  );
}

export function InvitationPumpkin() {
  return (
    <svg className="ff-lantern" viewBox="0 0 148 168" aria-hidden="true">
      <path fill="#2c4034" d="M78 34c2-18 20-26 26-14-9 3-16 12-16 22" />
      <ellipse cx="48" cy="102" rx="30" ry="42" fill="#e4572e" />
      <ellipse cx="74" cy="96" rx="34" ry="48" fill="#e4572e" />
      <ellipse cx="102" cy="102" rx="30" ry="42" fill="#e4572e" />
      <path
        fill="none"
        stroke="#9a3018"
        strokeWidth="3.2"
        strokeLinecap="round"
        d="M50 72c-2 18 0 36 6 56M74 56c-1 22 1 46 3 70M100 72c2 18 0 36-6 56"
      />
      <path fill="#0c0a0c" d="M56 98 70 112 50 118zM98 98 84 112 104 118zM60 132c10 12 24 12 34 0-10 8-24 8-34 0z" />
    </svg>
  );
}
