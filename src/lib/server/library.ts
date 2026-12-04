import "server-only";
import type {
  LibraryMovie,
  LibrarySort,
  ListSummary,
  MovieState,
  Shelf,
} from "@/lib/library-types";
import { getMovie } from "@/lib/tmdb";
import { all, get, run } from "./db";

/**
 * Stores the TMDB fields library pages need, so they can render without
 * calling TMDB. Returns false when TMDB has no such movie.
 */
export async function ensureMovie(movieId: number) {
  const movie = await getMovie(movieId);
  if (!movie) return false;
  run(
    `INSERT INTO movies (id, title, poster_path, release_date, vote_average, vote_count, runtime, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title, poster_path = excluded.poster_path,
       release_date = excluded.release_date, vote_average = excluded.vote_average,
       vote_count = excluded.vote_count, runtime = excluded.runtime,
       updated_at = excluded.updated_at`,
    movie.id,
    movie.title,
    movie.poster_path,
    movie.release_date || null,
    movie.vote_average,
    movie.vote_count,
    movie.runtime,
    Date.now(),
  );
  return true;
}

/** Saved movie info older than this is re-read from TMDB (ratings, posters and runtimes change). */
const SNAPSHOT_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * Re-reads stale saved movie info from TMDB: the given movie, or else the
 * user's oldest saved movies. Meant for after() so pages don't wait on it.
 */
