import Link from "next/link";
import type { MovieSummary } from "@/lib/movie-types";
import { TmdbImage } from "./TmdbImage";

export function releaseYear(date?: string) {
  return date ? date.slice(0, 4) : "";
}

export function Rating({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`font-semibold text-amber-300 ${className}`}>
      <span aria-hidden>★</span> {value.toFixed(1)}
      <span className="sr-only"> out of 10</span>
    </span>
  );
}

export function MovieCard({
  movie,
  sizes = "(min-width: 1024px) 200px, (min-width: 640px) 25vw, 45vw",
}: {
  movie: MovieSummary;
  sizes?: string;
}) {
  const year = releaseYear(movie.release_date);
  return (
    <Link href={`/movie/${movie.id}`} className="group block focus-visible:outline-none">
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-zinc-800 ring-1 ring-white/5 transition group-hover:ring-amber-300/60 group-focus-visible:ring-2 group-focus-visible:ring-amber-300">
        {movie.poster_path ? (
          <TmdbImage
            kind="poster"
            path={movie.poster_path}
            alt=""
            fill
            sizes={sizes}
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-3 text-center text-sm text-zinc-400">
            {movie.title}
          </div>
        )}
        {movie.vote_count > 0 && (
          <Rating
            value={movie.vote_average}
            className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-xs"
          />
        )}
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-medium group-hover:text-amber-300">
        {movie.title}
      </p>
      <p className="text-xs text-zinc-500">{year || "Release date unknown"}</p>
    </Link>
  );
}
