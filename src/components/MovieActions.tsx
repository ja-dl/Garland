import Link from "next/link";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { getMovieState, refreshStaleMovies } from "@/lib/server/library";
import { MovieActionsClient } from "./MovieActionsClient";

/** Library controls on a movie page. Reads the session: render inside <Suspense>. */
export async function MovieActions({ movieId }: { movieId: number }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-4 text-sm text-zinc-300">
        <Link
          href={`/login?next=${encodeURIComponent(`/movie/${movieId}`)}`}
          className="font-semibold text-amber-300 hover:underline"
        >
          Log in
        </Link>{" "}
        or{" "}
        <Link
          href={`/signup?next=${encodeURIComponent(`/movie/${movieId}`)}`}
          className="font-semibold text-amber-300 hover:underline"
        >
          create an account
        </Link>{" "}
        to add this to your watchlist, rate it, or save it to a list.
      </div>
    );
  }
  // Keep the saved copy shown on library pages in step with TMDB.
  after(() => refreshStaleMovies({ movieId }));
  return <MovieActionsClient movieId={movieId} initial={getMovieState(user.id, movieId)} />;
}

export function MovieActionsSkeleton() {
  return <div className="h-24 max-w-xl animate-pulse rounded-xl bg-zinc-900/60" aria-hidden />;
}
