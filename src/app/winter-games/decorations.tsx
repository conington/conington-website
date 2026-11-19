const BULBS = Array.from({ length: 18 }, (_, index) => index);

export function LightStrand() {
  return (
    <div className="wg-lights" aria-hidden="true">
      {BULBS.map((bulb) => (
        <span key={bulb} />
      ))}
    </div>
  );
}

export function Decorations() {
  return <LightStrand />;
}
