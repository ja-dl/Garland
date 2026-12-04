"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// When someone comes back to a Garland tab (after using another tab, another
// device, or another app), re-fetch the server-rendered parts of the page so
// it shows the database as it is now: shelves, ratings, lists, profile. Their
// own changes in this tab already update immediately; this covers the rest.

const MIN_AWAY_MS = 15_000;

export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt = document.visibilityState === "hidden" ? Date.now() : 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= MIN_AWAY_MS) {
        hiddenAt = 0;
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router]);

  return null;
}
