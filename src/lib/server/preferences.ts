import "server-only";
import { parseStoredPreferences, type Preferences } from "@/lib/preferences";
import { all, get, run } from "./db";

export type StoredPreferences = {
  preferences: Preferences;
  completedAt: number | null;
  skippedAt: number | null;
};

/** The user's saved preferences; null if they've never been asked. */
export function getPreferences(userId: number): StoredPreferences | null {
  const row = get<{ genres: string; decades: string; languages: string; completed_at: number | null; skipped_at: number | null }>(
    "SELECT genres, decades, languages, completed_at, skipped_at FROM preferences WHERE user_id = ?",
    userId,
  );
  if (!row) return null;
  return { preferences: parseStoredPreferences(row), completedAt: row.completed_at, skippedAt: row.skipped_at };
}

export function savePreferences(userId: number, p: Preferences) {
  const now = Date.now();
  run(
    `INSERT INTO preferences (user_id, genres, decades, languages, completed_at, skipped_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)
     ON CONFLICT (user_id) DO UPDATE SET genres = excluded.genres, decades = excluded.decades,
       languages = excluded.languages, completed_at = excluded.completed_at, skipped_at = NULL,
       updated_at = excluded.updated_at`,
    userId,
    JSON.stringify(p.genres),
    JSON.stringify(p.decades),
    JSON.stringify(p.languages),
    now,
    now,
  );
}

/** Records that the user skipped onboarding, keeping any earlier choices. */
export function markPreferencesSkipped(userId: number) {
  const now = Date.now();
  run(
    "INSERT INTO preferences (user_id, skipped_at, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
    userId,
    now,
    now,
  );
}

/** Movies the user has watched or rated, to leave out of recommendations. */
export function getSeenMovieIds(userId: number): Set<number> {
  const rows = all<{ movie_id: number }>(
    `SELECT movie_id FROM library WHERE user_id = ? AND shelf = 'watched'
     UNION SELECT movie_id FROM ratings WHERE user_id = ?`,
    userId,
    userId,
  );
  return new Set(rows.map((r) => r.movie_id));
}
