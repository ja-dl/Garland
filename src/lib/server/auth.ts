import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isReservedUsername } from "@/lib/username";
import { get, run } from "./db";

export type User = {
  id: number;
  username: string;
  /** Null for accounts created through TMDB, which doesn't share an email. */
  email: string | null;
  /** False for accounts created through TMDB until they set one. */
  has_password: boolean;
  created_at: number;
  /** ISO 3166-1 alpha-2 code, or null if not set. */
  country: string | null;
  /** Changes whenever the profile picture does (cache-busts its URL); null when there is none. */
  avatar_version: number | null;
};

const SESSION_COOKIE = "garland_session";
const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Passwords: scrypt with a per-user salt, stored as scrypt$N$r$p$salt$hash.

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(password: string, salt: Buffer, keylen: number, opts: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const { N, r, p, keylen } = SCRYPT;
  const key = await scryptAsync(password, salt, keylen, { N, r, p });
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string | null) {
  if (!stored) return false;
  const [scheme, N, r, p, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}

// Compared against when a login names an unknown user, so response time
// doesn't reveal which usernames exist.
let dummyHash: Promise<string> | undefined;
export function getDummyHash() {
  return (dummyHash ??= hashPassword(randomBytes(16).toString("hex")));
}

// ---------------------------------------------------------------------------
// Sessions

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Starts a session for `userId` and sets the cookie. Server actions only. */
export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expires = now + SESSION_DAYS * DAY_MS;
  run(
    "INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    hashToken(token),
    userId,
    now,
    expires,
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires),
  });
  // Opportunistic cleanup of expired sessions.
  run("DELETE FROM sessions WHERE expires_at < ?", now);
}

/** Ends the current session and clears the cookie. Server actions only. */
export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) run("DELETE FROM sessions WHERE id = ?", hashToken(token));
  store.delete(SESSION_COOKIE);
}

/** Signs out every other device, keeping the current session. */
export async function destroyOtherSessions(userId: number) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  run(
    "DELETE FROM sessions WHERE user_id = ? AND id <> ?",
    userId,
    token ? hashToken(token) : "",
  );
}

/**
 * The signed-in user, or null. Reads the session cookie, so callers render at
 * request time: wrap them in <Suspense>. Memoized per request.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // With Partial Prefetching, cookies() can resolve during a prerender. io()
  // keeps the clock and SQLite reads below (and the library reads callers do
  // next) out of every prerender.
  await io();
  const user = get<Omit<User, "has_password"> & { has_password: number }>(
    `SELECT u.id, u.username, u.email, u.created_at, u.country,
            u.password_hash IS NOT NULL AS has_password, a.updated_at AS avatar_version
       FROM sessions s JOIN users u ON u.id = s.user_id
       LEFT JOIN avatars a ON a.user_id = u.id
      WHERE s.id = ? AND s.expires_at > ?`,
    hashToken(token),
    Date.now(),
  );
  return user ? { ...user, has_password: user.has_password === 1 } : null;
});

export function isUsernameTaken(name: string, exceptUserId?: number) {
  const row = get<{ id: number }>("SELECT id FROM users WHERE username = ?", name);
  return !!row && row.id !== exceptUserId;
}

/** A free username based on `hint` (e.g. the TMDB username), for provider sign-ups. */
export function uniqueUsername(hint: string) {
  let base = hint.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 15);
  if (base.length < 3 || isReservedUsername(base)) base = "moviefan";
  const taken = (name: string) => isUsernameTaken(name);
  if (!taken(base)) return base;
  for (let i = 0; i < 20; i++) {
    const candidate = `${base}_${randomBytes(2).readUInt16BE() % 10000}`;
    if (!taken(candidate)) return candidate;
  }
  return `${base}_${randomBytes(4).toString("hex")}`;
}

/** For pages: the signed-in user, or a redirect to the login page. */
export async function requireUser(returnTo: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(value: FormDataEntryValue | string | null | undefined) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

// ---------------------------------------------------------------------------
// Login throttling: in-memory, per account name. Enough for a single server;
// use a shared store if you run several instances.

const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; first: number }>();

export function isThrottled(key: string) {
  const entry = failures.get(key.toLowerCase());
  if (!entry) return false;
  if (Date.now() - entry.first > WINDOW_MS) {
    failures.delete(key.toLowerCase());
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(key: string) {
  const k = key.toLowerCase();
  const entry = failures.get(k);
  if (!entry || Date.now() - entry.first > WINDOW_MS) failures.set(k, { count: 1, first: Date.now() });
  else entry.count++;
}

export function clearFailures(key: string) {
  failures.delete(key.toLowerCase());
}
