/**
 * Original Web Audio stings for the Sleigh Kart host screen.
 * No third-party samples. Each cue is under about two seconds and is
 * peak-limited so they play at a similar perceived loudness.
 */

export const SOUND_IDS = [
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
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

export const SOUND_NOTES: Record<SoundId, string> = {
  present: "Big ta-da with sparkle and jingle",
  shortcut: "Whoosh with a zip-up",
  ice: "Cartoon slip and slide, wobbly down",
  drift: "Puff thud with a sad trombone",
  coal: "Clunk with a muted-trumpet wah-wah",
  trap: "Spring boing with a crash",
  snowball: "Wind-up throw, then a big splat",
  boost: "Rocket zoom",
  shield: "Magical shimmer bonk",
  elf: "Wordless mwa-ha-ha cackle (formant synth)",
  roll: "Dice rattle",
  finish: "Fanfare with sleigh bells",
};

/** Seconds of offline context to allocate, including a short tail. */
export const SOUND_BUDGET: Record<SoundId, number> = {
  present: 1.85,
  shortcut: 1.15,
  ice: 1.55,
  drift: 1.75,
  coal: 1.45,
  trap: 1.4,
  snowball: 1.45,
  boost: 1.4,
  shield: 1.25,
  elf: 1.7,
  roll: 1.05,
  finish: 1.95,
};

export type SoundMetrics = {
  id: SoundId;
  duration: number;
  peak: number;
  peakDb: number;
  rms: number;
  rmsDb: number;
  gatedRms: number;
  gatedRmsDb: number;
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const n = Math.max(1, Math.ceil(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rand = rng(seed);
  for (let i = 0; i < n; i += 1) data[i] = rand() * 2 - 1;
  return buffer;
}

function buzzBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  // Slightly softer than raw white noise; useful for breath and bells.
  const n = Math.max(1, Math.ceil(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rand = rng(seed);
  let last = 0;
  for (let i = 0; i < n; i += 1) {
    last = last * 0.6 + (rand() * 2 - 1) * 0.4;
    data[i] = last;
  }
  return buffer;
}

type Env = { peak: number; a?: number; d?: number; s?: number; r?: number; start?: number };

function gainEnv(ctx: BaseAudioContext, t: number, dur: number, env: Env): GainNode {
  const g = ctx.createGain();
  const a = env.a ?? 0.01;
  const d = env.d ?? 0.04;
  const s = env.s ?? env.peak * 0.55;
  const r = env.r ?? Math.max(0.04, dur * 0.45);
  const peak = Math.max(0.0001, env.peak);
  const start = env.start ?? 0.0001;
  const tA = t + Math.min(a, dur * 0.4);
  const tD = Math.min(t + dur * 0.55, tA + d);
  const tR = t + dur;
  g.gain.setValueAtTime(start, t);
  g.gain.exponentialRampToValueAtTime(peak, tA);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, s), tD);
  g.gain.exponentialRampToValueAtTime(0.0001, tR);
  return g;
}

function tone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  opts: {
    type?: OscillatorType;
    freq: number;
    end?: number;
    dur: number;
    peak: number;
    a?: number;
    d?: number;
    s?: number;
    r?: number;
    detune?: number;
  },
): void {
  const osc = ctx.createOscillator();
  osc.type = opts.type ?? "triangle";
  osc.frequency.setValueAtTime(Math.max(1, opts.freq), t);
  if (opts.end != null && opts.end !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.end), t + opts.dur);
  }
  if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
  const g = gainEnv(ctx, t, opts.dur, opts);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + opts.dur + 0.02);
}

function vibratoTone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  opts: { type?: OscillatorType; freq: number; end?: number; dur: number; peak: number; rate: number; depth: number; a?: number; r?: number },
): void {
  const osc = ctx.createOscillator();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(1, opts.freq), t);
  if (opts.end != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.end), t + opts.dur);
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.value = opts.rate;
  const lfoG = ctx.createGain();
  lfoG.gain.value = opts.depth;
  lfo.connect(lfoG).connect(osc.frequency);
  const g = gainEnv(ctx, t, opts.dur, opts);
  osc.connect(g).connect(dest);
  lfo.start(t);
  lfo.stop(t + opts.dur + 0.02);
  osc.start(t);
  osc.stop(t + opts.dur + 0.02);
}

