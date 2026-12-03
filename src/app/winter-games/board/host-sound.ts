"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { isYeti, ROUND_MS, type BoardView } from "@/lib/winter-board/logic";

/**
 * Big-screen sound only (players never hear anything): a jingle on GO, and a short, fun effect
 * when each spotlight card starts. Everything is made with Web Audio, so there are no sound files.
 * Browsers only allow sound after a click, so the sound starts on the host's Start click (or any
 * click on the page after a reload).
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

/** Call from a click: creates or wakes the audio, which browsers only allow after a user gesture. */
export function unlockSound(): void {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

function ready(): AudioContext | null {
  if (!ctx || ctx.state !== "running" || (memoryMuted ?? readMuted())) return null;
  return ctx;
}

function noise(a: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  return src;
}

/** The opening of Jingle Bells on bright bell-ish tones. */
export function playJingle(): void {
  const a = ready();
  if (!a) return;
  const E = 1318.5, G = 1568, C = 1046.5, D = 1174.7;
  const tune: [number, number][] = [[E, 0.16], [E, 0.16], [E, 0.3], [E, 0.16], [E, 0.16], [E, 0.3], [E, 0.16], [G, 0.16], [C, 0.2], [D, 0.12], [E, 0.4]];
  let t = a.currentTime + 0.02;
  for (const [freq, len] of tune) {
    for (const [mult, vol] of [[1, 0.18], [2.76, 0.05]] as const) {
      const osc = a.createOscillator();
      const gain = a.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.25);
      osc.connect(gain).connect(a.destination);
      osc.start(t);
      osc.stop(t + len + 0.3);
    }
    t += len;
  }
}

/** A wet thud for a snowball hit. */
export function playSplat(at?: number): void {
  const a = ready();
  if (!a) return;
  const t = at ?? a.currentTime + 0.01;
  const src = noise(a, 0.35);
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2400, t);
  filter.frequency.exponentialRampToValueAtTime(180, t + 0.3);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.32, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
  src.stop(t + 0.35);
}

/** Air rushing past for a boost. */
export function playWhoosh(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  const src = noise(a, 0.75);
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(300, t);
  filter.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
  filter.frequency.exponentialRampToValueAtTime(500, t + 0.7);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.4, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
  src.stop(t + 0.75);
}


function beep(a: AudioContext, t: number, freq: number, len: number, vol = 0.16, type: OscillatorType = "triangle", end = freq) {
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (end !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + len);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function puff(a: AudioContext, t: number, seconds: number, vol: number, fromHz: number, toHz: number, type: BiquadFilterType = "lowpass") {
  const src = noise(a, seconds);
  const filter = a.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(fromHz, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, toHz), t + seconds);
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
  src.stop(t + seconds);
}

/** Box shake and a bright little chime when the gift appears. */
export function playPresent(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  puff(a, t, 0.22, 0.12, 900, 400);
  beep(a, t + 0.18, 784, 0.16, 0.14);
  beep(a, t + 0.3, 1046.5, 0.28, 0.16);
  beep(a, t + 0.3, 1568, 0.28, 0.06);
}

/** A quick rising zip. */
export function playShortcut(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  beep(a, t, 392, 0.28, 0.18, "sawtooth", 1174);
  beep(a, t + 0.08, 784, 0.2, 0.08, "triangle", 1568);
}

/** A soft metallic shimmer. */
export function playShield(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  beep(a, t, 659, 0.35, 0.12, "triangle");
  beep(a, t + 0.04, 988, 0.4, 0.1, "sine");
  beep(a, t + 0.1, 1318, 0.45, 0.07, "sine");
}

/** A light icy tinkle. */
export function playIce(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  puff(a, t, 0.18, 0.1, 4000, 1800, "highpass");
  beep(a, t, 2093, 0.12, 0.1, "sine");
  beep(a, t + 0.08, 2637, 0.16, 0.1, "sine");
  beep(a, t + 0.16, 3136, 0.22, 0.08, "sine");
}

/** Soft snow being shoved aside. */
export function playDrift(): void {
  const a = ready();
  if (!a) return;
  puff(a, a.currentTime + 0.01, 0.4, 0.2, 500, 180);
}

/** A dull, low thunk. */
export function playCoal(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  beep(a, t, 90, 0.22, 0.2, "sine", 45);
  puff(a, t, 0.2, 0.16, 200, 70);
}

/** A playful descending uh-oh, not a buzzer. */
export function playTrap(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  beep(a, t, 392, 0.16, 0.18, "triangle");
  beep(a, t + 0.14, 247, 0.28, 0.18, "triangle");
}

/** A mischievous little run of notes. */
export function playElf(): void {
  const a = ready();
  if (!a) return;
  const t = a.currentTime + 0.01;
  const notes = [659, 784, 988, 784, 1174];
  notes.forEach((f, i) => beep(a, t + i * 0.07, f, 0.1, 0.12, "triangle"));
}

/** Air off a thrown snowball. */
export function playThrow(): void {
  const a = ready();
  if (!a) return;
  puff(a, a.currentTime + 0.01, 0.22, 0.22, 400, 1800, "bandpass");
}

function playSpot(kind: string, result: string): void {
  switch (kind) {
    case "present":
      playPresent();
      return;
    case "shortcut":
      playShortcut();
      return;
    case "boost":
      playWhoosh();
      return;
    case "shield":
      playShield();
      return;
    case "ice":
      playIce();
      return;
    case "drift":
      playDrift();
      return;
    case "coal":
      playCoal();
      return;
    case "trap":
      playTrap();
      return;
    case "elf":
      playElf();
      return;
    case "snowball": {
      const hit = /hit .+ with a snowball/i.test(result);
      playThrow();
      if (hit) {
        const a = ready();
        if (a) playSplat(a.currentTime + 0.16);
      }
      return;
    }
    default:
  }
}

/** When the 3, 2, 1 countdown says GO (see StartCountdown: 900 ms a beat). */
const GO_AFTER_MS = 900 * 3;
/** Late screens (a slow poll) still play a sound this long after its moment, never older ones. */
const FRESH_MS = 1500;

/** Plays each sound once, at its moment on the server clock. */
export function useHostSounds(view: BoardView | null, now: number): void {
  const played = useRef(new Set<string>());
  useEffect(() => {
    if (!view || !now) return;
    const once = (key: string, at: number, play: () => void) => {
      if (now < at || now > at + FRESH_MS || played.current.has(key)) return;
      played.current.add(key);
      play();
    };
    if (view.phase === "roll" && view.round === 1 && view.roundEndsAt != null) {
      const goAt = view.roundEndsAt - ROUND_MS + GO_AFTER_MS;
      once(`go-${view.epoch}-${goAt}`, goAt, playJingle);
    }
    // One splat per snowball; the yeti's volley (one at every sleigh) gets a single splat.
    for (const t of view.throws) {
      if (t.ducked || t.shielded) continue;
      if (isYeti(t)) once(`yeti-${view.epoch}-${t.at}`, t.until, playSplat);
      else once(`hit-${view.epoch}-${t.id}`, t.until, playSplat);
    }
    const r = view.result;
    if (r && r.moves.some((m) => m.boosted)) once(`boost-${view.epoch}-${r.at}`, r.at, playWhoosh);
    for (const spot of view.spots ?? []) {
      once(`spot-${view.epoch}-${spot.id}`, spot.at, () => playSpot(spot.kind, spot.result));
    }
  }, [view, now]);
  // After a reload mid-race, the first click anywhere turns sound on.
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
