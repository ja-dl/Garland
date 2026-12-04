import { SORT_OPTIONS, type DiscoverFilters, type SortKey } from "./movie-types";

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

function read(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function positiveInt(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n > 0 ? n : undefined;
}

/** Validates untrusted URL params before they reach TMDB. */
export function parseDiscoverFilters(params: RawParams): DiscoverFilters {
  const sort = read(params, "sort");
  const year = positiveInt(read(params, "year"));
  return {
    genre: positiveInt(read(params, "genre")),
    year: year && year >= 1874 && year <= 2100 ? year : undefined,
    sort: sort && sort in SORT_OPTIONS ? (sort as SortKey) : "popularity.desc",
  };
}

export function parseQuery(params: RawParams): string {
  return (read(params, "q") ?? "").trim().slice(0, 200);
}

export function parsePage(params: RawParams): number {
  return positiveInt(read(params, "page")) ?? 1;
}

/** Query string for /api/movies that fetches more of the same results. */
export function discoverApiQuery(filters: DiscoverFilters) {
  const qs = new URLSearchParams({ kind: "discover", sort: filters.sort });
  if (filters.genre) qs.set("genre", String(filters.genre));
  if (filters.year) qs.set("year", String(filters.year));
  return qs.toString();
}

export function searchApiQuery(query: string) {
  return new URLSearchParams({ kind: "search", q: query }).toString();
}
