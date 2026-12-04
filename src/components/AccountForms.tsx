"use client";

import { useActionState, useState } from "react";
import {
  changePassword,
  changeUsername,
  deleteAccount,
  disconnectProvider,
  signOutOtherDevices,
  type FormState,
} from "@/app/actions/auth";
import { updateCountry } from "@/app/actions/profile";
import type { Country } from "@/lib/countries";
import type { Provider } from "@/lib/providers";
import { PasswordField, UsernameField } from "./CredentialFields";
import { Field, FormMessage, dangerButton, inputClass, primaryButton, secondaryButton } from "./ui";

export function UsernameForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeUsername, {});
  return (
    <form action={action} className="space-y-3">
      <FormMessage error={state.error} success={state.success} />
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <UsernameField current={username} defaultValue={state.values?.username ?? username} />
        </div>
        <button type="submit" disabled={pending} className={`${secondaryButton} mt-6`}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

export function CountryForm({ country, countries }: { country: string | null; countries: Country[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateCountry, {});
  return (
    <form action={action} className="space-y-3">
      <FormMessage error={state.error} success={state.success} />
      <div className="flex items-end gap-3">
        <label className="block flex-1 space-y-1">
          <span className="text-sm font-medium text-zinc-300">Location</span>
          {/* Keyed so React's post-submit form reset lands on the newly saved value. */}
          <select key={country ?? ""} name="country" defaultValue={country ?? ""} className={inputClass}>
            <option value="">Not set</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={pending} className={secondaryButton}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <p className="text-xs text-zinc-500">Used to show what’s in theaters near you. Only you can see it.</p>
    </form>
  );
}

export function ChangePasswordForm({
  hasPassword,
  username,
  email,
}: {
  hasPassword: boolean;
  username: string;
  email: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    // Keyed on success so the fields clear after a change.
    <form action={action} className="space-y-4" key={state.success}>
      <FormMessage error={state.error} success={state.success} />
      {hasPassword ? (
        <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
      ) : (
        <p className="text-sm text-zinc-400">
          You sign in with a connected account. Set a password to also log in with your username or email.
        </p>
      )}
      <PasswordField
        label={hasPassword ? "New password" : "Password"}
        context={{ username, email: email ?? undefined }}
        note={hasPassword ? "Other devices will be signed out." : undefined}
      />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : hasPassword ? "Change password" : "Set password"}
      </button>
    </form>
  );
}

export function DisconnectButton({ provider, label }: { provider: Provider; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(disconnectProvider, {});
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="provider" value={provider} />
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? "Disconnecting…" : "Disconnect"}
      </button>
      {state.error && (
        <p role="alert" className="max-w-56 text-right text-xs text-red-300">
          {state.error}
        </p>
      )}
      <span className="sr-only">{label}</span>
    </form>
  );
}

export function SignOutOthersForm() {
  const [state, action, pending] = useActionState<FormState>(signOutOtherDevices, {});
  return (
    <form action={action} className="space-y-3">
      <FormMessage error={state.error} success={state.success} />
      <p className="text-sm text-zinc-400">
        Signed in somewhere you no longer use? This keeps you signed in here only.
      </p>
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? "Signing out…" : "Sign out other devices"}
      </button>
    </form>
  );
}

export function DeleteAccountForm({ hasPassword, username }: { hasPassword: boolean; username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-400">
          Permanently deletes your account, watchlist, favorites, watch history, ratings, reviews and lists.
        </p>
        <button type="button" onClick={() => setConfirming(true)} className={dangerButton}>
          Delete account…
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state.error} />
      <p className="text-sm text-red-200">
        This can’t be undone.{" "}
        {hasPassword
          ? "Enter your password to delete your account and everything in it."
          : `Type your username (${username}) to delete your account and everything in it.`}
      </p>
      {hasPassword ? (
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      ) : (
        <Field label="Username" name="confirm" autoComplete="off" required />
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={dangerButton}>
          {pending ? "Deleting…" : "Delete my account"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
