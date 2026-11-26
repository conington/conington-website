import { FORK_A_KEY, FORK_B_KEY, ROW_KEYS, routeLine, SPACES, VIEW_H, VIEW_W, type Space } from "@/lib/winter-board/board";
import type { BoardView } from "@/lib/winter-board/logic";
import type { ElfPhase } from "./elf";
import { Scenery } from "./scenery";
import { TreeArt } from "./tree-piece";
import { treeById } from "@/lib/winter-board/trees";

const INK = "#0a1f4a";

function points(keys: readonly string[]): string {
  return routeLine(keys)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
}

/** A raised snow road with a drop shadow. Icy shortcuts are pale ice with a darker blue edge. */
function SnowRoad({ keys, icy = false }: { keys: readonly string[]; icy?: boolean }) {
  const pts = points(keys);
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={pts} stroke="#0a1f4a" strokeOpacity={0.45} strokeWidth={70} transform="translate(0 12)" />
      <polyline points={pts} stroke={icy ? "#1d5aa8" : INK} strokeWidth={70} />
      <polyline points={pts} stroke={icy ? "#7fc0ef" : "#a9c8ee"} strokeWidth={60} />
      <polyline points={pts} stroke={icy ? "#cfeaff" : "#ffffff"} strokeWidth={48} transform="translate(0 -4)" />
      {icy ? <polyline points={pts} stroke="#ffffff" strokeWidth={6} strokeDasharray="4 26" transform="translate(0 -4)" /> : null}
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
    <g fill="none" strokeLinecap="round" className={used ? "wb-used" : undefined}>
      <path d={hook} stroke="#0a1f4a" strokeOpacity={0.4} strokeWidth={28} transform="translate(5 10)" />
      <path d={hook} stroke={INK} strokeWidth={28} />
      <path d={hook} stroke="#ffffff" strokeWidth={19} />
      <path d={hook} stroke="#e0103a" strokeWidth={19} strokeDasharray="12 12" strokeLinecap="butt" />
      <path d={hook} stroke="#ffffff" strokeOpacity={0.7} strokeWidth={5} transform="translate(-4 -4)" />
    </g>
  );
}

function Slide({ from, to, used = false }: { from: Space; to: Space; used?: boolean }) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Straight up-and-down slides get a gentle bow. Ones along a row bow into the open gap
  // between rows (down from the top row, up from the others) so they clear the path.
  const along = Math.abs(dy) < 10;
  const cx = along ? mx : mx - dy * 0.12;
  const cy = along ? my + (from.y < VIEW_H / 3 ? 1 : -1) * Math.abs(dx) * 0.24 : my + dx * 0.12;
  const d = `M${from.x},${from.y} Q${cx},${cy} ${to.x},${to.y}`;
  return (
    <g fill="none" strokeLinecap="round" className={used ? "wb-used" : undefined}>
      <path d={d} stroke="#0a1f4a" strokeOpacity={0.4} strokeWidth={32} transform="translate(5 10)" />
      <path d={d} stroke="#1d5aa8" strokeWidth={32} />
      <path d={d} stroke="#9fd4f7" strokeWidth={22} />
      <path d={d} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={6} transform="translate(-3 -4)" />
      <path d={d} stroke="#2f6fc0" strokeWidth={5} strokeDasharray="2 16" transform="translate(2 4)" />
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

const ICY_EDGE = "#0b3a80";

function shade(hex: string, k = 0.62): string {
  const n = parseInt(hex.slice(1), 16);
  // Mix toward the navy ink so token sides read as blue shadow, never grey or black.
  const navy = [10, 31, 74];
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * k + navy[i] * (1 - k)));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A bevelled 3D token: a darker side under the face, an outline, and a highlight on the top edge. */
function Bevel({ r, fill, edge = INK, width = 5 }: { r: number; fill: string; edge?: string; width?: number }) {
  const h = r * 0.68;
  return (
    <>
      <circle cx={0} cy={9} r={r} fill={shade(fill)} stroke={edge} strokeWidth={width} />
      <circle cx={0} cy={0} r={r} fill={fill} stroke={edge} strokeWidth={width} />
      <path d={`M${-h} ${-r * 0.3} A${h} ${h} 0 0 1 ${r * 0.3} ${-h}`} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" />
    </>
  );
}

