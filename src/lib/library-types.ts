// Library types and constants that client components may import.

export const SHELVES = {
  watchlist: { label: "Watchlist", empty: "Movies you want to see. Add them from any movie page." },
  favorites: { label: "Favorites", empty: "Movies you love. Tap the heart on a movie page." },
  watched: { label: "Watched", empty: "Movies you've seen. Mark them watched or rate them." },
} as const;

export type Shelf = keyof typeof SHELVES;

export function isShelf(value: unknown): value is Shelf {
  return typeof value === "string" && value in SHELVES;
}

export type ListSummary = {
  id: number;
  name: string;
  description: string;
  count: number;
  posters: string[];
  updated_at: number;
};

/** The signed-in user's relationship to one movie. */
export type MovieState = {
  shelves: Shelf[];
  rating: number | null;
  /** Private review/notes attached to the rating ("" when none). */
  review: string;
  lists: { id: number; name: string; hasMovie: boolean }[];
};

export type LibraryMovie = {
  id: number;
  title: string;
  poster_path: string | null;
  release_date: string | null;
  vote_average: number;
  vote_count: number;
  added_at: number;
  rating: number | null;
  review: string | null;
};

export const REVIEW_MAX = 5000;

export const LIBRARY_SORTS = {
  added: "Recently added",
  title: "Title",
  release: "Release date",
  rating: "Your rating",
} as const;

export type LibrarySort = keyof typeof LIBRARY_SORTS;

export function isLibrarySort(value: unknown): value is LibrarySort {
  return typeof value === "string" && value in LIBRARY_SORTS;
}

export type ActionResult = { ok: true } | { ok: false; error: string };

export const LIST_NAME_MAX = 60;
export const LIST_DESCRIPTION_MAX = 300;
