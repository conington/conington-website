/**
 * One scene above the invitation copy: cobweb, moon, bats, and a carved pumpkin.
 * The band is in normal flow, so the type starts underneath it.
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
        <path fill="#f3ece4" d="M40 4c18 1 32 16 32 34S58 74 40 76C20 74 4 58 4 38 4 18 22 4 40 4z" />
      </svg>
      <svg className="ff-bat ff-bat-a" viewBox="0 0 100 50">
        <path
          fill="#f3ece4"
          d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
        />
      </svg>
      <svg className="ff-bat ff-bat-b" viewBox="0 0 100 50">
        <path
          fill="#f3ece4"
          d="M4 28 20 8 28 18 42 12 46 18 49 10 51 16 53 10 56 18 60 12 74 18 82 8 98 28 86 26 92 34 76 28 70 36 60 30 54 40 48 30 38 36 32 28 16 34 22 26Z"
        />
      </svg>
      <svg className="ff-lantern" viewBox="0 0 120 132">
        <path fill="#2c4034" d="M62 28c1-14 16-22 22-12-8 2-14 10-14 18" />
        <path
          fill="#e4572e"
          d="M60 30c-18 2-32 16-34 32-14 0-24 12-20 28 4 18 22 32 40 28 4 8 14 12 24 10 10 1 18-4 22-12 18 4 36-8 40-26 4-16-8-28-22-28-4-16-18-32-34-32-6 0-10 0-16 0z"
        />
        <path
          fill="none"
          stroke="#9a3018"
          strokeWidth="3"
          strokeLinecap="round"
          d="M40 52c-2 14 0 30 6 48M62 36c-2 22 0 44 3 66M86 52c2 14 0 30-6 48"
        />
        <path fill="#0c0a0c" d="M44 62 56 74 40 80zM80 62 68 74 84 80zM46 96c8 10 22 12 32 2-10 8-22 8-32-2z" />
      </svg>
    </div>
  );
}
