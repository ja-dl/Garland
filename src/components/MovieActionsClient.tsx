"use client";

import {
  useActionState,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import type { FormState } from "@/app/actions/auth";
import { createList, setListItem, setRating, setReview, setShelf } from "@/app/actions/library";
import {
  LIST_NAME_MAX,
  REVIEW_MAX,
  type ActionResult,
  type MovieState,
  type Shelf,
} from "@/lib/library-types";
import { BookmarkIcon, CheckIcon, EyeIcon, HeartIcon, ListIcon, StarIcon } from "./icons";
import { FormMessage, inputClass } from "./ui";

type Props = { movieId: number; initial: MovieState };

export function MovieActionsClient({ movieId, initial }: Props) {
  // Optimistic copy of the server state; reverts to `initial` (refreshed by the
  // server action) when each transition settles.
  const [state, patch] = useOptimistic(initial, (s, p: Partial<MovieState>) => ({ ...s, ...p }));
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(optimistic: Partial<MovieState>, action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      patch(optimistic);
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }

  const has = (shelf: Shelf) => state.shelves.includes(shelf);

  function toggleShelf(shelf: Shelf) {
    const on = !has(shelf);
    let shelves = on ? [...state.shelves, shelf] : state.shelves.filter((s) => s !== shelf);
    if (on && shelf === "watched") shelves = shelves.filter((s) => s !== "watchlist");
    run({ shelves }, () => setShelf(movieId, shelf, on));
  }

  function rate(value: number | null) {
    if (value === null && state.review && !window.confirm("Clearing your rating also deletes your review. Continue?")) {
      return;
    }
    const shelves =
      value === null
        ? state.shelves
        : [...new Set<Shelf>([...state.shelves, "watched"])].filter((s) => s !== "watchlist");
    run({ rating: value, shelves, ...(value === null ? { review: "" } : {}) }, () => setRating(movieId, value));
  }

  function saveReview(text: string) {
    run({ review: text.trim() }, () => setReview(movieId, text));
  }

  function toggleList(listId: number, on: boolean) {
    const lists = state.lists.map((l) => (l.id === listId ? { ...l, hasMovie: on } : l));
    run({ lists }, () => setListItem(listId, movieId, on));
  }

  return (
    <div className="max-w-xl space-y-4 rounded-xl border border-white/10 bg-zinc-900/60 p-4">
      <div className="flex flex-wrap gap-2">
        <ToggleButton
          active={has("watchlist")}
          onClick={() => toggleShelf("watchlist")}
          icon={<BookmarkIcon filled={has("watchlist")} className="size-4" />}
          label={has("watchlist") ? "On watchlist" : "Watchlist"}
          title={has("watchlist") ? "Remove from watchlist" : "Add to watchlist"}
        />
        <ToggleButton
          active={has("favorites")}
          onClick={() => toggleShelf("favorites")}
          icon={<HeartIcon filled={has("favorites")} className="size-4" />}
          label="Favorite"
          title={has("favorites") ? "Remove from favorites" : "Add to favorites"}
        />
        <ToggleButton
          active={has("watched")}
          onClick={() => toggleShelf("watched")}
          icon={<EyeIcon filled={has("watched")} className="size-4" />}
          label={has("watched") ? "Watched" : "Mark watched"}
          title={has("watched") ? "Remove from watched" : "Mark as watched"}
        />
        <ListPicker movieId={movieId} lists={state.lists} onToggle={toggleList} />
      </div>

      <StarRating value={state.rating} onChange={rate} />
      {state.rating !== null ? (
        <ReviewEditor review={state.review} onSave={saveReview} />
      ) : (
        <p className="text-xs text-zinc-500">Rate it to add a review or notes.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  icon,
  label,
  title,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-amber-300 bg-amber-300 font-semibold text-zinc-950"
          : "border-zinc-700 text-zinc-200 hover:border-amber-300 hover:text-amber-300"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function StarRating({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-sm text-zinc-400">Your rating</span>
      <div className="flex" role="radiogroup" aria-label="Your rating out of 10" onMouseLeave={() => setHover(null)}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} out of 10`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(null)}
            onClick={() => onChange(n === value ? null : n)}
            className="p-0.5 text-zinc-600 transition hover:scale-110 focus-visible:outline-none"
          >
            <StarIcon filled={n <= shown} className={`size-5 ${n <= shown ? "text-amber-300" : ""}`} />
          </button>
        ))}
      </div>
      <span className="min-w-16 text-sm font-semibold text-amber-300">
        {hover ? `${hover}/10` : value ? `${value}/10` : ""}
      </span>
      {value !== null && !hover && (
        <button type="button" onClick={() => onChange(null)} className="text-xs text-zinc-500 hover:text-zinc-300">
          Clear
        </button>
      )}
    </div>
  );
}

function ReviewEditor({ review, onSave }: { review: string; onSave: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(review);

  if (!editing) {
    return review ? (
      <div className="space-y-1.5 rounded-lg border border-white/5 bg-zinc-950/50 p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Your review · private
          </span>
          <button
            type="button"
            onClick={() => {
              setDraft(review);
              setEditing(true);
            }}
            className="text-xs text-zinc-400 hover:text-amber-300"
          >
            Edit
          </button>
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-200">{review}</p>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => {
          setDraft("");
          setEditing(true);
        }}
        className="text-sm text-amber-300 hover:underline"
      >
        + Add a review or notes
      </button>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
        setEditing(false);
      }}
    >
      <label htmlFor="review" className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        Your review or notes (only you can see this)
      </label>
      <textarea
        id="review"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={4}
        maxLength={REVIEW_MAX}
        autoFocus
        placeholder="What did you think? Favorite scenes, who you watched it with, whether to rewatch…"
        className={inputClass}
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="rounded-full bg-amber-300 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-amber-200"
        >
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)} className="text-sm text-zinc-400 hover:text-zinc-200">
          Cancel
        </button>
        {review && (
          <button
            type="button"
            onClick={() => {
              onSave("");
              setEditing(false);
            }}
            className="ml-auto text-sm text-red-300 hover:text-red-200"
          >
            Delete review
          </button>
        )}
        <span className={`text-xs text-zinc-500 ${review ? "" : "ml-auto"}`}>
          {draft.length.toLocaleString("en-US")}/{REVIEW_MAX.toLocaleString("en-US")}
        </span>
      </div>
    </form>
  );
}

function ListPicker({
  movieId,
  lists,
  onToggle,
}: {
  movieId: number;
  lists: MovieState["lists"];
  onToggle: (listId: number, on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [createState, createAction, creating] = useActionState<FormState, FormData>(createList, {});
  const inCount = lists.filter((l) => l.hasMovie).length;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
          inCount
            ? "border-amber-300/70 text-amber-300"
            : "border-zinc-700 text-zinc-200 hover:border-amber-300 hover:text-amber-300"
        }`}
      >
        <ListIcon className="size-4" />
        {inCount ? `In ${inCount} ${inCount === 1 ? "list" : "lists"}` : "Add to list"}
      </button>

      {open && (
        <div className="absolute left-0 top-11 z-10 w-72 space-y-3 rounded-xl border border-white/10 bg-zinc-900 p-3 shadow-2xl">
          {lists.length > 0 ? (
            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {lists.map((list) => (
                <li key={list.id}>
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={list.hasMovie}
                    onClick={() => onToggle(list.id, !list.hasMovie)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5"
                  >
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                        list.hasMovie ? "border-amber-300 bg-amber-300 text-zinc-950" : "border-zinc-600"
                      }`}
                    >
                      {list.hasMovie && <CheckIcon className="size-3" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{list.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-sm text-zinc-400">You don’t have any lists yet.</p>
          )}

          <form action={createAction} className="space-y-2 border-t border-white/10 pt-3" key={createState.success}>
            <input type="hidden" name="movieId" value={movieId} />
            <label htmlFor="new-list-name" className="block text-xs font-medium uppercase tracking-wide text-zinc-500">
              New list
            </label>
            <div className="flex gap-2">
              <input
                id="new-list-name"
                name="name"
                required
                maxLength={LIST_NAME_MAX}
                placeholder="e.g. Best of the 90s"
                className={inputClass}
              />
              <button
                type="submit"
                disabled={creating}
                className="shrink-0 rounded-lg bg-amber-300 px-3 text-sm font-semibold text-zinc-950 hover:bg-amber-200 disabled:opacity-60"
              >
                Add
              </button>
            </div>
            <FormMessage error={createState.error} success={createState.success} />
          </form>
        </div>
      )}
    </div>
  );
}
