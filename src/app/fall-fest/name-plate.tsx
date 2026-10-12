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
      <p className="ff-nameplate ff-nameplate-set">
        <span>
          Playing as <strong>{saved}</strong>
        </span>
        <button
          className="ff-name-change"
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
      className="ff-nameplate"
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
      <label htmlFor="fallfest-name">
        Your name <span className="ff-name-optional">optional</span>
      </label>
      <input
        ref={inputRef}
        id="fallfest-name"
        value={draft}
        maxLength={20}
        autoComplete="nickname"
        autoCapitalize="words"
        spellCheck={false}
        placeholder="Type your name"
        onChange={(event) => setDraft(event.target.value)}
      />
      <button className="ff-stamp" type="submit">
        Save
      </button>
    </form>
  );
}