function noiseBurst(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  opts: {
    dur: number;
    peak: number;
    type?: BiquadFilterType;
    from: number;
    to?: number;
    q?: number;
    seed: number;
    a?: number;
    r?: number;
  },
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, opts.dur + 0.05, opts.seed);
  const f = ctx.createBiquadFilter();
  f.type = opts.type ?? "lowpass";
  f.Q.value = opts.q ?? 0.7;
  f.frequency.setValueAtTime(Math.max(40, opts.from), t);
  if (opts.to != null) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t + opts.dur);
  const g = gainEnv(ctx, t, opts.dur, { peak: opts.peak, a: opts.a ?? 0.008, r: opts.r ?? opts.dur * 0.6, s: opts.peak * 0.5 });
  src.connect(f).connect(g).connect(dest);
  src.start(t);
  src.stop(t + opts.dur + 0.02);
}

function pinkBurst(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  opts: { dur: number; peak: number; type?: BiquadFilterType; from: number; to?: number; q?: number; seed: number; a?: number },
): void {
  const src = ctx.createBufferSource();
  src.buffer = buzzBuffer(ctx, opts.dur + 0.05, opts.seed);
  const f = ctx.createBiquadFilter();
  f.type = opts.type ?? "lowpass";
  f.Q.value = opts.q ?? 0.8;
  f.frequency.setValueAtTime(Math.max(40, opts.from), t);
  if (opts.to != null) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t + opts.dur);
  const g = gainEnv(ctx, t, opts.dur, { peak: opts.peak, a: opts.a ?? 0.01, r: opts.dur * 0.5 });
  src.connect(f).connect(g).connect(dest);
  src.start(t);
  src.stop(t + opts.dur + 0.02);
}

function chime(ctx: BaseAudioContext, dest: AudioNode, t: number, freq: number, dur: number, peak: number): void {
  tone(ctx, dest, t, { type: "sine", freq, dur, peak, a: 0.004, r: dur * 0.9, s: peak * 0.25 });
  tone(ctx, dest, t, { type: "sine", freq: freq * 2.01, dur: dur * 0.7, peak: peak * 0.28, a: 0.003, r: dur * 0.7 });
  tone(ctx, dest, t, { type: "triangle", freq: freq * 2.76, dur: dur * 0.4, peak: peak * 0.1, a: 0.002, r: dur * 0.5 });
}

function jingleBurst(ctx: BaseAudioContext, dest: AudioNode, t: number, seed: number, peak = 0.22): void {
  noiseBurst(ctx, dest, t, { dur: 0.07, peak: peak * 0.7, type: "bandpass", from: 4200, to: 6200, q: 3.2, seed, a: 0.002, r: 0.08 });
  noiseBurst(ctx, dest, t, { dur: 0.09, peak: peak * 0.35, type: "highpass", from: 7000, seed: seed + 9, a: 0.002, r: 0.1 });
  const rand = rng(seed);
  for (const f of [3100, 4200, 5400, 6800]) {
    tone(ctx, dest, t + rand() * 0.012, { type: "sine", freq: f * (0.98 + rand() * 0.04), dur: 0.14, peak: peak * 0.16, a: 0.002, r: 0.12 });
  }
}

function makeBus(ctx: BaseAudioContext): AudioNode {
  const input = ctx.createGain();
  input.gain.value = 1;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 5.5;
  comp.attack.value = 0.005;
  comp.release.value = 0.14;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -3;
  limit.knee.value = 0.5;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  limit.release.value = 0.08;
  const out = ctx.createGain();
  // Moderate master: room for the limiter, never jump-scare loud.
  out.gain.value = 0.62;
  input.connect(comp).connect(limit).connect(out).connect(ctx.destination);
  return input;
}

