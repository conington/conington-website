import { LegalMarkdown } from "./legal-markdown";
import { generalTermsMarkdown } from "./text/general-terms";

export function GeneralTerms() {
  return <LegalMarkdown markdown={generalTermsMarkdown} />;
}
