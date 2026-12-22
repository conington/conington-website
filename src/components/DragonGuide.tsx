import Image from "next/image";
import type { ReactNode } from "react";

// The CONington dragon knight as the calendar's guide: it shows up when
// there's nothing to list, while something loads, and says what to do next.

export function DragonGuide({
  title,
  children,
  action,
  busy = false,
  compact = false,
}: {
  title: string;
  children?: ReactNode;
  /** A button or link for the next step. */
  action?: ReactNode;
  /** Bobs gently while something loads. */
  busy?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      role={busy ? "status" : undefined}
      className={`flex items-center gap-4 border-2 border-paper/25 ${compact ? "p-3" : "p-4 sm:p-5"}`}
    >
      <Image
        src="/dragon-guide.png"
        alt=""
        width={320}
        height={320}
        className={`h-auto shrink-0 ${compact ? "w-14" : "w-20 sm:w-24"} ${busy ? "motion-safe:animate-bounce" : ""}`}
      />
      <div className="min-w-0">
        <p className={`font-display leading-tight tracking-wide text-paper uppercase ${compact ? "text-lg" : "text-2xl sm:text-3xl"}`}>
          {title}
        </p>
        {children && <div className="mt-1 text-sm text-paper/70 sm:text-base">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

export const guideButtonClass =
  "font-display inline-flex min-h-12 items-center border-2 border-pink bg-pink px-4 text-base tracking-widest text-ink uppercase hover:border-paper hover:bg-paper";
export const guideQuietButtonClass =
  "font-display inline-flex min-h-12 items-center border-2 border-paper/60 px-4 text-base tracking-widest text-paper uppercase hover:bg-paper hover:text-ink";