function present(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Circus ta-da: low hit, then a bright major stab, then sparkle + jingle.
  pinkBurst(ctx, dest, t, { dur: 0.16, peak: 0.4, type: "lowpass", from: 280, to: 90, seed: 11 });
  tone(ctx, dest, t, { type: "triangle", freq: 130.8, dur: 0.22, peak: 0.22, a: 0.006, r: 0.16 });
  const stab = t + 0.1;
  for (const [f, p] of [
    [523.25, 0.28],
    [659.25, 0.26],
    [783.99, 0.24],
    [1046.5, 0.22],
  ] as const) {
    tone(ctx, dest, stab, { type: "triangle", freq: f, dur: 0.42, peak: p, a: 0.008, s: p * 0.4, r: 0.32 });
    tone(ctx, dest, stab, { type: "sine", freq: f * 2, dur: 0.28, peak: p * 0.12, a: 0.006, r: 0.22 });
  }
  const sparkle = [1568, 2093, 2637, 3136, 3520, 4186];
  sparkle.forEach((f, i) => chime(ctx, dest, stab + 0.16 + i * 0.07, f, 0.45, 0.11 - i * 0.008));
  [0.28, 0.42, 0.54, 0.66, 0.8, 0.96].forEach((dt, i) => jingleBurst(ctx, dest, t + dt, 100 + i * 17, 0.2));
}

function shortcut(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  noiseBurst(ctx, dest, t, { dur: 0.55, peak: 0.42, type: "bandpass", from: 280, to: 2400, q: 1.1, seed: 21, a: 0.04, r: 0.22 });
  noiseBurst(ctx, dest, t + 0.08, { dur: 0.4, peak: 0.2, type: "highpass", from: 1800, to: 4000, seed: 22, a: 0.05 });
  tone(ctx, dest, t + 0.22, { type: "sawtooth", freq: 220, end: 1800, dur: 0.32, peak: 0.16, a: 0.02, r: 0.1 });
  tone(ctx, dest, t + 0.28, { type: "square", freq: 440, end: 2200, dur: 0.26, peak: 0.07, a: 0.015, r: 0.08 });
  // Zipper teeth: a rapid rising tick train.
  for (let i = 0; i < 14; i += 1) {
    const tt = t + 0.3 + i * 0.018;
    tone(ctx, dest, tt, { type: "square", freq: 900 + i * 140, dur: 0.03, peak: 0.06, a: 0.001, r: 0.02 });
  }
}

function ice(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Icy tinkle, then a wobbly slide-whistle down, then a second little slip.
  chime(ctx, dest, t, 2794, 0.25, 0.1);
  chime(ctx, dest, t + 0.05, 3520, 0.22, 0.08);
  noiseBurst(ctx, dest, t, { dur: 0.2, peak: 0.18, type: "highpass", from: 5000, to: 2000, seed: 31, a: 0.005 });
  vibratoTone(ctx, dest, t + 0.08, { type: "sine", freq: 1680, end: 420, dur: 0.85, peak: 0.28, rate: 8, depth: 42, a: 0.03, r: 0.2 });
  vibratoTone(ctx, dest, t + 0.1, { type: "triangle", freq: 840, end: 210, dur: 0.85, peak: 0.12, rate: 8, depth: 20, a: 0.03, r: 0.2 });
  vibratoTone(ctx, dest, t + 0.7, { type: "sine", freq: 980, end: 280, dur: 0.45, peak: 0.16, rate: 11, depth: 28, a: 0.02, r: 0.16 });
  noiseBurst(ctx, dest, t + 0.72, { dur: 0.22, peak: 0.12, type: "bandpass", from: 2400, to: 800, q: 1.4, seed: 32 });
}

