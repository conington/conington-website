import type { ReactNode } from "react";
import { PAGE_TOP_ID, numberedSectionId, partAnchorId } from "./anchors";
import {
  parseLegalMarkdown,
  type Inline,
  type LegalBlock,
  type ListBlock,
  type ParagraphBlock,
  type PartBlock,
  type SectionBlock,
} from "./parse-legal-markdown";

export const legalLinkClassName =
  "break-words font-medium text-ink underline decoration-pink decoration-2 underline-offset-2 hover:decoration-ink";

function Inlines({ inlines }: { inlines: Inline[] }) {
  const nodes: ReactNode[] = [];
  inlines.forEach((inline, index) => {
    if (inline.type === "text") {
      nodes.push(inline.text);
      return;
    }
    if (inline.type === "strong") {
      nodes.push(
        <strong key={index} className="font-semibold">
          {inline.text}
        </strong>,
      );
      return;
    }
    nodes.push(
      <a key={index} href={inline.href} className={legalLinkClassName}>
        {inline.label}
      </a>,
    );
  });
  return nodes;
}

function Paragraph({ block }: { block: ParagraphBlock }) {
  return (
    <p className="text-base leading-7 text-pretty text-ink">
      <Inlines inlines={block.inlines} />
    </p>
  );
}

function BulletList({ block }: { block: ListBlock }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-base leading-7 text-ink marker:text-ink">
      {block.items.map((item, index) => (
        <li key={index} className="pl-1">
          <Inlines inlines={item} />
        </li>
      ))}
    </ul>
  );
}

function Flow({ block }: { block: ParagraphBlock | ListBlock }) {
  if (block.type === "p") return <Paragraph block={block} />;
  return <BulletList block={block} />;
}

function Section({
  block,
  partHeading,
}: {
  block: SectionBlock;
  partHeading: string;
}) {
  return (
    <section
      id={numberedSectionId(partHeading, block.heading)}
      className="flex scroll-mt-6 flex-col gap-3"
    >
      <h3 className="font-sans text-lg leading-snug font-semibold text-ink">
        {block.heading}
      </h3>
      {block.blocks.map((child, index) => (
        <Flow key={index} block={child} />
      ))}
    </section>
  );
}

function Part({ block }: { block: PartBlock }) {
  const headingId = partAnchorId(block.heading);

  return (
    <section className="flex flex-col gap-8" aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="font-display scroll-mt-6 border-t-4 border-pink pt-6 text-3xl leading-tight tracking-wide text-balance text-ink uppercase"
      >
        {block.heading}
      </h2>
      <div className="flex flex-col gap-8">
        {block.blocks.map((child, index) =>
          child.type === "section" ? (
            <Section key={child.heading} block={child} partHeading={block.heading} />
          ) : (
            <Flow key={index} block={child} />
          ),
        )}
      </div>
      <a
        href={`#${PAGE_TOP_ID}`}
        className={`${legalLinkClassName} inline-block self-start py-1 font-mono text-sm tracking-wide print:hidden`}
      >
        Back to top
      </a>
    </section>
  );
}

function BlockView({ block }: { block: LegalBlock }) {
  if (block.type === "part") return <Part block={block} />;
  return <Flow block={block} />;
}

export function LegalMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseLegalMarkdown(markdown);
  return (
    <div className="flex flex-col gap-12">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </div>
  );
}
