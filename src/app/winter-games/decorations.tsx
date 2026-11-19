"use client";

import { useEffect } from "react";

const SWAG = 16;

function hang(index: number, count: number): number {
  const t = count <= 1 ? 0 : index / (count - 1);
  return Math.round(Math.sin(t * Math.PI) * 28);
}

function BulbRow({ count, className }: { count: number; className: string }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

function DrapedStrand({ count, className }: { count: number; className: string }) {
  return (
    <div className={className} aria-hidden="true">
      <svg className="wg-swag-wire" viewBox="0 0 1000 90" preserveAspectRatio="none">
        <path d="M20,16 Q500,78 980,16" fill="none" stroke="#6e675e" strokeWidth="4" />
      </svg>
      <div className="wg-swag-row">
        {Array.from({ length: count }, (_, index) => (
          <span key={index} style={{ marginTop: `${hang(index, count)}px` }} />
        ))}
      </div>
    </div>
  );
}

export function LightStrand() {
  return <BulbRow count={16} className="wg-lights" />;
}

export function Decorations() {
  useEffect(() => {
    document.body.classList.add("wg-no-scratches");
    return () => document.body.classList.remove("wg-no-scratches");
  }, []);
  return (
    <>
      <DrapedStrand count={SWAG} className="wg-swag" />
      <div className="wg-sides" aria-hidden="true">
        <BulbRow count={8} className="wg-side wg-side-left" />
        <BulbRow count={8} className="wg-side wg-side-right" />
      </div>
      <div className="wg-cardstrand">
        <LightStrand />
      </div>
    </>
  );
}

export function BottomStrand() {
  return <DrapedStrand count={18} className="wg-swag wg-bottom" />;
}

export function Accents() {
  return (
    <div className="wg-accents" aria-hidden="true">
      <svg className="wg-wreath" viewBox="0 0 120 120">
        <circle cx="60" cy="64" r="36" fill="none" stroke="#0e6e37" strokeWidth="16" />
        <circle cx="60" cy="64" r="36" fill="none" stroke="#1aaa55" strokeWidth="8" strokeDasharray="3 7" />
        <circle cx="34" cy="46" r="5" fill="#e1063a" />
        <circle cx="48" cy="32" r="5" fill="#e1063a" />
        <circle cx="72" cy="32" r="5" fill="#e1063a" />
        <circle cx="86" cy="46" r="5" fill="#e1063a" />
        <circle cx="90" cy="68" r="4" fill="#ff4fa3" />
        <circle cx="30" cy="68" r="4" fill="#ff4fa3" />
        <path d="M48,92 l12,16 12,-16" fill="#e1063a" />
        <path d="M52,96 h16" stroke="#f7f7f7" strokeWidth="3" />
      </svg>
      <svg className="wg-tree" viewBox="0 0 100 140">
        <polygon points="50,8 82,52 70,52 96,92 62,92 62,120 38,120 38,92 4,92 30,52 18,52" fill="#0e6e37" />
        <polygon points="50,18 74,48 66,48 86,82 14,82 34,48 26,48" fill="#1aaa55" />
        <rect x="42" y="112" width="16" height="18" fill="#7a2e24" />
        <circle cx="50" cy="40" r="4" fill="#e1063a" />
        <circle cx="38" cy="62" r="4" fill="#ff4fa3" />
        <circle cx="64" cy="66" r="4" fill="#f7f7f7" />
        <circle cx="48" cy="78" r="4" fill="#3b82f6" />
      </svg>
    </div>
  );
}
