const SWAG = 28;

function hang(index: number, count: number): number {
  const t = count <= 1 ? 0 : index / (count - 1);
  return Math.round(6 + Math.sin(t * Math.PI) * 42);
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

export function LightStrand() {
  return <BulbRow count={16} className="wg-lights" />;
}

export function Decorations() {
  return (
    <>
      <div className="wg-swag" aria-hidden="true">
        <svg className="wg-swag-wire" viewBox="0 0 1000 120" preserveAspectRatio="none">
          <path d="M0,22 Q500,108 1000,22" fill="none" stroke="#3a342c" strokeWidth="6" />
        </svg>
        {Array.from({ length: SWAG }, (_, index) => (
          <span key={index} style={{ left: `${6 + (index / (SWAG - 1)) * 88}%`, top: `${hang(index, SWAG)}px` }} />
        ))}
      </div>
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
  return <BulbRow count={18} className="wg-lights wg-bottom" />;
}
