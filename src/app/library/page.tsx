import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { LibraryGrid, LibrarySortSelect } from "@/components/LibraryGrid";
import { NewListForm } from "@/components/ListForms";
import { GridSkeleton } from "@/components/Skeletons";
import { TmdbImage } from "@/components/TmdbImage";
import { SHELVES, isLibrarySort, type ListSummary } from "@/lib/library-types";
import { requireUser } from "@/lib/server/auth";
import { getLists, getRated, getShelf, getStats, refreshStaleMovies, type LibraryStats } from "@/lib/server/library";

export const metadata: Metadata = { title: "Your library" };

const TABS = ["watchlist", "favorites", "watched", "ratings", "lists"] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = {
  watchlist: "Watchlist",
  favorites: "Favorites",
  watched: "Watched",
  ratings: "Ratings",
  lists: "Lists",
};

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <>
            <h1 className="text-2xl font-bold tracking-tight">Your library</h1>
            <GridSkeleton count={6} />
          </>
        }
      >
        <Library searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Library({ searchParams }: Pick<PageProps<"/library">, "searchParams">) {
  const params = await searchParams;
  const rawTab = first(params.tab);
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "watchlist";
  const rawSort = first(params.sort);
  const sort = isLibrarySort(rawSort) ? rawSort : tab === "ratings" ? "rating" : "added";

  const user = await requireUser(`/library?tab=${tab}`);
  // After the page is sent, refresh a batch of out-of-date movie info from TMDB
  // so the next visit shows current ratings and posters.
  after(() => refreshStaleMovies({ userId: user.id, limit: 12 }));
  const stats = getStats(user.id);

  return (
    <>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">{user.username}’s library</h1>
        <Stats stats={stats} />
      </div>

      <nav
        className="flex gap-1 overflow-x-auto border-b border-white/10 [scrollbar-width:none]"
        aria-label="Library sections"
      >
        {TABS.map((t) => {
          const count =
            t === "ratings" ? stats.rated : t === "lists" ? stats.lists : stats[t];
          const active = t === tab;
          return (
            <Link
              key={t}
              href={`/library?tab=${t}`}
              aria-current={active ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm transition ${
                active
                  ? "border-amber-300 font-semibold text-zinc-100"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {TAB_LABELS[t]} <span className="text-zinc-500">{count}</span>
            </Link>
          );
        })}
      </nav>

      {tab === "lists" ? (
        <ListsTab lists={getLists(user.id)} />
      ) : (
        <MoviesTab
          tab={tab}
          sort={sort}
          movies={tab === "ratings" ? getRated(user.id, sort) : getShelf(user.id, tab, sort)}
        />
      )}
    </>
  );
}

function Stats({ stats }: { stats: LibraryStats }) {
  const hours = Math.round(stats.minutesWatched / 60);
  const items = [
    { label: "watched", value: stats.watched },
    { label: "hours of film", value: hours },
    { label: "rated", value: stats.rated },
    {
      label: "average rating",
      value: stats.averageRating === null ? "–" : stats.averageRating.toFixed(1),
    },
  ];
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline gap-1.5">
          <dt className="order-2 text-sm text-zinc-500">{item.label}</dt>
          <dd className="text-xl font-semibold text-amber-300">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MoviesTab({
  tab,
  sort,
  movies,
}: {
  tab: Exclude<Tab, "lists">;
  sort: Parameters<typeof LibrarySortSelect>[0]["sort"];
  movies: Parameters<typeof LibraryGrid>[0]["movies"];
}) {
  if (movies.length === 0) {
    return (
      <EmptyState
        message={
          tab === "ratings"
            ? "Movies you rate show up here. Rate one from its movie page."
            : SHELVES[tab].empty
        }
      />
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-zinc-500">
          {movies.length} {movies.length === 1 ? "movie" : "movies"}
        </p>
        <LibrarySortSelect tab={tab} sort={sort} />
      </div>
      <LibraryGrid
        movies={movies}
        removeFrom={
          tab === "ratings" ? { kind: "rating" } : { kind: "shelf", shelf: tab, label: SHELVES[tab].label }
        }
      />
    </div>
  );
}

function ListsTab({ lists }: { lists: ListSummary[] }) {
  return (
    <div className="space-y-6">
      <NewListForm />
      {lists.length === 0 ? (
        <EmptyState message="Group movies however you like: a marathon plan, recommendations for a friend, the best of a decade." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <li key={list.id}>
              <Link
                href={`/lists/${list.id}`}
                className="group flex gap-4 rounded-xl border border-white/5 bg-zinc-900/50 p-3 transition hover:border-amber-300/50"
              >
                <PosterStack posters={list.posters} />
                <div className="min-w-0 py-1">
                  <p className="truncate font-semibold group-hover:text-amber-300">{list.name}</p>
                  <p className="text-sm text-zinc-500">
                    {list.count} {list.count === 1 ? "movie" : "movies"}
                  </p>
                  {list.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{list.description}</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PosterStack({ posters }: { posters: string[] }) {
  return (
    <div className="relative h-24 w-24 shrink-0">
      {posters.length === 0 && <div className="h-24 w-16 rounded bg-zinc-800" />}
      {posters
        .slice(0, 3)
        .reverse()
        .map((path, i, arr) => (
          <div
            key={path}
            className="absolute top-0 h-24 w-16 overflow-hidden rounded shadow-lg ring-1 ring-black/50"
            style={{ left: (arr.length - 1 - i) * 12 }}
          >
            <TmdbImage kind="poster" path={path} alt="" fill sizes="64px" className="object-cover" />
          </div>
        ))}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-6 py-12 text-center">
      <p className="text-zinc-400">{message}</p>
      <Link href="/discover" className="mt-3 inline-block text-sm font-medium text-amber-300 hover:underline">
        Find something to watch →
      </Link>
    </div>
  );
}
