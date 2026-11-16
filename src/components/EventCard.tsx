import type { CSSProperties } from "react";
import Image from "next/image";
import { RsvpForm } from "@/components/RsvpForm";

type EventCardProps = {
  date: string;
  time: string;
  title: string;
  location: string;
  description: string;
  /** Internal RSVP event key (must match src/lib/events.ts). Renders an <RsvpForm> when set. */
  rsvpEventKey?: string;
  /** External registration link, used when RSVP is handled by a third party. */
  externalRegister?: { href: string; label: string };
  /** Secondary line, such as a table sign-up mailto. */
  tableSignup?: { href: string; label: string };
  /** Promo art shown next to the RSVP form. */
  image?: { src: string; alt: string };
  /** Portrait flyer beside the copy on wide screens, above it on phones. */
  flyer?: { src: string; alt: string; width: number; height: number };
  /** Small venue/host logo shown beside the title. */
  venueLogo?: { src: string; alt: string };
  /** Slight pinned-to-corkboard tilt, in degrees. Straightens out on hover. */
  rotate?: number;
};

export function EventCard({
  date,
  time,
  title,
  location,
  description,
  rsvpEventKey,
  externalRegister,
  tableSignup,
  image,
  flyer,
  venueLogo,
  rotate = 0,
}: EventCardProps) {
  const style = { "--tilt": `${rotate}deg` } as CSSProperties;

  return (
    <article
      style={style}
      className="ticket-card relative flex flex-col border-4 border-ink bg-paper p-6"
    >
      <span
        aria-hidden="true"
        className="stamp-tape cut-corners absolute -top-4 left-6 -rotate-6 border border-ink/20 bg-pink px-4 py-1 font-mono text-[10px] font-bold tracking-widest text-paper uppercase"
      >
        Admit One
      </span>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm tracking-widest text-pink uppercase">
            {date} &middot; {time}
          </p>
          <h2 className="font-display text-misprint mt-2 text-2xl leading-tight tracking-tight text-ink uppercase md:text-3xl">
            {title}
          </h2>
          <p className="mt-1 text-sm font-semibold tracking-wide text-ink/70 uppercase">
            {location}
          </p>
        </div>
        {venueLogo && (
          <Image
            src={venueLogo.src}
            alt={venueLogo.alt}
            width={80}
            height={80}
            className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20"
          />
        )}
      </div>

      {/* Ticket-stub perforation */}
      <div className="my-5 flex items-center" aria-hidden="true">
        <span className="h-3 w-3 shrink-0 -translate-x-1/2 rounded-[50%] border-2 border-ink bg-paper" />
        <div className="h-0 flex-1 border-t-2 border-dashed border-ink/30" />
        <span className="h-3 w-3 shrink-0 translate-x-1/2 rounded-[50%] border-2 border-ink bg-paper" />
      </div>

      <div className={flyer ? "flex flex-col items-center gap-6 md:flex-row md:items-start" : undefined}>
        {flyer && (
          <a
            href={flyer.src}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-[220px] max-w-full shrink-0 border-2 border-ink shadow-[4px_4px_0_var(--ink)] md:w-[240px]"
          >
            <Image
              src={flyer.src}
              alt={flyer.alt}
              width={flyer.width}
              height={flyer.height}
              sizes="240px"
              className="h-auto w-full"
            />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
        <div className={flyer ? "w-full min-w-0 flex-1" : undefined}>
      <p className="text-ink/80">{description}</p>

      {tableSignup && (
        <p className="mt-4 text-ink/80">
          <a
            href={tableSignup.href}
            className="font-semibold underline decoration-pink decoration-2 underline-offset-4"
          >
            {tableSignup.label}
          </a>
        </p>
      )}

      {rsvpEventKey && (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          {image && (
            <Image
              src={image.src}
              alt={image.alt}
              width={400}
              height={400}
              className="w-full max-w-xs shrink-0 self-center border-2 border-ink object-contain bg-paper sm:w-64"
            />
          )}
          <div className="w-full flex-1">
            <RsvpForm eventKey={rsvpEventKey} />
          </div>
        </div>
      )}

      {externalRegister && (
        <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          {image && (
            <Image
              src={image.src}
              alt={image.alt}
              width={400}
              height={400}
              className="w-full max-w-xs shrink-0 self-center border-2 border-ink object-contain bg-paper sm:w-64"
            />
          )}
          <a
            href={externalRegister.href}
            target="_blank"
            rel="noopener noreferrer"
            className="cut-corners font-display inline-flex min-h-11 w-fit max-w-full items-center justify-center bg-pink px-6 py-3 text-center text-xl leading-none tracking-widest whitespace-normal text-paper uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:opacity-90"
          >
            {externalRegister.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      )}
        </div>
      </div>
    </article>
  );
}
