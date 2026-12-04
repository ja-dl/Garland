// Server-side TMDB client. The access token is read from the environment and
// never reaches the browser: client code talks to /api/movies instead.
// Do not import this file from a "use client" component; use ./movie-types.
import { cacheLife } from "next/cache";
import {
  MAX_PAGE,
  type DiscoverFilters,
  type Genre,
  type MovieDetails,
  type MovieSummary,
  type Paged,
} from "./movie-types";

import { looksLikeApiKey, tmdbToken, tokenProblem } from "./tmdb-token";

export * from "./movie-types";

const API_BASE = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "TmdbError";
  }
}

type Params = Record<string, string | number | undefined>;

async function tmdb<T>(path: string, params: Params = {}): Promise<T> {
  const token = tmdbToken();
  if (!token || looksLikeApiKey(token)) throw new Error(tokenProblem(token));

  const url = new URL(API_BASE + path);
  url.searchParams.set("language", "en-US");
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!res.ok) {
    const detail = res.status === 401 ? `: ${tokenProblem(token)}` : "";
    throw new TmdbError(`TMDB ${path} responded ${res.status}${detail}`, res.status);
  }
  return res.json() as Promise<T>;
}

function clampPage(page: number) {
  return Math.min(Math.max(1, Math.trunc(page) || 1), MAX_PAGE);
}

// ---------------------------------------------------------------------------
// Lists

export type ListKind = "trending" | "popular" | "top_rated" | "now_playing" | "upcoming";

const LIST_PATHS: Record<ListKind, string> = {
  trending: "/trending/movie/week",
  popular: "/movie/popular",
  top_rated: "/movie/top_rated",
  now_playing: "/movie/now_playing",
  upcoming: "/movie/upcoming",
};

/** `region` (ISO 3166-1 code) localizes now playing / upcoming to one country. */
export async function getMovieList(kind: ListKind, page = 1, region?: string) {
  "use cache";
  cacheLife("tmdb");
  return tmdb<Paged<MovieSummary>>(LIST_PATHS[kind], { page: clampPage(page), region });
}

export async function getGenres() {
  "use cache";
  cacheLife("days");
  const data = await tmdb<{ genres: Genre[] }>("/genre/movie/list");
  return data.genres;
}

// ---------------------------------------------------------------------------
// Search and discover

export async function searchMovies(query: string, page = 1) {
  "use cache";
  cacheLife("tmdb");
  return tmdb<Paged<MovieSummary>>("/search/movie", {
    query,
    page: clampPage(page),
    include_adult: "false",
  });
}

export async function discoverMovies(filters: DiscoverFilters, page = 1) {
  "use cache";
  cacheLife("tmdb");
  return tmdb<Paged<MovieSummary>>("/discover/movie", {
    page: clampPage(page),
    sort_by: filters.sort,
    with_genres: filters.genre,
    primary_release_year: filters.year,
    include_adult: "false",
    // Keep "highest rated" meaningful: skip films with a handful of votes.
    "vote_count.gte": filters.sort === "vote_average.desc" ? 300 : undefined,
  });
}

export type Recommendation = {
  /** Genre ids; a movie matches if it has any of them. */
  anyGenres?: number[];
  from?: string;
  to?: string;
  language?: string;
  sort: "popularity.desc" | "vote_average.desc";
  minVotes: number;
};

/** Discover query behind the personalized home rows. */
export async function discoverRecommended(r: Recommendation) {
  "use cache";
  cacheLife("tmdb");
  return tmdb<Paged<MovieSummary>>("/discover/movie", {
    sort_by: r.sort,
    with_genres: r.anyGenres?.length ? r.anyGenres.join("|") : undefined,
    "primary_release_date.gte": r.from,
    "primary_release_date.lte": r.to,
    with_original_language: r.language,
    "vote_count.gte": r.minVotes,
    include_adult: "false",
  });
}

// ---------------------------------------------------------------------------
// Details

/** Returns null when TMDB has no movie with this id. */
export async function getMovie(id: number): Promise<MovieDetails | null> {
  "use cache";
  cacheLife("tmdb");
  try {
    return await tmdb<MovieDetails>(`/movie/${id}`, {
      append_to_response: "credits,videos,similar",
    });
  } catch (err) {
    if (err instanceof TmdbError && err.status === 404) return null;
    throw err;
  }
}
