import Link from "next/link";

import { BingoMark, DoodleMark, EscapeMark, TriviaMark } from "./decorations";

export type FestTone = "bingo" | "trivia" | "doodles" | "escape";

const ICONS = {
  bingo: BingoMark,
  trivia: TriviaMark,
  doodles: DoodleMark,
  escape: EscapeMark,
} as const;

export function GameCard({
  href,
  title,
  description,
  action,
  tone,
}: {
  href: string;
  title: string;
  description: string;
  action: string;
  tone: FestTone;
}) {
  const Icon = ICONS[tone];
  return (
    <Link className={`ff-card ff-card-${tone}`} href={href}>
      <span className="ff-card-top">
        <span className="ff-card-icon">
          <Icon />
        </span>
        <h2>{title}</h2>
      </span>
      <p>{description}</p>
      <span className="ff-card-cta">{action}</span>
    </Link>
  );
}
