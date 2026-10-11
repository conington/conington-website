export const PAGE_TOP_ID = "top";
export const HOW_YOU_ACCEPT_ID = "how-you-accept";
export const GENERAL_TERMS_PART_ID = "part-1-general-terms";

export function generalTermsSectionId(sectionNumber: number | string) {
  return `general-terms-${sectionNumber}`;
}

export function agreementSectionId(sectionNumber: number | string) {
  return `agreement-section-${sectionNumber}`;
}

export function agreementPartAnchor(heading: string) {
  const match = /^Part (\d+): Agreement ([ABC])\b/.exec(heading);
  if (!match) {
    throw new Error(`Unexpected agreement heading: ${heading}`);
  }
  const [, part, letter] = match;
  return {
    id: `part-${part}-agreement-${letter.toLowerCase()}`,
    label: `Part ${part} Agreement ${letter}`,
  };
}

export function partAnchorId(heading: string) {
  if (heading.startsWith("Part 1:")) return GENERAL_TERMS_PART_ID;
  return agreementPartAnchor(heading).id;
}

export function numberedSectionId(partHeading: string, sectionHeading: string) {
  const match = /^(\d+)\./.exec(sectionHeading);
  if (!match) {
    throw new Error(`Section heading has no number: ${sectionHeading}`);
  }
  if (partHeading.startsWith("Part 1:")) return generalTermsSectionId(match[1]);
  return agreementSectionId(match[1]);
}
