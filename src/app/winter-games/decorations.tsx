export function Decorations() {
  const bulbs = Array.from({ length: 18 }, (_, index) => index);
  const flakes = [
    { left: "6%", delay: "0s", duration: "14s", size: "16px" },
    { left: "18%", delay: "2s", duration: "18s", size: "12px" },
    { left: "31%", delay: "1s", duration: "16s", size: "18px" },
    { left: "47%", delay: "4s", duration: "20s", size: "14px" },
    { left: "63%", delay: "0.5s", duration: "15s", size: "12px" },
    { left: "78%", delay: "3s", duration: "19s", size: "16px" },
    { left: "90%", delay: "1.5s", duration: "17s", size: "13px" },
  ];
  return (
    <>
      <div className="wg-lights" aria-hidden="true">
        {bulbs.map((bulb) => (
          <span key={bulb} />
        ))}
      </div>
      <div className="wg-snow" aria-hidden="true">
        {flakes.map((flake) => (
          <i key={flake.left} style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.duration, fontSize: flake.size }}>
            ❄
          </i>
        ))}
      </div>
    </>
  );
}
