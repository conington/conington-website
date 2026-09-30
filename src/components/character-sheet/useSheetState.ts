"use client";

import { useEffect, useState } from "react";
import { defaultSheet, type SheetState, type TextLine } from "./types";

const STORAGE_KEY = "cc-character-sheet:v1";

interface State {
  sheet: SheetState;
  /** false until the mount-time localStorage read has resolved. */
  hydrated: boolean;
}

/**
 * classAbilities/raceAbilities used to be plain TextLine[] before the
 * enabled-toggle was added. Wrap an old saved array so sheets saved before
 * that change still load instead of breaking on the new `.enabled`/`.lines`
 * shape.
 */
function normalizeLineGroup(value: unknown): { enabled: boolean; lines: TextLine[] } {
  if (Array.isArray(value)) return { enabled: true, lines: value as TextLine[] };
  if (value && typeof value === "object") return value as { enabled: boolean; lines: TextLine[] };
  return { enabled: true, lines: [] };
}

function loadSheet(): SheetState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SheetState>;
      return {
        ...defaultSheet(),
        ...parsed,
        classAbilities: normalizeLineGroup(parsed.classAbilities),
        raceAbilities: normalizeLineGroup(parsed.raceAbilities),
      };
    }
  } catch {
    // corrupt/unavailable storage -- fall through to defaults
  }
  return defaultSheet();
}

/**
 * Autosaving sheet state. Renders with defaults on the server pass (and the
 * client's first render) so hydration matches, then swaps in whatever's in
 * localStorage right after mount. `hydrated` and `sheet` are updated
 * together in one state object so the persist effect below can never fire
 * with a stale pre-load value -- doing this as two separate effects (a
 * mutable "loaded" ref flipped by one effect, read by another) races under
 * React's dev-mode Strict Mode double-invoke and can overwrite a saved
 * sheet with the defaults the instant the page reloads.
 */
export function useSheetState() {
  const [state, setState] = useState<State>({ sheet: defaultSheet(), hydrated: false });

  useEffect(() => {
    setState({ sheet: loadSheet(), hydrated: true });
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sheet));
    } catch {
      // storage full or unavailable -- nothing we can do, fail silently
    }
  }, [state]);

  function setSheet(updater: SheetState | ((prev: SheetState) => SheetState)) {
    setState((s) => ({
      ...s,
      sheet: typeof updater === "function" ? (updater as (prev: SheetState) => SheetState)(s.sheet) : updater,
    }));
  }

  return [state.sheet, setSheet] as const;
}

export function clearSavedSheet() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
