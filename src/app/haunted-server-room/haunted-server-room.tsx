"use client";

// Self-contained team game. No network, no audio files, no extra libraries.
//
// Answers are SHA-256 hashes, not plain text. To change one:
//   1. Normalize: lowercase, trim, delete every character that is not a-z or 0-9.
//   2. Hash that string with SHA-256 and paste the hex into answerHash below.
//      node -e "console.log(require('crypto').createHash('sha256').update(NORMALIZED).digest('hex'))"
// Puzzle hashes live on each entry in PUZZLES. The final code hash is EXORCISM.answerHash.
// codePiece is shown after a correct answer. Add a puzzle by appending to PUZZLES.

import { useEffect, useRef, useState } from "react";

type Tone = "dim" | "text" | "warn" | "good" | "input" | "hint" | "accent";

type LogItem = { text: string; tone: Tone };

type LogLine = LogItem & { id: number };

type Puzzle = {
  id: string;
  title: string;
  text: string;
  /** Optional single line shown large, for ciphers and bit groups. */
  mono?: string;
  /** Letter and bit pairs shown on the puzzle. Array order is the display order. */
  chart?: readonly { letter: string; bits: string }[];
  /** Extra plain sentence under the puzzle text. */
  note?: string;
  bullets?: string[];
  question?: string;
  codeLines?: string[];
  hints: readonly [string, string];
  /** SHA-256 hex of the normalized answer. */
  answerHash: string;
  codePiece: string;
};

type Particle = {
  id: number;
  char: string;
  left: number;
  top: number;
  delay: number;
  duration: number;
  size: number;
};

type Overlay = { kicker: string; piece: string; note: string } | null;

type Phase = "boot" | "title" | "play" | "victory";

type ResetMode = "off" | "dialog" | "typed";

type GameState = {
  phase: Phase;
  bootRun: number;
  bootLines: string[];
  storyText: string;
  storyDone: boolean;
  teamDraft: string;
  teamName: string;
  teamError: string;
  startedAt: number | null;
  endedAt: number | null;
  now: number;
  puzzleIndex: number;
  hintsRevealed: number[];
  freeHintUsed: boolean;
  collected: string[];
  log: LogLine[];
  nextLogId: number;
  input: string;
  soundOn: boolean;
  busy: boolean;
  overlay: Overlay;
  wrongCursor: number;
  resetMode: ResetMode;
  konamiGlitch: boolean;
  konamiMessage: string;
  flash: "ok" | "bad" | null;
  confetti: Particle[];
  copied: boolean;
  copyNote: string;
  announcement: string;
};

const STORY =
  "The data center is haunted. Something is running on the servers that nobody deployed. Solve 4 puzzles, collect the code pieces, and exorcise the rogue process.";

const GHOST_ART = [
  "        ___",
  "      _/o o\\_",
  "     /   ^   \\",
  "    |  \\___/  |",
  "     \\  ___  /",
  "      '-----'",
].join("\n");

const BOOT_LINES: Array<{ text: string; tone: Tone }> = [
  { text: "HAUNTED RACK BIOS 1.13", tone: "dim" },
  { text: "Memory check ........................ 640K OK", tone: "text" },
  { text: "Detecting drives .................... /dev/haunted0", tone: "text" },
  { text: "Loading kernel ...................... HauntedOS 6.6.6", tone: "text" },
  { text: "[  OK  ] Started rack-lights.service", tone: "text" },
  { text: "[  OK  ] Mounted /srv/logs", tone: "text" },
  { text: "[ WARN ] Process has no parent", tone: "warn" },
  { text: "[ WARN ] Binary signed by nobody", tone: "warn" },
  { text: "WARNING: unknown process detected", tone: "warn" },
];

const WRONG_REPLIES = [
  "That is not the answer. The ghost tilts its head and waits.",
  "Nope. The server fans spin a little faster.",
  "Wrong answer. A sticky note appears: try again.",
  "Not quite. Somewhere, a keyboard types boo on its own.",
  "The logs flicker. That guess did not land.",
  "Access denied. The ghost offers you a cold cup of coffee.",
  "Incorrect. The cable pile looks disappointed.",
  "That did not work. The cursor blinks. It can wait.",
];

const TARGET_SECONDS = 30 * 60;
const HINT_PENALTY_SECONDS = 120;

const PUZZLES: Puzzle[] = [
  {
    id: "cipher",
    title: "The Cipher",
    text: "A ghost left a message in the logs. Each letter was shifted forward by 3 places. Shift every letter back 3 to decode it:",
    mono: "JKRVW",
    hints: [
      "This is a Caesar cipher. J becomes G.",
      "Move each letter 3 steps earlier in the alphabet: J, K, R, V, W.",
    ],
    answerHash: "ead6ef03d61ee60c533d6d450c50a1e559a8a37f6b796a4094cd0dac6b744428",
    codePiece: "K",
  },
  {
    id: "daemon",
    title: "The Daemon",
    text: "A daemon is speaking in binary. Match each group in the message to a letter in the chart.",
    mono: "01000100 01000001 01000101 01001101 01001111 01001110",
    chart: [
      { letter: "A", bits: "01000001" },
      { letter: "D", bits: "01000100" },
      { letter: "E", bits: "01000101" },
      { letter: "M", bits: "01001101" },
      { letter: "N", bits: "01001110" },
      { letter: "O", bits: "01001111" },
    ],
    hints: [
      "Each group of 8 bits is one ASCII character. 01000001 is A.",
      "The first one, 01000100, is 68 in decimal, which is D.",
    ],
    answerHash: "f77b12a53ece5f6b7050800bbdbf8cc5ebe87f1b1387cf739f243e43e2ce886b",
    codePiece: "I",
  },
  {
    id: "racks",
    title: "The Haunted Racks",
    text: "Four ghosts haunt four servers: Alpha, Bravo, Charlie, and Delta. Each ghost haunts exactly one server. The ghosts are Banshee, Poltergeist, Wraith, and Ghoul.",
    bullets: [
      "The Poltergeist does not haunt Alpha, Bravo or Delta.",
      "The Ghoul does not haunt Alpha. The Ghoul's server comes later in the alphabet than the Wraith's server.",
      "The Banshee does not haunt Bravo or Delta.",
    ],
    question: "Which ghost haunts Bravo?",
    hints: [
      "Start with the Poltergeist. Only one server is left for it.",
      "Banshee ends up on Alpha. Wraith and Ghoul share Bravo and Delta. Who comes first alphabetically?",
    ],
    answerHash: "28ca48ae89e86fd2d4ba5510c187bdd832f89c6cdc40651585b7df677117a45a",
    codePiece: "L",
  },
  {
    id: "bug",
    title: "The Bug",
    text: 'This script should print Boo once for each of the 6 ghosts. But the script is haunted. How many times does it actually print Boo?',
    codeLines: ["ghosts = 6", "for i in range(1, ghosts):", '    print("Boo!")'],
    hints: [
      "In Python, range(1, 6) starts at 1 and stops before 6.",
      "Count the values: 1, 2, 3, 4, 5.",
    ],
    answerHash: "ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d",
    codePiece: "L",
  },
];

/** Final gate. Separate from the code pieces so it can be changed on its own. */
const EXORCISM = {
  answerHash: "2bda9b4dfbabfdb17cd74d827768da5198ae2b8155002a494524bbeaf6f5cdba",
  hint: "The four code pieces, in the order you found them, are the whole code. No number is needed.",
};

const KONAMI = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
];

function createState(soundOn = false, bootRun = 0): GameState {
  return {
    phase: "boot",
    bootRun,
    bootLines: [],
    storyText: "",
    storyDone: false,
    teamDraft: "",
    teamName: "",
    teamError: "",
    startedAt: null,
    endedAt: null,
    now: 0,
    puzzleIndex: 0,
    hintsRevealed: PUZZLES.map(() => 0),
    freeHintUsed: false,
    collected: [],
    log: [],
    nextLogId: 1,
    input: "",
    soundOn,
    busy: false,
    overlay: null,
    wrongCursor: 0,
    resetMode: "off",
    konamiGlitch: false,
    konamiMessage: "",
    flash: null,
    confetti: [],
    copied: false,
    copyNote: "",
    announcement: "",
  };
}

