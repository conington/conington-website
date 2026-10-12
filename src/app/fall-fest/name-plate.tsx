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
        <span className="ff-admit-label">Enter your name</span>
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
        Enter your name
      </label>
      <input
        ref={inputRef}
        id="fallfest-name"
        value={draft}
        maxLength={20}
        autoComplete="nickname"
        autoCapitalize="words"
        spellCheck={false}
        placeholder="Your name"
        aria-describedby="fallfest-name-hint"
        onChange={(event) => setDraft(event.target.value)}
      />
      <button className="ff-quiet" type="submit">
        Save
      </button>
      <p className="ff-hint" id="fallfest-name-hint">
        Type your name once and every game will fill it in.
      </p>
    </form>
  );
}
