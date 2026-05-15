"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Reduce a typed word to the slug alphabet: lowercase, letters only. */
function toSlugWord(raw: string): string {
  return raw.toLowerCase().trim().replace(/[^a-z]/g, "");
}

/**
 * The booking form. Two words in, a route URL out. Validation is deliberately
 * forgiving — the pathfinder resolves anything to its nearest in-vocab word, so
 * the only real errors are an empty field or two identical words.
 */
export function BookingForm() {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const origin = toSlugWord(from);
    const destination = toSlugWord(to);

    if (!origin || !destination) {
      setError("A journey needs both a from and a to.");
      return;
    }
    if (origin === destination) {
      setError("You're already there. Pick two different words.");
      return;
    }

    setError(null);
    setPending(true);
    router.push(`/journey/${origin}-to-${destination}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full" noValidate>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-5">
        <Field
          id="from"
          label="From"
          value={from}
          onChange={(v) => {
            setFrom(v);
            setError(null);
          }}
          placeholder="kendo"
        />
        <Field
          id="to"
          label="To"
          value={to}
          onChange={(v) => {
            setTo(v);
            setError(null);
          }}
          placeholder="regret"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-12 shrink-0 bg-accent px-7 text-sm font-medium tracking-wide text-paper transition-transform duration-100 hover:-translate-y-px disabled:opacity-60"
        >
          {pending ? "Plotting…" : "Book"}
        </button>
      </div>

      <p
        className="mt-3 h-4 text-sm text-accent"
        role="alert"
        aria-live="polite"
      >
        {error}
      </p>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="flex-1">
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="word-mono h-12 w-full border-b border-ink bg-transparent pb-1 text-lg text-ink placeholder:text-ink-muted/45 focus:border-accent focus:outline-none"
      />
    </div>
  );
}
