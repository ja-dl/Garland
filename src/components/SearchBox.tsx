"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const DEBOUNCE_MS = 300;

/** Header search: typing navigates to /search?q=… after a short pause. */
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onSearchPage = pathname === "/search";

  const [value, setValue] = useState(() => (onSearchPage ? (searchParams.get("q") ?? "") : ""));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Clear the box when the user leaves the search page.
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    if (!onSearchPage) setValue("");
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function navigate(raw: string) {
    const q = raw.trim();
    if (!q) {
      if (onSearchPage) router.replace("/search");
      return;
    }
    const href = `/search?q=${encodeURIComponent(q)}`;
    // Replace while refining a search so Back leaves the search page.
    if (onSearchPage) router.replace(href, { scroll: false });
    else router.push(href);
  }

  return (
    <form
      role="search"
      className="relative w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        navigate(value);
      }}
    >
      <label htmlFor="site-search" className="sr-only">
        Search movies
      </label>
      <SearchIcon />
      <input
        id="site-search"
        type="search"
        autoComplete="off"
        placeholder="Search movies…"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => navigate(next), DEBOUNCE_MS);
        }}
        className="w-full rounded-full border border-zinc-700 bg-zinc-900 py-2 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-300 focus:outline-none"
      />
    </form>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="currentColor"
      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-500"
    >
      <path
        fillRule="evenodd"
        d="M9 3.5a5.5 5.5 0 1 0 3.36 9.86l3.64 3.64a.75.75 0 1 0 1.06-1.06l-3.64-3.64A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** Shown while the search params are not yet available. */
export function SearchBoxFallback() {
  return (
    <div className="relative w-full max-w-md">
      <SearchIcon />
      <div className="h-[38px] w-full rounded-full border border-zinc-700 bg-zinc-900" />
    </div>
  );
}
