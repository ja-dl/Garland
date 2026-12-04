"use server";

// Every action re-checks the session and validates its arguments: server
// actions can be called with any payload, not just from Garland's UI.
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  LIST_DESCRIPTION_MAX,
  LIST_NAME_MAX,
  REVIEW_MAX,
  isShelf,
  type ActionResult,
  type Shelf,
} from "@/lib/library-types";
import { getCurrentUser } from "@/lib/server/auth";
import { run, transaction } from "@/lib/server/db";
import { ensureMovie, ownsList } from "@/lib/server/library";
import type { FormState } from "./auth";

const SIGNED_OUT: ActionResult = { ok: false, error: "Log in to save movies." };

function validId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Adds the movie to the watched shelf and takes it off the watchlist. */
function markWatched(userId: number, movieId: number, now: number) {
  run(
    "INSERT OR IGNORE INTO library (user_id, movie_id, shelf, added_at) VALUES (?, ?, 'watched', ?)",
    userId,
    movieId,
    now,
  );
  run("DELETE FROM library WHERE user_id = ? AND movie_id = ? AND shelf = 'watchlist'", userId, movieId);
}

export async function setShelf(movieId: number, shelf: Shelf, on: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  if (!validId(movieId) || !isShelf(shelf) || typeof on !== "boolean") {
    return { ok: false, error: "Invalid request." };
  }

  if (on) {
    if (!(await ensureMovie(movieId))) return { ok: false, error: "Movie not found." };
    const now = Date.now();
    transaction(() => {
      if (shelf === "watched") markWatched(user.id, movieId, now);
      else {
        run(
          "INSERT OR IGNORE INTO library (user_id, movie_id, shelf, added_at) VALUES (?, ?, ?, ?)",
          user.id,
          movieId,
          shelf,
          now,
        );
      }
    });
  } else {
    run("DELETE FROM library WHERE user_id = ? AND movie_id = ? AND shelf = ?", user.id, movieId, shelf);
  }
  refresh();
  return { ok: true };
}

/** Rates 1–10, or clears the rating with null. Rating a movie marks it watched. */
export async function setRating(movieId: number, rating: number | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const validRating = rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 10);
  if (!validId(movieId) || !validRating) return { ok: false, error: "Invalid request." };

  if (rating === null) {
    run("DELETE FROM ratings WHERE user_id = ? AND movie_id = ?", user.id, movieId);
  } else {
    if (!(await ensureMovie(movieId))) return { ok: false, error: "Movie not found." };
    const now = Date.now();
    transaction(() => {
      run(
        `INSERT INTO ratings (user_id, movie_id, rating, rated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (user_id, movie_id) DO UPDATE SET rating = excluded.rating, rated_at = excluded.rated_at`,
        user.id,
        movieId,
        rating,
        now,
      );
      markWatched(user.id, movieId, now);
    });
  }
  refresh();
  return { ok: true };
}

/** Saves the private review/notes on a rated movie ("" removes it). */
export async function setReview(movieId: number, review: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  if (!validId(movieId) || typeof review !== "string") return { ok: false, error: "Invalid request." };
  const text = review.trim();
  if (text.length > REVIEW_MAX) {
    return { ok: false, error: `Keep reviews under ${REVIEW_MAX.toLocaleString("en-US")} characters.` };
  }

  const result = run(
    "UPDATE ratings SET review = ?, review_updated_at = ? WHERE user_id = ? AND movie_id = ?",
    text,
    text ? Date.now() : null,
    user.id,
    movieId,
  );
  if (Number(result.changes) === 0) return { ok: false, error: "Rate the movie before writing a review." };
  refresh();
  return { ok: true };
}

export async function setListItem(listId: number, movieId: number, on: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  if (!validId(listId) || !validId(movieId) || typeof on !== "boolean") {
    return { ok: false, error: "Invalid request." };
  }
  if (!ownsList(user.id, listId)) return { ok: false, error: "List not found." };

  const now = Date.now();
  if (on) {
    if (!(await ensureMovie(movieId))) return { ok: false, error: "Movie not found." };
    run("INSERT OR IGNORE INTO list_items (list_id, movie_id, added_at) VALUES (?, ?, ?)", listId, movieId, now);
  } else {
    run("DELETE FROM list_items WHERE list_id = ? AND movie_id = ?", listId, movieId);
  }
  run("UPDATE lists SET updated_at = ? WHERE id = ?", now, listId);
  refresh();
  return { ok: true };
}

function readListFields(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!name) return { error: "Give the list a name." };
  if (name.length > LIST_NAME_MAX) return { error: `Keep the name under ${LIST_NAME_MAX} characters.` };
  if (description.length > LIST_DESCRIPTION_MAX) {
    return { error: `Keep the description under ${LIST_DESCRIPTION_MAX} characters.` };
  }
  return { name, description };
}

/**
 * Creates a list. If the form includes a movieId, the movie is added to it;
 * otherwise the user is taken to the new list.
 */
export async function createList(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Log in to create lists." };
  const fields = readListFields(formData);
  if ("error" in fields) return { error: fields.error, values: { name: String(formData.get("name") ?? "") } };

  const movieId = Number(formData.get("movieId"));
  const addMovie = validId(movieId) && (await ensureMovie(movieId));
  const now = Date.now();
  const listId = transaction(() => {
    const result = run(
      "INSERT INTO lists (user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      user.id,
      fields.name,
      fields.description,
      now,
      now,
    );
    const id = Number(result.lastInsertRowid);
    if (addMovie) run("INSERT INTO list_items (list_id, movie_id, added_at) VALUES (?, ?, ?)", id, movieId, now);
    return id;
  });

  if (!formData.has("movieId")) redirect(`/lists/${listId}`);
  refresh();
  return { success: `Added to “${fields.name}”.` };
}

export async function updateList(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Log in to edit lists." };
  const listId = Number(formData.get("listId"));
  if (!validId(listId) || !ownsList(user.id, listId)) return { error: "List not found." };
  const fields = readListFields(formData);
  if ("error" in fields) return { error: fields.error };

  run(
    "UPDATE lists SET name = ?, description = ?, updated_at = ? WHERE id = ?",
    fields.name,
    fields.description,
    Date.now(),
    listId,
  );
  refresh();
  return { success: "Saved." };
}

export async function deleteList(listId: number): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  if (!validId(listId) || !ownsList(user.id, listId)) return { ok: false, error: "List not found." };
  run("DELETE FROM lists WHERE id = ?", listId);
  redirect("/library?tab=lists");
}
