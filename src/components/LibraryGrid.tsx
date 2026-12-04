"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setListItem, setRating, setShelf } from "@/app/actions/library";
import {
  LIBRARY_SORTS,
  type ActionResult,
  type LibraryMovie,
  type LibrarySort,
  type Shelf,
} from "@/lib/library-types";
import { StarIcon } from "./icons";
import { MovieCard } from "./MovieCard";
import { GRID_CLASSES } from "./Skeletons";

/** What the remove button on each card undoes. */
export type RemoveFrom =
  | { kind: "shelf"; shelf: Shelf; label: string }
  | { kind: "rating" }
  | { kind: "list"; listId: number };

function remove(target: RemoveFrom, movieId: number): Promise<ActionResult> {
  switch (target.kind) {
    case "shelf":
      return setShelf(movieId, target.shelf, false);
    case "rating":
      return setRating(movieId, null);
    case "list":
      return setListItem(target.listId, movieId, false);
  }
}

const removeLabel = (target: RemoveFrom) =>
  target.kind === "shelf"
    ? `Remove from ${target.label.toLowerCase()}`
    : target.kind === "rating"
      ? "Clear rating"
      : "Remove from list";

export function LibraryGrid({ movies, removeFrom }: { movies: LibraryMovie[]; removeFrom: RemoveFrom }) {
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const visible = movies.filter((m) => !hidden.has(m.id));

  function onRemove(movieId: number) {
    setError(null);
    setHidden((h) => new Set(h).add(movieId));
    startTransition(async () => {
      const result = await remove(removeFrom, movieId);
      if (!result.ok) {
        setError(result.error);
        setHidden((h) => {
          const next = new Set(h);
          next.delete(movieId);
          return next;
        });
      }
    });
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <div className={GRID_CLASSES}>
        {visible.map((m) => (
          <div key={m.id} className="group/card relative">
            <MovieCard
              movie={{
                ...m,
                overview: "",
                backdrop_path: null,
                release_date: m.release_date ?? undefined,
              }}
            />
            {m.rating !== null && (
              <p className="mt-1 flex items-center gap-1 text-xs text-zinc-400">
                You rated
                <StarIcon filled className="size-3.5 text-amber-300" />
                <span className="font-semibold text-amber-300">{m.rating}/10</span>
              </p>
            )}
            {m.review && (
              <p className="mt-1 line-clamp-3 text-xs italic leading-relaxed text-zinc-400" title={m.review}>
                “{m.review}”
              </p>
            )}
            <button
              type="button"
              onClick={() => onRemove(m.id)}
              title={removeLabel(removeFrom)}
              aria-label={`${removeLabel(removeFrom)}: ${m.title}`}
              className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/75 text-zinc-300 opacity-100 transition hover:bg-red-500 hover:text-white focus-visible:opacity-100 sm:opacity-0 sm:group-hover/card:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LibrarySortSelect({ tab, sort }: { tab: string; sort: LibrarySort }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-400" aria-busy={pending}>
      Sort by
      <select
        value={sort}
        onChange={(e) =>
          startTransition(() =>
            router.replace(`/library?tab=${tab}&sort=${e.target.value}`, { scroll: false }),
          )
        }
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 focus:border-amber-300 focus:outline-none"
      >
        {Object.entries(LIBRARY_SORTS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
