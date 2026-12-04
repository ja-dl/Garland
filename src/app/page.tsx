import Link from "next/link";
import { Suspense } from "react";
import { ForYou } from "@/components/ForYou";
import { releaseYear } from "@/components/MovieCard";
import { MovieRow } from "@/components/MovieRow";
import { RowSkeleton } from "@/components/Skeletons";
import { TmdbImage } from "@/components/TmdbImage";
import { getMovieList, type ListKind } from "@/lib/tmdb";

const ROWS: { kind: ListKind; title: string; href?: string }[] = [
  { kind: "trending", title: "Trending this week" },
  { kind: "popular", title: "Popular", href: "/discover" },
  { kind: "now_playing", title: "Now playing" },
  { kind: "top_rated", title: "Top rated", href: "/discover?sort=vote_average.desc" },
  { kind: "upcoming", title: "Coming soon" },
];

export default function HomePage() {
  return (
    <main>
      <Suspense fallback={<div className="h-[56vh] min-h-80 animate-pulse bg-zinc-900" />}>
        <Hero />
      </Suspense>
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {/* Personalized rows (or a prompt to set preferences); the rest is the same for everyone. */}
        <Suspense fallback={<RowSkeleton title="For you" />}>
          <ForYou />
        </Suspense>
        {ROWS.map((row) => (
          <Suspense key={row.kind} fallback={<RowSkeleton title={row.title} />}>
            <ListRow {...row} />
          </Suspense>
        ))}
      </div>
    </main>
  );
}

async function Hero() {
  const { results } = await getMovieList("trending");
  const movie = results.find((m) => m.backdrop_path);
  if (!movie?.backdrop_path) return null;

  return (
    <section className="relative isolate flex h-[56vh] min-h-80 items-end overflow-hidden">
      <TmdbImage
        kind="backdrop"
        path={movie.backdrop_path}
        alt=""
        fill
        preload
        sizes="100vw"
        className="-z-10 object-cover object-top"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-zinc-950/80 to-transparent" />
      <div className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
          #1 trending this week
        </p>
        <h1 className="mt-2 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          {movie.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">{releaseYear(movie.release_date)}</p>
        <p className="mt-3 line-clamp-3 max-w-xl text-zinc-300">{movie.overview}</p>
        <Link
          href={`/movie/${movie.id}`}
          className="mt-5 inline-block rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-200"
        >
          More info
        </Link>
      </div>
    </section>
  );
}

async function ListRow({ kind, title, href }: { kind: ListKind; title: string; href?: string }) {
  const { results } = await getMovieList(kind);
  return <MovieRow title={title} href={href} movies={results} />;
}