function drift(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Soft snow puff, a dull thud, then a classic sad trombone.
  pinkBurst(ctx, dest, t, { dur: 0.32, peak: 0.5, type: "lowpass", from: 700, to: 140, seed: 41, a: 0.02 });
  noiseBurst(ctx, dest, t + 0.12, { dur: 0.16, peak: 0.35, type: "lowpass", from: 220, to: 60, seed: 42, a: 0.006 });
  tone(ctx, dest, t + 0.12, { type: "sine", freq: 80, end: 46, dur: 0.2, peak: 0.3, a: 0.006, r: 0.14 });
  const notes = [349.23, 329.63, 311.13, 277.18];
  notes.forEach((f, i) => {
    const tt = t + 0.32 + i * 0.22;
    const end = i < notes.length - 1 ? notes[i + 1]! : 233.08;
    vibratoTone(ctx, dest, tt, { type: "sawtooth", freq: f, end, dur: 0.28, peak: 0.2, rate: 5.5, depth: 6, a: 0.02, r: 0.1 });
    tone(ctx, dest, tt, { type: "triangle", freq: f * 0.5, end: end * 0.5, dur: 0.28, peak: 0.1, a: 0.02, r: 0.1 });
    // Muted horn body.
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 3.5;
    bp.frequency.setValueAtTime(900, tt);
    bp.frequency.exponentialRampToValueAtTime(500, tt + 0.24);
    const g = gainEnv(ctx, tt, 0.28, { peak: 0.16, a: 0.02, r: 0.1 });
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f, tt);
    osc.frequency.exponentialRampToValueAtTime(end, tt + 0.26);
    osc.connect(bp).connect(g).connect(dest);
    osc.start(tt);
    osc.stop(tt + 0.3);
  });
}

function coal(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Heavy clunk, then a muted-trumpet wah-wah (not a sad trombone).
  tone(ctx, dest, t, { type: "sine", freq: 70, end: 38, dur: 0.22, peak: 0.42, a: 0.004, r: 0.16 });
  tone(ctx, dest, t, { type: "square", freq: 92, end: 50, dur: 0.1, peak: 0.12, a: 0.002, r: 0.08 });
  pinkBurst(ctx, dest, t, { dur: 0.18, peak: 0.45, type: "lowpass", from: 320, to: 70, seed: 51, a: 0.003 });
  noiseBurst(ctx, dest, t + 0.015, { dur: 0.08, peak: 0.2, type: "bandpass", from: 1800, to: 600, q: 1.2, seed: 52, a: 0.001 });
  const wahs: [number, number][] = [
    [233.08, 0.28],
    [196.0, 0.58],
  ];
  for (const [freq, at] of wahs) {
    const tt = t + at;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(600, tt);
    bp.frequency.exponentialRampToValueAtTime(1800, tt + 0.12);
    bp.frequency.exponentialRampToValueAtTime(700, tt + 0.32);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    const g = gainEnv(ctx, tt, 0.38, { peak: 0.22, a: 0.02, s: 0.14, r: 0.16 });
    osc.connect(bp).connect(lp).connect(g).connect(dest);
    osc.start(tt);
    osc.stop(tt + 0.4);
    tone(ctx, dest, tt, { type: "triangle", freq: freq * 2, dur: 0.3, peak: 0.05, a: 0.02, r: 0.16 });
  }
}

function trap(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Tight spring boing, then a cartoon crash.
  const boing = (tt: number, freq: number, peak: number, dur: number) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, tt);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.35, tt + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(18, tt);
    lfo.frequency.exponentialRampToValueAtTime(6, tt + dur);
    const lfoG = ctx.createGain();
    lfoG.gain.setValueAtTime(freq * 0.25, tt);
    lfoG.gain.exponentialRampToValueAtTime(8, tt + dur);
    lfo.connect(lfoG).connect(osc.frequency);
    const g = gainEnv(ctx, tt, dur, { peak, a: 0.004, r: dur * 0.6 });
    osc.connect(g).connect(dest);
    lfo.start(tt);
    lfo.stop(tt + dur + 0.02);
    osc.start(tt);
    osc.stop(tt + dur + 0.02);
  };
  boing(t, 420, 0.34, 0.45);
  boing(t + 0.02, 840, 0.12, 0.3);
  const crash = t + 0.32;
  pinkBurst(ctx, dest, crash, { dur: 0.55, peak: 0.42, type: "lowpass", from: 900, to: 180, seed: 61, a: 0.004 });
  noiseBurst(ctx, dest, crash, { dur: 0.7, peak: 0.32, type: "highpass", from: 3000, to: 1200, seed: 62, a: 0.003, r: 0.5 });
  noiseBurst(ctx, dest, crash, { dur: 0.35, peak: 0.22, type: "bandpass", from: 5500, to: 2000, q: 0.8, seed: 63, a: 0.002 });
  tone(ctx, dest, crash, { type: "sine", freq: 62, end: 36, dur: 0.28, peak: 0.28, a: 0.004, r: 0.2 });
  tone(ctx, dest, crash + 0.02, { type: "triangle", freq: 196, end: 90, dur: 0.22, peak: 0.1, a: 0.003, r: 0.16 });
}

