"use server";

import { redirect } from "next/navigation";
import { sanitizePreferences } from "@/lib/preferences";
import { getCurrentUser, safeNext } from "@/lib/server/auth";
import { markPreferencesSkipped, savePreferences } from "@/lib/server/preferences";
import { getGenres } from "@/lib/tmdb";

export async function savePreferencesAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fwelcome");

  let validGenres: Set<number>;
  try {
    validGenres = new Set((await getGenres()).map((g) => g.id));
  } catch {
    // TMDB unreachable: accept any positive id rather than lose the user's picks.
    validGenres = new Set(formData.getAll("genre").map(Number).filter((n) => Number.isInteger(n) && n > 0));
  }
  const prefs = sanitizePreferences(
    {
      genres: formData.getAll("genre"),
      decades: formData.getAll("decade"),
      languages: formData.getAll("language"),
    },
    validGenres,
  );
  savePreferences(user.id, prefs);
  redirect(safeNext(formData.get("next")));
}

export async function skipPreferencesAction(formData: FormData) {
  const user = await getCurrentUser();
  if (user) markPreferencesSkipped(user.id);
  redirect(safeNext(formData.get("next")));
}
