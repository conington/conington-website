"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { type BoardView } from "@/lib/winter-board/logic";

import { renderSound, type SoundId } from "./host-sound-synth";

/**
 * Big-screen sound only (players never hear anything). Each race event has one short,
 * over-the-top sting, synthesized in Web Audio and prebuilt after the first host gesture
 * (Start, or the Sound on button). The AudioContext is created only after that gesture.
 */

const MUTE_KEY = "winter-board-muted:v1";
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Private windows can refuse storage; the toggle still works for this page.
  }
  memoryMuted = muted;
  listeners.forEach((l) => l());
}

let memoryMuted: boolean | null = null;

export function useMuted(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => memoryMuted ?? readMuted(),
    () => false,
  );
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<SoundId, AudioBuffer>();
let building: Promise<void> | null = null;

function audioCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null;
}

function attachMaster(a: AudioContext): GainNode {
  if (master && master.context === a) return master;
  const g = a.createGain();
  g.gain.value = 0.7;
  g.connect(a.destination);
  master = g;
  return g;
}

async function prebuild(a: AudioContext): Promise<void> {
  if (buffers.size === 12) return;
  const ids: SoundId[] = [
    "present",
    "shortcut",
    "ice",
    "drift",
    "coal",
    "trap",
    "snowball",
    "boost",
    "shield",
    "elf",
    "roll",
    "finish",
  ];
  for (const id of ids) {
    if (!buffers.has(id)) {
      const { buffer } = await renderSound(id, a.sampleRate);
      buffers.set(id, buffer);
    }
  }
}

/** Call from a click: creates or wakes the audio, which browsers only allow after a user gesture, then prebuilds every cue. */
export function unlockSound(): void {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const Ctor = audioCtor();
      if (!Ctor) return;
      ctx = new Ctor();
      attachMaster(ctx);
    }
    if (ctx.state === "suspended") void ctx.resume();
    if (!building) {
      const a = ctx;
      building = prebuild(a).catch(() => {
        building = null;
      });
    }
  } catch {
    ctx = null;
    master = null;
  }
}

function ready(): AudioContext | null {
  if (!ctx || ctx.state !== "running" || (memoryMuted ?? readMuted())) return null;
  return ctx;
}

function play(id: SoundId, when?: number): void {
  const a = ready();
  if (!a) return;
  const buf = buffers.get(id);
  if (!buf) {
    if (!building) {
      building = prebuild(a).catch(() => {
        building = null;
      });
    }
    const start = when ?? a.currentTime + 0.01;
    void building.then(() => {
      if (ready() && buffers.has(id)) play(id, start);
    });
    return;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  src.connect(attachMaster(a));
  const t = when ?? a.currentTime + 0.01;
  src.start(Math.max(a.currentTime, t));
}

export function playPresent(): void {
  play("present");
}
export function playShortcut(): void {
  play("shortcut");
}
export function playIce(): void {
  play("ice");
}
export function playDrift(): void {
  play("drift");
}
export function playCoal(): void {
  play("coal");
}
export function playTrap(): void {
  play("trap");
}
export function playSnowball(): void {
  play("snowball");
}
export function playBoost(): void {
  play("boost");
}
export function playShield(): void {
  play("shield");
}
export function playElf(): void {
  play("elf");
}
export function playRoll(): void {
  play("roll");
}
export function playFinish(): void {
  play("finish");
}

function playSpot(kind: string): void {
  switch (kind) {
    case "present":
      play("present");
      return;
    case "shortcut":
      play("shortcut");
      return;
    case "boost":
      play("boost");
      return;
    case "shield":
      play("shield");
      return;
    case "ice":
      play("ice");
      return;
    case "drift":
      play("drift");
      return;
    case "coal":
      play("coal");
      return;
    case "trap":
      play("trap");
      return;
    case "elf":
      play("elf");
      return;
    case "snowball":
      play("snowball");
      return;
    case "win":
      play("finish");
      return;
    default:
  }
}

/** Late screens (a slow poll) still play a sound this long after its moment, never older ones. */
const FRESH_MS = 1500;

/** Plays each sound once, at its moment on the server clock. Host screen only. */
export function useHostSounds(view: BoardView | null, now: number): void {
  const played = useRef(new Set<string>());
  const primedRolls = useRef(false);
  useEffect(() => {
    if (!view || !now) return;
    const once = (key: string, at: number, playFn: () => void) => {
      if (now < at || now > at + FRESH_MS || played.current.has(key)) return;
      played.current.add(key);
      playFn();
    };
    // Dice rattle when a new roll appears this group-turn. Skip rolls already on screen
    // when this host tab first loads, so a mid-race refresh does not dump leftover rattles.
    if (!primedRolls.current) {
      primedRolls.current = true;
      for (const p of view.rolling) {
        if (p.rolled) played.current.add(`roll-${view.epoch}-${view.round}-${p.id}-${p.roll}`);
      }
    } else {
      let stagger = 0;
      for (const p of view.rolling) {
        if (!p.rolled || !p.roll) continue;
        const key = `roll-${view.epoch}-${view.round}-${p.id}-${p.roll}`;
        if (played.current.has(key)) continue;
        played.current.add(key);
        const a = ready();
        const when = a ? a.currentTime + 0.01 + stagger : undefined;
        stagger += 0.08;
        play("roll", when);
      }
    }
    for (const spot of view.spots ?? []) {
      once(`spot-${view.epoch}-${spot.id}`, spot.at, () => playSpot(spot.kind));
    }
  }, [view, now]);
  // After a reload mid-race, the first click anywhere turns sound on and prebuilds the cues.
  useEffect(() => {
    const wake = () => unlockSound();
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);
}
