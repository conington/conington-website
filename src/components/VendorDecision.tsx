"use client";

import { useEffect, useState } from "react";
import { readVendorDecision, type VendorDecision as Decision, type VendorDecisionReply } from "@/lib/vendor-decision";

const SECONDS = 5;
const BUTTON = "min-h-14 w-full px-6 py-3 font-display text-xl uppercase tracking-widest sm:w-auto";
const NO_ANSWER = "No answer came back. Check your connection and try again. The vendor never gets the email twice.";

type View =
  | { at: "loading" }
  | { at: "counting"; left: number }
  | { at: "cancelled" }
  | { at: "sending" }
  | { at: "done"; title: string; message: string }
  | { at: "error"; message: string; retry?: "look" | "decide" };

async function ask(action: "look" | "decide", decision: Decision): Promise<VendorDecisionReply> {
  const res = await fetch("/api/vendor-decision", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...decision }),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as (VendorDecisionReply & { error?: string }) | null;
  if (!res?.ok || !data) throw new Error(data?.error ?? NO_ANSWER);
  return data;
}

function problem(error: unknown, retry: "look" | "decide"): View {
  return { at: "error", message: error instanceof Error ? error.message : NO_ANSWER, retry };
}

/** The tap in the email is the decision. This gives a few seconds to cancel, then sends it. */
export function VendorDecision() {
  const [decision, setDecision] = useState<Decision | null>(null);
  const [vendor, setVendor] = useState<{ business: string; person: string; email: string } | null>(null);
  const [view, setView] = useState<View>({ at: "loading" });

  async function look(from: Decision) {
    setView({ at: "loading" });
    try {
      const reply = await ask("look", from);
      if (reply.state === "done") return setView({ at: "done", title: reply.title, message: reply.message });
      setVendor(reply);
      // Browsers driven by software, such as link scanners, never count down.
      setView(navigator.webdriver ? { at: "cancelled" } : { at: "counting", left: SECONDS });
    } catch (error) {
      setView(problem(error, "look"));
    }
  }

  async function decide(from: Decision) {
    setView({ at: "sending" });
    try {
      const reply = await ask("decide", from);
      if (reply.state === "done") setView({ at: "done", title: reply.title, message: reply.message });
      else setView({ at: "error", message: NO_ANSWER, retry: "decide" });
    } catch (error) {
      setView(problem(error, "decide"));
    }
  }

  useEffect(() => {
    // Another email button opened in this same tab only changes the hash.
    const reload = () => window.location.reload();
    window.addEventListener("hashchange", reload);
    const start = window.setTimeout(() => {
      const from = readVendorDecision(Object.fromEntries(new URLSearchParams(window.location.hash.slice(1))));
      setDecision(from);
      if (from) void look(from);
      else setView({ at: "error", message: "This link isn't complete. Use the buttons in the application email." });
    }, 0);
    return () => {
      window.clearTimeout(start);
      window.removeEventListener("hashchange", reload);
    };
  }, []);

  const left = view.at === "counting" ? view.left : null;
  useEffect(() => {
    if (left === null || !decision) return;
    // Counts only while someone can see it, so a background tab never sends.
    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      window.clearInterval(tick);
      if (left > 1) setView({ at: "counting", left: left - 1 });
      else void decide(decision);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [left, decision]);

  const approving = decision?.d === "approve";
  const verb = approving ? "Approve" : "Reject";

  if (view.at === "loading") return <p role="status" className="text-lg">Opening the application...</p>;
  if (view.at === "done") {
    return (
      <div role="status">
        <h1 className="font-display text-5xl uppercase tracking-tight text-balance">{view.title}</h1>
        <p className="mt-4 text-lg leading-8 wrap-anywhere">{view.message}</p>
        <p className="mt-4 text-paper/70">You can close this page.</p>
      </div>
    );
  }
  if (view.at === "error") {
    return (
      <div role="alert">
        <h1 className="font-display text-5xl uppercase tracking-tight">That didn&rsquo;t go through</h1>
        <p className="mt-4 text-lg leading-8">{view.message}</p>
        {view.retry && decision && (
          <button
            type="button"
            className={`${BUTTON} mt-8 bg-pink text-paper`}
            onClick={() => void (view.retry === "decide" ? decide(decision) : look(decision))}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <h1 className="font-display text-5xl uppercase tracking-tight text-balance wrap-anywhere">
        {view.at === "cancelled" ? "Nothing sent" : `${approving ? "Approving" : "Rejecting"} ${vendor?.business}`}
      </h1>
      <p className="mt-4 text-lg leading-8 wrap-anywhere">
        {view.at === "cancelled" ? `${vendor?.business} is still waiting for a decision. ${verb} sends ` : "This sends "}
        {approving ? "the approval email with the pay link" : "the decline email"} to{" "}
        <strong>{vendor?.person}</strong> ({vendor?.email}).
      </p>
      <p role="status" className="mt-8 font-display text-3xl uppercase tracking-wide text-pink">
        {view.at === "sending" && "Sending..."}
        {view.at === "counting" && `Sending in ${view.left}`}
      </p>
      {view.at === "counting" && (
        <button type="button" className={`${BUTTON} mt-4 border-2 border-paper`} onClick={() => setView({ at: "cancelled" })}>
          Cancel
        </button>
      )}
      {view.at === "cancelled" && decision && (
        <button type="button" className={`${BUTTON} bg-pink text-paper`} onClick={() => void decide(decision)}>
          {verb}
        </button>
      )}
    </>
  );
}
