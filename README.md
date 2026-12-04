# Garland

Browse and search movies from [The Movie Database (TMDB)](https://www.themoviedb.org/).
Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript and Tailwind CSS 4.

## Requirements

- **Node.js 22.13 or newer** (the database uses Node's built-in `node:sqlite`).
- A free **TMDB account and API Read Access Token**. Each person who runs their own copy of
  Garland needs their own token; it is never committed to the repository.

## Setup

1. Get a TMDB **API Read Access Token** from <https://www.themoviedb.org/settings/api>
   (TMDB asks for an application URL; `http://localhost:3000` is fine for a personal copy).
2. Copy `.env.example` to `.env.local` and paste the token:

   ```
   TMDB_ACCESS_TOKEN=eyJ...
   ```

3. Install and run:

   ```
   npm install
   npm run dev
   ```

   Open <http://localhost:3000>. The database (`data/garland.db`) is created on first use.

`npm run build` also needs the token, because the home page is prerendered from TMDB data.
To run the production build: `npm run build`, then `npm start`.

When the server starts it checks its settings and prints a `[garland]` line in the terminal (or the
host's logs) if something is wrong: a missing or rejected token, TMDB's short API Key pasted instead
of the Read Access Token, Node.js too old, or `APP_URL` missing in production.

## Environment variables

| Variable            | Needed?                    | What it does                                                |
| ------------------- | -------------------------- | ----------------------------------------------------------- |
| `TMDB_ACCESS_TOKEN` | **Always**                 | Loads all movie data and powers "Continue with TMDB"         |
| `APP_URL`           | When the site is online    | Public address (e.g. `https://garland.example.com`) used for the TMDB sign-in redirect |
| `DATABASE_PATH`     | Optional                   | Where the SQLite file lives (default `data/garland.db`)     |

Only whoever runs the server sets these. People using the site just sign up.

## Keeping data current

- **Movie data from TMDB** is reused for up to 10 minutes, then refreshed in the background while
  visitors still get an instant page, so changes on TMDB show up within about 10 minutes. Genres are
  refreshed daily. (The `tmdb` profile in `next.config.ts` sets these times.)
- **Saved movie info in libraries** (title, poster, rating, runtime) is re-read from TMDB when it's
  more than 6 hours old: when someone opens that movie's page, and in batches when they open their
  library.
- **Your own data** (shelves, ratings, reviews, lists, profile) updates on screen as soon as you change
  it. If you change something in another tab or on another device, a Garland tab refreshes itself
  when you come back to it.

## Hosting it for other people

One running copy can serve many users: each signs up for their own Garland account, and
everyone's library, ratings, lists, preferences and profile picture are kept apart in the database.
To put it online:

- Use a host with a **persistent disk** (a VPS, or Fly.io / Railway / Render with a volume). Serverless
  hosts such as Vercel don't keep the SQLite file. Point `DATABASE_PATH` at the volume.
- Serve it over **HTTPS**: in production the session cookie is marked Secure, so logins only work on
  `https://` (or `http://localhost`).
- Set `TMDB_ACCESS_TOKEN` and `APP_URL` (your public address, used for the TMDB sign-in redirect) in
  the host's environment settings instead of `.env.local`.
- Back up the database file. Login throttling is kept in memory, so run a single server instance.

## Pages

| Route          | What it shows                                                    |
| -------------- | ---------------------------------------------------------------- |
| `/`            | Trending hero, then rows: trending, popular, now playing, top rated, coming soon |
| `/search?q=`   | Title search with infinite scroll; the header box searches as you type |
| `/discover`    | Filter by genre, year and sort order, with infinite scroll       |
| `/movie/[id]`  | Details, cast, trailer, similar movies, and your library controls |
| `/login`, `/signup` | Accounts                                                    |
| `/welcome`     | Pick favorite genres, eras and languages (after signup; skippable) |
| `/library`     | Your watchlist, favorites, watched, ratings and lists            |
| `/lists/[id]`  | One of your custom lists                                         |
| `/account`     | Profile picture, username, location, preferences, sign-in methods, password, sessions, delete account |

## Accounts and library

Users sign up with a username, email and password, or with **Continue with TMDB**. While signing
up, the username field checks availability as they type (`/api/username-available`), and the
password field shows the rules and a strength meter. Passwords need at least 8 characters, letters
and numbers, must not be a common or predictable password, and must not contain the username or
email; mixed case, a symbol and 12+ characters make them stronger. The server enforces the same
rules (`src/lib/password.ts`).

Then on any movie page they can:

- add it to their **Watchlist**, **Favorites** or **Watched** (marking watched takes it off the watchlist)
- **rate** it 1–10 (rating also marks it watched) and attach a private **review or notes**
- add it to their own **custom lists**

### Personalization

After signing up, `/welcome` asks for favorite genres, eras and original languages (each step can
be skipped). The home page then leads with rows built from those choices ("Top picks for you",
highly rated films in their genres, a language row, an era row), leaving out films they've already
watched or rated. With a location set in Account settings it adds "In theaters in {country}".
Discover shows their genres as shortcuts. Preferences can be changed any time from Account settings.

### Profile

In Account settings users can upload a profile picture, then drag, zoom and rotate it in a round
crop. The browser exports a 256×256 WebP/JPEG and only that is uploaded (the original photo and its
metadata stay on the device). It's stored in SQLite and served only to its owner from
`/api/avatar/[userId]`. They can also choose their country from a dropdown.

### Theme

The sun/moon button in the header switches between **Light**, **Dark** and **System** (follows the
OS). The choice is saved per browser in `localStorage`; a small script in `<head>` applies it before
the page paints. Components use one palette, and `globals.css` swaps the color variables for light.

### Signing in with TMDB

**Continue with TMDB** works out of the box: it uses `TMDB_ACCESS_TOKEN` and TMDB's own approval
page. TMDB doesn't share email addresses, so these accounts start without one, and with a generated
username that can be changed in Account settings. Users can connect and disconnect TMDB there and
set a password; Garland won't let them disconnect their only way to log in.

`/library` shows each shelf, ratings and lists with sorting and stats (films watched, hours, average
rating). `/lists/[id]` shows one list; lists are private to their owner. `/account` has change
password, sign out other devices, and delete account.

Data lives in SQLite (`node:sqlite`, built into Node 22.5+) at `data/garland.db`, created on first
use. Set `DATABASE_PATH` to put it elsewhere. Passwords are hashed with scrypt; sessions are random
tokens in an httpOnly cookie, stored hashed, valid 30 days. Failed logins are throttled per account
(in memory, so per server process).

SQLite needs a server with a persistent disk (a VPS, Fly.io or Railway with a volume, etc.). On
serverless hosts such as Vercel the file is not kept between requests; you'd swap `src/lib/server/db.ts`
for a hosted database.

## How it fits together

- `src/lib/tmdb.ts`: the only code that calls TMDB. It runs on the server, adds the
  token, and caches each request with `"use cache"` (lists, search and details for about
  10 minutes, genres for a day).
- `src/lib/movie-types.ts`: types and constants that client components may import.
- `src/app/api/movies/route.ts`: a proxy the browser calls for later pages of search and
  discover results, so the token never reaches the browser.
- `src/components/TmdbImage.tsx`: `next/image` with a loader that picks the matching
  TMDB CDN size, so images aren't re-processed by Next.js.

## TMDB terms

The footer carries TMDB's required attribution: their official logo
(`public/tmdb-logo.svg`, from <https://www.themoviedb.org/about/logos-attribution>)
and the "not endorsed or certified by TMDB" notice.
