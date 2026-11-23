import { ROW_KEYS, routeLine, SPACES, type Space } from "@/lib/winter-board/board";
import type { BoardView } from "@/lib/winter-board/logic";
import { TreeArt } from "./tree-piece";
import { treeById } from "@/lib/winter-board/trees";

const INK = "#16121c";

function points(keys: readonly string[]): string {
  return routeLine(keys)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
}

function CandyPath({ keys, icy = false }: { keys: readonly string[]; icy?: boolean }) {
  const pts = points(keys);
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={pts} stroke={INK} strokeWidth={62} />
      <polyline points={pts} stroke={icy ? "#d8f3ff" : "#fbf7f0"} strokeWidth={52} />
      <polyline
        points={pts}
        stroke={icy ? "#5bc8f5" : "#e1063a"}
        strokeWidth={52}
        strokeDasharray={icy ? "10 22" : "24 24"}
        strokeLinecap="butt"
      />
    </g>
  );
}

function Ladder({ from, to, used = false }: { from: Space; to: Space; used?: boolean }) {
  // A candy cane laid from the ladder square up to where it lands, hook at the top.
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const sx = from.x + ux * 40;
  const sy = from.y + uy * 40;
  const ex = to.x - ux * 52;
  const ey = to.y - uy * 52;
  // Hook bends to the side of the line.
  const nx = -uy;
  const ny = ux;
  const hook = `M${sx},${sy} L${ex},${ey} Q${ex + ux * 30 + nx * 4},${ey + uy * 30 + ny * 4} ${ex + nx * 30},${ey + ny * 30}`;
  return (
    <g fill="none" strokeLinecap="round" opacity={0.95} className={used ? "wb-used" : undefined}>
      <path d={hook} stroke={INK} strokeWidth={26} />
      <path d={hook} stroke="#ffffff" strokeWidth={18} />
      <path d={hook} stroke="#e1063a" strokeWidth={18} strokeDasharray="12 12" strokeLinecap="butt" />
    </g>
  );
}

function Slide({ from, to, used = false }: { from: Space; to: Space; used?: boolean }) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Straight up-and-down slides get a gentle bow. Sideways ones bow more so they clear the path.
  const bend = Math.abs(dx) < 10 ? 0.12 : 0.22;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const d = `M${from.x},${from.y} Q${cx},${cy} ${to.x},${to.y}`;
  return (
    <g fill="none" strokeLinecap="round" className={used ? "wb-used" : undefined}>
      <path d={d} stroke={INK} strokeWidth={30} opacity={0.9} />
      <path d={d} stroke="#bfe9ff" strokeWidth={22} />
      <path d={d} stroke="#5bc8f5" strokeWidth={6} strokeDasharray="2 14" />
    </g>
  );
}

function GiftIcon() {
  return (
    <g stroke={INK} strokeWidth={2.4} strokeLinejoin="round">
      <rect x={-17} y={-8} width={34} height={24} rx={3} fill="#ffffff" />
      <rect x={-20} y={-15} width={40} height={10} rx={2.5} fill="#ffffff" />
      <rect x={-4} y={-15} width={8} height={31} fill="#1aaa55" />
      <path d="M0 -15 C-10 -26 -18 -20 -12 -15 Z M0 -15 C10 -26 18 -20 12 -15 Z" fill="#1aaa55" />
    </g>
  );
}

