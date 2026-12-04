// Personalized home rows built from the user's preferences and location.
// Reads the session: render inside <Suspense>.
import Link from "next/link";
import { Suspense } from "react";
import { countryName } from "@/lib/countries";
import { DECADES, decadeSpan, hasPreferences, languageLabel, type Preferences } from "@/lib/preferences";
import { getCurrentUser } from "@/lib/server/auth";
import { getPreferences, getSeenMovieIds } from "@/lib/server/preferences";
import { discoverRecommended, getGenres, getMovieList, type MovieSummary, type Recommendation } from "@/lib/tmdb";
import { MovieRow } from "./MovieRow";
import { RowSkeleton } from "./Skeletons";

type RowSpec = { key: string; title: string; href?: string; load: () => Promise<{ results: MovieSummary[] }> };

export async function ForYou() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Prompt
        title="Make Garland yours"
        body="Create a free account, tell us what you like, and your home page will lead with films picked for you."
        href="/signup"
        action="Sign up"
      />
    );
  }

  const stored = getPreferences(user.id);
  const prefs = stored?.preferences;
  const rows: RowSpec[] = [];

  if (prefs && hasPreferences(prefs)) rows.push(...(await preferenceRows(prefs)));
  if (user.country) {
    const region = user.country;
    rows.splice(Math.min(1, rows.length), 0, {
      key: "theaters",
      title: `In theaters in ${countryName(region)}`,
      load: () => getMovieList("now_playing", 1, region),
    });
  }

  if (rows.length === 0) {
    // They chose to skip; Account settings still offers it, so don't nag here.
    if (stored?.skippedAt) return null;
    return (
      <Prompt
        title="Get recommendations"
        body="Pick a few genres, eras and languages and we’ll fill this space with films for you. Add your country in Account settings to see what’s in theaters near you."
        href="/welcome?edit=1&next=%2F"
        action="Choose preferences"
      />
    );
  }

  const seen = getSeenMovieIds(user.id);
  return (
    <>
      {rows.map((row) => (
        <Suspense key={row.key} fallback={<RowSkeleton title={row.title} />}>
          <RecommendedRow row={row} seen={seen} />
        </Suspense>
      ))}
    </>
  );
}

async function preferenceRows(prefs: Preferences): Promise<RowSpec[]> {
  const span = decadeSpan(prefs.decades);
  const range = span ? { from: span.from, to: span.to } : {};
  const singleLanguage = prefs.languages.length === 1 ? prefs.languages[0] : undefined;
  const rec = (r: Recommendation) => () => discoverRecommended(r);

  let genreNames = new Map<number, string>();
  try {
    genreNames = new Map((await getGenres()).map((g) => [g.id, g.name]));
  } catch {}

  const rows: RowSpec[] = [
    {
      key: "picks",
      title: "Top picks for you",
      load: rec({ anyGenres: prefs.genres, ...range, language: singleLanguage, sort: "popularity.desc", minVotes: singleLanguage && singleLanguage !== "en" ? 50 : 200 }),
    },
  ];

  for (const id of prefs.genres.slice(0, 2)) {
    const name = genreNames.get(id);
    if (!name) continue;
    rows.push({
      key: `genre-${id}`,
      title: `Highly rated ${name.toLowerCase()}`,
      href: `/discover?genre=${id}&sort=vote_average.desc`,
      load: rec({ anyGenres: [id], ...range, language: singleLanguage, sort: "vote_average.desc", minVotes: 300 }),
    });
  }

  const foreign = prefs.languages.find((l) => l !== "en");
  if (foreign && prefs.languages.length > 1) {
    rows.push({
      key: `lang-${foreign}`,
      title: `Popular ${languageLabel(foreign)}-language films`,
      load: rec({ anyGenres: prefs.genres, language: foreign, sort: "popularity.desc", minVotes: 50 }),
    });
  }

  const decade = DECADES.find((d) => prefs.decades.includes(d.key));
  if (decade && prefs.decades.length > 1) {
    rows.push({
      key: `decade-${decade.key}`,
      title: decade.key === "classic" ? "Celebrated classics" : `Best of the ${decade.label}`,
      load: rec({
        anyGenres: prefs.genres,
        from: `${decade.from}-01-01`,
        to: `${decade.to}-12-31`,
        language: singleLanguage,
        sort: "vote_average.desc",
        minVotes: 500,
      }),
    });
  }
  return rows;
}

async function RecommendedRow({ row, seen }: { row: RowSpec; seen: Set<number> }) {
  let results: MovieSummary[];
  try {
    ({ results } = await row.load());
  } catch {
    return null; // a personalized row failing shouldn't break the home page
  }
  // Leave out what they've already watched or rated.
  const fresh = results.filter((m) => !seen.has(m.id));
  return <MovieRow title={row.title} href={row.href} movies={fresh} />;
}

function Prompt({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <section className="flex flex-col items-start gap-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-5 sm:flex-row sm:items-center">
      <div className="flex-1">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-zinc-400">{body}</p>
      </div>
      <Link
        href={href}
        className="shrink-0 rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-200"
      >
        {action}
      </Link>
    </section>
  );
}
