// Reads TMDB_ACCESS_TOKEN, forgiving common copy-paste slips: surrounding
// quotes, a "Bearer " prefix, and stray spaces or line breaks. Server only;
// never log the value.

export const TOKEN_HELP =
  "Use the long \"API Read Access Token\" (starts with eyJ) from https://www.themoviedb.org/settings/api, " +
  "in .env.local, or as a variable in your host's service settings (e.g. Railway → service → Variables).";

export function tmdbToken(): string | undefined {
  const raw = process.env.TMDB_ACCESS_TOKEN;
  if (!raw) return undefined;
  const token = raw
    .trim()
    .replace(/^(["'])([\s\S]*)\1$/, "$2") // "…" or '…'
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/\s+/g, ""); // line breaks from wrapped pastes
  return token || undefined;
}

/** TMDB's short v3 "API Key", which doesn't work as a Bearer token. */
export function looksLikeApiKey(token: string) {
  return /^[0-9a-f]{32}$/i.test(token);
}

/** Plain explanation of a TMDB auth failure, without revealing the token. */
export function tokenProblem(token: string | undefined): string {
  if (!token) return `TMDB_ACCESS_TOKEN is not set. ${TOKEN_HELP}`;
  if (looksLikeApiKey(token)) {
    return `TMDB_ACCESS_TOKEN holds TMDB's short API Key, not the Read Access Token. ${TOKEN_HELP}`;
  }
  const shape = token.startsWith("eyJ") && token.split(".").length === 3 ? "" : " It doesn't look like a complete token (it should start with eyJ and contain two dots), so it may have been cut off while pasting.";
  return `TMDB rejected TMDB_ACCESS_TOKEN (401 Unauthorized; it is ${token.length} characters long).${shape} Copy it again. ${TOKEN_HELP}`;
}