function snowball(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Cartoon wind-up, a short throw whoosh, then a wet splat.
  for (let i = 0; i < 7; i += 1) {
    const tt = t + i * 0.055;
    const freq = 180 + i * i * 18;
    tone(ctx, dest, tt, { type: "triangle", freq, end: freq * 1.4, dur: 0.07, peak: 0.09 + i * 0.012, a: 0.005, r: 0.03 });
  }
  noiseBurst(ctx, dest, t + 0.28, { dur: 0.28, peak: 0.32, type: "bandpass", from: 400, to: 2200, q: 1.3, seed: 71, a: 0.03, r: 0.1 });
  const splat = t + 0.5;
  tone(ctx, dest, splat, { type: "sine", freq: 110, end: 48, dur: 0.22, peak: 0.36, a: 0.004, r: 0.16 });
  pinkBurst(ctx, dest, splat, { dur: 0.28, peak: 0.5, type: "lowpass", from: 1400, to: 180, seed: 72, a: 0.004 });
  noiseBurst(ctx, dest, splat, { dur: 0.2, peak: 0.28, type: "bandpass", from: 1800, to: 400, q: 0.9, seed: 73, a: 0.003 });
  // Little drips after the splat.
  tone(ctx, dest, splat + 0.16, { type: "sine", freq: 320, end: 140, dur: 0.1, peak: 0.1, a: 0.003, r: 0.07 });
  tone(ctx, dest, splat + 0.26, { type: "sine", freq: 240, end: 110, dur: 0.1, peak: 0.07, a: 0.003, r: 0.07 });
}

function boost(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  pinkBurst(ctx, dest, t, { dur: 0.14, peak: 0.4, type: "lowpass", from: 400, to: 120, seed: 81, a: 0.005 });
  tone(ctx, dest, t, { type: "sawtooth", freq: 80, end: 50, dur: 0.16, peak: 0.16, a: 0.006, r: 0.1 });
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(110, t + 0.08);
  osc.frequency.exponentialRampToValueAtTime(1400, t + 0.7);
  osc.frequency.exponentialRampToValueAtTime(700, t + 1.05);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 2;
  bp.frequency.setValueAtTime(400, t + 0.08);
  bp.frequency.exponentialRampToValueAtTime(2800, t + 0.7);
  bp.frequency.exponentialRampToValueAtTime(900, t + 1.05);
  const g = gainEnv(ctx, t + 0.08, 1.0, { peak: 0.14, a: 0.06, s: 0.1, r: 0.28 });
  osc.connect(bp).connect(g).connect(dest);
  osc.start(t + 0.08);
  osc.stop(t + 1.12);
  noiseBurst(ctx, dest, t + 0.1, { dur: 0.95, peak: 0.38, type: "bandpass", from: 300, to: 2600, q: 1.1, seed: 82, a: 0.05, r: 0.25 });
  noiseBurst(ctx, dest, t + 0.55, { dur: 0.45, peak: 0.12, type: "highpass", from: 4000, to: 1500, seed: 83, a: 0.04 });
}

