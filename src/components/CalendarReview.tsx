"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { GAME_TYPE_LABELS, type Day, type GameType } from "@/data/gaming-listings";
import type { FeedCheck } from "@/lib/calendar-feeds";
import type { ApproveResult, Draft, ReviewData, Status } from "@/lib/calendar-submissions";
import { easternCalendarDay } from "@/lib/eastern-day";
import { longDate, scheduleLine, type Nth, type Repeats, type ScheduleFields } from "@/lib/submission-schedule";

const INPUT = "min-h-12 w-full border-2 border-paper/30 bg-paper px-3 py-2 text-ink outline-none focus:border-pink";
const LABEL = "font-display text-sm uppercase tracking-wide text-paper/70";
const BUTTON = "min-h-12 px-5 py-2 font-display text-sm uppercase tracking-widest disabled:opacity-50";
const WEEK: Day[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

class LockedError extends Error {
  message = "This device isn't set up yet. Reload the page.";
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/calendar-review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (res.status === 401 && body.action !== "unlock") throw new LockedError();
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}

function Tick({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-2 border-2 border-paper/30 px-3 has-checked:border-pink">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-pink" />
      <span className="text-sm">{children}</span>
    </label>
  );
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function CalendarReview() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<ReviewData | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<Status>("pending");
  const [found, setFound] = useState<FeedCheck | null | "looking">("looking");
  const [result, setResult] = useState<ApproveResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [key, setKey] = useState("");
  const checkedLink = useRef("");

  const lookAtLink = useCallback(async (secret: string, link: string, saved?: boolean) => {
    // Passing through the field without changing it keeps the choice below.
    if (link === checkedLink.current) return;
    checkedLink.current = link;
    setFound("looking");
    const check = await call<{ found: FeedCheck | null }>({ action: "check-link", token: secret, link }).catch(() => ({ found: null }));
    setFound(check.found);
    // A Meetup group posts its own game nights, so its dates start ticked.
    // A website's calendar can hold anything, so Shaun ticks that himself.
    setDraft((d) => d && { ...d, useFeed: Boolean(check.found) && (saved ?? check.found?.feed.kind === "meetup") });
  }, []);

  const open = useCallback(async () => {
    const id = window.location.hash.slice(1);
    setError("");
    try {
      // The one-time setup link: conington.org/calendar-review#key=...
      if (id.startsWith("key=")) {
        await call({ action: "unlock", key: id.slice(4) });
        window.history.replaceState(null, "", window.location.pathname);
        setReady(true);
        return;
      }
      const loaded = await call<ReviewData>({ action: "load", token: id });
      setLocked(false);
      setToken(id);
      setData(loaded);
      setDraft(loaded.draft);
      setStatus(loaded.status);
      void lookAtLink(id, loaded.draft.link, loaded.status === "pending" ? undefined : loaded.draft.useFeed);
    } catch (e) {
      if (e instanceof LockedError) setLocked(true);
      else setError(errorText(e));
    }
  }, [lookAtLink]);

  useEffect(() => {
    // Opening another review link in the same tab only changes the hash.
    const reload = () => window.location.reload();
    window.addEventListener("hashchange", reload);
    const start = window.setTimeout(() => void open(), 0);
    return () => {
      window.clearTimeout(start);
      window.removeEventListener("hashchange", reload);
    };
  }, [open]);

  async function onUnlock(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      // The whole setup link works here too.
      await call({ action: "unlock", key: key.trim().replace(/^.*#key=/, "") });
      setLocked(false);
      await open();
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (ready) {
    return (
      <div role="status">
        <h1 className="font-display text-3xl tracking-wide uppercase">You&rsquo;re set up</h1>
        <p className="mt-4">This browser can now approve games. Tap the link in any submission email.</p>
      </div>
    );
  }
  if (locked) {
    return (
      <form onSubmit={onUnlock} className="flex flex-col gap-4">
        <h1 className="font-display text-3xl tracking-wide uppercase">Set up this device</h1>
        <p>This page is for the CONington team. Paste the review key once and this browser will remember it.</p>
        <Field label="Review key">
          <input type="password" className={INPUT} value={key} required autoComplete="off" onChange={(e) => setKey(e.target.value)} />
        </Field>
        {error && <p role="alert" className="border-2 border-pink p-3 text-sm">{error}</p>}
        <button type="submit" className={`${BUTTON} w-fit bg-pink text-paper`}>Continue</button>
      </form>
    );
  }
  if (!data || !draft) {
    return <p role={error ? "alert" : "status"} className="text-lg">{error || "Opening the submission..."}</p>;
  }

  const set = (part: Partial<Draft>) => setDraft({ ...draft, ...part });
  const setWhen = (part: Partial<ScheduleFields>) => setDraft({ ...draft, schedule: { ...draft.schedule, ...part } });
  const when = draft.schedule;
  const today = easternCalendarDay();
  const canPull = found !== "looking" && found !== null && when.repeats !== "once";

  async function onApprove(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResult(await call<ApproveResult>({ action: "approve", token, draft }));
      setStatus("approved");
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function onTakeDown() {
    setBusy(true);
    setError("");
    try {
      setStatus((await call<{ status: Status }>({ action: "take-down", token })).status);
      setResult(null);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const s = data.submission;
  return (
    <>
      <h1 className="font-display text-3xl tracking-wide uppercase">Review a game</h1>

      {status !== "pending" && (
        <div role="status" className="mt-4 border-4 border-pink p-4">
          <p className="font-display text-xl tracking-wide uppercase">
            {status === "approved" ? "It's on the calendar" : status === "removed" ? "Taken off the calendar" : "Rejected"}
          </p>
          {status === "approved" ? (
            <>
              {result && (
                <p className="mt-2 text-sm">
                  Shows as: {result.listing.schedule}.
                  {result.pulled !== null && result.pulled > 0 && ` Pulling their own dates too (${result.pulled} coming up).`}
                  {result.pulled === 0 && " Their calendar has nothing coming up or can't be read right now. It will keep checking."}
                  {result.placed === "town" && draft.address && " That street address couldn't be found, so the map uses the middle of town."}
                  {result.placed === "none" && " It couldn't be placed on the map. Check the city, then save again."}
                </p>
              )}
              <a
                href={`/gaming-calendar?listing=${encodeURIComponent(data.listingId)}`}
                className="mt-3 inline-block min-h-12 py-3 text-pink underline"
              >
                Open the calendar
              </a>
            </>
          ) : (
            <p className="mt-2 text-sm">Nobody was emailed. Changed your mind? Approve it below.</p>
          )}
        </div>
      )}

      <details open={status === "pending"} className="mt-6 border-2 border-paper/30 p-4">
        <summary className="cursor-pointer font-display tracking-wide uppercase">What they sent</summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm [&_dd]:wrap-anywhere [&_dt]:text-paper/60">
          <dt>Name</dt><dd>{s.name}</dd>
          <dt>Type</dt><dd>{s.type}</dd>
          <dt>Game</dt><dd>{s.gameType || "Not given"}</dd>
          <dt>City</dt><dd>{s.city}</dd>
          <dt>When</dt><dd>{s.schedule}</dd>
          <dt>Cost</dt><dd>{s.cost || "Not given"}</dd>
          <dt>Link</dt>
          <dd><a href={s.link} target="_blank" rel="noopener noreferrer nofollow" className="text-pink underline">{s.link}</a></dd>
          <dt>Notes</dt><dd>{s.notes || "None"}</dd>
          <dt>Sent</dt><dd>{s.submittedAt}</dd>
        </dl>
      </details>

      {data.lookalikes.length > 0 && (
        <div className="mt-4 border-2 border-pink p-4 text-sm">
          <p className="font-display tracking-wide uppercase">Might already be on the calendar</p>
          <ul className="mt-2 list-disc pl-5">
            {data.lookalikes.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </div>
      )}

      <form onSubmit={onApprove} className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="font-display text-2xl tracking-wide uppercase sm:col-span-2">How it will show</h2>
        <Field label="Name" wide>
          <input className={INPUT} value={draft.name} maxLength={120} required onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Place name">
          <input className={INPUT} value={draft.venue} maxLength={120} onChange={(e) => set({ venue: e.target.value })} />
        </Field>
        <Field label="Street address">
          <input className={INPUT} value={draft.address} maxLength={160} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label="City, state">
          <input className={INPUT} value={draft.city} placeholder="Covington, KY" maxLength={80} required onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field label="Cost">
          <input className={INPUT} value={draft.cost} maxLength={80} onChange={(e) => set({ cost: e.target.value })} />
        </Field>

        <Field label="How often" wide>
          <select className={INPUT} value={when.repeats} onChange={(e) => setWhen({ repeats: e.target.value as Repeats })}>
            <option value="weekly">Every week</option>
            <option value="monthly">Once a month</option>
            <option value="once">One time only</option>
            <option value="none">No set day</option>
          </select>
        </Field>
        {when.repeats === "weekly" && (
          <fieldset className="sm:col-span-2">
            <legend className={LABEL}>Days</legend>
            <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WEEK.map((day) => (
                <Tick
                  key={day}
                  on={when.days.includes(day)}
                  onChange={(on) => setWhen({ days: on ? [...when.days, day] : when.days.filter((d) => d !== day) })}
                >
                  {day}
                </Tick>
              ))}
            </div>
          </fieldset>
        )}
        {when.repeats === "monthly" && (
          <>
            <Field label="Which one">
              <select className={INPUT} value={when.nth} onChange={(e) => setWhen({ nth: Number(e.target.value) as Nth })}>
                <option value={1}>1st</option>
                <option value={2}>2nd</option>
                <option value={3}>3rd</option>
                <option value={4}>4th</option>
              </select>
            </Field>
            <Field label="Day">
              <select className={INPUT} value={when.days[0] ?? ""} required onChange={(e) => setWhen({ days: [e.target.value as Day] })}>
                <option value="" disabled>Pick a day</option>
                {WEEK.map((day) => <option key={day}>{day}</option>)}
              </select>
            </Field>
          </>
        )}
        {when.repeats === "none" ? (
          <Field label="Schedule, as visitors read it" wide>
            <input className={INPUT} value={when.text} maxLength={200} required onChange={(e) => setWhen({ text: e.target.value })} />
          </Field>
        ) : (
          <>
            <Field label={when.repeats === "once" ? "Date" : "First night, if not started yet"}>
              <input type="date" className={INPUT} value={when.date} required={when.repeats === "once"} onChange={(e) => setWhen({ date: e.target.value })} />
            </Field>
            {when.repeats === "once" && (
              <Field label="Last day, if more than one">
                <input type="date" className={INPUT} value={when.endDate} onChange={(e) => setWhen({ endDate: e.target.value })} />
              </Field>
            )}
            <Field label="Starts">
              <input type="time" className={INPUT} value={when.startTime} onChange={(e) => setWhen({ startTime: e.target.value })} />
            </Field>
            <Field label="Ends, if known">
              <input type="time" className={INPUT} value={when.endTime} onChange={(e) => setWhen({ endTime: e.target.value })} />
            </Field>
            <p className="border-l-4 border-pink pl-3 text-sm sm:col-span-2">
              Visitors see: <strong>{scheduleLine(when)}</strong>
              {(when.repeats === "weekly" || when.repeats === "monthly") && when.date > today && ` starting ${longDate(when.date)}`}
              {when.repeats === "once" && when.date && (when.endDate || when.date) < today && ". That date has passed, so it won't show."}
            </p>
          </>
        )}

        <Field label="Link" wide>
          <input
            type="url"
            className={INPUT}
            value={draft.link}
            required
            onChange={(e) => set({ link: e.target.value })}
            onBlur={() => void lookAtLink(token, draft.link)}
          />
        </Field>
        {when.repeats !== "once" && (
          <div className="sm:col-span-2" aria-live="polite">
            {found === "looking" ? (
              <p className="text-sm text-paper/60">Checking whether their dates can be pulled automatically...</p>
            ) : canPull ? (
              <>
                <Tick on={draft.useFeed} onChange={(on) => set({ useFeed: on })}>
                  Keep pulling dates from their {found.feed.kind === "meetup" ? "Meetup group" : "website calendar"}
                </Tick>
                <p className="mt-2 text-sm text-paper/60">
                  {found.count > 0
                    ? `${found.count} coming up in the next 30 days, such as: ${found.titles.join("; ")}. Only tick this if they are all games.`
                    : "Nothing coming up, or it can't be read right now. It will keep checking while this is ticked."}
                </p>
              </>
            ) : (
              <p className="text-sm text-paper/60">
                No calendar to pull from that link. {when.repeats === "none" ? "It will show without a day." : "It will repeat on its own."}
              </p>
            )}
          </div>
        )}

        <Field label="Listed under" wide>
          <select className={INPUT} value={draft.category} onChange={(e) => set({ category: e.target.value as Draft["category"] })}>
            <option value="community">Community group or bar</option>
            <option value="store">Game store</option>
            <option value="convention">Convention</option>
          </select>
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className={LABEL}>Kind of game</legend>
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(GAME_TYPE_LABELS) as GameType[]).map((g) => (
              <Tick
                key={g}
                on={draft.games === "tabletop" && draft.gameTypes.includes(g)}
                onChange={(on) =>
                  set({ games: "tabletop", gameTypes: on ? [...draft.gameTypes, g] : draft.gameTypes.filter((x) => x !== g) })
                }
              >
                {GAME_TYPE_LABELS[g]}
              </Tick>
            ))}
            <Tick on={draft.games === "other"} onChange={(on) => set({ games: on ? "other" : "tabletop", gameTypes: [] })}>
              Video games or something else
            </Tick>
          </div>
        </fieldset>
        <Field label="Note for visitors" wide>
          <textarea className={INPUT} rows={3} maxLength={300} value={draft.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>

        {error && <p role="alert" className="border-2 border-pink p-3 text-sm sm:col-span-2">{error}</p>}
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" disabled={busy || found === "looking"} className={`${BUTTON} bg-pink text-paper`}>
            {busy ? "Saving..." : status === "approved" ? "Save changes" : "Approve"}
          </button>
          {(status === "pending" || status === "approved") && (
            <button type="button" disabled={busy} onClick={onTakeDown} className={`${BUTTON} border-2 border-paper/60`}>
              {status === "approved" ? "Take it off the calendar" : "Reject"}
            </button>
          )}
        </div>
      </form>
    </>
  );
}
