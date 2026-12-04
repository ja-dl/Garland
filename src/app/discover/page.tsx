import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DiscoverFilters } from "@/components/DiscoverFilters";
import { InfiniteMovieGrid } from "@/components/InfiniteMovieGrid";
import { GridSkeleton } from "@/components/Skeletons";
import { discoverApiQuery, parseDiscoverFilters } from "@/lib/filters";
import { getCurrentUser } from "@/lib/server/auth";
import { getPreferences } from "@/lib/server/preferences";
import { discoverMovies, getGenres } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Discover" };

type SP = Pick<PageProps<"/discover">, "searchParams">;

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Discover</h1>
      <Suspense fallback={<div className="h-[62px]" />}>
        <Filters searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <YourGenres searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Filters({ searchParams }: SP) {
  const [filters, genres] = await Promise.all([
    searchParams.then(parseDiscoverFilters),
    getGenres(),
  ]);
  return <DiscoverFilters genres={genres} filters={filters} />;
}

/** Shortcuts to the signed-in user's favorite genres (from their preferences). */
async function YourGenres({ searchParams }: SP) {
  const user = await getCurrentUser();
  const favorites = user ? (getPreferences(user.id)?.preferences.genres ?? []) : [];
  if (favorites.length === 0) return null;
  const [filters, genres] = await Promise.all([searchParams.then(parseDiscoverFilters), getGenres()]);
  const names = new Map(genres.map((g) => [g.id, g.name]));

  return (
    <nav aria-label="Your genres" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-1 text-zinc-500">Your genres:</span>
      {favorites.map((id) => {
        if (!names.has(id)) return null;
        const active = filters.genre === id;
        const qs = new URLSearchParams({ genre: String(id) });
        if (filters.sort !== "popularity.desc") qs.set("sort", filters.sort);
        if (filters.year) qs.set("year", String(filters.year));
        return (
          <Link
            key={id}
            href={`/discover?${qs}`}
            aria-current={active ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${
              active
                ? "border-amber-300 bg-amber-300 font-semibold text-zinc-950"
                : "border-zinc-700 text-zinc-300 hover:border-amber-300 hover:text-amber-300"
            }`}
          >
            {names.get(id)}
          </Link>
        );
      })}
    </nav>
  );
}

async function Results({ searchParams }: SP) {
  const filters = parseDiscoverFilters(await searchParams);
  const data = await discoverMovies(filters);
  const apiQuery = discoverApiQuery(filters);

  if (data.results.length === 0) {
    return <p className="text-zinc-400">No movies match these filters.</p>;
  }
  return (
    <InfiniteMovieGrid
      key={apiQuery}
      initial={data.results}
      totalPages={data.total_pages}
      apiQuery={apiQuery}
    />
  );
}
