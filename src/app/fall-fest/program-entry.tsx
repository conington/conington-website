import Link from "next/link";

export function ProgramEntry({
  href,
  title,
  description,
  action,
  featured = false,
  detail,
  when,
}: {
  href: string;
  title: string;
  description: string;
  action: string;
  featured?: boolean;
  detail?: string;
  when?: string;
}) {
  return (
    <li className={featured ? "ff-entry ff-entry-feature" : when ? "ff-entry ff-entry-timed" : "ff-entry"}>
      <Link className="ff-entry-link" href={href}>
        {when ? <p className="ff-when">{when}</p> : null}
        <h3 className="ff-entry-title">{title}</h3>
        {featured ? null : <span className="ff-leaders" aria-hidden="true" />}
        <span className="ff-go">{action}</span>
        <p className="ff-entry-line">{description}</p>
        {detail ? <p className="ff-entry-aside">{detail}</p> : null}
      </Link>
    </li>
  );
}