export async function refreshStaleMovies(opts: { movieId: number } | { userId: number; limit: number }) {
  const cutoff = Date.now() - SNAPSHOT_MAX_AGE_MS;
  const ids =
    "movieId" in opts
      ? all<{ id: number }>("SELECT id FROM movies WHERE id = ? AND updated_at < ?", opts.movieId, cutoff)
      : all<{ id: number }>(
          `SELECT m.id FROM movies m
            WHERE m.updated_at < ? AND m.id IN (
              SELECT movie_id FROM library WHERE user_id = ?
              UNION SELECT movie_id FROM ratings WHERE user_id = ?
              UNION SELECT i.movie_id FROM list_items i JOIN lists l ON l.id = i.list_id WHERE l.user_id = ?)
            ORDER BY m.updated_at LIMIT ?`,
          cutoff,
          opts.userId,
          opts.userId,
          opts.userId,
          opts.limit,
        );
  for (const { id } of ids) {
    try {
      await ensureMovie(id);
    } catch {
      // TMDB unreachable: keep the saved copy and try again next visit.
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// Reads

export function getMovieState(userId: number, movieId: number): MovieState {
  const shelves = all<{ shelf: Shelf }>(
    "SELECT shelf FROM library WHERE user_id = ? AND movie_id = ?",
    userId,
    movieId,
  ).map((r) => r.shelf);
  const rated = get<{ rating: number; review: string }>(
    "SELECT rating, review FROM ratings WHERE user_id = ? AND movie_id = ?",
    userId,
    movieId,
  );
  const lists = all<{ id: number; name: string; hasMovie: number }>(
    `SELECT l.id, l.name,
            EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id AND i.movie_id = ?) AS hasMovie
       FROM lists l WHERE l.user_id = ? ORDER BY l.updated_at DESC`,
    movieId,
    userId,
  ).map((l) => ({ ...l, hasMovie: l.hasMovie === 1 }));
  return { shelves, rating: rated?.rating ?? null, review: rated?.review ?? "", lists };
}

// ORDER BY clauses for each sort. Keys are validated before use, so user
// input never reaches the SQL text.
const SORTS: Record<LibrarySort, string> = {
  added: "added_at DESC",
  title: "m.title COLLATE NOCASE ASC",
  release: "m.release_date IS NULL, m.release_date DESC",
  rating: "rating IS NULL, rating DESC, added_at DESC",
};

const MOVIE_COLUMNS = `m.id, m.title, m.poster_path, m.release_date, m.vote_average, m.vote_count`;

export function getShelf(userId: number, shelf: Shelf, sort: LibrarySort): LibraryMovie[] {
  return all<LibraryMovie>(
    `SELECT ${MOVIE_COLUMNS}, l.added_at, r.rating, r.review
       FROM library l
       JOIN movies m ON m.id = l.movie_id
       LEFT JOIN ratings r ON r.user_id = l.user_id AND r.movie_id = l.movie_id
      WHERE l.user_id = ? AND l.shelf = ?
      ORDER BY ${SORTS[sort]}`,
    userId,
    shelf,
  );
}

export function getRated(userId: number, sort: LibrarySort): LibraryMovie[] {
  return all<LibraryMovie>(
    `SELECT ${MOVIE_COLUMNS}, r.rated_at AS added_at, r.rating, r.review
       FROM ratings r JOIN movies m ON m.id = r.movie_id
      WHERE r.user_id = ?
      ORDER BY ${SORTS[sort]}`,
    userId,
  );
}

export function getLists(userId: number): ListSummary[] {
  const lists = all<Omit<ListSummary, "posters">>(
    `SELECT l.id, l.name, l.description, l.updated_at,
            (SELECT COUNT(*) FROM list_items i WHERE i.list_id = l.id) AS count
       FROM lists l WHERE l.user_id = ? ORDER BY l.updated_at DESC`,
    userId,
  );
  return lists.map((list) => ({
    ...list,
    posters: all<{ poster_path: string }>(
      `SELECT m.poster_path FROM list_items i JOIN movies m ON m.id = i.movie_id
        WHERE i.list_id = ? AND m.poster_path IS NOT NULL
        ORDER BY i.added_at DESC LIMIT 4`,
      list.id,
    ).map((p) => p.poster_path),
  }));
}

/** A list and its movies, or undefined if it doesn't exist or isn't this user's. */
export function getList(userId: number, listId: number) {
  const list = get<{ id: number; name: string; description: string; created_at: number }>(
    "SELECT id, name, description, created_at FROM lists WHERE id = ? AND user_id = ?",
    listId,
    userId,
  );
  if (!list) return undefined;
  const movies = all<LibraryMovie>(
    `SELECT ${MOVIE_COLUMNS}, i.added_at, r.rating, r.review
       FROM list_items i
       JOIN movies m ON m.id = i.movie_id
       LEFT JOIN ratings r ON r.user_id = ? AND r.movie_id = i.movie_id
      WHERE i.list_id = ?
      ORDER BY i.added_at DESC`,
    userId,
    listId,
  );
  return { ...list, movies };
}

export function ownsList(userId: number, listId: number) {
  return !!get("SELECT 1 AS ok FROM lists WHERE id = ? AND user_id = ?", listId, userId);
}

export type LibraryStats = {
  watchlist: number;
  favorites: number;
  watched: number;
  rated: number;
  lists: number;
  averageRating: number | null;
  minutesWatched: number;
};

export function getStats(userId: number): LibraryStats {
  const shelves = all<{ shelf: Shelf; n: number }>(
    "SELECT shelf, COUNT(*) AS n FROM library WHERE user_id = ? GROUP BY shelf",
    userId,
  );
  const count = (s: Shelf) => shelves.find((r) => r.shelf === s)?.n ?? 0;
  const ratings = get<{ n: number; avg: number | null }>(
    "SELECT COUNT(*) AS n, AVG(rating) AS avg FROM ratings WHERE user_id = ?",
    userId,
  );
  const minutes = get<{ total: number | null }>(
    `SELECT SUM(m.runtime) AS total FROM library l JOIN movies m ON m.id = l.movie_id
      WHERE l.user_id = ? AND l.shelf = 'watched'`,
    userId,
  );
  const lists = get<{ n: number }>("SELECT COUNT(*) AS n FROM lists WHERE user_id = ?", userId);
  return {
    watchlist: count("watchlist"),
    favorites: count("favorites"),
    watched: count("watched"),
    rated: ratings?.n ?? 0,
    averageRating: ratings?.avg ?? null,
    lists: lists?.n ?? 0,
    minutesWatched: minutes?.total ?? 0,
  };
}
