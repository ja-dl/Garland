import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthFormSkeleton } from "@/components/AuthShell";
import { PreferencesWizard } from "@/components/PreferencesWizard";
import { EMPTY_PREFERENCES } from "@/lib/preferences";
import { requireUser, safeNext } from "@/lib/server/auth";
import { getPreferences } from "@/lib/server/preferences";
import { getGenres, type Genre } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Your preferences" };

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Suspense fallback={<AuthFormSkeleton />}>
        <Welcome searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Welcome({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const params = await searchParams;
  const editing = one(params.edit) === "1";
  const next = safeNext(one(params.next) ?? (editing ? "/account" : "/"));
  const user = await requireUser(`/welcome${editing ? "?edit=1" : ""}`);
  const stored = getPreferences(user.id);

  let genres: Genre[] = [];
  try {
    genres = await getGenres();
  } catch {
    // Still let them pick eras and languages, or skip.
  }

  return (
    <>
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          {editing ? "Your preferences" : `Welcome to Garland, ${user.username}!`}
        </h1>
        <p className="mt-2 text-zinc-400">
          {editing
            ? "Change what Garland recommends on your home page."
            : "Tell us what you like and your home page will lead with films picked for you. It takes a few seconds, and you can skip it or change it later in Account settings."}
        </p>
        {one(params.new) === "1" && (
          <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
            We picked the username <strong>{user.username}</strong> for you.{" "}
            <Link href="/account" className="font-semibold underline">
              Change it in Account settings
            </Link>{" "}
            any time.
          </p>
        )}
      </header>
      <PreferencesWizard
        genres={genres}
        initial={stored?.preferences ?? EMPTY_PREFERENCES}
        next={next}
        editing={editing}
      />
    </>
  );
}
