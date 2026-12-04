"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { savePreferencesAction, skipPreferencesAction } from "@/app/actions/preferences";
import type { Genre } from "@/lib/movie-types";
import { DECADES, LANGUAGES, type Preferences } from "@/lib/preferences";
import { CheckIcon } from "./icons";
import { primaryButton, secondaryButton } from "./ui";

const STEPS = [
  { key: "genres", title: "What do you like to watch?", hint: "Pick as many genres as you like. Three or more works best." },
  { key: "decades", title: "Any favorite eras?", hint: "We’ll lean toward films from these decades. Leave empty for all eras." },
  { key: "languages", title: "Which languages?", hint: "Films originally made in these languages. Leave empty for any." },
] as const;

export function PreferencesWizard({
  genres,
  initial,
  next,
  editing,
}: {
  genres: Genre[];
  initial: Preferences;
  next: string;
  /** Changing saved preferences: "Cancel" instead of "Skip", and no skip is recorded. */
  editing: boolean;
}) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState({
    genres: initial.genres.map(String),
    decades: [...initial.decades],
    languages: [...initial.languages],
  });
  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  const toggle = (group: keyof typeof selected, value: string) =>
    setSelected((s) => ({
      ...s,
      [group]: s[group].includes(value) ? s[group].filter((v) => v !== value) : [...s[group], value],
    }));

  const options =
    current.key === "genres"
      ? genres.map((g) => ({ value: String(g.id), label: g.name, note: "" }))
      : current.key === "decades"
        ? DECADES.map((d) => ({ value: d.key, label: d.label, note: d.note }))
        : LANGUAGES.map((l) => ({ value: l.code, label: l.label, note: "" }));

  return (
    <form action={savePreferencesAction} className="space-y-6">
      <input type="hidden" name="next" value={next} />
      {selected.genres.map((g) => (
        <input key={`g${g}`} type="hidden" name="genre" value={g} />
      ))}
      {selected.decades.map((d) => (
        <input key={`d${d}`} type="hidden" name="decade" value={d} />
      ))}
      {selected.languages.map((l) => (
        <input key={`l${l}`} type="hidden" name="language" value={l} />
      ))}

      <div className="flex items-center gap-2" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-amber-300" : "bg-zinc-800"}`} />
        ))}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight">{current.title}</h2>
        <p className="mt-1 text-sm text-zinc-400">{current.hint}</p>
      </div>

      <div role="group" aria-label={current.title} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected[current.key].includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(current.key, o.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition ${
                on
                  ? "border-amber-300 bg-amber-300 font-semibold text-zinc-950"
                  : "border-zinc-700 text-zinc-200 hover:border-amber-300"
              }`}
            >
              {on && <CheckIcon className="size-3.5" />}
              {o.label}
              {o.note && <span className={on ? "text-zinc-800" : "text-zinc-500"}>· {o.note}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className={secondaryButton}>
            Back
          </button>
        )}
        {last ? (
          <SubmitButton />
        ) : (
          <button type="button" onClick={() => setStep(step + 1)} className={primaryButton}>
            Next
          </button>
        )}
        <span className="ml-auto">
          {editing ? (
            <Link href={next} className="text-sm text-zinc-400 hover:text-zinc-100">
              Cancel
            </Link>
          ) : (
            <button
              type="submit"
              formAction={skipPreferencesAction}
              formNoValidate
              className="text-sm text-zinc-400 hover:text-zinc-100"
            >
              Skip for now
            </button>
          )}
        </span>
      </div>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={primaryButton}>
      {pending ? "Saving…" : "Finish"}
    </button>
  );
}
