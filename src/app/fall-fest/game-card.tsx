import Link from "next/link";

import { BoothDrawing } from "./decorations";

export type FestTone = "bingo" | "trivia" | "doodles" | "escape";

export function Booth({
  href,
  title,
  description,
  action,
  tone,
  featured = false,
  detail,
}: {
  href: string;
  title: string;
  description: string;
  action: string;
  tone: FestTone;
  featured?: boolean;
  detail?: string;
}) {
  return (
    <Link className={`ff-booth ff-booth-${tone}${featured ? " ff-booth-feature" : ""}`} href={href}>
      <BoothDrawing tone={tone} />
      {featured ? <p className="ff-admit">All day</p> : null}
      <h2>{title}</h2>
      <p className="ff-booth-line">{description}</p>
      {detail ? <p className="ff-booth-aside">{detail}</p> : null}
      <span className="ff-stamp">{action}</span>
    </Link>
  );
}