function normalizeAnswer(raw: string): string {
  return raw.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}

function commandKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ").replace(/["']/g, "");
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

function hintsUsed(state: GameState): number {
  return state.hintsRevealed.reduce((sum, count) => sum + count, 0);
}

function rawSeconds(state: GameState): number {
  if (state.startedAt == null) return 0;
  const end = state.endedAt ?? state.now;
  return Math.max(0, Math.floor((end - state.startedAt) / 1000));
}

function scoreSeconds(state: GameState): number {
  return rawSeconds(state) + hintsUsed(state) * HINT_PENALTY_SECONDS;
}

/**
 * Results checksum so a host can spot a made-up card.
 * Payload: team name + "|" + raw time + "|" + hints used + "|" + penalty time + "|" + final score time.
 * Times are the exact clock strings on the card (MM:SS, or H:MM:SS past an hour).
 * Algorithm: FNV-1a 32-bit, printed as SRV- plus 8 uppercase hex digits.
 */
function verificationCode(
  teamName: string,
  rawLabel: string,
  hintCount: number,
  penaltyLabel: string,
  finalLabel: string,
): string {
  const payload = `${teamName}|${rawLabel}|${hintCount}|${penaltyLabel}|${finalLabel}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `SRV-${(hash >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

function resultsBlock(state: GameState): string {
  const hintCount = hintsUsed(state);
  const rawLabel = formatDuration(rawSeconds(state));
  const penaltyLabel = formatDuration(hintCount * HINT_PENALTY_SECONDS);
  const finalLabel = formatDuration(scoreSeconds(state));
  const code = verificationCode(state.teamName, rawLabel, hintCount, penaltyLabel, finalLabel);
  return [
    "The Haunted Server Room",
    `Team name: ${state.teamName}`,
    `Raw time: ${rawLabel}`,
    `Hints used: ${hintCount}`,
    `Penalty time: ${penaltyLabel}`,
    `FINAL SCORE TIME: ${finalLabel}`,
    `Verification: ${code}`,
  ].join("\n");
}

function append(state: GameState, items: LogItem[]): GameState {
  let id = state.nextLogId;
  const added = items.map((item) => ({ ...item, id: id++ }));
  return {
    ...state,
    log: state.log.concat(added).slice(-300),
    nextLogId: id,
    announcement: items.map((item) => item.text).join(" "),
  };
}

function isExorcism(state: GameState): boolean {
  return state.puzzleIndex >= PUZZLES.length;
}

function puzzleIntro(index: number): LogItem[] {
  const puzzle = PUZZLES[index];
  const lines: LogItem[] = [];
  if (index === 0) {
    lines.push(
      { text: "Clock started. Target is 30:00. The game keeps going after that.", tone: "dim" },
      { text: "Type help for commands. Type hint if you need one. Each hint adds 2:00.", tone: "dim" },
    );
  }
  lines.push({
    text: `Puzzle ${index + 1} of ${PUZZLES.length}: ${puzzle.title}. Read it above, then type your answer.`,
    tone: "accent",
  });
  return lines;
}

function exorcismIntro(pieces: string[]): LogItem[] {
  return [
    { text: `All ${PUZZLES.length} servers are exorcised.`, tone: "good" },
    { text: `Collected code: ${pieces.join(" ")}`, tone: "accent" },
    { text: "Enter the exorcism code.", tone: "warn" },
    { text: "Type the code to stop the rogue process.", tone: "text" },
  ];
}

function helpLines(exorcism: boolean): LogItem[] {
  return [
    { text: "Commands", tone: "accent" },
    { text: "help     show this list", tone: "text" },
    {
      text: exorcism ? "hint     one free hint, no time added" : "hint     next hint (adds 2:00 each)",
      tone: "text",
    },
    { text: "status   time, hints, and code pieces", tone: "text" },
    { text: "clear    clear the terminal", tone: "text" },
    { text: "mute     turn sound off", tone: "text" },
    { text: "unmute   turn sound on", tone: "text" },
    { text: "reset    restart the game", tone: "text" },
    { text: "Type an answer and press Enter.", tone: "dim" },
  ];
}

function statusLines(state: GameState): LogItem[] {
  const hintCount = hintsUsed(state);
  const raw = rawSeconds(state);
  const penalty = hintCount * HINT_PENALTY_SECONDS;
  const where = isExorcism(state)
    ? "Final terminal: enter the exorcism code."
    : `Puzzle ${state.puzzleIndex + 1} of ${PUZZLES.length}: ${PUZZLES[state.puzzleIndex].title}`;
  const lines: LogItem[] = [
    { text: where, tone: "accent" },
    { text: `Servers exorcised: ${state.collected.length}/${PUZZLES.length}`, tone: "text" },
    { text: `Time: ${formatDuration(raw)}`, tone: "text" },
    { text: "Target: 30:00", tone: "dim" },
    { text: `Hints used: ${hintCount}`, tone: "text" },
    { text: `Penalty time: ${formatDuration(penalty)}`, tone: "warn" },
    { text: `Score time: ${formatDuration(raw + penalty)}`, tone: "good" },
    {
      text: `Collected code: ${state.collected.length ? state.collected.join(" ") : "(none yet)"}`,
      tone: "accent",
    },
  ];
  if (state.freeHintUsed) lines.push({ text: "Free hint: used", tone: "dim" });
  return lines;
}

function line(text: string, tone: Tone = "text"): LogItem[] {
  return [{ text, tone }];
}

function readCommandFile(key: string): string | null {
  const prefixes = ["cat ", "less ", "more ", "head ", "tail "];
  for (const prefix of prefixes) {
    if (key.startsWith(prefix)) return key.slice(prefix.length).trim().replace(/^\.\//, "");
  }
  return null;
}

function matchEasterEgg(key: string): LogItem[] | null {
  if (key === "sudo" || key.startsWith("sudo ")) {
    return line("Nice try. The ghosts already have root.", "warn");
  }
  if (key === "ls" || key === "ls -la" || key === "ls -l" || key === "dir") {
    return [
      { text: "haunted.log", tone: "text" },
      { text: "poltergeist.sh", tone: "text" },
      { text: "do_not_open.txt", tone: "warn" },
      { text: "core.dump", tone: "dim" },
      { text: "README.boo", tone: "text" },
    ];
  }
  const file = readCommandFile(key);
  if (file != null) {
    if (file === "") return line("Name a file. ls will list them.", "dim");
    if (file === "do_not_open.txt") return line("You opened it. Of course you opened it.", "warn");
    if (file === "haunted.log") {
      return line("03:33:03 process with no name is still running. Deployed by: nobody.", "warn");
    }
    if (file === "poltergeist.sh") {
      return [
        { text: "#!/bin/bash", tone: "dim" },
        { text: "# This script moves your mouse. It already ran.", tone: "text" },
      ];
    }
    if (file === "core.dump") return line("The dump is just the word boo, over and over.", "dim");
    if (file === "readme.boo") return line("Welcome to the haunted server room. Type help.", "text");
    return line("No such file. The ghost may have moved it.", "dim");
  }
  if (key === "whoami") return line("A mortal with commit access.");
  if (key === "rm -rf /" || key === "rm -rf /*" || key.startsWith("rm -rf")) {
    return line("The ghosts laughed. Command blocked.", "warn");
  }
  if (key === "ping ghost" || key === "ping ghost.local") {
    return [
      { text: "PING ghost.local (13.13.13.13): 56 data bytes", tone: "dim" },
      { text: "64 bytes from ghost.local: icmp_seq=0 ttl=1 time=88888.8 ms", tone: "text" },
      { text: "64 bytes from ghost.local: icmp_seq=1 ttl=1 time=13.0 ms", tone: "text" },
      { text: "64 bytes from ghost.local: icmp_seq=2 ttl=1 time=424242.0 ms", tone: "text" },
      { text: "--- ghost.local ping statistics ---", tone: "dim" },
      { text: "3 packets transmitted, 3 received, 0% packet loss", tone: "warn" },
    ];
  }
  if (key.startsWith("ping ")) return line("ping: no reply. The network is hiding.", "dim");
  if (key === "git status" || key === "git status -sb") {
    return [
      { text: "On branch haunted.", tone: "text" },
      { text: "Nothing to commit. The ghosts already merged.", tone: "dim" },
    ];
  }
  if (key.startsWith("git push")) return line("Push rejected. The remote closed the connection.", "warn");
  if (key.startsWith("git ")) return line("git found no living branch here.", "dim");
  if (key === "pwd") return line("/srv/haunted/rack/delta");
  if (key === "cd" || key.startsWith("cd ")) return line("Every folder leads back to this room.");
  if (key === "exit" || key === "logout" || key === "quit") {
    return line("There is no exit. The puzzles are still here.");
  }
  if (key === "coffee" || key === "make coffee" || key === "brew") {
    return line("The coffee machine is haunted too. It poured a cold cup.");
  }
  if (key === "uname" || key === "uname -a") return line("HauntedOS 6.6.6-ghost");
  if (key === "uptime") return line("Up for 13 years, 6 months, and one bad deploy.");
  if (key === "ps" || key === "ps aux" || key === "top") {
    return [
      { text: "PID    CPU    CMD", tone: "dim" },
      { text: "1      0.1    init", tone: "text" },
      { text: "13     0.2    rack-lights", tone: "text" },
      { text: "666    666%   unknown-process", tone: "warn" },
    ];
  }
  if (key.startsWith("ssh")) return line("Connection closed. The other side hung up.", "warn");
  if (key === "npm install" || key === "npm i" || key.startsWith("npm install ") || key.startsWith("npm i ")) {
    return line("added 13 packages from a registry that should not exist.", "warn");
  }
  if (key === "man" || key.startsWith("man ")) return line("No manual for this room. Type help.");
  if (key === "vim" || key === "vi" || key === "nano" || key === "emacs" || key.startsWith("vim ") || key.startsWith("nano ")) {
    return line("The editor opened, then closed itself. It looked scared.");
  }
  if (key === "history") {
    return [
      { text: "Last command: boo", tone: "dim" },
      { text: "Last command before that: boo", tone: "dim" },
    ];
  }
  if (key === "make" || key.startsWith("make ")) return line("make: Nothing to be done for the ghosts.");
  if (key === "echo" || key.startsWith("echo ")) {
    const said = key === "echo" ? "boo" : key.slice(5);
    return line(said || "boo");
  }
  if (key === "curl" || key.startsWith("curl ")) return line("The network replied with a low hum and no page.");
  if (key === "df" || key === "df -h") return line("Filesystem /dev/haunted0 is 99% full of fog.");
  if (key === "free") return line("Memory: 640K. The ghosts use the rest.");
  if (key === "date") {
    return line(`Server clock: ${new Date().toString()}    Ghost clock: 03:33:03`);
  }
  if (key === "who") return line("You are here. Something else is here too. It did not log in.");
  if (key === "sl") return line("A tiny train rolls by. A ghost waves from the last car.");
  if (key === "fortune") return line("The logs know more than they are saying.");
  if (key === "cowsay" || key.startsWith("cowsay ")) {
    return [
      { text: " _______", tone: "text" },
      { text: "< boo >", tone: "text" },
      { text: " -------", tone: "text" },
      { text: "        \\   ^__^", tone: "dim" },
      { text: "         \\  (oo)\\_______", tone: "dim" },
      { text: "            (__)\\       )\\/\\", tone: "dim" },
      { text: "                ||----w |", tone: "dim" },
      { text: "                ||     ||", tone: "dim" },
    ];
  }
  return null;
}

type Utility = "help" | "hint" | "status" | "clear" | "mute" | "unmute" | "reset";

function matchUtility(key: string): Utility | null {
  if (key === "help" || key.startsWith("help ")) return "help";
  if (key === "hint" || key.startsWith("hint ")) return "hint";
  if (key === "status" || key.startsWith("status ")) return "status";
  if (key === "clear" || key === "cls" || key === "clear screen") return "clear";
  if (key === "mute") return "mute";
  if (key === "unmute") return "unmute";
  if (key === "reset" || key === "restart" || key === "reset game") return "reset";
  return null;
}

function applyHint(state: GameState): GameState {
  if (isExorcism(state)) {
    if (state.freeHintUsed) {
      return append(state, line("That hint is already on screen. It was free.", "dim"));
    }
    return append({ ...state, freeHintUsed: true }, [
      { text: "Hint (free, no time added).", tone: "hint" },
      { text: EXORCISM.hint, tone: "hint" },
    ]);
  }
  const puzzle = PUZZLES[state.puzzleIndex];
  const used = state.hintsRevealed[state.puzzleIndex] ?? 0;
  if (used >= puzzle.hints.length) {
    return append(state, line("No hints left for this puzzle.", "dim"));
  }
  const hintsRevealed = state.hintsRevealed.slice();
  hintsRevealed[state.puzzleIndex] = used + 1;
  const total = hintsRevealed.reduce((sum, count) => sum + count, 0);
  return append({ ...state, hintsRevealed }, [
    { text: `Hint ${used + 1} of ${puzzle.hints.length}. This adds 2:00 to your score.`, tone: "hint" },
    { text: puzzle.hints[used], tone: "hint" },
    { text: `Hints used: ${total}. Penalty time: ${formatDuration(total * HINT_PENALTY_SECONDS)}.`, tone: "warn" },
  ]);
}

function applyClear(state: GameState): GameState {
  const note = isExorcism(state)
    ? "Terminal cleared. The final prompt is still above."
    : "Terminal cleared. The puzzle is still above.";
  return append({ ...state, log: [] }, line(note, "dim"));
}

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** Pure SHA-256. Used only when crypto.subtle is missing. Same digest as the stored hashes. */
function sha256Fallback(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const bitLen = bytes.length * 8;
  const total = ((bytes.length + 9 + 63) >> 6) << 6;
  const data = new Uint8Array(total);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
  view.setUint32(total - 4, bitLen >>> 0);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let i = 0; i < data.length; i += 64) {
    for (let j = 0; j < 16; j += 1) w[j] = view.getUint32(i + j * 4);
    for (let j = 16; j < 64; j += 1) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let j = 0; j < 64; j += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + k[j] + w[j]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7].map((part) => part.toString(16).padStart(8, "0")).join("");
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashAnswer(normalized: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    try {
      const digest = await subtle.digest("SHA-256", new TextEncoder().encode(normalized));
      return bufferToHex(digest);
    } catch {
      // Insecure context or an old browser. The pure JS hash matches SHA-256.
    }
  }
  return sha256Fallback(normalized);
}

try {
  const emptyHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  if (sha256Fallback("") !== emptyHash) console.warn("SHA-256 fallback failed its empty-string check.");
} catch {
  // TextEncoder missing. Answers will fail closed until a hash path works.
}

type AudioRig = {
  ctx: AudioContext | null;
  drone: { oscs: OscillatorNode[]; gain: GainNode } | null;
  lastClick: number;
  enabled: boolean;
};

const audioRig: AudioRig = { ctx: null, drone: null, lastClick: 0, enabled: false };

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (audioRig.ctx && audioRig.ctx.state !== "closed") return audioRig.ctx;
  const extra = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext || extra.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioRig.ctx = new Ctor();
    return audioRig.ctx;
  } catch {
    return null;
  }
}

function stopDrone(): void {
  const drone = audioRig.drone;
  if (!drone) return;
  audioRig.drone = null;
  for (const osc of drone.oscs) {
    try {
      osc.stop();
    } catch {
      // Already stopped.
    }
  }
  try {
    drone.gain.disconnect();
  } catch {
    // Already disconnected.
  }
}

function startDrone(ctx: AudioContext): void {
  if (audioRig.drone) return;
  const master = ctx.createGain();
  master.gain.value = 0.028;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 200;
  master.connect(filter);
  filter.connect(ctx.destination);

  const oscs: OscillatorNode[] = [];
  const layers: Array<[number, OscillatorType, number]> = [
    [55, "sine", 0.7],
    [82.5, "sine", 0.32],
    [110, "triangle", 0.16],
  ];
  for (const [freq, type, amount] of layers) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = amount;
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    oscs.push(osc);
  }
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.01;
  lfo.connect(lfoGain);
  lfoGain.connect(master.gain);
  lfo.start();
  oscs.push(lfo);
  audioRig.drone = { oscs, gain: master };
}

