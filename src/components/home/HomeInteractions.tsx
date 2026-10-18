"use client";

import { useEffect } from "react";

// Trash talk on the character art. This is a real interaction, not a link.
export function HomeInteractions() {
  useEffect(() => {
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>(".v14-home .cards .card"),
    );
    const cleanups: Array<() => void> = [];

    function place(card: HTMLElement) {
      const bubble = card.querySelector<HTMLElement>(".tt-bubble");
      if (!bubble || bubble.hidden) return;
      bubble.classList.remove("tt-below");
      let rect = bubble.getBoundingClientRect();
      if (rect.top < 8) bubble.classList.add("tt-below");
      rect = bubble.getBoundingClientRect();
      const pad = 8;
      let dx = 0;
      if (rect.left < pad) dx = pad - rect.left;
      if (rect.right > window.innerWidth - pad) {
        dx = Math.min(dx, window.innerWidth - pad - rect.right);
      }
      bubble.style.marginLeft = dx ? `${dx}px` : "";
    }

    function shut(card: HTMLElement) {
      card.classList.remove("tt-open", "tt-pop");
      const bubble = card.querySelector<HTMLElement>(".tt-bubble");
      if (bubble) {
        bubble.hidden = true;
        bubble.classList.remove("tt-below");
        bubble.style.marginLeft = "";
      }
      card.querySelector(".art")?.setAttribute("aria-expanded", "false");
    }

    function open(card: HTMLElement) {
      cards.forEach((other) => {
        if (other !== card) shut(other);
      });
      const bubble = card.querySelector<HTMLElement>(".tt-bubble");
      if (!bubble) return;
      bubble.hidden = false;
      card.classList.remove("tt-pop");
      void card.offsetWidth;
      card.classList.add("tt-open", "tt-pop");
      card.querySelector(".art")?.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => place(card));
    }

    function toggle(card: HTMLElement) {
      if (card.classList.contains("tt-open")) shut(card);
      else open(card);
    }

    cards.forEach((card) => {
      const art = card.querySelector<HTMLElement>(".art");
      if (!art || !card.querySelector(".tt-bubble")) return;
      const onClick = (event: Event) => {
        event.stopPropagation();
        toggle(card);
      };
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle(card);
        } else if (event.key === "Escape") {
          shut(card);
        }
      };
      art.addEventListener("click", onClick);
      art.addEventListener("keydown", onKey);
      cleanups.push(() => {
        art.removeEventListener("click", onClick);
        art.removeEventListener("keydown", onKey);
      });
    });

    const onDocClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".tt-bubble, .art")) return;
      cards.forEach(shut);
    };
    const onDocKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") cards.forEach(shut);
    };
    const onResize = () => {
      cards.forEach((card) => {
        if (card.classList.contains("tt-open")) place(card);
      });
    };

    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onDocKey);
    window.addEventListener("resize", onResize);

    return () => {
      cleanups.forEach((fn) => fn());
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onDocKey);
      window.removeEventListener("resize", onResize);
      cards.forEach(shut);
    };
  }, []);

  return null;
}
