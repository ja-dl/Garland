"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MoviePage, MovieSummary } from "@/lib/movie-types";
import { MovieCard } from "./MovieCard";
import { CardSkeleton, GRID_CLASSES } from "./Skeletons";

type Props = {
  initial: MovieSummary[];
  totalPages: number;
  /** Query string for /api/movies without `page`, e.g. "kind=search&q=alien". */
  apiQuery: string;
};

/**
 * Renders the server-fetched first page, then fetches later pages through
 * /api/movies as the user scrolls. Give it a `key` of `apiQuery` so it resets
 * when the search or filters change.
 */
export function InfiniteMovieGrid({ initial, totalPages, apiQuery }: Props) {
  const [movies, setMovies] = useState(initial);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const done = page >= totalPages;

  const loadMore = useCallback(async () => {
    if (loading.current || done) return;
    loading.current = true;
    setStatus("loading");
    try {
      const res = await fetch(`/api/movies?${apiQuery}&page=${page + 1}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MoviePage = await res.json();
      setMovies((prev) => {
        // Popularity-ordered pages can shift between requests; drop repeats.
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...data.results.filter((m) => !seen.has(m.id))];
      });
      setPage(data.page);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      loading.current = false;
    }
  }, [apiQuery, page, done]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || status === "error") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore, done, status]);

  return (
    <div className="space-y-8">
      <div className={GRID_CLASSES}>
        {movies.map((movie) => (
          <MovieCard key={movie.id} movie={movie} />
        ))}
        {status === "loading" &&
          Array.from({ length: 6 }, (_, i) => <CardSkeleton key={`s${i}`} />)}
      </div>

      <div ref={sentinel} className="flex justify-center pb-4 text-sm text-zinc-500">
        {status === "error" ? (
          <button
            type="button"
            onClick={() => void loadMore()}
            className="rounded-full border border-zinc-700 px-4 py-2 text-zinc-200 hover:border-amber-300 hover:text-amber-300"
          >
            Couldn’t load more. Try again
          </button>
        ) : done && movies.length > 0 ? (
          <span>That’s everything.</span>
        ) : null}
      </div>
    </div>
  );
}