function shield(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  const notes = [659.25, 830.61, 987.77, 1318.5, 1661.2];
  notes.forEach((f, i) => {
    chime(ctx, dest, t + i * 0.045, f, 0.55, 0.12 - i * 0.01);
    tone(ctx, dest, t + i * 0.045, { type: "sine", freq: f * 1.5, dur: 0.4, peak: 0.04, a: 0.01, r: 0.3 });
  });
  noiseBurst(ctx, dest, t, { dur: 0.4, peak: 0.12, type: "highpass", from: 6000, to: 2500, seed: 91, a: 0.02 });
  // Soft cartoon bonk.
  const bonk = t + 0.38;
  tone(ctx, dest, bonk, { type: "sine", freq: 392, end: 280, dur: 0.22, peak: 0.26, a: 0.003, r: 0.18 });
  tone(ctx, dest, bonk, { type: "triangle", freq: 784, end: 560, dur: 0.16, peak: 0.12, a: 0.003, r: 0.12 });
  tone(ctx, dest, bonk + 0.03, { type: "sine", freq: 196, end: 140, dur: 0.2, peak: 0.1, a: 0.004, r: 0.14 });
  pinkBurst(ctx, dest, bonk, { dur: 0.1, peak: 0.16, type: "bandpass", from: 1200, to: 500, q: 2, seed: 92, a: 0.002 });
}

function formant(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  opts: {
    dur: number;
    pitch: number;
    endPitch?: number;
    f1: number;
    f2: number;
    endF1?: number;
    endF2?: number;
    voiced: number;
    breath: number;
    seed: number;
  },
): void {
  const src = ctx.createOscillator();
  src.type = "sawtooth";
  src.frequency.setValueAtTime(opts.pitch, t);
  if (opts.endPitch) src.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endPitch), t + opts.dur);
  const noise = ctx.createBufferSource();
  noise.buffer = buzzBuffer(ctx, opts.dur + 0.05, opts.seed);
  const mix = ctx.createGain();
  const v = ctx.createGain();
  v.gain.value = opts.voiced;
  const b = ctx.createGain();
  b.gain.value = opts.breath;
  src.connect(v).connect(mix);
  noise.connect(b).connect(mix);
  const f1 = ctx.createBiquadFilter();
  f1.type = "bandpass";
  f1.Q.value = 8;
  f1.frequency.setValueAtTime(opts.f1, t);
  if (opts.endF1) f1.frequency.exponentialRampToValueAtTime(opts.endF1, t + opts.dur * 0.5);
  const f2 = ctx.createBiquadFilter();
  f2.type = "bandpass";
  f2.Q.value = 8;
  f2.frequency.setValueAtTime(opts.f2, t);
  if (opts.endF2) f2.frequency.exponentialRampToValueAtTime(opts.endF2, t + opts.dur * 0.5);
  const g1 = ctx.createGain();
  g1.gain.value = 1;
  const g2 = ctx.createGain();
  g2.gain.value = 0.7;
  const out = gainEnv(ctx, t, opts.dur, { peak: 1, a: 0.02, s: 0.7, r: Math.min(0.12, opts.dur * 0.4) });
  mix.connect(f1).connect(g1).connect(out);
  mix.connect(f2).connect(g2).connect(out);
  out.connect(dest);
  src.start(t);
  src.stop(t + opts.dur + 0.02);
  noise.start(t);
  noise.stop(t + opts.dur + 0.02);
}

function elf(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Wordless villain laugh: "mwa" then three pitched "ha"s.
  formant(ctx, dest, t, {
    dur: 0.28,
    pitch: 140,
    endPitch: 170,
    f1: 320,
    endF1: 700,
    f2: 800,
    endF2: 1100,
    voiced: 0.22,
    breath: 0.06,
    seed: 101,
  });
  const has: [number, number, number][] = [
    [0.34, 300, 0.26],
    [0.62, 250, 0.24],
    [0.9, 200, 0.3],
  ];
  has.forEach(([at, pitch, dur], i) => {
    // A little 'h' puff before the vowel.
    noiseBurst(ctx, dest, t + at, { dur: 0.05, peak: 0.16, type: "bandpass", from: 1800, to: 1200, q: 1, seed: 110 + i, a: 0.005 });
    formant(ctx, dest, t + at + 0.03, {
      dur,
      pitch,
      endPitch: pitch * 0.82,
      f1: 800,
      f2: 1400,
      endF1: 700,
      endF2: 1200,
      voiced: 0.2,
      breath: 0.1,
      seed: 120 + i,
    });
  });
  // A tiny mischievous tail note, not a word.
  tone(ctx, dest, t + 1.22, { type: "triangle", freq: 880, end: 1320, dur: 0.16, peak: 0.08, a: 0.01, r: 0.1 });
}

