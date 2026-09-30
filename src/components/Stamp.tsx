import type { CSSProperties, ReactNode } from "react";

/**
 * A rotated stamp/sticker badge -- the flyer-corkboard accent element.
 * "circle" echoes the round logo badge (a deliberate exception to the
 * sharp-corner system); "tape" reads as a rectangular strip of washi tape.
 */

type StampTone = "ink" | "pink" | "paper";

type StampProps = {
  children: ReactNode;
  rotate?: number;
  variant?: "circle" | "tape";
  tone?: StampTone;
  size?: number;
  className?: string;
};

const TONE_CLASSES: Record<StampTone, string> = {
  ink: "border-ink text-ink bg-paper",
  pink: "border-pink text-pink bg-paper",
  paper: "border-paper text-paper",
};

export function Stamp({
  children,
  rotate = -9,
  variant = "circle",
  tone = "pink",
  size = 108,
  className = "",
}: StampProps) {
  if (variant === "tape") {
    const style: CSSProperties = { transform: `rotate(${rotate}deg)` };
    return (
      <span
        style={style}
        className={`stamp-tape cut-corners border-2 border-dashed px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.2em] ${TONE_CLASSES[tone]} ${className}`}
      >
        {children}
      </span>
    );
  }

  const style: CSSProperties = {
    transform: `rotate(${rotate}deg)`,
    width: size,
    height: size,
    borderWidth: 3,
  };

  return (
    <span
      style={style}
      className={`stamp px-3 font-mono text-[11px] font-bold uppercase leading-tight tracking-[0.15em] ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
