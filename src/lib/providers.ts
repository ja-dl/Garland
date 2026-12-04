// Sign-in providers. Client-safe: labels and ids only.

export const PROVIDERS = {
  tmdb: { label: "TMDB" },
} as const;

export type Provider = keyof typeof PROVIDERS;

export const PROVIDER_IDS = Object.keys(PROVIDERS) as Provider[];

export function isProvider(value: unknown): value is Provider {
  return typeof value === "string" && Object.hasOwn(PROVIDERS, value);
}