function roll(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  const rand = rng(201);
  // Shake in the cup.
  for (let i = 0; i < 11; i += 1) {
    const tt = t + 0.02 + i * (0.038 + rand() * 0.02);
    const from = 900 + rand() * 1800;
    noiseBurst(ctx, dest, tt, {
      dur: 0.035 + rand() * 0.02,
      peak: 0.16 + rand() * 0.08,
      type: "bandpass",
      from,
      to: from * (0.7 + rand() * 0.4),
      q: 1.8,
      seed: 210 + i,
      a: 0.001,
      r: 0.025,
    });
    tone(ctx, dest, tt, { type: "square", freq: 600 + rand() * 900, dur: 0.02, peak: 0.04, a: 0.001, r: 0.015 });
  }
  // Two dice hit the table.
  const clack = (tt: number, seed: number) => {
    tone(ctx, dest, tt, { type: "sine", freq: 180, end: 90, dur: 0.08, peak: 0.22, a: 0.001, r: 0.06 });
    noiseBurst(ctx, dest, tt, { dur: 0.07, peak: 0.28, type: "bandpass", from: 2200, to: 800, q: 1.4, seed, a: 0.001, r: 0.05 });
    tone(ctx, dest, tt, { type: "triangle", freq: 1400, end: 700, dur: 0.04, peak: 0.08, a: 0.001, r: 0.03 });
  };
  clack(t + 0.52, 230);
  clack(t + 0.64, 231);
}

function finish(ctx: BaseAudioContext, dest: AudioNode, t: number): void {
  // Short brass fanfare plus sleigh bells.
  const line: [number, number, number][] = [
    [0, 392.0, 0.16],
    [0.14, 523.25, 0.16],
    [0.28, 659.25, 0.16],
    [0.42, 783.99, 0.55],
  ];
  for (const [at, f, dur] of line) {
    const tt = t + at;
    tone(ctx, dest, tt, { type: "sawtooth", freq: f, dur, peak: 0.16, a: 0.012, s: 0.1, r: dur * 0.4 });
    tone(ctx, dest, tt, { type: "triangle", freq: f * 2, dur, peak: 0.08, a: 0.012, r: dur * 0.4 });
    tone(ctx, dest, tt, { type: "sine", freq: f * 0.5, dur, peak: 0.1, a: 0.012, r: dur * 0.4 });
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.2;
    bp.frequency.value = 1200;
    const g = gainEnv(ctx, tt, dur, { peak: 0.1, a: 0.012, r: dur * 0.4 });
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = f;
    osc.connect(bp).connect(g).connect(dest);
    osc.start(tt);
    osc.stop(tt + dur + 0.02);
  }
  // Final major flourish.
  for (const f of [523.25, 659.25, 783.99, 1046.5]) {
    tone(ctx, dest, t + 0.42, { type: "triangle", freq: f, dur: 0.7, peak: 0.12, a: 0.02, s: 0.07, r: 0.4 });
  }
  const bells = [0.02, 0.16, 0.3, 0.44, 0.54, 0.64, 0.78, 0.92, 1.06, 1.2, 1.34];
  bells.forEach((at, i) => jingleBurst(ctx, dest, t + at, 300 + i * 13, i === 3 || i === 6 ? 0.26 : 0.18));
}

const BUILDERS: Record<SoundId, (ctx: BaseAudioContext, dest: AudioNode, t: number) => void> = {
  present,
  shortcut,
  ice,
  drift,
  coal,
  trap,
  snowball,
  boost,
  shield,
  elf,
  roll,
  finish,
};

export function scheduleSound(ctx: BaseAudioContext, id: SoundId, t = 0): number {
  const dest = makeBus(ctx);
  BUILDERS[id](ctx, dest, t + 0.01);
  return SOUND_BUDGET[id];
}

function db(x: number): number {
  return 20 * Math.log10(Math.max(1e-9, x));
}

