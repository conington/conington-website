"use client";

import { useState, type FormEvent } from "react";
import { FORMSUBMIT_URL } from "@/components/SuggestListingForm";

type Status = "idle" | "submitting" | "success" | "error";

const INPUT =
  "border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]";
const LABEL = "font-display uppercase tracking-wide text-paper/70";

// For a host to claim their listing, or anyone to report a change (new
// night, new venue, closed). Goes to the same inbox as new listings, and
// is checked by hand before anything on the calendar changes.
export function ClaimListingForm({ listings }: { listings: { id: string; label: string }[] }) {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    const form = new FormData(e.currentTarget);
    const picked = String(form.get("Listing") ?? "");
    const match = listings.find((l) => l.label === picked);
    form.set("Listing id", match?.id ?? "not matched");
    try {
      const res = await fetch(FORMSUBMIT_URL, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: form,
      });
      if (!res.ok) throw new Error("Submission failed");
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <p className="font-display text-sm tracking-wide text-pink uppercase">
        Thanks! We&rsquo;ll check it and update the listing.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <input type="hidden" name="_subject" value="Gaming Calendar fix or claim" />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_captcha" value="false" />

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className={LABEL}>Which listing?</span>
        <input
          name="Listing"
          type="text"
          list="claim-listing-names"
          required
          autoComplete="off"
          placeholder="Start typing the name"
          className={INPUT}
        />
        <datalist id="claim-listing-names">
          {listings.map((l) => (
            <option key={l.id} value={l.label} />
          ))}
        </datalist>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className={LABEL}>Who are you?</span>
        <select name="Relationship" defaultValue="I run this game, store or group" className={INPUT}>
          <option>I run this game, store or group</option>
          <option>I play there and spotted a change</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className={LABEL}>Your Email</span>
        <input name="Contact (submitter)" type="email" required className={INPUT} />
      </label>

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className={LABEL}>What should change?</span>
        <textarea
          name="Change"
          rows={3}
          required
          placeholder="e.g. We moved to Thursdays at 7pm, or this is ours and here's our new link"
          className={INPUT}
        />
      </label>

      <button
        type="submit"
        disabled={status === "submitting"}
        className="cut-corners mt-2 w-fit bg-pink px-5 py-2 font-display text-sm uppercase tracking-widest text-paper shadow-[4px_4px_0_var(--ink)] transition-all hover:opacity-90 disabled:opacity-50 sm:col-span-2"
      >
        {status === "submitting" ? "Sending..." : "Send to CONington"}
      </button>

      {status === "error" && (
        <p className="text-sm text-pink sm:col-span-2">
          {typeof navigator !== "undefined" && !navigator.onLine
            ? "You're offline, so this can't send yet. Try again once you have signal."
            : "Something went wrong sending that. Please try again in a moment."}
        </p>
      )}
    </form>
  );
}
