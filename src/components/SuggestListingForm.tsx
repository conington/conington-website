"use client";

import { useState, type FormEvent } from "react";
import { easternTimestamp } from "@/lib/promenade-time";
import { GAME_TYPE_LABELS } from "@/data/gaming-listings";
import { FORMSUBMIT_URL } from "@/lib/form-relay";

type Status = "idle" | "submitting" | "success" | "error";

export function SuggestListingForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    const form = new FormData(e.currentTarget);
    // FormSubmit stamps its emails in UTC, so send the Eastern time too.
    form.set("Submitted (Eastern time)", easternTimestamp(new Date()));

    setProblem("");

    try {
      // Saves the game so the email can link to its review page.
      const saved = await fetch("/api/calendar-submission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      }).catch(() => null);
      const reply = (await saved?.json().catch(() => null)) as { error?: string; review?: string } | null | undefined;
      if (saved && saved.status >= 400 && saved.status < 500) {
        setProblem(reply?.error ?? "");
        setStatus("error");
        return;
      }
      // If saving is down, the email still goes, just without the link.
      const email = new FormData();
      if (reply?.review) email.set("Approve or reject", `${window.location.origin}/calendar-review#${reply.review}`);
      form.forEach((value, name) => email.append(name, value));
      const res = await fetch(FORMSUBMIT_URL, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: email,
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
        Thanks! That went straight to CONington&rsquo;s A-Team &mdash;
        we&rsquo;ll review and be in touch to add your event.
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      {/* FormSubmit config fields -- not shown to the visitor. */}
      <input
        type="hidden"
        name="_subject"
        value="Gaming Calendar submission"
      />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_captcha" value="false" />
      <input type="text" name="_honey" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Store / Group / Convention Name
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
          Type
        </span>
        <select
          name="Type"
          defaultValue="Game Store"
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        >
          <option>Convention</option>
          <option>Game Store</option>
          <option>Community Group / Bar</option>
          <option>Other</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Type of Game
        </span>
        <select
          name="Game Type"
          defaultValue=""
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        >
          <option value="" disabled>
            Select one...
          </option>
          {Object.values(GAME_TYPE_LABELS).map((label) => (
            <option key={label}>{label}</option>
          ))}
          <option>Not Sure / Other</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          City
        </span>
        <input
          name="City"
          type="text"
          placeholder="e.g. Covington, KY, or the full address"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Schedule or Date
        </span>
        <input
          name="Schedule / date"
          type="text"
          placeholder="e.g. Every Wednesday, 6pm"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Cost
        </span>
        <input
          name="Cost"
          type="text"
          placeholder="e.g. Free"
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Website / Facebook / Meetup Link
        </span>
        <input
          name="Link"
          type="url"
          placeholder="e.g. https://conington.org/"
          required
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Your Email (in case we have questions)
        </span>
        <input
          name="Contact (submitter)"
          type="email"
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-display uppercase tracking-wide text-paper/70">
          Anything else we should know?
        </span>
        <textarea
          name="Notes"
          rows={3}
          className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
        />
      </label>

      <button
        type="submit"
        disabled={status === "submitting"}
        className="cut-corners mt-2 w-fit bg-pink px-5 py-2 font-display text-sm uppercase tracking-widest text-paper shadow-[4px_4px_0_var(--ink)] transition-all hover:opacity-90 disabled:opacity-50 sm:col-span-2"
      >
        {status === "submitting" ? "Sending..." : "Submit for Review"}
      </button>

      {status === "error" && (
        <p className="text-sm text-pink sm:col-span-2">
          {typeof navigator !== "undefined" && !navigator.onLine
            ? "You're offline, so this can't send yet. Try again once you have signal."
            : problem || "Something went wrong sending that. Please try again in a moment."}
        </p>
      )}
    </form>
  );
}
