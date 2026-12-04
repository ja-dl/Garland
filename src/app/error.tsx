"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // In development the real message helps (e.g. a missing TMDB token).
  // Production builds replace server error messages, so keep it generic there.
  const detail =
    process.env.NODE_ENV === "development" && error instanceof Error ? error.message : null;

  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-zinc-400">
        This page couldn’t load, usually because TMDB didn’t respond. Try again in a moment.
      </p>
      {detail && (
        <p className="mt-4 rounded-lg bg-zinc-900 p-3 text-left font-mono text-xs text-amber-200">
          {detail}
        </p>
      )}
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-200"
      >
        Try again
      </button>
    </main>
  );
}
