import type { Metadata } from "next";
import { connection } from "next/server";
import { TornEdge } from "@/components/TornEdge";
import { PostSignupForm } from "@/components/PostSignupForm";
import { SenderSignupForm } from "@/components/SenderSignupForm";
import { postSignupEnabled } from "@/lib/post-signup";

export const metadata: Metadata = {
  title: "The CONington Post | CONington",
  description:
    "The CONington Post -- CONington's monthly indie gaming zine. Read the latest issue online or download the PDF.",
};

type Issue = {
  label: string;
  heyzineUrl: string;
  pdfPath: string;
};

// Newest first -- the top of this list is what renders as the big featured
// flipbook; everything else falls into the "Past Issues" archive below.
const ISSUES: Issue[] = [
  {
    label: "Vol. II, Issue I",
    heyzineUrl: "https://heyzine.com/flip-book/8892122047.html",
    pdfPath: "/conington-post/V2.I1.pdf",
  },
  {
    label: "Vol. I, Issue V",
    heyzineUrl: "https://heyzine.com/flip-book/c7bd056672.html",
    pdfPath: "/conington-post/V1.I5.pdf",
  },
  {
    label: "Vol. I, Issue IV",
    heyzineUrl: "https://heyzine.com/flip-book/3a51c31a32.html",
    pdfPath: "/conington-post/V1.I4.pdf",
  },
  {
    label: "Vol. I, Issue III",
    heyzineUrl: "https://heyzine.com/flip-book/9bad602f43.html",
    pdfPath: "/conington-post/V1.I3.pdf",
  },
  {
    label: "Vol. I, Issue II",
    heyzineUrl: "https://heyzine.com/flip-book/a3723b4244.html",
    pdfPath: "/conington-post/V1.I2.pdf",
  },
  {
    label: "Vol. I, Issue I",
    heyzineUrl: "https://heyzine.com/flip-book/33f543b86f.html",
    pdfPath: "/conington-post/V1.I1.pdf",
  },
];

export default async function TheConingtonPostPage() {
  await connection();
  const signupEnabled = postSignupEnabled();
  const [latest, ...pastIssues] = ISSUES;

  return (
    <div className="flex-1 bg-ink text-paper">
      <section className="relative overflow-hidden px-6 pt-12 pb-14 md:px-12 md:pt-14">
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute -top-16 -right-10 rotate-[10deg] text-[14rem] leading-none text-pink/10 select-none sm:text-[18rem] md:-top-20 md:-right-16"
        >
          &#9733;
        </span>
        <div className="relative mx-auto max-w-4xl">
          <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
            {latest.label}
          </p>
          <h1 className="font-display text-misprint mt-3 text-4xl tracking-tight uppercase md:text-6xl">
            The CONington Post
          </h1>
          <p className="mt-4 max-w-xl text-paper/70">
            Stay updated with The CONington Post for indie gaming community
            updates, local events, and CONington news. Subscribe to our
            newsletter for more!
          </p>
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div className="relative px-6 pb-14 md:px-12">
          <div className="mx-auto max-w-6xl border-4 border-paper/15">
            <iframe
              title={`The CONington Post -- ${latest.label}`}
              src={latest.heyzineUrl}
              allowFullScreen
              allow="autoplay; fullscreen; clipboard-write"
              scrolling="no"
              className="h-[600px] w-full border-0 md:h-[85vh] md:max-h-[900px] md:min-h-[680px]"
            />
          </div>

          <div className="mx-auto mt-8 max-w-4xl text-center">
            <p className="mb-4 text-paper/70">
              Prefer to read offline? Grab the PDF version of The CONington
              Post below.
            </p>
            <a
              href={latest.pdfPath}
              download
              className="cut-corners font-display inline-block border-4 border-pink bg-pink px-8 py-4 text-lg tracking-widest text-paper uppercase shadow-[6px_6px_0_var(--paper)] transition-all hover:bg-ink hover:text-pink hover:shadow-[10px_10px_0_var(--pink)]"
            >
              Download the PDF
            </a>
          </div>
        </div>
      </section>

      {pastIssues.length > 0 && (
        <section className="relative overflow-hidden bg-ink text-paper">
          <TornEdge fill="pink" />
          <div className="relative px-6 pb-14 md:px-12">
            <div className="mx-auto max-w-4xl">
              <h2 className="font-display text-misprint text-2xl tracking-tight uppercase md:text-3xl">
                Past Issues
              </h2>
              <div className="mt-6 flex flex-col gap-4">
                {pastIssues.map((issue) => (
                  <div
                    key={issue.label}
                    className="flex flex-wrap items-center justify-between gap-4 border-2 border-paper/15 px-5 py-4"
                  >
                    <span className="font-display text-lg tracking-wide uppercase">
                      {issue.label}
                    </span>
                    <div className="flex gap-3">
                      <a
                        href={issue.heyzineUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display border-2 border-paper px-4 py-2 text-xs tracking-widest uppercase transition-all hover:border-pink hover:text-pink"
                      >
                        Read Online
                      </a>
                      <a
                        href={issue.pdfPath}
                        download
                        className="font-display border-2 border-pink bg-pink px-4 py-2 text-xs tracking-widest text-paper uppercase transition-opacity hover:opacity-90"
                      >
                        Download PDF
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Native email signup replaces the Sender iframe once SENDER_API_TOKEN is set. */}
      <section id="signup" className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div
          aria-hidden="true"
          className="bg-pink pointer-events-none absolute inset-x-0 bottom-0 z-0 h-14 [clip-path:polygon(0_100%,100%_45%,100%_100%)] sm:h-20 md:h-24"
        />
        <div className="relative z-10 px-6 pb-14 md:px-12">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="font-display text-misprint text-3xl tracking-tight uppercase md:text-5xl">
              Get The Next Issue
            </h2>
            <p className="mt-4 text-paper/70">
              Drop your email and we&rsquo;ll let you know when a new issue
              lands.
            </p>
          </div>
          <div className="mx-auto mt-8 max-w-xl">
            {signupEnabled ? <PostSignupForm id="post-email" layout="page" /> : <SenderSignupForm />}
          </div>
        </div>
      </section>
    </div>
  );
}
