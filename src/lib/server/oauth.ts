import "server-only";
import { cookies } from "next/headers";
import { PROVIDER_IDS, isProvider, type Provider } from "@/lib/providers";
import { tmdbToken } from "@/lib/tmdb-token";
import { createSession, getCurrentUser, uniqueUsername } from "./auth";
import { all, get, run, transaction } from "./db";

// ---------------------------------------------------------------------------
// Configuration. TMDB sign-in reuses TMDB_ACCESS_TOKEN.

export function providerEnabled(provider: Provider) {
  switch (provider) {
    case "tmdb":
      return !!tmdbToken();
  }
}

export function enabledProviders(): Provider[] {
  return PROVIDER_IDS.filter(providerEnabled);
}

/**
 * Public origin for redirect URIs: APP_URL if set, else the domain Railway
 * assigned, else the address the request came in on.
 */
export function appOrigin(requestOrigin: string) {
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN;
  return (process.env.APP_URL || (railway ? `https://${railway}` : requestOrigin)).replace(/\/$/, "");
}

export function callbackUrl(origin: string, provider: Provider) {
  return `${origin}/api/auth/${provider}/callback`;
}

// ---------------------------------------------------------------------------
// Short-lived cookie tying the callback to the browser that started sign-in.

const FLOW_COOKIE = "garland_oauth";

export type Flow = {
  provider: Provider;
  /** "login" signs in or creates an account; "link" connects to the signed-in account. */
  mode: "login" | "link";
  next: string;
  requestToken: string;
};

export async function saveFlow(flow: Flow) {
  (await cookies()).set(FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth",
    maxAge: 10 * 60,
  });
}

/** Reads and clears the flow cookie; null if missing, expired or for another provider. */
export async function takeFlow(provider: Provider): Promise<Flow | null> {
  const store = await cookies();
  const raw = store.get(FLOW_COOKIE)?.value;
  store.delete({ name: FLOW_COOKIE, path: "/api/auth" });
  if (!raw) return null;
  try {
    const flow = JSON.parse(raw) as Flow;
    return flow.provider === provider ? flow : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// TMDB's own sign-in: request token → user approves on themoviedb.org →
// exchange for a session → read the account → end that session (we only
// need the account id to identify the user).

async function tmdbAuth<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://api.themoviedb.org/3${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${tmdbToken()}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`TMDB ${path} responded ${res.status}`);
  return res.json() as Promise<T>;
}

export async function tmdbRequestToken() {
  const data = await tmdbAuth<{ request_token: string }>("/authentication/token/new");
  return data.request_token;
}

export async function tmdbAccount(requestToken: string) {
  const { session_id } = await tmdbAuth<{ session_id: string }>("/authentication/session/new", {
    method: "POST",
    body: JSON.stringify({ request_token: requestToken }),
  });
  try {
    return await tmdbAuth<{ id: number; username: string; name: string }>(
      `/account?session_id=${encodeURIComponent(session_id)}`,
    );
  } finally {
    await tmdbAuth("/authentication/session", {
      method: "DELETE",
      body: JSON.stringify({ session_id }),
    }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Finishing sign-in, shared by every provider.

export type Profile = {
  provider: Provider;
  providerUserId: string;
  /** Only set when the provider says the address is verified. */
  email: string | null;
  displayName: string | null;
  usernameHint: string;
};

/** Signs in, creates an account, or links the identity. Returns where to redirect. */
export async function completeSignIn(profile: Profile, flow: Flow): Promise<string> {
  const { provider, providerUserId } = profile;
  const existing = get<{ user_id: number }>(
    "SELECT user_id FROM user_identities WHERE provider = ? AND provider_user_id = ?",
    provider,
    providerUserId,
  );

  if (flow.mode === "link") {
    const user = await getCurrentUser();
    if (!user) return "/login?next=%2Faccount";
    if (existing) {
      return existing.user_id === user.id
        ? `/account?connected=${provider}`
        : `/account?error=identity_taken&provider=${provider}`;
    }
    if (get("SELECT 1 AS x FROM user_identities WHERE user_id = ? AND provider = ?", user.id, provider)) {
      return `/account?error=already_connected&provider=${provider}`;
    }
    insertIdentity(user.id, profile);
    return `/account?connected=${provider}`;
  }

  if (existing) {
    await createSession(existing.user_id);
    return flow.next;
  }

  const userId = transaction(() => {
    const result = run(
      "INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, NULL, ?)",
      uniqueUsername(profile.usernameHint),
      profile.email,
      Date.now(),
    );
    const id = Number(result.lastInsertRowid);
    insertIdentity(id, profile);
    return id;
  });
  await createSession(userId);
  // New accounts pick their tastes (skippable); the page also points out the generated username.
  return `/welcome?new=1&next=${encodeURIComponent(flow.next)}`;
}

function insertIdentity(userId: number, profile: Profile) {
  run(
    `INSERT INTO user_identities (provider, provider_user_id, user_id, email, display_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    profile.provider,
    profile.providerUserId,
    userId,
    profile.email,
    profile.displayName,
    Date.now(),
  );
}

export type Identity = {
  provider: Provider;
  email: string | null;
  display_name: string | null;
  created_at: number;
};

/** The user's connected sign-in methods, keyed by provider. */
export function getIdentities(userId: number): Partial<Record<Provider, Identity>> {
  const rows = all<Identity>(
    "SELECT provider, email, display_name, created_at FROM user_identities WHERE user_id = ?",
    userId,
  );
  // Skip rows for providers this app no longer offers.
  return Object.fromEntries(rows.filter((row) => isProvider(row.provider)).map((row) => [row.provider, row]));
}
