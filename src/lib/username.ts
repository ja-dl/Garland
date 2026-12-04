// Username rules, shared by the signup form (live feedback) and the server.

/** Response of GET /api/username-available. */
export type UsernameAvailability = { username: string; available: boolean; message: string };

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

// Names that could be mistaken for the site or staff.
const RESERVED = new Set([
  "admin", "administrator", "root", "system", "support", "help", "staff", "moderator", "mod",
  "garland", "tmdb", "official", "account", "accounts", "settings", "login", "logout", "signup",
  "api", "me", "null", "undefined", "anonymous",
]);

export function isReservedUsername(name: string) {
  return RESERVED.has(name.toLowerCase());
}

/** Why `name` can't be a username, or null if its format is fine (it may still be taken). */
export function usernameFormatProblem(name: string): string | null {
  if (name.length < 3) return "At least 3 characters.";
  if (name.length > 20) return "At most 20 characters.";
  if (!USERNAME_RE.test(name)) return "Only letters, numbers and underscores.";
  if (isReservedUsername(name)) return "That username is reserved.";
  return null;
}
