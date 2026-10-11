import { GeneralTerms } from "./general-terms";
import { LegalMarkdown } from "./legal-markdown";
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
  return (
    <div className="flex-1 bg-paper text-ink">
      <style>{printStyles}</style>
      <article className="mx-auto w-full max-w-prose px-5 py-10 break-words sm:px-6 md:py-14 print:max-w-none print:bg-white print:px-0 print:py-0">
        <p className="font-mono text-[11px] tracking-[0.28em] text-pink uppercase">
          CONington 2027 Vendor Agreement
        </p>
        <h1 className="font-display mt-3 text-4xl leading-[0.95] tracking-tight text-balance text-ink uppercase sm:text-5xl">
          {title}
        </h1>
        <div className="mt-5 h-1 w-16 bg-pink" aria-hidden="true" />

        <div className="mt-8 border-l-4 border-pink bg-white px-4 py-4 sm:px-5 print:bg-transparent">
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
