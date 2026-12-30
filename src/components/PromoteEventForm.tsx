"use client";

import { useState, type FormEvent } from "react";
import { easternTimestamp } from "@/lib/promenade-time";

const CONTACT_EMAIL = "shaunsmith@conington.org";

// Same FormSubmit relay as the listing-suggestion form -- shaunsmith@conington.org
// is already confirmed with FormSubmit from that form, so this one delivers
// immediately, no second confirmation email needed.
const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${CONTACT_EMAIL}`;

type Status = "idle" | "submitting" | "success" | "error";

export function PromoteEventForm() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    const form = new FormData(e.currentTarget);
    // FormSubmit stamps its emails in UTC, so send the Eastern time too.
    form.set("Submitted (Eastern time)", easternTimestamp(new Date()));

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
        Thanks! CONington&rsquo;s A-Team has it &mdash; we&rsquo;ll be in
        touch soon.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3">
      <input
        type="hidden"
        name="_subject"
        value="Gaming Calendar: promote/spotlight request"
      />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_captcha" value="false" />

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Your Name
        </span>
        <input
          name="Name"
          type="text"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Email
        </span>
        <input
          name="Email"
          type="email"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Event or Business Name
        </span>
        <input
          name="Event / Business Name"
          type="text"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          What would you like to promote or spotlight?
        </span>
        <textarea
          name="Details"
          rows={3}
          required
          placeholder="e.g. a one-day tournament, a new store opening, a Kickstarter..."
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <button
        type="submit"
        disabled={status === "submitting"}
        className="cut-corners mt-2 w-fit bg-pink px-5 py-2 font-display text-sm uppercase tracking-widest text-paper shadow-[4px_4px_0_var(--ink)] transition-all hover:opacity-90 disabled:opacity-50"
      >
        {status === "submitting" ? "Sending..." : "Get In Touch"}
      </button>

      {status === "error" && (
        <p className="text-sm text-pink">
          {typeof navigator !== "undefined" && !navigator.onLine
            ? "You're offline, so this can't send yet. Try again once you have signal."
            : "Something went wrong sending that. Please try again in a moment."}
        </p>
      )}
    </form>
  );
}
