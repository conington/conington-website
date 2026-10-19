"use client";

import { useState, type FormEvent } from "react";

type Phase = "idle" | "pending" | "subscribed" | "already" | "error";

export function PostSignupForm({
  id,
  layout,
}: {
  id: string;
  layout: "strip" | "page";
}) {
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === "pending") return;
    setPhase("pending");
    setError("");
    try {
      const response = await fetch("/api/post-signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json().catch(() => null)) as { status?: unknown; error?: unknown } | null;
      if (response.ok && body?.status === "subscribed") {
        setPhase("subscribed");
        return;
      }
      if (response.ok && body?.status === "already") {
        setPhase("already");
        return;
      }
      setError(typeof body?.error === "string" ? body.error : "Signup is down for a minute. Please try again.");
      setPhase("error");
    } catch {
      setError("Signup is down for a minute. Please try again.");
      setPhase("error");
    }
  }

  if (phase === "subscribed" || phase === "already") {
    const message =
      phase === "subscribed"
        ? "You're in. We'll send the next issue of the Post to this email."
        : "That email is already signed up for the Post.";
    if (layout === "page") {
      return (
        <p className="mx-auto max-w-xl border-[3px] border-paper bg-ink px-4 py-3 text-center font-sans text-lg text-paper" role="status">
          {message}
        </p>
      );
    }
    return (
      <p className="post-note" role="status">
        {message}
      </p>
    );
  }

  const pending = phase === "pending";
  if (layout === "strip") {
    return (
      <form className="post-form" onSubmit={(event) => void submit(event)}>
        <label className="sr-only" htmlFor={id}>
          Email
        </label>
        <input
          id={id}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@example.com"
          value={email}
          disabled={pending}
          onChange={(event) => setEmail(event.target.value)}
        />
        <button className="btn-post" type="submit" disabled={pending}>
          {pending ? "Signing up…" : "Sign up for the Post"}
        </button>
        {phase === "error" ? (
          <p className="post-note is-alert" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <form className="mx-auto flex w-full max-w-xl flex-col gap-3" onSubmit={(event) => void submit(event)}>
      <label className="sr-only" htmlFor={id}>
        Email
      </label>
      <input
        id={id}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        maxLength={254}
        placeholder="you@example.com"
        value={email}
        disabled={pending}
        onChange={(event) => setEmail(event.target.value)}
        className="min-h-14 w-full border-[3px] border-paper bg-paper px-4 font-sans text-base text-ink shadow-[5px_5px_0_var(--pink)] outline-none placeholder:text-ink/50 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-dashed focus-visible:outline-pink"
      />
      <button
        type="submit"
        disabled={pending}
        className="font-display min-h-16 border-[3px] border-ink bg-pink px-5 text-3xl tracking-wide text-ink uppercase shadow-[6px_6px_0_#000] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Signing up…" : "Sign up for the Post"}
      </button>
      {phase === "error" ? (
        <p className="text-center font-sans text-base text-pink" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
