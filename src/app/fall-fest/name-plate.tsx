"use client";

import { useEffect, useRef, useState } from "react";

import { clearFallFestName, useFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";

export function NamePlate() {
  const saved = useFallFestName();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (saved && !editing) {
    return (
      <p className="ff-admit ff-admit-set">
        <span className="ff-admit-label">Your invitation:</span>
        <strong className="ff-admit-name">{saved}</strong>
        <button
          className="ff-quiet"
          type="button"
          onClick={() => {
            setDraft(saved);
            setEditing(true);
          }}
        >
          change
        </button>
      </p>
    );
  }

  return (
    <form
      className="ff-admit"
      onSubmit={(event) => {
        event.preventDefault();
        const name = writeFallFestName(draft);
        if (!name) {
          clearFallFestName();
          setDraft("");
        }
        setEditing(false);
      }}
    >
      <label className="ff-admit-label" htmlFor="fallfest-name">
        Your invitation:
      </label>
      <input
        ref={inputRef}
        id="fallfest-name"
        value={draft}
        maxLength={20}
        autoComplete="nickname"
        autoCapitalize="words"
        spellCheck={false}
        aria-describedby="fallfest-name-hint"
        onChange={(event) => setDraft(event.target.value)}
      />
      <button className="ff-quiet" type="submit">
        Save
      </button>
      <p className="ff-hint" id="fallfest-name-hint">
        Optional. The games in this browser will use it.
      </p>
    </form>
  );
}
