"use client";

import { useEffect, type ReactNode } from "react";

/** A folded section: title and one line, with the form a tap away. */
export function FormFold({
  id,
  title,
  blurb,
  children,
}: {
  id: string;
  title: string;
  blurb: string;
  children: ReactNode;
}) {
  return (
    <details id={id} className="group scroll-mt-6 border-2 border-paper/40 bg-paper/5 open:border-pink">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span>
          <h2 className="font-display text-2xl tracking-[0.12em] text-pink uppercase md:text-3xl">{title}</h2>
          <span className="mt-1 block max-w-2xl text-sm text-paper/70">{blurb}</span>
        </span>
        <span
          aria-hidden="true"
          className="font-display shrink-0 border-2 border-paper px-3 py-1 text-sm tracking-widest text-paper uppercase group-open:border-pink group-open:text-pink"
        >
          <span className="group-open:hidden">Open</span>
          <span className="hidden group-open:inline">Close</span>
        </span>
      </summary>
      <div className="max-w-2xl px-4 pb-6 sm:px-5">{children}</div>
    </details>
  );
}

/** Opens the folded section a link points at (#add-listing and the like). */
export function OpenDetailsOnHash() {
  useEffect(() => {
    function open() {
      const id = window.location.hash.slice(1);
      if (!id) return;
      const el = document.getElementById(id);
      const details = el instanceof HTMLDetailsElement ? el : el?.closest("details");
      if (details && !details.open) {
        details.open = true;
        el?.scrollIntoView({ block: "start" });
      }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
