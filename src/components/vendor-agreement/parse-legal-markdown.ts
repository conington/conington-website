import { generalTermsSectionId } from "./anchors";

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "mailto"; label: string; href: string }
  | { type: "link"; label: string; href: string }
  | { type: "section"; label: string; href: string };

// Longer citations first. Alternation uses the first match, not the longest.
const SECTION_CITE =
  /[Ss]ection \d+ \([^)]+\)(?: of the General Terms)?|[Ss]ection \d+ or \d+(?: of the General Terms)?|[Ss]ections? \d+ (?:through|to) \d+(?:, \d+ (?:through|to) \d+)*(?:, \d+)*(?:, and \d+)?|[Ss]ection \d+ of the General Terms|[Ss]ections? \d+(?:, \d+)*(?:, or \d+)?|[Ss]ection \d+/g;

function splitCitation(citation: string): Inline[] {
  const numbers = [...citation.matchAll(/\d+/g)];
  if (numbers.length === 0) {
    throw new Error(`Section citation has no number: ${citation}`);
  }

  if (numbers.length === 1) {
    return [
      {
        type: "section",
        label: citation,
        href: `#${generalTermsSectionId(numbers[0][0])}`,
      },
    ];
  }

  const inlines: Inline[] = [];
  let cursor = 0;
  numbers.forEach((match, index) => {
    const start = match.index ?? 0;
    const numberEnd = start + match[0].length;
    let linkStart = start;
    if (index === 0 && /^[Ss]ections?\s+$/.test(citation.slice(0, start))) {
      linkStart = 0;
    }
    if (linkStart > cursor) {
      inlines.push({ type: "text", text: citation.slice(cursor, linkStart) });
    }
    let linkEnd = numberEnd;
    const parenthetical = /^\s+\([^)]+\)/.exec(citation.slice(numberEnd));
    if (parenthetical) linkEnd += parenthetical[0].length;
    inlines.push({
      type: "section",
      label: citation.slice(linkStart, linkEnd),
      href: `#${generalTermsSectionId(match[0])}`,
    });
    cursor = linkEnd;
  });
  if (cursor < citation.length) {
    inlines.push({ type: "text", text: citation.slice(cursor) });
  }

  const rebuilt = inlines
    .map((inline) => {
      if (inline.type === "text") return inline.text;
      if (inline.type === "section") return inline.label;
      throw new Error("Citation split produced an unexpected inline.");
    })
    .join("");
  if (rebuilt !== citation) {
    throw new Error(`Section link split changed wording: ${citation}`);
  }
  return inlines;
}

function linkSectionCites(text: string): Inline[] {
  const inlines: Inline[] = [];
  const cites = new RegExp(SECTION_CITE.source, "g");
  let last = 0;
  for (const match of text.matchAll(cites)) {
    const start = match.index ?? 0;
    if (start > last) {
      inlines.push({ type: "text", text: text.slice(last, start) });
    }
    inlines.push(...splitCitation(match[0]));
    last = start + match[0].length;
  }
  if (last < text.length) {
    inlines.push({ type: "text", text: text.slice(last) });
  }
  return inlines;
}

export type ParagraphBlock = { type: "p"; inlines: Inline[] };
export type ListBlock = { type: "ul"; items: Inline[][] };
export type SectionBlock = {
  type: "section";
  heading: string;
  blocks: Array<ParagraphBlock | ListBlock>;
};
export type PartBlock = {
  type: "part";
  heading: string;
  blocks: Array<ParagraphBlock | ListBlock | SectionBlock>;
};

export type LegalBlock = PartBlock | ParagraphBlock | ListBlock;

const INLINE =
  /(\*\*[^*]+\*\*|\[[^\]]+\]\((?:mailto:|\/)[^)\s]*\))/g;
const NUMBERED_SECTION =
  /^\*\*(\d+\.\s+[^*]+)\*\*(?:\s+([\s\S]+))?$/;

function parseInlines(text: string): Inline[] {
  const inlines: Inline[] = [];
  let last = 0;

  for (const match of text.matchAll(INLINE)) {
    const start = match.index ?? 0;
    if (start > last) {
      inlines.push(...linkSectionCites(text.slice(last, start)));
    }

    const token = match[0];
    if (token.startsWith("**")) {
      inlines.push({ type: "strong", text: token.slice(2, -2) });
    } else {
      const link = /^\[([^\]]+)\]\(((?:mailto:|\/)[^)\s]*)\)$/.exec(token);
      if (!link) {
        throw new Error(`Unrecognized vendor-agreement link: ${token}`);
      }
      inlines.push({
        type: link[2].startsWith("mailto:") ? "mailto" : "link",
        label: link[1],
        href: link[2],
      });
    }

    last = start + token.length;
  }

  if (last < text.length) {
    inlines.push(...linkSectionCites(text.slice(last)));
  }

  for (const inline of inlines) {
    if (inline.type !== "text") continue;
    if (inline.text.includes("**") || inline.text.includes("](")) {
      throw new Error(
        `Unparsed markdown left in vendor agreement text: ${inline.text.slice(0, 120)}`,
      );
    }
    if (/[Ss]ection \d+/.test(inline.text)) {
      throw new Error(
        `Unlinked section reference in vendor agreement: ${inline.text.slice(0, 160)}`,
      );
    }
  }

  return inlines;
}

type RawBlock =
  | { kind: "h2"; text: string }
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] };

function rawBlocks(markdown: string): RawBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: RawBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trimEnd();
    if (line.trim() === "") {
      index += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      blocks.push({ kind: "h2", text: line.slice(3).trim() });
      index += 1;
      continue;
    }

    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (index < lines.length && lines[index].trimEnd().startsWith("- ")) {
        items.push(lines[index].trimEnd().slice(2).trim());
        index += 1;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      !lines[index].startsWith("## ") &&
      !lines[index].trimEnd().startsWith("- ")
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ kind: "p", text: paragraph.join(" ") });
  }

  return blocks;
}

export function parseLegalMarkdown(markdown: string): LegalBlock[] {
  const nodes: LegalBlock[] = [];
  let part: PartBlock | null = null;
  let section: SectionBlock | null = null;

  const flushSection = () => {
    if (!section) return;
    if (!part) {
      throw new Error(
        `Vendor agreement section "${section.heading}" is outside a part heading.`,
      );
    }
    part.blocks.push(section);
    section = null;
  };

  const flushPart = () => {
    flushSection();
    if (part) nodes.push(part);
    part = null;
  };

  const pushFlow = (block: ParagraphBlock | ListBlock) => {
    if (section) {
      section.blocks.push(block);
      return;
    }
    if (part) {
      part.blocks.push(block);
      return;
    }
    nodes.push(block);
  };

  for (const block of rawBlocks(markdown)) {
    if (block.kind === "h2") {
      flushPart();
      part = { type: "part", heading: block.text, blocks: [] };
      continue;
    }

    if (block.kind === "p") {
      const numbered = NUMBERED_SECTION.exec(block.text);
      if (numbered) {
        flushSection();
        section = { type: "section", heading: numbered[1], blocks: [] };
        if (numbered[2]) {
          section.blocks.push({ type: "p", inlines: parseInlines(numbered[2]) });
        }
        continue;
      }
      pushFlow({ type: "p", inlines: parseInlines(block.text) });
      continue;
    }

    pushFlow({
      type: "ul",
      items: block.items.map((item) => parseInlines(item)),
    });
  }

  flushPart();
  return nodes;
}
