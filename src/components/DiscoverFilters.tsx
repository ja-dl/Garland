"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { SORT_OPTIONS, type DiscoverFilters as Filters, type Genre } from "@/lib/movie-types";

const selectClass =
  "rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-300 focus:outline-none";

export function DiscoverFilters({ genres, filters }: { genres: Genre[]; filters: Filters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 1919 }, (_, i) => thisYear + 1 - i);

  function update(key: "genre" | "year" | "sort", value: string) {
    const next = new URLSearchParams();
    const merged = { genre: filters.genre, year: filters.year, sort: filters.sort, [key]: value };
    if (merged.genre) next.set("genre", String(merged.genre));
    if (merged.year) next.set("year", String(merged.year));
    if (merged.sort && merged.sort !== "popularity.desc") next.set("sort", String(merged.sort));
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `/discover?${qs}` : "/discover", { scroll: false }));
  }

  return (
    <div className="flex flex-wrap items-end gap-3" aria-busy={pending}>
      <Field label="Genre">
        <select
          className={selectClass}
          value={filters.genre ?? ""}
          onChange={(e) => update("genre", e.target.value)}
        >
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Year">
        <select
          className={selectClass}
          value={filters.year ?? ""}
          onChange={(e) => update("year", e.target.value)}
        >
          <option value="">Any year</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Sort by">
        <select
          className={selectClass}
          value={filters.sort}
          onChange={(e) => update("sort", e.target.value)}
        >
          {Object.entries(SORT_OPTIONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {pending && <span className="pb-2 text-sm text-zinc-500">Updating…</span>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium uppercase tracking-wide text-zinc-400">
      {label}
      {children}
    </label>
  );
}
