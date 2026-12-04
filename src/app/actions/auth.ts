"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword } from "@/lib/password";
import { PROVIDERS, isProvider } from "@/lib/providers";
import {
  clearFailures,
  createSession,
  destroyOtherSessions,
  destroySession,
  getCurrentUser,
  getDummyHash,
  hashPassword,
  isThrottled,
  isUsernameTaken,
  recordFailure,
  safeNext,
  verifyPassword,
} from "@/lib/server/auth";
import { get, run } from "@/lib/server/db";
import { usernameFormatProblem } from "@/lib/username";

export type FormState = {
  error?: string;
  success?: string;
  /** Echoed back so the form keeps what the user typed (never passwords). */
  values?: Record<string, string>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function usernameError(username: string) {
  const problem = usernameFormatProblem(username);
  return problem && `Username: ${problem}`;
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = field(formData, "username").trim();
  const email = field(formData, "email").trim().toLowerCase();
  const password = field(formData, "password");
  const values = { username, email };

  const badName = usernameError(username);
  if (badName) return { error: badName, values };
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return { error: "Enter a valid email address.", values };
  }
  const { problem } = checkPassword(password, { username, email });
  if (problem) return { error: problem, values };

  if (isUsernameTaken(username)) {
    return { error: "That username is taken.", values };
  }
  if (get("SELECT 1 AS x FROM users WHERE email = ?", email)) {
    return { error: "An account with that email already exists. Log in instead.", values };
  }

  const result = run(
    "INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
    username,
    email,
    await hashPassword(password),
    Date.now(),
  );
  await createSession(Number(result.lastInsertRowid));
  // New accounts pick their tastes first (skippable), then continue.
  redirect(`/welcome?next=${encodeURIComponent(safeNext(formData.get("next")))}`);
}

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = field(formData, "identifier").trim();
  const password = field(formData, "password");
  const values = { identifier };

  if (!identifier || !password) return { error: "Enter your username or email and password.", values };
  if (isThrottled(identifier)) {
    return { error: "Too many attempts. Wait 15 minutes and try again.", values };
  }

  const user = get<{ id: number; password_hash: string | null }>(
    "SELECT id, password_hash FROM users WHERE username = ? OR email = ?",
    identifier,
    identifier.toLowerCase(),
  );
  const valid = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid) {
    recordFailure(identifier);
    return { error: "That username/email and password don’t match.", values };
  }

  clearFailures(identifier);
  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logOut() {
  await destroySession();
  redirect("/");
}

/** Changes the password, or sets one for accounts created through a provider. */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };

  const next = field(formData, "password");
  if (user.has_password) {
    const row = get<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = ?", user.id);
    if (!(await verifyPassword(field(formData, "current"), row?.password_hash ?? null))) {
      return { error: "Your current password is incorrect." };
    }
  }
  const { problem } = checkPassword(next, { username: user.username, email: user.email ?? undefined });
  if (problem) return { error: problem };

  run("UPDATE users SET password_hash = ? WHERE id = ?", await hashPassword(next), user.id);
  await destroyOtherSessions(user.id);
  return {
    success: user.has_password
      ? "Password changed. Other devices have been signed out."
      : "Password set. You can now also log in with your username and password.",
  };
}

export async function changeUsername(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const username = field(formData, "username").trim();
  const values = { username };
  const badName = usernameError(username);
  if (badName) return { error: badName, values };
  if (isUsernameTaken(username, user.id)) return { error: "That username is taken.", values };
  run("UPDATE users SET username = ? WHERE id = ?", username, user.id);
  refresh();
  return { success: "Username updated.", values };
}

/** Removes a TMDB sign-in, unless it's the only way to log in. */
export async function disconnectProvider(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const provider = field(formData, "provider");
  if (!isProvider(provider)) return { error: "Unknown sign-in method." };

  const { n } = get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM user_identities WHERE user_id = ?",
    user.id,
  ) ?? { n: 0 };
  if (!user.has_password && n <= 1) {
    return { error: "Set a password first, so you can still log in after disconnecting." };
  }
  run("DELETE FROM user_identities WHERE user_id = ? AND provider = ?", user.id, provider);
  refresh();
  return { success: `${PROVIDERS[provider].label} disconnected.` };
}

export async function signOutOtherDevices(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  await destroyOtherSessions(user.id);
  return { success: "Signed out of all other devices." };
}

export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };

  if (user.has_password) {
    const row = get<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = ?", user.id);
    if (!(await verifyPassword(field(formData, "password"), row?.password_hash ?? null))) {
      return { error: "Your password is incorrect." };
    }
  } else if (field(formData, "confirm").trim().toLowerCase() !== user.username.toLowerCase()) {
    // No password to check: confirm by typing the username instead.
    return { error: "Type your username exactly to confirm." };
  }
  // Sessions, sign-ins, library, ratings and lists are removed by ON DELETE CASCADE.
  run("DELETE FROM users WHERE id = ?", user.id);
  await destroySession();
  redirect("/");
}