export function measureBuffer(id: SoundId, buffer: AudioBuffer, floor = 0.001): SoundMetrics {
  let peak = 0;
  let sumSq = 0;
  let n = 0;
  let gatedSq = 0;
  let gatedN = 0;
  let last = 0;
  const chans = buffer.numberOfChannels;
  const length = buffer.length;
  const channels: Float32Array[] = [];
  for (let c = 0; c < chans; c += 1) channels.push(buffer.getChannelData(c));
  for (let i = 0; i < length; i += 1) {
    let s = 0;
    for (let c = 0; c < chans; c += 1) s = Math.max(s, Math.abs(channels[c]![i]!));
    peak = Math.max(peak, s);
    sumSq += s * s;
    n += 1;
    if (s > 0.02) {
      gatedSq += s * s;
      gatedN += 1;
    }
    if (s > floor) last = i;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, n));
  const gatedRms = Math.sqrt(gatedSq / Math.max(1, gatedN));
  return {
    id,
    duration: (last + 1) / buffer.sampleRate,
    peak,
    peakDb: db(peak),
    rms,
    rmsDb: db(rms),
    gatedRms,
    gatedRmsDb: db(gatedRms),
  };
}

function eachSample(buffer: AudioBuffer, fn: (s: number) => number): void {
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) data[i] = fn(data[i]!);
  }
}

function softLimit(sample: number, ceiling: number): number {
  let s = sample;
  const a = Math.abs(s);
  if (a > ceiling) {
    const extra = a - ceiling;
    s = Math.sign(s) * (ceiling + extra / (1 + extra / Math.max(1e-6, 1 - ceiling)));
  }
  if (s > 0.98) s = 0.98;
  if (s < -0.98) s = -0.98;
  return s;
}

/** Pull down tall peaks so makeup gain can bring the body of the sound up. */
function tameCrest(buffer: AudioBuffer, maxCrestDb: number): void {
  const m = measureBuffer("present", buffer, 0.0008);
  if (m.gatedRms < 1e-6) return;
  const maxCrest = 10 ** (maxCrestDb / 20);
  const threshold = m.gatedRms * maxCrest;
  if (m.peak <= threshold) return;
  eachSample(buffer, (s) => {
    const a = Math.abs(s);
    if (a <= threshold) return s;
    return Math.sign(s) * (threshold + (a - threshold) / 3);
  });
}

function loudnessMatch(buffer: AudioBuffer): void {
  const targetGated = 10 ** (-15 / 20);
  const ceiling = 10 ** (-1.2 / 20);
  for (let pass = 0; pass < 3; pass += 1) {
    tameCrest(buffer, 11);
    const m = measureBuffer("present", buffer, 0.0008);
    if (m.gatedRms < 1e-6) return;
    let gain = targetGated / m.gatedRms;
    // Keep a single-pass jump modest so the limiter does not crush transients into noise.
    gain = Math.min(Math.max(gain, 0.4), 2.8);
    eachSample(buffer, (s) => softLimit(s * gain, ceiling));
  }
}

/** Render one cue, then gain-match and peak-limit so the set plays evenly. */
export async function renderSound(id: SoundId, sampleRate = 44100): Promise<{ buffer: AudioBuffer; metrics: SoundMetrics }> {
  const Ctor = OfflineAudioContext;
  const seconds = SOUND_BUDGET[id];
  const offline = new Ctor(2, Math.ceil(sampleRate * seconds), sampleRate);
  scheduleSound(offline, id, 0);
  const raw = await offline.startRendering();
  loudnessMatch(raw);
  const metrics = measureBuffer(id, raw, 0.0008);
  return { buffer: raw, metrics };
}

export function encodeWav(buffer: AudioBuffer): ArrayBuffer {
  const chans = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const length = buffer.length;
  const bytes = length * chans * 2;
  const out = new ArrayBuffer(44 + bytes);
  const view = new DataView(out);
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(o + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, chans, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * chans * 2, true);
  view.setUint16(32, chans * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, bytes, true);
  const channels = Array.from({ length: chans }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < chans; c += 1) {
      const s = Math.max(-1, Math.min(1, channels[c]![i]!));
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return out;
}
