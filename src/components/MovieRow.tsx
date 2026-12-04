import Link from "next/link";
import type { ReactNode } from "react";
import type { MovieSummary } from "@/lib/movie-types";
import { MovieCard } from "./MovieCard";

export function Row({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-zinc-400 hover:text-amber-300">
            See all →
          </Link>
        )}
      </div>
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:-mx-6 sm:px-6">
        {children}
      </div>
    </section>
  );
}

export function MovieRow({
  title,
  href,
  movies,
}: {
  title: string;
  href?: string;
  movies: MovieSummary[];
}) {
  if (movies.length === 0) return null;
  return (
    <Row title={title} href={href}>
      {movies.map((movie) => (
        <div key={movie.id} className="w-36 shrink-0 snap-start sm:w-40">
          <MovieCard movie={movie} sizes="160px" />
        </div>
      ))}
    </Row>
  );
}