function SpaceMark({ space }: { space: Space }) {
  const icy = space.branch === "icy" || space.kind === "slide";
  switch (space.kind) {
    case "start":
      return (
        <>
          <Bevel r={52} fill="#1aaa55" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <text className="wb-sq-word" y={10}>
            START
          </text>
        </>
      );
    case "finish":
      // The North Pole: a red and white striped pole on a snow mound with a pile of gifts. No gold glow.
      return (
        <>
          <ellipse cx={0} cy={30} rx={86} ry={34} fill="#a9c8ee" stroke={INK} strokeWidth={5} />
          <ellipse cx={0} cy={22} rx={80} ry={28} fill="#ffffff" />
          <rect x={-11} y={-92} width={22} height={118} rx={8} fill="#ffffff" stroke={INK} strokeWidth={5} />
          <path d="M-11 -78 L11 -68 M-11 -54 L11 -44 M-11 -30 L11 -20 M-11 -6 L11 4" stroke="#e0103a" strokeWidth={9} />
          <circle cx={0} cy={-100} r={15} fill="#e0103a" stroke={INK} strokeWidth={4} />
          <path d="M-5 -106 a6 6 0 0 1 8 -2" stroke="#ffffff" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <g stroke={INK} strokeWidth={3.5} strokeLinejoin="round">
            <rect x={-66} y={-2} width={40} height={32} rx={3} fill="#e0103a" />
            <rect x={-50} y={-2} width={8} height={32} fill="#ffffff" />
            <rect x={24} y={2} width={44} height={28} rx={3} fill="#1f8a4c" />
            <rect x={42} y={2} width={8} height={28} fill="#ffffff" />
            <rect x={-44} y={-26} width={30} height={26} rx={3} fill="#3aa6e8" />
            <rect x={-33} y={-26} width={8} height={26} fill="#ffffff" />
            <rect x={14} y={-22} width={30} height={24} rx={3} fill="#ff6fb5" />
            <rect x={25} y={-22} width={8} height={24} fill="#ffffff" />
          </g>
          <text className="wb-sq-pole" y={64}>
            NORTH POLE
          </text>
        </>
      );
    case "gift":
      return (
        <>
          <Bevel r={44} fill="#e1063a" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <GiftIcon />
        </>
      );
    case "joke":
      return (
        <>
          <Bevel r={44} fill="#0e6e37" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <path d="M-22 -16 h44 a8 8 0 0 1 8 8 v16 a8 8 0 0 1 -8 8 h-26 l-12 10 v-10 h-6 a8 8 0 0 1 -8 -8 v-16 a8 8 0 0 1 8 -8 z" fill="#f7f7f7" stroke={INK} strokeWidth={2.4} />
          <text className="wb-sq-ha" y={7}>
            HA
          </text>
        </>
      );
    case "ladder":
      return (
        <>
          <Bevel r={44} fill="#ffffff" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" />
          <path d="M-6 24 V-8 C-6 -26 18 -26 18 -8" fill="none" stroke="#e1063a" strokeWidth={9} strokeDasharray="6 6" />
          <path d="M20 22 l0 -14 m-7 7 l7 -7 l7 7" fill="none" stroke="#0e6e37" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "slide":
      return (
        <>
          <Bevel r={44} fill="#3aa6e8" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <path d="M-24 -14 C-8 -14 -10 8 8 8 C18 8 20 16 24 20" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" />
          <path d="M14 24 L26 22 L22 10" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "grinch":
      // A die-cut sticker: white rim, Grinch-green face, a sly grin, and the word GRINCH.
      return (
        <g transform="rotate(-8)">
          <Bevel r={52} fill="#ffffff" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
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
          <Bevel r={48} fill="#8a3ffc" edge={icy ? ICY_EDGE : INK} width={icy ? 7 : 5} />
          <rect x={-3} y={-14} width={6} height={40} fill="#6b4a3a" stroke={INK} strokeWidth={2} />
          <path d="M-30 -24 h26 l8 8 l-8 8 h-26 z" fill="#bfe9ff" stroke={INK} strokeWidth={2.4} />
          <path d="M30 -6 h-26 l-8 8 l8 8 h26 z" fill="#ffffff" stroke={INK} strokeWidth={2.4} />
        </>
      );
  }
}

type Placed = { id: string; tree: string; x: number; y: number; scale: number; current: boolean; bounce: string | null; spot?: boolean; mine?: boolean };
type Label = { key: string; x: number; y: number; width: number; size: number; mine: boolean; lines: { text: string; current: boolean }[] };

const LINE_H = 30;
/** On a narrow screen the board is drawn small, so name tags are drawn about twice as big. */
const BIG_TAGS = 1.9;
/** On a player's own screen, everyone else's tag is drawn smaller and tucked above their trees, so the path stays clear. */
const OTHER_TAGS = 1.1;
/** A player's own "YOU ARE HERE" tag: small too, a touch bigger than the others so it's easy to spot. */
const MINE_TAGS = 1.3;
/** Trees (and the pink ring) stay this far inside the board's left and right edges, so the end squares never clip them. */
const EDGE_PAD = 84;
/** Trees on the top row sit a little lower so the star and the pink ring stay inside the board. */
const TOP_PAD = 92;

function shortName(name: string): string {
  return name.length > 12 ? `${name.slice(0, 11)}…` : name;
}

function labelWidth(lines: { text: string }[], size: number): number {
  return Math.max(64 * size, ...lines.map((line) => (line.text.length * 17 + 28) * size));
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return Math.abs(a.x - b.x) * 2 < a.width + b.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/**
 * Pieces sharing a square fan out a little and share one name tag that lists them
 * (up to 3 names, then "+N more"), so names never print on top of each other.
 * A tag that would cover a neighbor's tag moves above its trees instead.
 */
function placeTokens(view: BoardView, bigTags: boolean, elf: ElfPhase | null, meId: string | null): { trees: Placed[]; labels: Label[] } {
  const size = bigTags ? BIG_TAGS : 1;
  const groups = new Map<number, BoardView["players"]>();
  for (const entry of view.players) {
    // During the elf's shuffle its target still stands where it was; it slides once the spotlight lands.
    const player = elf && !elf.landed && entry.id === elf.elf.target.id ? { ...entry, pos: elf.elf.from } : entry;
    const list = groups.get(player.pos) ?? [];
    if (player.id === view.turnId) list.unshift(player);
    else list.push(player);
    groups.set(player.pos, list);
  }
  const trees: Placed[] = [];
  const labels: Label[] = [];
  const boxes: { x: number; y: number; width: number; height: number }[] = [];
  const last = view.last;
  const fresh = last && view.now - last.at < 4000;
  for (const [pos, list] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const space = SPACES[pos];
    const n = list.length;
    const shown = Math.min(n, 4);
    const scale = n === 1 ? 1 : 0.86;
    // Draw the back trees first so the current player's tree sits on top.
    for (let i = n - 1; i >= 0; i -= 1) {
      const player = list[i];
      const slot = Math.min(i, shown - 1);
      const x = Math.min(VIEW_W - EDGE_PAD, Math.max(EDGE_PAD, space.x + (n === 1 ? 0 : (slot - (shown - 1) / 2) * 34)));
      const y = Math.max(TOP_PAD, space.y - 34 + (n === 1 ? 0 : (slot % 2) * 6));
      let bounce: string | null = null;
      if (fresh && last.playerId === player.id && last.via) bounce = `${last.via}-${last.seq}`;
      if (fresh && last.bumped.some((b) => b.id === player.id)) bounce = `bump-${last.seq}`;
      trees.push({ id: player.id, tree: player.tree, x, y, scale, current: !elf && player.id === view.turnId, bounce, spot: elf?.spotlightId === player.id, mine: player.id === meId });
    }
    const names = list.map((player) => ({ text: shortName(player.name), current: player.id === view.turnId }));
    // Big tags keep to one line: the first name and how many more share the square.
    // On a player's own screen, their square's tag says so in place of their name.
    const mine = meId != null && list.some((player) => player.id === meId);
    const lines = mine
      ? [{ text: n === 1 ? "YOU ARE HERE" : `YOU +${n - 1}`, current: false }]
      : bigTags
      ? [{ text: n === 1 ? names[0].text : `${names[0].text} +${n - 1}`, current: names[0].current }]
      : n <= 3
        ? names
        : [...names.slice(0, 2), { text: `+${n - 2} more`, current: false }];
    const tagSize = meId != null ? (mine ? MINE_TAGS : OTHER_TAGS) : size;
    const width = labelWidth(lines, tagSize);
    const height = (lines.length * LINE_H + 12) * tagSize;
    // Under the trees first, then above them, then one more row further out.
    // Other players' tags on a player's screen go above the trees first, off the path.
    const order = meId != null
      ? [space.y - 108 - height, space.y - 112 - 2 * height, space.y + 12, space.y + 16 + height]
      : [space.y + 12, space.y - 112 - height, space.y + 16 + height, space.y - 116 - 2 * height, space.y + 20 + 2 * height];
    const spots = order
      .map((y) => ({ x: Math.min(VIEW_W - width / 2 - 4, Math.max(width / 2 + 4, space.x)), y, width, height }))
      .filter((spot) => spot.y >= 0 && spot.y + spot.height <= VIEW_H);
    // If every spot is taken, slide the tag sideways before letting it cover another.
    const nudged = [0.6, -0.6, 1.1, -1.1].flatMap((k) =>
      spots.map((spot) => ({ ...spot, x: Math.min(VIEW_W - width / 2 - 4, Math.max(width / 2 + 4, space.x + k * width)) })),
    );
    const box = [...spots, ...nudged].find((spot) => !boxes.some((b) => overlaps(b, spot))) ?? spots[0];
    boxes.push(box);
    labels.push({ key: `at-${pos}`, x: box.x, y: box.y, width, size: tagSize, mine, lines });
  }
  return { trees, labels };
}

function Token({ token }: { token: Placed }) {
  return (
    <g className={`wb-token${token.current ? " is-current" : ""}`} style={{ transform: `translate(${token.x}px, ${token.y}px)` }}>
      {token.current ? <ellipse cx={0} cy={44} rx={56} ry={16} className="wb-token-glow" /> : null}
      {token.mine ? (
        <g className="wb-you-ring">
          <ellipse cx={0} cy={6} rx={74} ry={Math.min(88, token.y - 8)} fill="none" stroke="#ff6fb5" strokeWidth={26} opacity={0.35} />
          <ellipse cx={0} cy={6} rx={70} ry={Math.min(84, token.y - 12)} fill="none" stroke="#ffffff" strokeWidth={16} />
          <ellipse cx={0} cy={6} rx={70} ry={Math.min(84, token.y - 12)} fill="none" stroke="#ff6fb5" strokeWidth={10} />
        </g>
      ) : null}
      <g key={token.bounce ?? "still"} className={token.bounce ? "wb-bounce" : undefined}>
        <g transform={`scale(${token.scale}) translate(-55 -70) scale(1.1)`}>
          <TreeArt tree={treeById(token.tree)} />
        </g>
      </g>
    </g>
  );
}

function NameTag({ label }: { label: Label }) {
  const height = label.lines.length * LINE_H + 12;
  const current = label.lines.some((line) => line.current);
  const width = label.width / label.size;
  return (
    <g className="wb-nametag" transform={`translate(${label.x} ${label.y}) scale(${label.size})`}>
      <rect
        x={-width / 2}
        y={0}
        width={width}
        height={height}
        rx={18}
        fill={label.mine ? "#ff6fb5" : "#0d2350"}
        stroke={label.mine ? "#ffffff" : current ? "#ffffff" : "#bfe3ff"}
        strokeWidth={label.mine || current ? 4 : 2.5}
      />
      {label.lines.map((line, i) => (
        <text key={`${line.text}-${i}`} className={`wb-token-name${line.current ? " is-current" : ""}${label.mine ? " is-mine" : ""}`} y={6 + LINE_H * (i + 1) - 6}>
          {line.text}
        </text>
      ))}
    </g>
  );
}

export function BoardSvg({
  view,
  bigTags = false,
  elf = null,
  meId = null,
}: {
  view: BoardView;
  bigTags?: boolean;
  elf?: ElfPhase | null;
  /** On a player's screen: their own tree gets a pink "You are here" ring. */
  meId?: string | null;
}) {
  const byKey = new Map(SPACES.map((space) => [space.key, space]));
  const forkA = byKey.get(FORK_A_KEY);
  const forkB = byKey.get(FORK_B_KEY);
  const { trees, labels } = placeTokens(view, bigTags, elf, meId);
  const spotTree = trees.find((token) => token.spot) ?? null;
  // Light up the ladder or slide the last move rode, for a few seconds.
  const last = view.last;
  const rider = last && last.via && view.now - last.at < 4000 ? view.players.find((p) => p.id === last.playerId) : null;
  const usedKey = rider ? SPACES.find((s) => s.kind === last?.via && s.to === rider.pos)?.key : null;
  return (
    <svg className="wb-board" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label="North Pole wonderland board with a snowy road to the North Pole">
      <Scenery />
      <g>
      <SnowRoad keys={ROW_KEYS.cozyA} />
      <SnowRoad keys={ROW_KEYS.cozyB} />
      <SnowRoad keys={ROW_KEYS.icyA} icy />
      <SnowRoad keys={ROW_KEYS.icyB} icy />
      <SnowRoad keys={ROW_KEYS.row1} />
      <SnowRoad keys={ROW_KEYS.row2} />
      <SnowRoad keys={ROW_KEYS.row3} />
      </g>
      {SPACES.filter((s) => s.kind === "slide" && s.to != null).map((s) => (
        <Slide key={s.key} from={s} to={SPACES[s.to ?? 0]} used={s.key === usedKey} />
      ))}
      {SPACES.filter((s) => s.kind === "ladder" && s.to != null).map((s) => (
        <Ladder key={s.key} from={s} to={SPACES[s.to ?? 0]} used={s.key === usedKey} />
      ))}
      {SPACES.map((space) => (
        <g key={space.key} transform={`translate(${space.x} ${space.y})`}>
          {space.branch === "icy" || space.kind === "slide" ? <circle cx={0} cy={4} r={60} fill="#cfeaff" stroke={ICY_EDGE} strokeWidth={5} /> : null}
          <SpaceMark space={space} />
        </g>
      ))}
      {forkA ? (
        <g className="wb-forklabels">
          <text x={forkA.x - 96} y={300} textAnchor="end">ICY</text>
          <text x={forkA.x - 96} y={332} textAnchor="end">SHORTCUT</text>
          <text x={VIEW_W - 10} y={40} textAnchor="end">COZY PATH</text>
        </g>
      ) : null}
      {forkB ? (
        <g className="wb-forklabels">
          <text x={forkB.x + 96} y={690} textAnchor="start">ICY</text>
          <text x={forkB.x + 96} y={722} textAnchor="start">SHORTCUT</text>
          <text x={10} y={440} textAnchor="start">COZY PATH</text>
        </g>
      ) : null}
      {elf ? <rect className="wb-elf-dim" x={0} y={0} width={VIEW_W} height={VIEW_H} /> : null}
      {spotTree ? (
        <g className="wb-elf-spotmove" style={{ transform: `translate(${spotTree.x}px, ${spotTree.y}px)` }}>
          <ellipse cx={0} cy={6} rx={72} ry={80} className="wb-elf-spot" />
        </g>
      ) : null}
      {[...trees.filter((token) => !token.spot), ...trees.filter((token) => token.spot)].map((token) => (
        <Token key={token.id} token={token} />
      ))}
      {labels.map((label) => (
        <NameTag key={label.key} label={label} />
      ))}
    </svg>
  );
}
