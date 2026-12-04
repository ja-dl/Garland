import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { MovieActions, MovieActionsSkeleton } from "@/components/MovieActions";
import { Rating, releaseYear } from "@/components/MovieCard";
import { MovieRow, Row } from "@/components/MovieRow";
import { TmdbImage } from "@/components/TmdbImage";
import { getMovie, type MovieDetails, type Video } from "@/lib/tmdb";

function parseId(raw: string) {
  return /^\d{1,10}$/.test(raw) ? Number(raw) : null;
}

export async function generateMetadata({ params }: PageProps<"/movie/[id]">): Promise<Metadata> {
  const id = parseId((await params).id);
  const movie = id ? await getMovie(id) : null;
  if (!movie) return { title: "Movie not found" };
  const year = releaseYear(movie.release_date);
  return {
    title: year ? `${movie.title} (${year})` : movie.title,
    description: movie.overview || undefined,
  };
}

export default function MoviePage({ params }: PageProps<"/movie/[id]">) {
  return (
    <Suspense fallback={<MovieSkeleton />}>
      <MovieContent params={params} />
    </Suspense>
  );
}

async function MovieContent({ params }: Pick<PageProps<"/movie/[id]">, "params">) {
  const id = parseId((await params).id);
  const movie = id ? await getMovie(id) : null;
  if (!movie) notFound();

  const directors = movie.credits.crew.filter((c) => c.job === "Director");
  const cast = movie.credits.cast.slice(0, 15);
  const trailer = pickTrailer(movie.videos.results);

  return (
    <main>
      <section className="relative isolate overflow-hidden">
        {movie.backdrop_path && (
          <>
            <TmdbImage
              kind="backdrop"
              path={movie.backdrop_path}
              alt=""
              fill
              preload
              sizes="100vw"
              className="-z-10 object-cover object-top opacity-40"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-zinc-950/20" />
          </>
        )}
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:flex-row sm:px-6 sm:py-16">
          <div className="relative aspect-[2/3] w-48 shrink-0 overflow-hidden rounded-xl bg-zinc-800 shadow-2xl ring-1 ring-white/10 sm:w-64">
            {movie.poster_path && (
              <TmdbImage
                kind="poster"
                path={movie.poster_path}
                alt={`${movie.title} poster`}
                fill
                preload
                sizes="256px"
                className="object-cover"
              />
            )}
          </div>
          <div className="max-w-3xl space-y-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {movie.title}{" "}
                {movie.release_date && (
                  <span className="font-normal text-zinc-400">
                    ({releaseYear(movie.release_date)})
                  </span>
                )}
              </h1>
              {movie.tagline && <p className="mt-1 italic text-zinc-400">{movie.tagline}</p>}
            </div>
            <Facts movie={movie} />
            {movie.genres.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {movie.genres.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/discover?genre=${g.id}`}
                      className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:border-amber-300 hover:text-amber-300"
                    >
                      {g.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {movie.overview && <p className="leading-relaxed text-zinc-300">{movie.overview}</p>}
            {directors.length > 0 && (
              <p className="text-sm text-zinc-400">
                Directed by{" "}
                <span className="text-zinc-200">{directors.map((d) => d.name).join(", ")}</span>
              </p>
            )}
            <ExternalLinks movie={movie} />
            <Suspense fallback={<MovieActionsSkeleton />}>
              <MovieActions movieId={movie.id} />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6">
        {cast.length > 0 && (
          <Row title="Cast">
            {cast.map((person) => (
              <div key={`${person.id}-${person.order}`} className="w-28 shrink-0 snap-start">
                <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-zinc-800">
                  {person.profile_path ? (
                    <TmdbImage
                      kind="profile"
                      path={person.profile_path}
                      alt=""
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-2xl font-semibold text-zinc-600">
                      {person.name.charAt(0)}
                    </div>
                  )}
                </div>
                <p className="mt-2 line-clamp-1 text-sm font-medium">{person.name}</p>
                <p className="line-clamp-2 text-xs text-zinc-500">{person.character}</p>
              </div>
            ))}
          </Row>
        )}

        {trailer && (
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">{trailer.type}</h2>
            <div className="aspect-video max-w-4xl overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}`}
                title={trailer.name}
                className="size-full"
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        )}

        <MovieRow title="More like this" movies={movie.similar.results} />
      </div>
    </main>
  );
}

function Facts({ movie }: { movie: MovieDetails }) {
  const items: ReactNode[] = [];
  if (movie.vote_count > 0) {
    items.push(
      <span key="r">
        <Rating value={movie.vote_average} />{" "}
        <span className="text-zinc-500">({movie.vote_count.toLocaleString("en-US")} votes)</span>
      </span>,
    );
  }
  if (movie.runtime) {
    const h = Math.floor(movie.runtime / 60);
    const m = movie.runtime % 60;
    items.push(<span key="t">{h ? `${h}h ${m}m` : `${m}m`}</span>);
  }
  if (movie.release_date) {
    items.push(
      <span key="d">
        {new Date(`${movie.release_date}T00:00:00Z`).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
          timeZone: "UTC",
        })}
      </span>,
    );
  }
  if (movie.status && movie.status !== "Released") items.push(<span key="s">{movie.status}</span>);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-300">{items}</div>
  );
}

function ExternalLinks({ movie }: { movie: MovieDetails }) {
  const linkClass = "text-zinc-400 underline-offset-4 hover:text-amber-300 hover:underline";
  return (
    <p className="flex flex-wrap gap-4 text-sm">
      <a
        href={`https://www.themoviedb.org/movie/${movie.id}`}
        target="_blank"
        rel="noreferrer"
        className={linkClass}
      >
        View on TMDB ↗
      </a>
      {movie.imdb_id && (
        <a
          href={`https://www.imdb.com/title/${movie.imdb_id}/`}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          IMDb ↗
        </a>
      )}
      {movie.homepage && (
        <a href={movie.homepage} target="_blank" rel="noreferrer" className={linkClass}>
          Official site ↗
        </a>
      )}
    </p>
  );
}

function pickTrailer(videos: Video[]) {
  const youtube = videos.filter((v) => v.site === "YouTube");
  return (
    youtube.find((v) => v.type === "Trailer" && v.official) ??
    youtube.find((v) => v.type === "Trailer") ??
    youtube.find((v) => v.type === "Teaser")
  );
}

function MovieSkeleton() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:flex-row sm:px-6 sm:py-16">
      <div className="aspect-[2/3] w-48 shrink-0 animate-pulse rounded-xl bg-zinc-800 sm:w-64" />
      <div className="flex-1 space-y-4">
        <div className="h-9 w-2/3 animate-pulse rounded bg-zinc-800" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-zinc-800" />
        <div className="h-24 w-full max-w-2xl animate-pulse rounded bg-zinc-800/70" />
      </div>
    </div>
  );
}
