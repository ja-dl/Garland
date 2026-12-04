import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LibraryGrid } from "@/components/LibraryGrid";
import { EditListControls } from "@/components/ListForms";
import { GridSkeleton } from "@/components/Skeletons";
import { requireUser } from "@/lib/server/auth";
import { getList } from "@/lib/server/library";

// Lists are private, so the title stays generic rather than reading the list.
export const metadata: Metadata = { title: "List" };

export default function ListPage({ params }: PageProps<"/lists/[id]">) {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <Suspense fallback={<GridSkeleton count={6} />}>
        <ListContent params={params} />
      </Suspense>
    </main>
  );
}

async function ListContent({ params }: Pick<PageProps<"/lists/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/lists/${id}`);
  const listId = /^\d{1,10}$/.test(id) ? Number(id) : null;
  const list = listId ? getList(user.id, listId) : undefined;
  if (!list) notFound();

  return (
    <>
      <div className="space-y-3">
        <Link href="/library?tab=lists" className="text-sm text-zinc-400 hover:text-amber-300">
          ← Your lists
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{list.name}</h1>
        {list.description && <p className="max-w-2xl text-zinc-300">{list.description}</p>}
        <p className="text-sm text-zinc-500">
          {list.movies.length} {list.movies.length === 1 ? "movie" : "movies"} · only you can see
          this list
        </p>
        <EditListControls listId={list.id} name={list.name} description={list.description} />
      </div>

      {list.movies.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 px-6 py-12 text-center">
          <p className="text-zinc-400">
            This list is empty. Open any movie and use “Add to list” to add it here.
          </p>
          <Link href="/discover" className="mt-3 inline-block text-sm font-medium text-amber-300 hover:underline">
            Browse movies →
          </Link>
        </div>
      ) : (
        <LibraryGrid movies={list.movies} removeFrom={{ kind: "list", listId: list.id }} />
      )}
    </>
  );
}
