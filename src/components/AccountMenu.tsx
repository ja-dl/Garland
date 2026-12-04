"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logOut } from "@/app/actions/auth";
import { Avatar } from "./Avatar";

/** Header links for signed-out visitors; login returns them to this page. */
export function SignInLinks() {
  const pathname = usePathname();
  const skip = pathname === "/login" || pathname === "/signup";
  const next = skip || pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return (
    <div className="flex shrink-0 items-center gap-3 text-sm">
      <Link href={`/login${next}`} className="text-zinc-300 hover:text-zinc-100">
        Log in
      </Link>
      <Link
        href={`/signup${next}`}
        className="hidden rounded-full bg-amber-300 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-amber-200 sm:inline-block"
      >
        Sign up
      </Link>
    </div>
  );
}

export function AccountMenu({ username, avatarUrl }: { username: string; avatarUrl: string | null }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close after navigating.
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(false);
  }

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

  const item = "block w-full rounded-md px-3 py-2 text-left text-sm text-zinc-200 hover:bg-white/5";

  return (
    <div ref={root} className="relative flex shrink-0 items-center gap-3">
      <Link href="/library" className="hidden text-sm text-zinc-300 hover:text-zinc-100 sm:inline">
        Library
      </Link>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-full ring-offset-2 ring-offset-zinc-950 hover:ring-2 hover:ring-amber-300/60"
      >
        <span className="sr-only">Account menu for {username}</span>
        <Avatar username={username} url={avatarUrl} size={32} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 w-52 rounded-xl border border-white/10 bg-zinc-900 p-1.5 shadow-2xl"
        >
          <p className="truncate px-3 py-2 text-xs text-zinc-500">
            Signed in as <span className="font-medium text-zinc-300">{username}</span>
          </p>
          <Link role="menuitem" href="/library" className={item}>
            Your library
          </Link>
          <Link role="menuitem" href="/library?tab=lists" className={item}>
            Your lists
          </Link>
          <Link role="menuitem" href="/account" className={item}>
            Account settings
          </Link>
          <form action={logOut}>
            <button role="menuitem" type="submit" className={`${item} text-zinc-400`}>
              Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
