"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { notePanelHref, restorePanelHref } from "@/lib/calendar-url";

// A panel that slides up over the calendar (a sheet on phones, a centered
// card on wider screens) with one big Close button. Closing puts you back
// where you were on the calendar. Android's back button closes it too.

let openCount = 0;
// Each open panel adds one history entry. A panel closed by a button takes
// its entry back a moment later; if another panel opens in the meantime
// (one panel replacing another), the new one reuses that entry instead.
let pendingBacks = 0;
let backTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleBack() {
  pendingBacks += 1;
  if (backTimer) clearTimeout(backTimer);
  backTimer = setTimeout(() => {
    const steps = pendingBacks;
    pendingBacks = 0;
    backTimer = null;
    if (steps <= 0) return;
    // Keep the newest address (filters picked in the panel) once the entry is gone.
    notePanelHref();
    const restore = () => {
      clearTimeout(giveUp);
      restorePanelHref();
    };
    const giveUp = setTimeout(() => window.removeEventListener("popstate", restore), 1000);
    window.addEventListener("popstate", restore, { once: true });
    window.history.go(-steps);
  }, 0);
}

const noSubscribe = () => () => {};

export function CalendarPanel({
  open,
  title,
  onClose,
  children,
  layer = 0,
  footer,
  wide = false,
  keepMounted = false,
  closeOnBackdrop = true,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 1 for a panel opened from inside another panel. */
  layer?: number;
  footer?: ReactNode;
  /** Room for a month grid or map on wide screens. */
  wide?: boolean;
  /** Keep the contents (a half-filled form) while the panel is closed. */
  keepMounted?: boolean;
  /** Off for forms, so a stray tap outside doesn't close them. */
  closeOnBackdrop?: boolean;
}) {
  const titleId = useId();
  // Panels render into document.body, which only exists after hydration.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open || !mounted) return;
    const before = document.activeElement as HTMLElement | null;
    openCount += 1;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    notePanelHref();
    const marker = `panel-${Math.random().toString(36).slice(2)}`;
    const openedOn = window.location.pathname;
    const state = { ...(window.history.state ?? {}), calendarPanel: marker };
    if (pendingBacks > 0) {
      pendingBacks -= 1;
      window.history.replaceState(state, "");
    } else {
      window.history.pushState(state, "");
    }
    let poppedOff = false;
    const onPop = () => {
      if (window.history.state?.calendarPanel === marker) return;
      poppedOff = true;
      restorePanelHref();
      onCloseRef.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && openCount - 1 === layer) {
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      openCount -= 1;
      if (openCount === 0) document.body.style.overflow = "";
      // Take back this panel's history entry, unless the back button already
      // did, or a link inside the panel moved on to another page.
      if (!poppedOff && window.location.pathname === openedOn && window.history.state?.calendarPanel) scheduleBack();
      before?.focus?.({ preventScroll: true });
    };
  }, [open, layer, mounted]);

  if (!mounted || (!open && !keepMounted)) return null;
  return createPortal(
    <div
      hidden={!open}
      className={`fixed inset-0 flex items-end justify-center bg-ink/80 sm:items-center sm:p-6 ${layer ? "z-[70]" : "z-[60]"}`}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`calendar-panel flex max-h-[92dvh] w-full flex-col border-t-4 border-paper bg-ink text-paper shadow-[0_-12px_40px_rgba(0,0,0,0.6)] sm:max-h-[88vh] sm:border-4 ${wide ? "sm:max-w-6xl" : "sm:max-w-3xl"}`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-paper/20 px-4 py-3 sm:px-6">
          <h2 id={titleId} className="font-display truncate text-2xl leading-none tracking-wide uppercase sm:text-3xl">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="font-display min-h-12 min-w-24 shrink-0 border-2 border-paper bg-paper px-4 text-lg tracking-widest text-ink uppercase hover:border-pink hover:bg-pink"
          >
            Close
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          {children}
        </div>
        {footer && <div className="shrink-0 border-t-2 border-paper/20 px-4 py-3 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
