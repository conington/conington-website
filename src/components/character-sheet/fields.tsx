"use client";

import type { ChangeEvent, ReactNode } from "react";
import styles from "./character-sheet.module.css";

const inputBase =
  "w-full rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-panel)] px-2.5 py-1.5 text-sm text-[var(--cs-ink)] outline-none transition-colors focus:border-[var(--cs-accent)] focus:ring-2 focus:ring-[var(--cs-accent)]/25 print:px-1.5 print:py-0.5 print:text-xs";

function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-0 print:text-[8px]"
    >
      {children}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  className = "",
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <input
        type="text"
        className={inputBase}
        value={value}
        placeholder={placeholder}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  className = "",
  min,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  className?: string;
  min?: number;
}) {
  return (
    <Field label={label} className={className}>
      <input
        type="number"
        className={inputBase}
        value={Number.isFinite(value) ? value : 0}
        min={min}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  rows = 4,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <textarea
        className={`${inputBase} resize-y`}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  className = "",
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--cs-ink)] ${className}`}>
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 accent-[var(--cs-accent)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export function Section({
  title,
  subtitle,
  children,
  right,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  right?: ReactNode;
  /** e.g. "print:hidden" to drop an optional, disabled section from the printed sheet entirely. */
  className?: string;
}) {
  return (
    <section
      className={`rounded-sm border border-[var(--cs-border)] bg-[var(--cs-panel)] p-4 shadow-sm sm:p-6 [break-inside:avoid] print:p-2.5 print:shadow-none ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-[var(--cs-border)] pb-3 print:mb-1 print:pb-0.5">
        <div>
          <h2 className={`${styles.display} text-2xl tracking-wide text-[var(--cs-accent-dark)] print:text-base`}>
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--cs-muted)] print:hidden">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function IconButton({
  onClick,
  label,
  variant = "ghost",
  className = "",
  type = "button",
}: {
  onClick: () => void;
  label: string;
  variant?: "ghost" | "solid" | "danger";
  className?: string;
  type?: "button" | "submit";
}) {
  const styles =
    variant === "solid"
      ? "bg-[var(--cs-accent)] text-white hover:bg-[var(--cs-accent-dark)]"
      : variant === "danger"
        ? "border border-[var(--cs-border)] text-[var(--cs-muted)] hover:border-red-400 hover:text-red-600"
        : "border border-[var(--cs-border)] text-[var(--cs-accent-dark)] hover:bg-[var(--cs-accent-soft)]";

  return (
    <button
      type={type}
      onClick={onClick}
      className={`print:hidden rounded-[3px] px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${styles} ${className}`}
    >
      {label}
    </button>
  );
}
