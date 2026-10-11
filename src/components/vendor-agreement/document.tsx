import {
  agreementPartAnchor,
  GENERAL_TERMS_PART_ID,
  HOW_YOU_ACCEPT_ID,
  PAGE_TOP_ID,
} from "./anchors";
import { GeneralTerms } from "./general-terms";
import { legalLinkClassName, LegalMarkdown } from "./legal-markdown";
import { howYouAcceptMarkdown } from "./text/how-you-accept";

const printStyles = `
@media print {
  header,
  footer {
    display: none !important;
  }
  body {
    background: #fff !important;
  }
  body::before,
  body::after {
    display: none !important;
  }
  @page {
    margin: 0.6in;
  }
}
`;

export function VendorAgreementDocument({
  title,
  agreementMarkdown,
}: {
  title: string;
  agreementMarkdown: string;
}) {
  const agreementHeading = /^## (.+)$/m.exec(agreementMarkdown)?.[1];
  if (!agreementHeading) {
    throw new Error("Vendor agreement is missing its part heading.");
  }
  const agreementJump = agreementPartAnchor(agreementHeading);

  return (
    <div className="flex-1 bg-paper text-ink">
      <style>{printStyles}</style>
      <article className="mx-auto w-full max-w-prose px-5 py-10 text-base break-words sm:px-6 md:py-14 print:max-w-none print:bg-white print:px-0 print:py-0">
        <p className="font-mono text-[11px] tracking-[0.28em] text-ink uppercase">
          CONington 2027 Vendor Agreement
        </p>
        <h1
          id={PAGE_TOP_ID}
          tabIndex={-1}
          className="font-display mt-3 text-4xl leading-[0.95] tracking-tight text-balance text-ink uppercase focus:outline-none sm:text-5xl"
        >
          {title}
        </h1>
        <div className="mt-5 h-1 w-16 bg-pink" aria-hidden="true" />

        <nav aria-label="On this page" className="mt-6 print:hidden">
          <ul className="flex flex-col gap-1 text-base leading-7">
            <li>
              <a
                href={`#${HOW_YOU_ACCEPT_ID}`}
                className={`${legalLinkClassName} inline-block py-1`}
              >
                How you accept
              </a>
            </li>
            <li>
              <a
                href={`#${GENERAL_TERMS_PART_ID}`}
                className={`${legalLinkClassName} inline-block py-1`}
              >
                Part 1 General Terms
              </a>
            </li>
            <li>
              <a
                href={`#${agreementJump.id}`}
                className={`${legalLinkClassName} inline-block py-1`}
              >
                {agreementJump.label}
              </a>
            </li>
          </ul>
        </nav>

        <div
          id={HOW_YOU_ACCEPT_ID}
          className="mt-8 scroll-mt-6 border-l-4 border-pink bg-white px-4 py-4 sm:px-5 print:bg-transparent"
        >
          <LegalMarkdown markdown={howYouAcceptMarkdown} />
        </div>

        <div className="mt-10 flex flex-col gap-12">
          <GeneralTerms />
          <LegalMarkdown markdown={agreementMarkdown} />
        </div>
      </article>
    </div>
  );
}
