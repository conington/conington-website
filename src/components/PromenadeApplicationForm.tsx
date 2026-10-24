"use client";

import { useState, type FormEvent } from "react";

import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_TOTAL_BYTES,
  MAX_PHOTOS,
  PHOTO_SLOTS,
  PROMENADE_AGREEMENT_URL,
  normalizePhotoType,
  photoLimitLabel,
  validatePromenadeText,
  type PromenadeField,
} from "@/lib/promenade-fields";

const inputClassName =
  "min-h-11 w-full border-2 border-ink bg-paper px-3 py-2 text-base text-ink outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink";

const labelClassName = "font-display text-base tracking-wide text-paper uppercase";

type Status = "idle" | "submitting" | "success" | "error";

function fieldText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function PromenadeApplicationForm({ accepting }: { accepting: boolean }) {
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<PromenadeField, string>>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const text = validatePromenadeText({
      firstName: fieldText(data, "firstName"),
      lastName: fieldText(data, "lastName"),
      email: fieldText(data, "email"),
      confirmEmail: fieldText(data, "confirmEmail"),
      businessName: fieldText(data, "businessName"),
      phone: fieldText(data, "phone"),
      whatYouSell: fieldText(data, "whatYouSell"),
      website: fieldText(data, "website"),
      facebook: fieldText(data, "facebook"),
      instagram: fieldText(data, "instagram"),
      otherSocial: fieldText(data, "otherSocial"),
      agree: fieldText(data, "agree") === "yes",
      promotion: fieldText(data, "promotion") === "yes",
      extraBadge: fieldText(data, "extraBadge") === "yes",
      spots: fieldText(data, "spots"),
    });

    const nextErrors: Partial<Record<PromenadeField, string>> = {};
    if (!text.ok) nextErrors[text.field] = text.error;

    let photoCount = 0;
    let photoBytes = 0;
    for (const slot of PHOTO_SLOTS) {
      const value = data.get(slot.name);
      if (!(value instanceof File) || value.size === 0) continue;
      photoCount += 1;
      photoBytes += value.size;
      if (value.size > MAX_PHOTO_BYTES) {
        nextErrors.photos = `${slot.label} is too large. Each image must be 750 KB or smaller.`;
      } else if (!normalizePhotoType(value.type || "", value.name || "")) {
        nextErrors.photos = `${slot.label} must be a JPG, PNG, WEBP, or GIF.`;
      }
    }
    if (photoCount > MAX_PHOTOS) nextErrors.photos = "Attach 5 images or fewer.";
    if (photoBytes > MAX_PHOTO_TOTAL_BYTES) {
      nextErrors.photos = "Those photos are too large together. Keep the total under 3.5 MB.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError("Check the highlighted fields and try again.");
      setStatus("error");
      return;
    }

    setFieldErrors({});
    setFormError("");
    setStatus("submitting");

    try {
      const response = await fetch("/api/promenade-application", {
        method: "POST",
        body: data,
      });
      const payload = (await response.json().catch(() => null)) as {
        status?: string;
        error?: string;
        field?: PromenadeField;
      } | null;
      if (!response.ok || payload?.status !== "received") {
        const message = payload?.error || "We couldn't send that application. Please try again.";
        setFormError(message);
        setFieldErrors(payload?.field ? { [payload.field]: message } : {});
        setStatus("error");
        return;
      }
      setStatus("success");
    } catch {
      setFormError("We couldn't send that application. Please try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <p role="status" className="mt-8 border-2 border-pink bg-paper px-4 py-4 text-base leading-7 text-ink">
        We got your application. This is not a payment, and your space is not reserved yet.
        If we approve you, we will email you a link to pay.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="relative mt-8 flex flex-col gap-5" noValidate>
      <div className="absolute top-0 left-0 h-px w-px overflow-hidden opacity-0" aria-hidden="true">
        <label>
          Company URL
          <input name="company_url" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {formError && (
        <p role="alert" className="border-2 border-pink bg-paper px-4 py-3 text-sm leading-6 text-ink">
          {formError}
        </p>
      )}

      <Field
        id="firstName"
        label="First Name"
        required
        error={fieldErrors.firstName}
        maxLength={64}
        autoComplete="given-name"
        placeholder="Enter your first name"
      />
      <Field
        id="lastName"
        label="Last Name"
        required
        error={fieldErrors.lastName}
        maxLength={64}
        autoComplete="family-name"
        placeholder="Enter your last name"
      />
      <Field
        id="email"
        label="E-mail"
        required
        error={fieldErrors.email}
        type="email"
        maxLength={128}
        autoComplete="email"
        placeholder="Enter your e-mail address"
      />
      <Field
        id="confirmEmail"
        label="Confirm e-mail"
        required
        error={fieldErrors.confirmEmail}
        type="email"
        maxLength={128}
        autoComplete="email"
        placeholder="Re-enter the e-mail address"
      />
      <Field
        id="businessName"
        label="Business name"
        required
        error={fieldErrors.businessName}
        maxLength={120}
        autoComplete="organization"
        placeholder="Business name"
      />
      <Field
        id="phone"
        label="Phone number"
        required
        error={fieldErrors.phone}
        type="tel"
        maxLength={40}
        autoComplete="tel"
        placeholder="Phone number"
      />

      <label className="flex flex-col gap-1" htmlFor="whatYouSell">
        <span className={labelClassName}>
          What you sell <RequiredMark />
        </span>
        <span className="text-sm leading-6 text-paper/80">
          This may show on CONington media, so write it for visitors, not for paperwork.
        </span>
        <textarea
          id="whatYouSell"
          name="whatYouSell"
          required={accepting}
          maxLength={4000}
          rows={5}
          placeholder="What you sell"
          aria-invalid={fieldErrors.whatYouSell ? true : undefined}
          aria-describedby={fieldErrors.whatYouSell ? "whatYouSell-error" : undefined}
          className={inputClassName}
        />
        {fieldErrors.whatYouSell && <FieldError id="whatYouSell-error" message={fieldErrors.whatYouSell} />}
      </label>

      <Field
        id="website"
        label="Website"
        error={fieldErrors.website}
        maxLength={300}
        autoComplete="url"
        placeholder="Website"
        hint="Optional. A name or a link is fine."
      />
      <Field id="facebook" label="Facebook" error={fieldErrors.facebook} maxLength={300} placeholder="Facebook" />
      <Field id="instagram" label="Instagram" error={fieldErrors.instagram} maxLength={300} placeholder="Instagram" />
      <Field
        id="otherSocial"
        label="Other social link"
        error={fieldErrors.otherSocial}
        maxLength={300}
        placeholder="Other social link"
      />

      <fieldset className="flex flex-col gap-4">
        <legend className={labelClassName}>Photos</legend>
        <p className="text-sm leading-6 text-paper/80">
          {photoLimitLabel()} Logo and product photos are optional. This form has four
          slots, and the server refuses a fifth image.
        </p>
        {PHOTO_SLOTS.map((slot) => (
          <label key={slot.name} className="flex flex-col gap-1" htmlFor={slot.name}>
            <span className={labelClassName}>{slot.label}</span>
            {slot.name === "logo" && <span className="text-sm leading-6 text-paper/80">JPG or PNG.</span>}
            {slot.name === "productPhoto1" && (
              <span className="text-sm leading-6 text-paper/80">Optional. Show us what you sell.</span>
            )}
            <input
              id={slot.name}
              name={slot.name}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-invalid={fieldErrors.photos ? true : undefined}
              aria-describedby={fieldErrors.photos ? "photos-error" : undefined}
              className="min-h-11 w-full border-2 border-ink bg-paper px-3 py-2 text-base text-ink file:mr-3 file:border-0 file:bg-ink file:px-3 file:py-2 file:font-display file:text-sm file:tracking-wide file:text-paper file:uppercase"
            />
          </label>
        ))}
        {fieldErrors.photos && <FieldError id="photos-error" message={fieldErrors.photos} />}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className={labelClassName}>
          Spots <RequiredMark />
        </legend>
        <p className="text-sm leading-6 text-paper/80">
          Pick one. You are not paying on this page.
        </p>
        <label className="flex min-h-11 items-start gap-3 border-2 border-paper px-3 py-3">
          <input
            type="radio"
            name="spots"
            value="1"
            required={accepting}
            className="mt-1 h-5 w-5 accent-pink"
            aria-describedby={fieldErrors.spots ? "spots-error" : undefined}
          />
          <span>
            <span className="font-display text-lg tracking-wide uppercase">1 spot — $180</span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3 border-2 border-paper px-3 py-3">
          <input
            type="radio"
            name="spots"
            value="2"
            className="mt-1 h-5 w-5 accent-pink"
            aria-describedby={fieldErrors.spots ? "spots-error" : undefined}
          />
          <span>
            <span className="font-display text-lg tracking-wide uppercase">2 spots — $360</span>
            <span className="mt-1 block text-sm leading-6 text-paper/80">
              Two 10x10 spots side by side. Includes 4 vendor badges.
            </span>
          </span>
        </label>
        {fieldErrors.spots && <FieldError id="spots-error" message={fieldErrors.spots} />}
      </fieldset>

      <label className="flex min-h-11 items-start gap-3 border-2 border-paper px-3 py-3">
        <input type="checkbox" name="extraBadge" value="yes" className="mt-1 h-5 w-5 accent-pink" />
        <span>
          <span className="font-display text-lg tracking-wide uppercase">Extra vendor badge — $50</span>
          <span className="mt-1 block text-sm leading-6 text-paper/80">
            Need another set of hands at your table? Request an extra vendor badge. You pay
            for it only after we approve you.
          </span>
        </span>
      </label>

      <label className="flex min-h-11 items-start gap-3 border-2 border-pink px-3 py-3">
        <input
          type="checkbox"
          name="agree"
          value="yes"
          required={accepting}
          className="mt-1 h-5 w-5 accent-pink"
          aria-invalid={fieldErrors.agree ? true : undefined}
          aria-describedby={fieldErrors.agree ? "agree-error" : "agree-hint"}
        />
        <span>
          <span className={labelClassName}>
            Vendor agreement <RequiredMark />
          </span>
          <span className="mt-1 block text-sm leading-6">
            I have read and agree to the CONington 2027{" "}
            <a
              href={PROMENADE_AGREEMENT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-pink underline decoration-pink decoration-2 underline-offset-2 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              vendor agreement
            </a>{" "}
            for my booth type.
          </span>
          <span id="agree-hint" className="mt-1 block text-sm leading-6 text-paper/80">
            Promenade: conington.org/vendor-agreement/promenade
          </span>
          {fieldErrors.agree && <FieldError id="agree-error" message={fieldErrors.agree} />}
        </span>
      </label>

      <label className="flex min-h-11 items-start gap-3 border-2 border-paper px-3 py-3">
        <input type="checkbox" name="promotion" value="yes" className="mt-1 h-5 w-5 accent-pink" />
        <span>
          <span className={labelClassName}>Promotion</span>
          <span className="mt-1 block text-sm leading-6">
            CONington may share my business in convention promotion.
          </span>
        </span>
      </label>

      <button
        type="submit"
        disabled={!accepting || status === "submitting"}
        className="font-display min-h-11 border-2 border-pink bg-pink px-6 py-3 text-2xl tracking-widest text-paper uppercase shadow-[6px_6px_0_#000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink disabled:cursor-not-allowed disabled:border-paper/40 disabled:bg-ink disabled:text-paper/50 disabled:shadow-none"
      >
        {status === "submitting"
          ? "Sending"
          : accepting
            ? "Submit application"
            : "Applications open soon"}
      </button>
    </form>
  );
}

function RequiredMark() {
  return (
    <abbr title="required" className="text-pink no-underline">
      *
    </abbr>
  );
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <span id={id} className="text-sm leading-6 text-pink">
      {message}
    </span>
  );
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  type = "text",
  maxLength,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  type?: string;
  maxLength?: number;
  autoComplete?: string;
  placeholder?: string;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className={labelClassName}>
        {label} {required && <RequiredMark />}
      </span>
      {hint && (
        <span id={hintId} className="text-sm leading-6 text-paper/80">
          {hint}
        </span>
      )}
      <input
        id={id}
        name={id}
        type={type}
        required={required}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={inputClassName}
      />
      {error && <FieldError id={`${id}-error`} message={error} />}
    </label>
  );
}