function SpaceMark({ space }: { space: Space }) {
  const base = { cx: 0, cy: 0, stroke: INK, strokeWidth: 5 };
  switch (space.kind) {
    case "start":
      return (
        <>
          <circle {...base} r={52} fill="#1aaa55" />
          <text className="wb-sq-word" y={10}>
            START
          </text>
        </>
      );
    case "finish":
      return (
        <>
          <circle {...base} r={66} fill="#f7f7f7" />
          <rect x={-8} y={-58} width={16} height={92} rx={6} fill="#ffffff" stroke={INK} strokeWidth={4} />
          <path d="M-8 -46 L8 -38 M-8 -26 L8 -18 M-8 -6 L8 2 M-8 14 L8 22" stroke="#e1063a" strokeWidth={7} />
          <circle cx={0} cy={-62} r={10} fill="#e1063a" stroke={INK} strokeWidth={3.5} />
          <text className="wb-sq-pole" y={58}>
            NORTH POLE
          </text>
        </>
      );
    case "gift":
      return (
        <>
          <circle {...base} r={44} fill="#e1063a" />
          <GiftIcon />
        </>
      );
    case "joke":
      return (
        <>
          <circle {...base} r={44} fill="#0e6e37" />
          <path d="M-22 -16 h44 a8 8 0 0 1 8 8 v16 a8 8 0 0 1 -8 8 h-26 l-12 10 v-10 h-6 a8 8 0 0 1 -8 -8 v-16 a8 8 0 0 1 8 -8 z" fill="#f7f7f7" stroke={INK} strokeWidth={2.4} />
          <text className="wb-sq-ha" y={7}>
            HA
          </text>
        </>
      );
    case "ladder":
      return (
        <>
          <circle {...base} r={44} fill="#ffffff" />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke="#e1063a" strokeWidth={9} strokeDasharray="6 6" />
          <path d="M20 22 l0 -14 m-7 7 l7 -7 l7 7" fill="none" stroke="#0e6e37" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "slide":
      return (
        <>
          <circle {...base} r={44} fill="#5bc8f5" />
          <path d="M-24 -14 C-8 -14 -10 8 8 8 C18 8 20 16 24 20" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" />
          <path d="M14 24 L26 22 L22 10" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "grinch":
      // A die-cut sticker: white rim, Grinch-green face, a sly grin, and the word GRINCH.
      return (
        <g transform="rotate(-8)">
          <circle cx={3} cy={5} r={52} fill={INK} opacity={0.55} />
          <circle {...base} r={52} fill="#ffffff" />
          <circle cx={0} cy={0} r={43} fill="#5fb92e" stroke="#2c6e12" strokeWidth={3} />
          <path d="M-26 -20 L-8 -12 M26 -20 L8 -12" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <ellipse cx={-14} cy={-5} rx={6} ry={5} fill="#e1063a" stroke={INK} strokeWidth={2} />
          <ellipse cx={14} cy={-5} rx={6} ry={5} fill="#e1063a" stroke={INK} strokeWidth={2} />
          <path d="M-20 8 Q2 22 24 4" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <rect x={-40} y={20} width={80} height={24} rx={8} fill={INK} />
          <text className="wb-sq-grinch" y={39}>
            GRINCH
          </text>
        </g>
      );
    case "fork":
      return (
        <>
          <circle {...base} r={48} fill="#8a3ffc" />
          <rect x={-3} y={-14} width={6} height={40} fill="#6b4a3a" stroke={INK} strokeWidth={2} />
          <path d="M-30 -24 h26 l8 8 l-8 8 h-26 z" fill="#bfe9ff" stroke={INK} strokeWidth={2.4} />
          <path d="M30 -6 h-26 l-8 8 l8 8 h26 z" fill="#ffffff" stroke={INK} strokeWidth={2.4} />
        </>
      );
  }
}

type Placed = { id: string; name: string; tree: string; x: number; y: number; current: boolean; bounce: string | null };

/** Fan several pieces on the same square so every piece and name stays readable. */
function placeTokens(view: BoardView): Placed[] {
  const groups = new Map<number, BoardView["players"]>();
  for (const player of view.players) {
    const list = groups.get(player.pos) ?? [];
    list.push(player);
    groups.set(player.pos, list);
  }
  const placed: Placed[] = [];
  for (const [pos, list] of groups) {
    const space = SPACES[pos];
    const n = list.length;
    list.forEach((player, i) => {
      // Up to 2 across, then more rows. Every other row shifts a little so names don't stack.
      const perRow = n === 1 ? 1 : 2;
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, n - row * perRow);
      const rows = Math.ceil(n / perRow);
      const x = space.x + (col - (inRow - 1) / 2) * 96 + (row % 2) * 22;
      const y = space.y - 34 + (row - (rows - 1) / 2) * 78;
      const last = view.last;
      const fresh = last && view.now - last.at < 4000;
      let bounce: string | null = null;
      if (fresh && last.playerId === player.id && last.via) bounce = `${last.via}-${last.seq}`;
      if (fresh && last.bumped.some((b) => b.id === player.id)) bounce = `bump-${last.seq}`;
      placed.push({ id: player.id, name: player.name, tree: player.tree, x, y, current: player.id === view.turnId, bounce });
    });
  }
  return placed;
}

function shortName(name: string): string {
  return name.length > 12 ? `${name.slice(0, 11)}…` : name;
}

function Token({ token }: { token: Placed }) {
  const label = shortName(token.name);
  const long = label.length > 9;
  const width = Math.max(64, label.length * (long ? 14.5 : 17) + 28);
  return (
    <g className={`wb-token${token.current ? " is-current" : ""}`} style={{ transform: `translate(${token.x}px, ${token.y}px)` }}>
      {token.current ? <ellipse cx={0} cy={50} rx={62} ry={18} className="wb-token-glow" /> : null}
      <g key={token.bounce ?? "still"} className={token.bounce ? "wb-bounce" : undefined}>
        <g transform="translate(-55 -70) scale(1.1)">
          <TreeArt tree={treeById(token.tree)} />
        </g>
      </g>
      <rect x={-width / 2} y={46} width={width} height={40} rx={20} fill={INK} stroke={token.current ? "#ffffff" : "#8c8794"} strokeWidth={3} />
      <text className={`wb-token-name${long ? " is-long" : ""}`} y={long ? 73 : 75}>
        {label}
      </text>
    </g>
  );
}

export function BoardSvg({ view }: { view: BoardView }) {
  const byKey = new Map(SPACES.map((space) => [space.key, space]));
  const forkA = byKey.get("r1-8");
  const forkB = byKey.get("r2-8");
  // Light up the ladder or slide the last move rode, for a few seconds.
  const last = view.last;
  const rider = last && last.via && view.now - last.at < 4000 ? view.players.find((p) => p.id === last.playerId) : null;
  const usedKey = rider ? SPACES.find((s) => s.kind === last?.via && s.to === rider.pos)?.key : null;
  return (
    <svg className="wb-board" viewBox="0 0 1600 1000" role="img" aria-label="Christmas board with a candy-cane path to the North Pole">
      <CandyPath keys={ROW_KEYS.cozyA} />
      <CandyPath keys={ROW_KEYS.cozyB} />
      <CandyPath keys={ROW_KEYS.icyA} icy />
      <CandyPath keys={ROW_KEYS.icyB} icy />
      <CandyPath keys={ROW_KEYS.row1} />
      <CandyPath keys={ROW_KEYS.row2} />
      <CandyPath keys={ROW_KEYS.row3} />
      {SPACES.filter((s) => s.kind === "slide" && s.to != null).map((s) => (
        <Slide key={s.key} from={s} to={SPACES[s.to ?? 0]} used={s.key === usedKey} />
      ))}
      {SPACES.filter((s) => s.kind === "ladder" && s.to != null).map((s) => (
        <Ladder key={s.key} from={s} to={SPACES[s.to ?? 0]} used={s.key === usedKey} />
      ))}
      {SPACES.map((space) => (
        <g key={space.key} transform={`translate(${space.x} ${space.y})`}>
          <SpaceMark space={space} />
        </g>
      ))}
      {forkA ? (
        <g className="wb-forklabels">
          <text x={forkA.x - 30} y={305} textAnchor="end">ICY</text>
          <text x={forkA.x - 30} y={335} textAnchor="end">SHORTCUT</text>
          <text x={1590} y={40} textAnchor="end">COZY PATH</text>
        </g>
      ) : null}
      {forkB ? (
        <g className="wb-forklabels">
          <text x={forkB.x + 30} y={695} textAnchor="start">ICY</text>
          <text x={forkB.x + 30} y={725} textAnchor="start">SHORTCUT</text>
          <text x={10} y={440} textAnchor="start">COZY PATH</text>
        </g>
      ) : null}
      {placeTokens(view).map((token) => (
        <Token key={token.id} token={token} />
      ))}
    </svg>
  );
}
