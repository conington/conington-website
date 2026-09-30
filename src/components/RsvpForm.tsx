"use client";

import { useEffect, useState, type FormEvent } from "react";

// CONington's existing Google Apps Script Web App, backed by the Google
// Sheet CONington already uses for RSVP tracking.
const RSVP_API_URL =
  "https://script.google.com/macros/s/AKfycbzuXtL5AZtJXYKZsDbh4sJsjOKt8cxan5sWNVfUH0564_dr-n_3Eb9nwLTWCTjCzQif/exec";

type SeatCounts = { count: number; capacity: number };

type Status = "idle" | "submitting" | "success" | "full" | "error";

export function RsvpForm({ eventKey }: { eventKey: string }) {
  const [seats, setSeats] = useState<SeatCounts | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  async function fetchSeats() {
    try {
      const res = await fetch(
        `${RSVP_API_URL}?event=${encodeURIComponent(eventKey)}`,
      );
      const data = (await res.json()) as SeatCounts;
      setSeats(data);
    } catch {
      // Seat counter is a nice-to-have; silently skip if the API/database is
      // unreachable (e.g. no Postgres connection in local dev) rather than
      // blocking the form.
    }
  }

  useEffect(() => {
    fetchSeats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    try {
      const res = await fetch(RSVP_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ event: eventKey, name, email, phone }),
      });
      const data = await res.json();
      if (data.status === "full") {
        setStatus("full");
      } else {
        setStatus("success");
        setName("");
        setEmail("");
        setPhone("");
        fetchSeats();
      }
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="mt-6 border-t-2 border-ink/10 pt-6">
      {seats && (
        <p className="mb-4 font-display text-sm uppercase tracking-wide text-ink/70">
          {seats.count} of {seats.capacity} seats taken
        </p>
      )}

      {status === "success" ? (
        <p className="font-display text-sm uppercase tracking-wide text-pink">
          Thanks for your RSVP &mdash; see you there!
        </p>
      ) : status === "full" ? (
        <p className="font-display text-sm uppercase tracking-wide text-pink">
          Sorry, this event is full!
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:max-w-sm"
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-display uppercase tracking-wide text-ink/70">
              Name
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-display uppercase tracking-wide text-ink/70">
              Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-display uppercase tracking-wide text-ink/70">
              Phone (optional)
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="border-2 border-ink bg-paper px-3 py-2 text-ink outline-none transition-shadow focus:border-pink focus:shadow-[4px_4px_0_var(--pink)]"
            />
          </label>

          <button
            type="submit"
            disabled={status === "submitting"}
            className="cut-corners mt-2 bg-pink px-4 py-2 font-display text-sm uppercase tracking-widest text-paper shadow-[4px_4px_0_var(--ink)] transition-all hover:opacity-90 disabled:opacity-50"
          >
            {status === "submitting" ? "Sending..." : "RSVP"}
          </button>

          {status === "error" && (
            <p className="text-sm text-pink">
              Something went wrong submitting your RSVP. Please try again.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
