"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { logIn, signUp, type FormState } from "@/app/actions/auth";
import { PasswordField, UsernameField } from "./CredentialFields";
import { Field, FormMessage, primaryButton } from "./ui";

function withNext(path: string, next: string) {
  return next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`;
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logIn, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage error={state.error} />
      <Field
        label="Username or email"
        name="identifier"
        autoComplete="username"
        required
        defaultValue={state.values?.identifier}
        key={state.values?.identifier}
      />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        New to Garland?{" "}
        <Link href={withNext("/signup", next)} className="font-medium text-amber-300 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage error={state.error} />
      <UsernameField onValueChange={setUsername} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        key={`e-${state.values?.email}`}
        onChange={(e) => setEmail(e.target.value)}
      />
      <PasswordField context={{ username, email }} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href={withNext("/login", next)} className="font-medium text-amber-300 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