function startAmbient(): void {
  const ctx = ensureCtx();
  if (!ctx) return;
  void ctx.resume();
  startDrone(ctx);
}

function blip(
  ctx: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  amount: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(amount, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function activeCtx(): AudioContext | null {
  if (!audioRig.enabled) return null;
  const ctx = ensureCtx();
  if (!ctx) return null;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function playClick(): void {
  if (!audioRig.enabled) return;
  const nowMs = performance.now();
  if (nowMs - audioRig.lastClick < 35) return;
  audioRig.lastClick = nowMs;
  const ctx = activeCtx();
  if (!ctx) return;
  blip(ctx, 1680, ctx.currentTime, 0.028, "square", 0.022);
}

function playChime(): void {
  const ctx = activeCtx();
  if (!ctx) return;
  const start = ctx.currentTime;
  [523, 659, 784].forEach((freq, index) => {
    blip(ctx, freq, start + index * 0.11, 0.2, "sine", 0.06);
  });
}

function playBuzz(): void {
  const ctx = activeCtx();
  if (!ctx) return;
  const start = ctx.currentTime;
  blip(ctx, 96, start, 0.22, "sawtooth", 0.04);
  blip(ctx, 70, start + 0.02, 0.26, "square", 0.028);
}

function playVictory(): void {
  const ctx = activeCtx();
  if (!ctx) return;
  const start = ctx.currentTime;
  [523, 659, 784, 1046, 784, 1174].forEach((freq, index) => {
    blip(ctx, freq, start + index * 0.13, 0.22, "triangle", 0.07);
  });
}

function playGlitchTone(): void {
  const ctx = activeCtx();
  if (!ctx) return;
  const start = ctx.currentTime;
  [220, 440, 180, 660].forEach((freq, index) => {
    blip(ctx, freq, start + index * 0.05, 0.06, "square", 0.03);
  });
}

function makeConfetti(): Particle[] {
  const chars = ["👻", "🎃"];
  return Array.from({ length: 34 }, (_, id) => ({
    id,
    char: chars[id % 2],
    left: Math.round(Math.random() * 1000) / 10,
    top: 8 + Math.round(Math.random() * 78),
    delay: Math.round(Math.random() * 50) / 100,
    duration: 2.3 + Math.round(Math.random() * 16) / 10,
    size: 1 + Math.round(Math.random() * 11) / 10,
  }));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const ROOM_KEY = "haunted-server-room:v1";

function readSavedRoom(): GameState | null {
  try {
    const raw = sessionStorage.getItem(ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || (parsed.phase !== "title" && parsed.phase !== "play" && parsed.phase !== "victory")) {
      return null;
    }
    return {
      ...createState(Boolean(parsed.soundOn)),
      ...parsed,
      busy: false,
      flash: null,
      konamiGlitch: false,
      confetti: [],
      now: Date.now(),
    };
  } catch {
    return null;
  }
}

function writeSavedRoom(state: GameState) {
  try {
    if (state.phase === "boot") {
      sessionStorage.removeItem(ROOM_KEY);
      return;
    }
    sessionStorage.setItem(
      ROOM_KEY,
      JSON.stringify({ ...state, confetti: [], flash: null, konamiGlitch: false, now: Date.now() }),
    );
  } catch {
    // The room still lives in this tab if storage is full.
  }
}

export function HauntedServerRoom() {
  const [state, setState] = useState(createState);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  useEffect(() => {
    const saved = readSavedRoom();
    if (!saved) return;
    // Session storage is only available after mount. The server render has to start at boot.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(saved);
  }, []);
  useEffect(() => {
    writeSavedRoom(state);
  }, [state]);
  const generation = useRef(0);
  const lock = useRef(false);
  const solving = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const konamiRef = useRef<string[]>([]);
  const konamiAt = useRef(0);

  useEffect(() => {
    console.log(
      "Reading the source? Respect. But no spoilers for your teammates. The ghosts are watching.",
    );
  }, []);

  useEffect(() => {
    return () => {
      generation.current += 1;
      stopDrone();
      audioRig.enabled = false;
    };
  }, []);

  useEffect(() => {
    if (state.phase !== "boot") return;
    let cancelled = false;
    const reduce = prefersReducedMotion();
    if (reduce) {
      const show = window.setTimeout(() => {
        if (cancelled) return;
        setState((current) =>
          current.phase === "boot" ? { ...current, bootLines: BOOT_LINES.map((item) => item.text) } : current,
        );
      }, 0);
      const timer = window.setTimeout(() => {
        if (cancelled) return;
        setState((current) => (current.phase === "boot" ? { ...current, phase: "title" } : current));
      }, 700);
      return () => {
        cancelled = true;
        window.clearTimeout(show);
        window.clearTimeout(timer);
      };
    }

    let lineIndex = 0;
    let charIndex = 0;
    let timer = 0;
    const step = () => {
      if (cancelled) return;
      charIndex += 1;
      const shown = BOOT_LINES.slice(0, lineIndex).map((item) => item.text);
      shown.push(BOOT_LINES[lineIndex].text.slice(0, charIndex));
      setState((current) => (current.phase === "boot" ? { ...current, bootLines: shown } : current));
      if (charIndex < BOOT_LINES[lineIndex].text.length) {
        timer = window.setTimeout(step, 12);
      } else if (lineIndex < BOOT_LINES.length - 1) {
        lineIndex += 1;
        charIndex = 0;
        timer = window.setTimeout(step, 150);
      } else {
        timer = window.setTimeout(() => {
          if (cancelled) return;
          setState((current) => (current.phase === "boot" ? { ...current, phase: "title" } : current));
        }, 800);
      }
    };
    timer = window.setTimeout(step, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state.phase, state.bootRun]);

  useEffect(() => {
    if (state.phase !== "title" || state.storyDone) return;
    let cancelled = false;
    if (prefersReducedMotion()) {
      const timer = window.setTimeout(() => {
        if (cancelled) return;
        setState((current) =>
          current.phase === "title" ? { ...current, storyText: STORY, storyDone: true } : current,
        );
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }
    let count = 0;
    let timer = 0;
    const step = () => {
      if (cancelled) return;
      count += 1;
      const text = STORY.slice(0, count);
      const done = count >= STORY.length;
      setState((current) => {
        if (current.phase !== "title" || current.storyDone) return current;
        return { ...current, storyText: text, storyDone: done };
      });
      if (!done) timer = window.setTimeout(step, 16);
    };
    timer = window.setTimeout(step, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state.phase, state.storyDone, state.bootRun]);

  useEffect(() => {
    if (state.phase !== "boot") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("button, input, textarea, a")) return;
      event.preventDefault();
      setState((current) => (current.phase === "boot" ? { ...current, phase: "title" } : current));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== "title" || state.storyDone) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("button, input, textarea, a")) return;
      event.preventDefault();
      setState((current) =>
        current.phase === "title" && !current.storyDone
          ? { ...current, storyText: STORY, storyDone: true }
          : current,
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.phase, state.storyDone]);

  useEffect(() => {
    if (state.phase !== "play" || state.startedAt == null || state.endedAt != null) return;
    const timer = window.setInterval(() => {
      setState((current) => {
        if (current.phase !== "play" || current.endedAt != null) return current;
        return { ...current, now: Date.now() };
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [state.phase, state.startedAt, state.endedAt]);

  useEffect(() => {
    if (state.phase !== "play") return;
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [state.phase, state.log]);

  useEffect(() => {
    if (state.resetMode === "dialog") {
      stayRef.current?.focus();
      return;
    }
    if (state.phase === "play" && !state.busy) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [state.phase, state.puzzleIndex, state.busy, state.resetMode]);

  useEffect(() => {
    if (state.resetMode !== "dialog") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setState((current) => ({ ...current, resetMode: "off" }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.resetMode]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const relevant =
        key === "arrowup" ||
        key === "arrowdown" ||
        key === "arrowleft" ||
        key === "arrowright" ||
        key === "b" ||
        key === "a";
      const nowMs = Date.now();
      if (!relevant || nowMs - konamiAt.current > 2500) {
        if (!relevant) {
          konamiRef.current = [];
          return;
        }
        konamiRef.current = [];
      }
      konamiAt.current = nowMs;
      if (key.startsWith("arrow") && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
      }
      const buffer = konamiRef.current;
      buffer.push(key);
      if (buffer.length > KONAMI.length) buffer.shift();
      const matched = buffer.length === KONAMI.length && buffer.every((item, index) => item === KONAMI[index]);
      if (!matched) return;
      konamiRef.current = [];
      playGlitchTone();
      const input = inputRef.current;
      setState((current) => {
        let next: GameState = {
          ...current,
          konamiGlitch: true,
          konamiMessage: "+0 points, 100% respect",
        };
        if (input && document.activeElement === input && /ba$/i.test(next.input)) {
          next = { ...next, input: next.input.slice(0, -2) };
        }
        if (next.phase === "play") {
          next = append(next, line("+0 points, 100% respect", "accent"));
        }
        return next;
      });
      window.setTimeout(() => {
        setState((current) => ({ ...current, konamiGlitch: false }));
      }, 800);
      window.setTimeout(() => {
        setState((current) => (current.konamiMessage ? { ...current, konamiMessage: "" } : current));
      }, 4200);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function setSound(on: boolean): void {
    audioRig.enabled = on;
    setState((current) => ({ ...current, soundOn: on }));
    if (on) startAmbient();
    else stopDrone();
  }

  function resetGame(): void {
    generation.current += 1;
    lock.current = false;
    solving.current = false;
    konamiRef.current = [];
    try {
      sessionStorage.removeItem(ROOM_KEY);
    } catch {
      // The next boot still starts clean in this tab.
    }
    setState((current) => createState(current.soundOn, current.bootRun + 1));
  }

  function skipBoot(): void {
    setState((current) => (current.phase === "boot" ? { ...current, phase: "title" } : current));
  }

  function skipStory(): void {
    setState((current) =>
      current.phase === "title" && !current.storyDone
        ? { ...current, storyText: STORY, storyDone: true }
        : current,
    );
  }

  function startGame(): void {
    const name = stateRef.current.teamDraft.replace(/[\r\n|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
    if (!name) {
      setState((current) => ({ ...current, teamError: "Enter a team name to start." }));
      return;
    }
    const now = Date.now();
    setState((current) => {
      const next: GameState = {
        ...current,
        phase: "play",
        teamName: name,
        teamError: "",
        startedAt: now,
        now,
        endedAt: null,
        puzzleIndex: 0,
        log: [],
        nextLogId: 1,
        input: "",
      };
      return append(next, puzzleIntro(0));
    });
  }

  function rememberPiece(current: GameState, piece: string): GameState {
    if (current.collected.length !== current.puzzleIndex) return current;
    return { ...current, collected: current.collected.concat(piece) };
  }

  function finishSolve(current: GameState, piece: string): GameState {
    const withPiece = rememberPiece(current, piece);
    const nextIndex = withPiece.puzzleIndex + 1;
    const cleared: GameState = {
      ...withPiece,
      busy: false,
      overlay: null,
      flash: null,
      puzzleIndex: nextIndex,
      input: "",
    };
    if (nextIndex >= PUZZLES.length) return append(cleared, exorcismIntro(cleared.collected));
    return append(cleared, puzzleIntro(nextIndex));
  }

  function celebrate(piece: string, title: string): void {
    const token = generation.current;
    solving.current = true;
    playChime();
    setState((current) => {
      if (current.phase !== "play") return current;
      return {
        ...append(current, line("Correct.", "good")),
        busy: true,
        flash: "ok",
        overlay: { kicker: "Correct", piece: "", note: title },
      };
    });
    window.setTimeout(() => {
      if (generation.current !== token) return;
      setState((current) => ({
        ...rememberPiece(current, piece),
        overlay: { kicker: "Code piece", piece, note: "Added to your collected code." },
      }));
    }, 700);
    window.setTimeout(() => {
      if (generation.current !== token) return;
      solving.current = false;
      setState((current) => {
        if (current.phase !== "play") return current;
        return finishSolve(current, piece);
      });
    }, 1800);
    window.setTimeout(() => {
      setState((current) => (current.flash === "ok" && !current.busy ? { ...current, flash: null } : current));
    }, 500);
  }

  function winGame(): void {
    solving.current = true;
    playVictory();
    const endedAt = Date.now();
    const confetti = makeConfetti();
    setState((current) => {
      if (current.phase !== "play") return current;
      return {
        ...current,
        phase: "victory",
        endedAt,
        now: endedAt,
        busy: false,
        overlay: null,
        flash: "ok",
        input: "",
        confetti,
        copied: false,
        copyNote: "",
        announcement: "Process terminated. The servers are quiet. For now.",
      };
    });
  }

  async function submitAnswer(raw: string): Promise<void> {
    const current = stateRef.current;
    if (current.phase !== "play" || current.busy || lock.current || solving.current) return;
    const key = commandKey(raw);
    if (!key) return;

    if (current.resetMode === "typed") {
      if (key === "yes" || key === "y") {
        resetGame();
        return;
      }
      setState((snapshot) =>
        append({ ...snapshot, resetMode: "off", input: "" }, [
          { text: `> ${raw}`, tone: "input" },
          { text: "Reset cancelled.", tone: "dim" },
        ]),
      );
      return;
    }

    const utility = matchUtility(key);
    const echoed: LogItem = { text: `> ${raw}`, tone: "input" };

    if (utility === "mute" || utility === "unmute") {
      const on = utility === "unmute";
      setSound(on);
      setState((snapshot) =>
        append({ ...snapshot, input: "", soundOn: on }, [
          echoed,
          { text: on ? "Sound on." : "Sound off.", tone: "dim" },
        ]),
      );
      return;
    }

    if (utility) {
      setState((snapshot) => {
        const base = { ...snapshot, input: "" };
        if (utility === "help") return append(base, [echoed, ...helpLines(isExorcism(base))]);
        if (utility === "hint") return applyHint(append(base, [echoed]));
        if (utility === "status") return append(base, [echoed, ...statusLines(base)]);
        if (utility === "clear") return applyClear(append({ ...base, log: [] }, [echoed]));
        return append(
          { ...base, resetMode: "typed" },
          [echoed, { text: "Restart the whole game? Type YES to confirm.", tone: "warn" }],
        );
      });
      return;
    }

    lock.current = true;
    const token = generation.current;
    const index = current.puzzleIndex;
    const exorcism = index >= PUZZLES.length;
    const normalized = normalizeAnswer(raw);
    setState((snapshot) => append({ ...snapshot, input: "" }, [echoed]));

    try {
      if (exorcism && normalized) {
        const digest = await hashAnswer(normalized);
        if (generation.current !== token) return;
        const latest = stateRef.current;
        if (latest.phase === "play" && latest.puzzleIndex === index && digest === EXORCISM.answerHash) {
          winGame();
          return;
        }
      }

      if (generation.current !== token) return;
      const egg = matchEasterEgg(key);
      if (egg && stateRef.current.phase === "play" && stateRef.current.puzzleIndex === index) {
        setState((snapshot) => {
          if (snapshot.phase !== "play" || snapshot.puzzleIndex !== index) return snapshot;
          return append(snapshot, egg);
        });
        return;
      }

      if (!exorcism && normalized) {
        const digest = await hashAnswer(normalized);
        if (generation.current !== token) return;
        const latest = stateRef.current;
        if (latest.phase !== "play" || latest.puzzleIndex !== index) return;
        if (digest === PUZZLES[index].answerHash) {
          celebrate(PUZZLES[index].codePiece, PUZZLES[index].title);
          return;
        }
      }

      if (generation.current !== token) return;
      if (stateRef.current.phase !== "play" || stateRef.current.puzzleIndex !== index) return;
      playBuzz();
      setState((snapshot) => {
        if (snapshot.phase !== "play" || snapshot.puzzleIndex !== index) return snapshot;
        const text = WRONG_REPLIES[snapshot.wrongCursor % WRONG_REPLIES.length];
        return append({ ...snapshot, wrongCursor: snapshot.wrongCursor + 1, flash: "bad" }, [
          { text, tone: "warn" },
        ]);
      });
      window.setTimeout(() => {
        setState((snapshot) => (snapshot.flash === "bad" ? { ...snapshot, flash: null } : snapshot));
      }, 450);
    } finally {
      lock.current = false;
    }
  }

  async function copyResults(): Promise<void> {
    const text = resultsBlock(stateRef.current);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        area.remove();
      } catch {
        ok = false;
      }
    }
    setState((current) => ({
      ...current,
      copied: ok,
      copyNote: ok ? "Copied." : "Select the block and copy it.",
    }));
  }

  const solved = state.collected.length;
  const overTarget = state.phase === "play" && rawSeconds(state) > TARGET_SECONDS;
  const hintCount = hintsUsed(state);
  const penalty = hintCount * HINT_PENALTY_SECONDS;
  const crtClass = [
    "hsr-crt",
    state.konamiGlitch ? "hsr-glitching" : "",
    state.flash === "ok" ? "hsr-flash-ok" : "",
    state.flash === "bad" ? "hsr-flash-bad" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const backLink = (
    <a
      className="hsr-back"
      href="/fall-fest"
      onClick={(event) => event.stopPropagation()}
    >
      ← Back to Fall Fest
    </a>
  );

  const soundButton = (
    <button
      type="button"
      className="hsr-btn"
      aria-pressed={state.soundOn}
      onClick={(event) => {
        event.stopPropagation();
        setSound(!state.soundOn);
      }}
    >
      {state.soundOn ? "Sound on" : "Sound off"}
    </button>
  );

  return (
    <div className="hsr-root">
      <style>{PAGE_CSS}</style>
      <div className={crtClass}>
        <div className="hsr-scan" aria-hidden="true" />
        <div className="hsr-vignette" aria-hidden="true" />
        {state.confetti.length > 0 && (
          <div className="hsr-confetti" aria-hidden="true">
            {state.confetti.map((bit) => (
              <span
                key={bit.id}
                className="hsr-bit"
                style={{
                  left: `${bit.left}%`,
                  ["--bit-top" as string]: `${bit.top}%`,
                  fontSize: `${bit.size}rem`,
                  animationDuration: `${bit.duration}s`,
                  animationDelay: `${bit.delay}s`,
                }}
              >
                {bit.char}
              </span>
            ))}
          </div>
        )}
        <div className="hsr-sr" aria-live="polite">
          {state.announcement}
        </div>

        {state.phase === "boot" && (
          <div className="hsr-boot" onClick={skipBoot}>
            <div className="hsr-boot-bar">
              {backLink}
              {soundButton}
            </div>
            <h1 className="hsr-sr">The Haunted Server Room</h1>
            <pre className="hsr-boot-text">
              {state.bootLines.map((text, index) => (
                <span key={`${state.bootRun}-${index}`} className={bootToneClass(index)}>
                  {text || " "}
                  {"\n"}
                </span>
              ))}
              <span className="hsr-cursor" aria-hidden="true" />
            </pre>
            <p className="hsr-skip">Click or press Enter to skip</p>
            <noscript>
              <p>JavaScript is required for this terminal.</p>
            </noscript>
          </div>
        )}

        {state.phase === "title" && (
          <div
            className="hsr-title-screen"
            onClick={() => {
              if (!state.storyDone) skipStory();
            }}
          >
            <div className="hsr-boot-bar">
              {backLink}
              {soundButton}
            </div>
            <div className="hsr-art-wrap" aria-hidden="true">
              <pre className="hsr-art">{GHOST_ART}</pre>
            </div>
            <h1 className="hsr-title" data-text="The Haunted Server Room">
              The Haunted Server Room
            </h1>
            <p className="hsr-story" onClick={skipStory}>
              {state.storyText}
              {!state.storyDone && <span className="hsr-cursor" aria-hidden="true" />}
            </p>
            {!state.storyDone && <p className="hsr-skip">Click or press Enter to skip</p>}
            {state.storyDone && (
              <>
                <p className="hsr-rules">
                  One puzzle at a time. Target time is 30:00. The clock does not stop you. Each hint adds 2
                  minutes to your score.
                </p>
                <form
                  className="hsr-team"
                  onSubmit={(event) => {
                    event.preventDefault();
                    startGame();
                  }}
                >
                  <label htmlFor="hsr-team">Team name</label>
                  <input
                    id="hsr-team"
                    value={state.teamDraft}
                    maxLength={48}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Your team name"
                    onChange={(event) => {
                      playClick();
                      setState((current) => ({ ...current, teamDraft: event.target.value, teamError: "" }));
                    }}
                  />
                  <button type="submit" className="hsr-btn hsr-btn-go">
                    Start
                  </button>
                  {state.teamError && (
                    <p className="hsr-error" role="alert">
                      {state.teamError}
                    </p>
                  )}
                </form>
              </>
            )}
            {state.konamiMessage && <p className="hsr-konami">{state.konamiMessage}</p>}
          </div>
        )}

        {state.phase === "play" && (
          <div className="hsr-play">
            <header className="hsr-top">
              {backLink}
              <div className="hsr-top-row">
                <h1 className="hsr-heading">The Haunted Server Room</h1>
                <div className="hsr-top-actions">
                  <button type="button" className="hsr-btn" onClick={() => setState((current) => ({ ...current, resetMode: "dialog" }))}>
                    Reset
                  </button>
                  {soundButton}
                </div>
              </div>
              <div className="hsr-clock-row">
                <span className={overTarget ? "hsr-clock over" : "hsr-clock"}>{formatDuration(rawSeconds(state))}</span>
                <span className="hsr-target">Target 30:00</span>
                {overTarget && <span className="hsr-over-label">over target</span>}
                {penalty > 0 && (
                  <span className="hsr-penalty">
                    Penalty {formatDuration(penalty)} · score {formatDuration(rawSeconds(state) + penalty)}
                  </span>
                )}
              </div>
              <div className="hsr-progress">
                <span>
                  Servers exorcised: {solved}/{PUZZLES.length}
                </span>
                <div
                  className="hsr-bar-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={PUZZLES.length}
                  aria-valuenow={solved}
                  aria-label={`Servers exorcised: ${solved}/${PUZZLES.length}`}
                >
                  <div className="hsr-bar-fill" style={{ width: `${(solved / PUZZLES.length) * 100}%` }} />
                </div>
              </div>
              <div className="hsr-meta-row">
                <div className="hsr-pieces" aria-label="Collected code">
                  <span className="hsr-meta-label">Collected code</span>
                  {PUZZLES.map((puzzle, index) => (
                    <span
                      key={puzzle.id}
                      className={
                      index < state.collected.length
                        ? `hsr-piece on${index === state.collected.length - 1 ? " hsr-pop" : ""}`
                        : "hsr-piece"
                    }
                    >
                      {state.collected[index] ?? "·"}
                    </span>
                  ))}
                </div>
                <span className="hsr-meta-label">Hints used: {hintCount}</span>
              </div>
            </header>

            <section className="hsr-puzzle">
              {isExorcism(state) ? (
                <>
                  <p className="hsr-kicker">Final terminal</p>
                  <h2>Enter the exorcism code.</h2>
                  <p>Type the code to stop the rogue process.</p>
                  <p className="hsr-code-line">Collected code: {state.collected.join(" ")}</p>
                  {state.freeHintUsed && <p className="hsr-hint-card">{EXORCISM.hint}</p>}
                </>
              ) : (
                <PuzzleCard puzzle={PUZZLES[state.puzzleIndex]} index={state.puzzleIndex} revealed={state.hintsRevealed[state.puzzleIndex] ?? 0} />
              )}
            </section>

            <div className="hsr-log" ref={logRef} aria-label="Terminal output">
              {state.log.map((entry) => (
                <p key={entry.id} className={`hsr-line hsr-tone-${entry.tone}`}>
                  {entry.text}
                </p>
              ))}
            </div>

            <form
              className="hsr-prompt"
              onSubmit={(event) => {
                event.preventDefault();
                void submitAnswer(stateRef.current.input);
              }}
            >
              <label className="hsr-sr" htmlFor="hsr-input">
                Terminal input
              </label>
              <span className="hsr-gt" aria-hidden="true">
                &gt;
              </span>
              <input
                id="hsr-input"
                ref={inputRef}
                className="hsr-input"
                value={state.input}
                disabled={state.busy}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                onChange={(event) => setState((current) => ({ ...current, input: event.target.value }))}
                onKeyDown={(event) => {
                  if (event.key.length === 1) playClick();
                }}
              />
              <button type="submit" className="hsr-btn hsr-btn-go" disabled={state.busy}>
                Enter
              </button>
            </form>
            {state.konamiMessage && <p className="hsr-konami">{state.konamiMessage}</p>}
          </div>
        )}

        {state.phase === "victory" && (
          <div className="hsr-victory">
            <div className="hsr-boot-bar">
              {backLink}
              <button type="button" className="hsr-btn" onClick={() => setState((current) => ({ ...current, resetMode: "dialog" }))}>
                Reset
              </button>
              {soundButton}
            </div>
            <p className="hsr-kicker">Exorcism complete</p>
            <h1 className="hsr-heading">The Haunted Server Room</h1>
            <p className="hsr-victory-text">Process terminated. The servers are quiet. For now.</p>
            <p className="hsr-code-line">Collected code: {state.collected.join(" ")}</p>
            <p className="hsr-rules">Paste this in Webex chat.</p>
            <pre className="hsr-results">{resultsBlock(state)}</pre>
            <button type="button" className="hsr-btn hsr-btn-go" onClick={() => void copyResults()}>
              Copy results
            </button>
            {state.copyNote && <p className="hsr-skip">{state.copyNote}</p>}
            {state.konamiMessage && <p className="hsr-konami">{state.konamiMessage}</p>}
          </div>
        )}

        {state.overlay && (
          <div className="hsr-overlay" role="status">
            <p className="hsr-kicker">{state.overlay.kicker}</p>
            {state.overlay.piece && <p className="hsr-overlay-piece">{state.overlay.piece}</p>}
            <p>{state.overlay.note}</p>
          </div>
        )}

        {state.resetMode === "dialog" && (
          <div className="hsr-dialog-back">
            <div
              className="hsr-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="hsr-reset-title"
            >
              <h2 id="hsr-reset-title">Restart the whole game?</h2>
              <p>The timer, hints, and code pieces will be cleared.</p>
              <div className="hsr-dialog-actions">
                <button ref={stayRef} type="button" className="hsr-btn" onClick={() => setState((current) => ({ ...current, resetMode: "off" }))}>
                  Stay
                </button>
                <button type="button" className="hsr-btn hsr-btn-go" onClick={resetGame}>
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function bootToneClass(index: number): string {
  const tone = BOOT_LINES[index]?.tone;
  if (tone === "warn") return "hsr-warn";
  if (tone === "dim") return "hsr-dim";
  return "";
}

function PuzzleCard({ puzzle, index, revealed }: { puzzle: Puzzle; index: number; revealed: number }) {
  return (
    <>
      <p className="hsr-kicker">
        Puzzle {index + 1} of {PUZZLES.length}
      </p>
      <h2>{puzzle.title}</h2>
      <p>{puzzle.text}</p>
      {puzzle.note && <p>{puzzle.note}</p>}
      {puzzle.mono && <p className="hsr-mono">{puzzle.mono}</p>}
      {puzzle.chart && (
        <dl className="hsr-chart">
          {puzzle.chart.map((row) => (
            <div key={row.letter}>
              <dt>{row.letter}</dt>
              <dd>
                <span aria-hidden="true">= </span>
                {row.bits}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {puzzle.bullets && (
        <ul>
          {puzzle.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {puzzle.question && <p className="hsr-question">{puzzle.question}</p>}
      {puzzle.codeLines && (
        <ol className="hsr-code">
          {puzzle.codeLines.map((codeLine, lineIndex) => (
            <li key={codeLine}>
              <span className="hsr-ln">{lineIndex + 1}</span>
              <code>{codeLine}</code>
            </li>
          ))}
        </ol>
      )}
      {puzzle.hints.slice(0, revealed).map((hint, hintIndex) => (
        <p key={hint} className="hsr-hint-card">
          Hint {hintIndex + 1}: {hint}
        </p>
      ))}
    </>
  );
}

const PAGE_CSS = `
.hsr-root {
  --green: #b8ffcf;
  --green-dim: #8fd9aa;
  --amber: #ffc27a;
  --violet: #ddc6ff;
  --line: #1d4d30;
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
  background: #020403;
  color: var(--green);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 16px;
  line-height: 1.45;
  color-scheme: dark;
}
.hsr-root, .hsr-root * { box-sizing: border-box; }
.hsr-crt {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  border-radius: 28px;
  overflow: hidden;
  background: #071208;
  box-shadow:
    inset 0 0 90px 24px rgba(0, 0, 0, 0.55),
    0 0 0 2px #161616,
    0 0 40px rgba(120, 70, 255, 0.12);
  animation: hsr-flicker 6.5s infinite;
}
.hsr-scan, .hsr-vignette, .hsr-confetti, .hsr-overlay, .hsr-dialog-back {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.hsr-scan {
  z-index: 4;
  background: repeating-linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.16),
    rgba(0, 0, 0, 0.16) 1px,
    transparent 1px,
    transparent 3px
  );
  mix-blend-mode: multiply;
}
.hsr-vignette {
  z-index: 5;
  background: radial-gradient(ellipse at center, transparent 48%, rgba(0, 0, 0, 0.58) 100%);
  border-radius: inherit;
}
.hsr-confetti { z-index: 1; overflow: hidden; }
.hsr-bit {
  position: absolute;
  top: -12%;
  animation-name: hsr-fall;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}
.hsr-boot, .hsr-title-screen, .hsr-play, .hsr-victory {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
}
.hsr-boot, .hsr-title-screen, .hsr-victory {
  overflow: auto;
  padding: 18px 16px 28px;
}
.hsr-title-screen, .hsr-victory {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: safe center;
  text-align: center;
  gap: 12px;
}
.hsr-play {
  display: flex;
  flex-direction: column;
}
.hsr-boot-bar, .hsr-top-actions, .hsr-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  width: 100%;
}
.hsr-back {
  margin-right: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  min-height: 44px;
  padding: 0 0.85rem;
  background: #f3ece4;
  color: #1a1214;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.1;
  text-decoration: none;
  text-transform: none;
  border: 2px solid #f3ece4;
  border-radius: 2px;
}
.hsr-top > .hsr-back {
  margin: 0 0 8px;
  align-self: flex-start;
}
.hsr-back:hover { background: #e7ddd2; }
.hsr-boot-text {
  margin: 18px 0 0;
  white-space: pre-wrap;
  text-align: left;
}
.hsr-dim { color: var(--green-dim); }
.hsr-warn, .hsr-tone-warn, .hsr-error { color: var(--amber); }
.hsr-skip { color: var(--green-dim); font-size: 13px; margin: 18px 0 0; }
.hsr-art-wrap { display: flex; justify-content: center; }
.hsr-art {
  margin: 0;
  color: var(--violet);
  line-height: 1.15;
  font-size: clamp(12px, 2.5vw, 16px);
  text-shadow: 0 0 8px rgba(221, 198, 255, 0.35);
}
.hsr-title {
  position: relative;
  display: inline-block;
  max-width: 18ch;
  margin: 0;
  color: var(--green);
  font-size: clamp(1.7rem, 6vw, 3.1rem);
  line-height: 0.95;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-shadow: 0 0 12px rgba(184, 255, 207, 0.45);
}
.hsr-title::before, .hsr-title::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  text-transform: uppercase;
}
.hsr-title::before {
  color: var(--violet);
  clip-path: inset(0 0 58% 0);
  animation: hsr-glitch-a 2.4s infinite steps(2, end);
}
.hsr-title::after {
  color: var(--amber);
  clip-path: inset(46% 0 0 0);
  animation: hsr-glitch-b 3s infinite steps(2, end);
}
.hsr-story { max-width: 42rem; min-height: 4.5em; margin: 0; }
.hsr-rules { max-width: 38rem; margin: 0; color: var(--green-dim); font-size: 14px; }
.hsr-team {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  align-items: end;
  width: min(100%, 520px);
}
.hsr-team label { flex: 1 1 100%; text-align: left; color: var(--violet); font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; }
.hsr-team input, .hsr-input {
  font: inherit;
  color: #e9ffef;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 0;
  padding: 10px 12px;
  min-width: 0;
  caret-color: var(--amber);
}
.hsr-team input { flex: 1 1 180px; }
.hsr-btn {
  font: inherit;
  font-size: 13px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--violet);
  background: transparent;
  border: 1px solid var(--violet);
  padding: 8px 12px;
  cursor: pointer;
}
.hsr-btn:hover { background: rgba(221, 198, 255, 0.12); }
.hsr-btn:disabled { opacity: 0.45; cursor: default; }
.hsr-btn-go { color: #071208; background: var(--green); border-color: var(--green); font-weight: 700; }
.hsr-btn-go:hover { background: #d8ffe8; }
.hsr-btn:focus-visible, .hsr-input:focus-visible, .hsr-team input:focus-visible {
  outline: 2px solid var(--amber);
  outline-offset: 2px;
}
.hsr-top {
  padding: 10px 12px 8px;
  border-bottom: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hsr-top-row, .hsr-clock-row, .hsr-progress, .hsr-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
}
.hsr-heading {
  margin: 0;
  font-size: 14px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.hsr-clock {
  font-size: 1.45rem;
  letter-spacing: 0.08em;
  color: #e7fff0;
  text-shadow: 0 0 10px rgba(184, 255, 207, 0.4);
}
.hsr-clock.over, .hsr-over-label, .hsr-penalty { color: var(--amber); }
.hsr-target, .hsr-meta-label { color: var(--green-dim); font-size: 13px; }
.hsr-bar-track {
  flex: 1 1 140px;
  height: 10px;
  background: #0c1c12;
  border: 1px solid var(--line);
  min-width: 96px;
}
.hsr-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #1c7a45, #b8ffcf);
}
.hsr-pieces { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.hsr-piece {
  display: inline-flex;
  min-width: 1.7rem;
  height: 1.7rem;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  color: var(--green-dim);
}
.hsr-piece.on {
  border-color: var(--amber);
  color: var(--amber);
  box-shadow: 0 0 8px rgba(255, 194, 122, 0.35);
}
.hsr-puzzle {
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  max-height: 42%;
  overflow: auto;
}
.hsr-puzzle h2, .hsr-dialog h2 { margin: 0 0 6px; font-size: 1.15rem; color: #e7fff0; }
.hsr-puzzle p, .hsr-puzzle ul { margin: 6px 0; }
.hsr-kicker {
  margin: 0;
  color: var(--violet);
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.hsr-chart {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  gap: 6px 16px;
  margin: 8px 0;
  padding: 10px 12px;
  background: #031008;
  border: 1px solid var(--line);
}
.hsr-chart div { display: flex; gap: 8px; align-items: baseline; margin: 0; }
.hsr-chart dt { color: var(--violet); }
.hsr-chart dd { margin: 0; color: var(--amber); letter-spacing: 0.04em; }
.hsr-mono, .hsr-code-line {
  color: var(--amber);
  letter-spacing: 0.08em;
  font-size: 1.05rem;
  word-break: break-word;
}
.hsr-question { color: var(--violet); }
.hsr-code {
  list-style: none;
  margin: 8px 0;
  padding: 10px 12px;
  background: #031008;
  border: 1px solid #3a2a55;
  border-left: 3px solid var(--violet);
  overflow-x: auto;
}
.hsr-code li { display: flex; gap: 12px; white-space: pre; }
.hsr-ln { color: var(--amber); width: 1.25rem; text-align: right; flex: none; user-select: none; }
.hsr-hint-card {
  border-left: 3px solid var(--amber);
  padding: 4px 8px;
  color: var(--amber);
}
.hsr-log {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 10px 12px 16px;
  text-align: left;
}
.hsr-line { margin: 0 0 4px; white-space: pre-wrap; word-break: break-word; }
.hsr-tone-dim { color: var(--green-dim); }
.hsr-tone-good { color: #e7fff0; }
.hsr-tone-input { color: var(--violet); }
.hsr-tone-hint { color: var(--amber); }
.hsr-tone-accent { color: var(--violet); }
.hsr-prompt {
  display: flex;
  gap: 8px;
  align-items: center;
  border-top: 1px solid var(--line);
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
}
.hsr-gt { color: var(--amber); }
.hsr-input { flex: 1; border: none; padding: 8px 4px; }
.hsr-input:focus { outline: none; }
.hsr-prompt:focus-within { box-shadow: inset 0 0 0 1px var(--amber); }
.hsr-overlay {
  z-index: 7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(4, 12, 7, 0.82);
  text-align: center;
  pointer-events: auto;
}
.hsr-overlay-piece {
  margin: 0;
  font-size: clamp(4rem, 14vw, 7rem);
  line-height: 0.9;
  color: var(--amber);
  text-shadow: 0 0 18px rgba(255, 194, 122, 0.65);
}
.hsr-dialog-back {
  z-index: 9;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.72);
  pointer-events: auto;
}
.hsr-dialog {
  width: min(100%, 380px);
  border: 1px solid var(--amber);
  background: #071208;
  padding: 16px;
  text-align: left;
}
.hsr-dialog-actions { margin-top: 12px; }
.hsr-victory-text {
  margin: 0;
  max-width: 22ch;
  font-size: clamp(1.4rem, 4vw, 2rem);
  color: #e7fff0;
  text-shadow: 0 0 12px rgba(184, 255, 207, 0.35);
}
.hsr-results {
  width: min(100%, 460px);
  margin: 0;
  text-align: left;
  white-space: pre-wrap;
  background: #031008;
  border: 1px solid var(--line);
  padding: 12px;
  user-select: text;
}
.hsr-konami {
  margin: 8px 0 0;
  color: var(--amber);
  letter-spacing: 0.04em;
}
.hsr-cursor {
  display: inline-block;
  width: 0.55em;
  height: 1em;
  background: var(--green);
  margin-left: 2px;
  vertical-align: text-bottom;
  animation: hsr-blink 1.05s steps(1) infinite;
}
.hsr-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.hsr-puzzle, .hsr-log, .hsr-results, .hsr-input, .hsr-team input, .hsr-story { user-select: text; }
@keyframes hsr-flicker {
  0%, 96%, 100% { opacity: 1; }
  97% { opacity: 0.9; }
  98% { opacity: 0.98; }
}
@keyframes hsr-blink { 50% { opacity: 0; } }
@keyframes hsr-glitch-a {
  0%, 100% { transform: translate(0); }
  30% { transform: translate(-2px, 1px); }
  55% { transform: translate(2px, 0); }
  80% { transform: translate(-1px, -1px); }
}
@keyframes hsr-glitch-b {
  0%, 100% { transform: translate(0); }
  25% { transform: translate(2px, -1px); }
  50% { transform: translate(-2px, 1px); }
  75% { transform: translate(1px, 0); }
}
@keyframes hsr-screen-glitch {
  0% { transform: translate(0); filter: none; }
  20% { transform: translate(-4px, 1px); filter: hue-rotate(50deg); }
  45% { transform: translate(4px, -2px); }
  70% { transform: translate(-2px, 0); filter: hue-rotate(-25deg); }
  100% { transform: none; filter: none; }
}
@keyframes hsr-fall {
  0% { transform: translateY(0) rotate(0deg); opacity: 1; }
  100% { transform: translateY(110vh) rotate(220deg); opacity: 0; }
}
@keyframes hsr-pop {
  0% { transform: scale(0.4); }
  100% { transform: scale(1); }
}
.hsr-piece.on { animation: hsr-pop 0.35s ease; }
.hsr-crt.hsr-glitching { animation: hsr-screen-glitch 0.7s linear; }
.hsr-crt.hsr-flash-ok { box-shadow: inset 0 0 90px rgba(184, 255, 207, 0.28), 0 0 0 2px #161616; }
.hsr-crt.hsr-flash-bad { box-shadow: inset 0 0 90px rgba(255, 194, 122, 0.28), 0 0 0 2px #161616; }
@media (max-width: 640px) {
  .hsr-crt { border-radius: 16px; }
  .hsr-puzzle { max-height: 46%; }
  .hsr-clock { font-size: 1.25rem; }
}
@media (prefers-reduced-motion: reduce) {
  .hsr-crt, .hsr-title::before, .hsr-title::after, .hsr-cursor, .hsr-piece.on, .hsr-bit {
    animation: none !important;
  }
  .hsr-title::before, .hsr-title::after { display: none; }
  .hsr-bit { top: var(--bit-top); opacity: 1; }
}
`;
