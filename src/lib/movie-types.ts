// Types and constants shared by server and client code. Keep this file free of
// server-only imports so client components can use it.

/** TMDB caps `page` at 500 for list, search and discover endpoints. */
export const MAX_PAGE = 500;

export type Genre = { id: number; name: string };

export type MovieSummary = {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
};

export type Paged<T> = {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
};

export type CastMember = {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
};

export type CrewMember = {
  id: number;
  name: string;
  job: string;
  department: string;
};

export type Video = {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
};

export type MovieDetails = MovieSummary & {
  genres: Genre[];
  runtime: number | null;
  tagline: string | null;
  status: string;
  imdb_id: string | null;
  homepage: string | null;
  credits: { cast: CastMember[]; crew: CrewMember[] };
  videos: { results: Video[] };
  similar: Paged<MovieSummary>;
};

export const SORT_OPTIONS = {
  "popularity.desc": "Most popular",
  "vote_average.desc": "Highest rated",
  "primary_release_date.desc": "Newest",
  "primary_release_date.asc": "Oldest",
  "revenue.desc": "Highest grossing",
} as const;

export type SortKey = keyof typeof SORT_OPTIONS;

export type DiscoverFilters = {
  genre?: number;
  year?: number;
  sort: SortKey;
};

/** What /api/movies returns for one page of results. */
export type MoviePage = {
  page: number;
  totalPages: number;
  results: MovieSummary[];
};
