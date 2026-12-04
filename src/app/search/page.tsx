import type { Metadata } from "next";
import { Suspense } from "react";
import { InfiniteMovieGrid } from "@/components/InfiniteMovieGrid";
import { GridSkeleton } from "@/components/Skeletons";
import { parseQuery, searchApiQuery } from "@/lib/filters";
import { searchMovies } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
            <GridSkeleton />
          </>
        }
      >
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const query = parseQuery(await searchParams);

  if (!query) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
        <p className="text-zinc-400">Type a movie title in the search box above.</p>
      </>
    );
  }

  const data = await searchMovies(query);
  const apiQuery = searchApiQuery(query);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Results for “{query}”
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {data.total_results.toLocaleString("en-US")}{" "}
          {data.total_results === 1 ? "movie" : "movies"}
        </p>
      </div>
      {data.results.length === 0 ? (
        <p className="text-zinc-400">No movies match that title. Check the spelling or try fewer words.</p>
      ) : (
        <InfiniteMovieGrid
          key={apiQuery}
          initial={data.results}
          totalPages={data.total_pages}
          apiQuery={apiQuery}
        />
      )}
    </>
  );
}
