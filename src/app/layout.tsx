import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { RefreshOnReturn } from "@/components/RefreshOnReturn";
import { SearchBox, SearchBoxFallback } from "@/components/SearchBox";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { UserNav, UserNavFallback } from "@/components/UserNav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Garland", template: "%s · Garland" },
  description: "Browse and search movies, powered by TMDB.",
};

// Tints the mobile browser bar to match the page in either theme.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

// Applies the saved theme (see ThemeSwitcher) before first paint, so there's
// no flash of the wrong theme. "System" leaves data-theme unset.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script changes data-theme on <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
        <RefreshOnReturn />
      </body>
    </html>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-zinc-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6 sm:px-6">
        <Link href="/" className="shrink-0 text-lg font-bold tracking-tight">
          Garland<span className="text-amber-300">.</span>
        </Link>
        <nav className="flex shrink-0 gap-4 text-sm text-zinc-400">
          {/* On phones the logo is the way home, to leave room for search. */}
          <Link href="/" className="hidden hover:text-zinc-100 sm:inline">
            Home
          </Link>
          <Link href="/discover" className="hover:text-zinc-100">
            Discover
          </Link>
        </nav>
        <div className="ml-auto flex w-full max-w-md justify-end">
          <Suspense fallback={<SearchBoxFallback />}>
            <SearchBox />
          </Suspense>
        </div>
        <ThemeSwitcher />
        <Suspense fallback={<UserNavFallback />}>
          <UserNav />
        </Suspense>
      </div>
    </header>
  );
}

// TMDB's API terms require this attribution and notice.
function Footer() {
  return (
    <footer className="mt-16 border-t border-white/5">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-zinc-500 sm:px-6">
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noreferrer"
          className="mb-2 w-fit opacity-90 transition hover:opacity-100"
        >
          {/* Official logo from themoviedb.org/about/logos-attribution */}
          <Image
            src="/tmdb-logo.svg"
            alt="The Movie Database (TMDB)"
            width={489}
            height={35}
            unoptimized
            className="h-3.5 w-auto"
          />
        </a>
        <p>
          Movie data and images from{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-zinc-300 hover:text-amber-300"
          >
            The Movie Database (TMDB)
          </a>
          .
        </p>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </div>
    </footer>
  );
}
