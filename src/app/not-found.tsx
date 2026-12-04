import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Not found</h1>
      <p className="mt-3 text-zinc-400">We couldn’t find that page or movie.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-200"
      >
        Back to home
      </Link>
    </main>
  );
}
