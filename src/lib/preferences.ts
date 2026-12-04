// Taste preferences picked during onboarding (or later from Account settings).
// Client-safe: options and validation only.

export type Preferences = {
  /** TMDB genre ids. */
  genres: number[];
  /** Keys from DECADES. */
  decades: string[];
  /** ISO 639-1 codes from LANGUAGES (TMDB's original_language). */
  languages: string[];
};

export const EMPTY_PREFERENCES: Preferences = { genres: [], decades: [], languages: [] };

export const DECADES = [
  { key: "classic", label: "Classics", note: "Before 1970", from: 1900, to: 1969 },
  { key: "1970s", label: "1970s", note: "New Hollywood", from: 1970, to: 1979 },
  { key: "1980s", label: "1980s", note: "Blockbusters", from: 1980, to: 1989 },
  { key: "1990s", label: "1990s", note: "Indie boom", from: 1990, to: 1999 },
  { key: "2000s", label: "2000s", note: "", from: 2000, to: 2009 },
  { key: "2010s", label: "2010s", note: "", from: 2010, to: 2019 },
  { key: "2020s", label: "2020s", note: "Latest releases", from: 2020, to: 2029 },
] as const;

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "hi", label: "Hindi" },
  { code: "it", label: "Italian" },
  { code: "de", label: "German" },
  { code: "zh", label: "Chinese" },
  { code: "cn", label: "Cantonese" },
  { code: "pt", label: "Portuguese" },
  { code: "tl", label: "Filipino" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "th", label: "Thai" },
  { code: "tr", label: "Turkish" },
  { code: "sv", label: "Swedish" },
  { code: "da", label: "Danish" },
  { code: "ru", label: "Russian" },
] as const;

const DECADE_KEYS = new Set<string>(DECADES.map((d) => d.key));
const LANGUAGE_CODES = new Set<string>(LANGUAGES.map((l) => l.code));

export function languageLabel(code: string) {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

/** Keeps only known options, de-duplicated, in a stable order. */
export function sanitizePreferences(input: { genres: unknown[]; decades: unknown[]; languages: unknown[] }, validGenreIds: Set<number>): Preferences {
  const genres = [...new Set(input.genres.map(Number))].filter((id) => validGenreIds.has(id));
  const decades = DECADES.map((d) => d.key).filter((k) => input.decades.includes(k));
  const languages = LANGUAGES.map((l) => l.code).filter((c) => input.languages.includes(c));
  return { genres, decades, languages };
}

/** Parses the JSON columns stored in the preferences table, dropping anything unknown. */
export function parseStoredPreferences(row: { genres: string; decades: string; languages: string }): Preferences {
  const list = (json: string): unknown[] => {
    try {
      const value: unknown = JSON.parse(json);
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };
  return {
    genres: list(row.genres).filter((g): g is number => Number.isInteger(g)),
    decades: list(row.decades).filter((d): d is string => typeof d === "string" && DECADE_KEYS.has(d)),
    languages: list(row.languages).filter((l): l is string => typeof l === "string" && LANGUAGE_CODES.has(l)),
  };
}

/** Release-date bounds covering every chosen era, or none when no era was picked. */
export function decadeSpan(decades: string[]) {
  const chosen = DECADES.filter((d) => decades.includes(d.key));
  if (chosen.length === 0) return null;
  return {
    from: `${Math.min(...chosen.map((d) => d.from))}-01-01`,
    to: `${Math.max(...chosen.map((d) => d.to))}-12-31`,
  };
}

export function hasPreferences(p: Preferences) {
  return p.genres.length + p.decades.length + p.languages.length > 0;
}
