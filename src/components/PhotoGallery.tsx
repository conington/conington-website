"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { GalleryItem } from "@/lib/2026-photos";

type PhotoGalleryProps = {
  items: GalleryItem[];
};

export function PhotoGallery({ items }: PhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const close = useCallback(() => setActiveIndex(null), []);
  const showPrev = useCallback(() => {
    setActiveIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
  }, [items.length]);
  const showNext = useCallback(() => {
    setActiveIndex((i) => (i === null ? null : (i + 1) % items.length));
  }, [items.length]);

  useEffect(() => {
    if (activeIndex === null) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") showPrev();
      if (e.key === "ArrowRight") showNext();
    }
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeIndex, close, showPrev, showNext]);

  const active = activeIndex === null ? null : items[activeIndex];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
        {items.map((item, i) =>
          item.type === "photo" ? (
            <button
              key={item.src}
              type="button"
              onClick={() => setActiveIndex(i)}
              className="group relative aspect-square overflow-hidden border-2 border-paper/15 bg-ink transition-colors hover:border-pink focus:outline-none focus-visible:ring-2 focus-visible:ring-pink"
            >
              <Image
                src={item.src}
                alt={item.alt}
                fill
                sizes="(min-width: 768px) 23vw, (min-width: 640px) 31vw, 46vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-ink/0 transition-colors group-hover:bg-ink/10"
              />
            </button>
          ) : (
            <button
              key={item.src}
              type="button"
              onClick={() => setActiveIndex(i)}
              className="group relative aspect-[4/5] overflow-hidden border-2 border-pink/60 bg-ink transition-colors hover:border-pink focus:outline-none focus-visible:ring-2 focus-visible:ring-pink"
            >
              <Image
                src={item.src}
                alt="CONington 2026 badge holder quote"
                fill
                sizes="(min-width: 768px) 23vw, (min-width: 640px) 31vw, 46vw"
                className="object-contain transition-transform duration-300 group-hover:scale-105"
              />
            </button>
          ),
        )}
      </div>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          className="fixed inset-0 z-[100] flex flex-col bg-ink/95 p-4 md:p-8"
          onClick={close}
        >
          <div className="flex items-center justify-between font-mono text-xs uppercase tracking-[0.25em] text-paper/60">
            <span>
              {activeIndex! + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Close photo viewer"
              className="cut-corners border-2 border-paper/40 px-3 py-1 text-paper transition-colors hover:border-pink hover:text-pink"
            >
              Close &#10005;
            </button>
          </div>

          <div className="relative mt-4 flex-1">
            <Image
              src={active.src}
              alt={active.type === "photo" ? active.alt : "CONington 2026 badge holder quote"}
              fill
              sizes="100vw"
              className="object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          <div className="mt-4 flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showPrev();
              }}
              aria-label="Previous photo"
              className="font-display cut-corners border-2 border-paper/40 px-4 py-2 text-sm tracking-widest text-paper uppercase transition-colors hover:border-pink hover:text-pink"
            >
              &#8592; Prev
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showNext();
              }}
              aria-label="Next photo"
              className="font-display cut-corners border-2 border-paper/40 px-4 py-2 text-sm tracking-widest text-paper uppercase transition-colors hover:border-pink hover:text-pink"
            >
              Next &#8594;
            </button>
          </div>
        </div>
      )}
    </>
  );
}
