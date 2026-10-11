export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "mailto"; label: string; href: string };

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
  /(\*\*[^*]+\*\*|\[[^\]]+\]\(mailto:[^)\s]+\))/g;
const NUMBERED_SECTION =
  /^\*\*(\d+\.\s+[^*]+)\*\*(?:\s+([\s\S]+))?$/;

function parseInlines(text: string): Inline[] {
  const inlines: Inline[] = [];
  let last = 0;

  for (const match of text.matchAll(INLINE)) {
    const start = match.index ?? 0;
    if (start > last) {
      inlines.push({ type: "text", text: text.slice(last, start) });
    }

    const token = match[0];
    if (token.startsWith("**")) {
      inlines.push({ type: "strong", text: token.slice(2, -2) });
    } else {
      const link = /^\[([^\]]+)\]\((mailto:[^)\s]+)\)$/.exec(token);
      if (!link) {
        throw new Error(`Unrecognized vendor-agreement link: ${token}`);
      }
      inlines.push({ type: "mailto", label: link[1], href: link[2] });
    }

    last = start + token.length;
  }

  if (last < text.length) {
    inlines.push({ type: "text", text: text.slice(last) });
  }

  for (const inline of inlines) {
    if (inline.type === "text" && (inline.text.includes("**") || inline.text.includes("](mailto:"))) {
      throw new Error(
        `Unparsed markdown left in vendor agreement text: ${inline.text.slice(0, 120)}`,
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
