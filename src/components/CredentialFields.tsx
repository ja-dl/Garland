"use client";

// Username field with a live availability check, and password field with a
// show/hide toggle, a rule checklist and a strength meter.

import { useEffect, useId, useRef, useState } from "react";
import { STRENGTH_LABELS, checkPassword, type PasswordContext } from "@/lib/password";
import { usernameFormatProblem, type UsernameAvailability } from "@/lib/username";
import { CheckIcon } from "./icons";
import { inputClass } from "./ui";

const labelClass = "text-sm font-medium text-zinc-300";

// ---------------------------------------------------------------------------

type Status =
  | { kind: "idle" | "checking" | "current" }
  | { kind: "invalid" | "taken" | "available" | "error"; message: string };

export function UsernameField({
  label = "Username",
  defaultValue = "",
  current,
  onValueChange,
}: {
  label?: string;
  defaultValue?: string;
  /** The user's existing username (account settings); shown as unchanged rather than checked. */
  current?: string;
  onValueChange?: (value: string) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [result, setResult] = useState<UsernameAvailability | { username: string; error: true } | null>(null);

  const name = value.trim();
  const formatProblem = name ? usernameFormatProblem(name) : null;
  const unchanged = !!current && name.toLowerCase() === current.toLowerCase();
  const needsCheck = !!name && !formatProblem && !unchanged;

  useEffect(() => {
    if (!needsCheck) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/username-available?username=${encodeURIComponent(name)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        setResult((await res.json()) as UsernameAvailability);
      } catch {
        if (!controller.signal.aborted) setResult({ username: name, error: true });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name, needsCheck]);

  let status: Status;
  if (!name) status = { kind: "idle" };
  else if (formatProblem) status = { kind: "invalid", message: formatProblem };
  else if (unchanged) status = { kind: "current" };
  else if (result?.username !== name) status = { kind: "checking" };
  else if ("error" in result) status = { kind: "error", message: "Couldn’t check right now; we’ll check when you save." };
  else status = { kind: result.available ? "available" : "taken", message: result.message };

  // Block submitting a name we already know is taken or malformed.
  useEffect(() => {
    inputRef.current?.setCustomValidity(
      status.kind === "taken" || status.kind === "invalid" ? status.message : "",
    );
  });

  const tone =
    status.kind === "available"
      ? "text-emerald-400"
      : status.kind === "taken" || status.kind === "invalid"
        ? "text-red-400"
        : "text-zinc-500";
  const message =
    "message" in status
      ? status.message
      : {
          idle: "3–20 letters, numbers or underscores.",
          checking: "Checking availability…",
          current: "This is your current username.",
        }[status.kind];

  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name="username"
          autoComplete="username"
          required
          maxLength={20}
          spellCheck={false}
          autoCapitalize="none"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onValueChange?.(e.target.value);
          }}
          aria-invalid={status.kind === "taken" || status.kind === "invalid" || undefined}
          aria-describedby={`${id}-status`}
          className={`${inputClass} pr-9`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
          {status.kind === "checking" && (
            <span className="size-3.5 animate-spin rounded-full border-2 border-zinc-600 border-t-zinc-300" />
          )}
          {status.kind === "available" && <CheckIcon className="size-4 text-emerald-400" />}
          {(status.kind === "taken" || status.kind === "invalid") && (
            <span aria-hidden className="text-sm font-bold text-red-400">
              ✕
            </span>
          )}
        </span>
      </div>
      <p id={`${id}-status`} aria-live="polite" className={`text-xs ${tone}`}>
        {message}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------

const METER_COLORS = ["", "bg-red-500", "bg-amber-500", "bg-lime-500", "bg-emerald-500"];

export function PasswordField({
  label = "Password",
  name = "password",
  autoComplete = "new-password",
  context,
  note,
}: {
  label?: string;
  name?: string;
  autoComplete?: string;
  /** Username/email the password must not contain. */
  context?: PasswordContext;
  note?: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const check = checkPassword(value, context);

  useEffect(() => {
    inputRef.current?.setCustomValidity(value && check.problem ? check.problem : "");
  });

  return (
    <div className="space-y-2">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={200}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby={`${id}-rules`}
          className={`${inputClass} pr-16`}
        />
        <ShowToggle visible={visible} onToggle={() => setVisible((v) => !v)} controls={id} />
      </div>

      <div className="flex items-center gap-3" aria-live="polite">
        <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <span
              key={n}
              className={`h-1.5 rounded-full ${n <= check.score ? METER_COLORS[check.score] : "bg-zinc-800"}`}
            />
          ))}
        </div>
        <span className="w-28 text-right text-xs text-zinc-400">
          {check.score > 0 ? `Strength: ${STRENGTH_LABELS[check.score]}` : "Strength"}
        </span>
      </div>

      <div id={`${id}-rules`} className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        <RuleList title="Required" rules={check.required} />
        <RuleList title="Stronger with" rules={check.recommended} optional />
      </div>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
    </div>
  );
}

function ShowToggle({ visible, onToggle, controls }: { visible: boolean; onToggle: () => void; controls: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={visible}
      aria-controls={controls}
      aria-label={visible ? "Hide password" : "Show password"}
      className="absolute inset-y-0 right-2 my-1 rounded-md px-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
    >
      {visible ? "Hide" : "Show"}
    </button>
  );
}

/**
 * Password entry without rules (logging in, confirming the current password),
 * with a show/hide toggle.
 */
export function CurrentPasswordField({
  label = "Password",
  name = "password",
}: {
  label?: string;
  name?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          maxLength={200}
          className={`${inputClass} pr-16`}
        />
        <ShowToggle visible={visible} onToggle={() => setVisible((v) => !v)} controls={id} />
      </div>
    </div>
  );
}

function RuleList({
  title,
  rules,
  optional,
}: {
  title: string;
  rules: { id: string; label: string; met: boolean }[];
  optional?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 font-medium text-zinc-400">{title}</p>
      <ul className="space-y-0.5">
        {rules.map((r) => (
          <li key={r.id} className={`flex items-start gap-1.5 ${r.met ? "text-emerald-400" : "text-zinc-500"}`}>
            {r.met ? (
              <CheckIcon className="mt-0.5 size-3 shrink-0" />
            ) : (
              <span aria-hidden className="mt-[3px] size-2.5 shrink-0 rounded-full border border-current" />
            )}
            <span>
              {r.label}
              <span className="sr-only">{r.met ? " (done)" : optional ? " (suggested)" : " (not yet)"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
