import { PROVIDERS, isProvider, type Provider } from "@/lib/providers";
import { enabledProviders } from "@/lib/server/oauth";

const buttonClass =
  "flex w-full items-center justify-center gap-3 rounded-full border px-4 py-2.5 text-sm font-semibold transition";

// TMDB's brand colors; fixed hex values so they look the same in light and dark themes.
const STYLES: Record<Provider, string> = {
  tmdb: "border-[#01b4e4]/60 bg-[#0d253f] text-[#fff] hover:bg-[#12304f]",
};

/**
 * "Continue with …" buttons for each configured provider. Plain <a> links:
 * they hit route handlers that redirect off-site, so they must not prefetch.
 */
export function ProviderButtons({ next }: { next: string }) {
  const providers = enabledProviders();
  if (providers.length === 0) return null;
  const qs = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <div className="space-y-3">
      {providers.map((p) => (
        <a key={p} href={`/api/auth/${p}/start${qs}`} className={`${buttonClass} ${STYLES[p]}`}>
          <ProviderIcon provider={p} />
          Continue with {PROVIDERS[p].label}
        </a>
      ))}
      <div className="flex items-center gap-3 py-2 text-xs uppercase tracking-wide text-zinc-500">
        <span className="h-px flex-1 bg-white/10" />
        or
        <span className="h-px flex-1 bg-white/10" />
      </div>
    </div>
  );
}

export function ProviderIcon({ provider }: { provider: Provider }) {
  switch (provider) {
    case "tmdb":
      return (
        <span
          aria-hidden
          className="rounded bg-gradient-to-r from-[#90cea1] to-[#01b4e4] px-1.5 py-0.5 text-[10px] font-black tracking-wider text-[#0d253f]"
        >
          TMDB
        </span>
      );
  }
}

const ERRORS: Record<string, (label: string) => string> = {
  cancelled: (p) => `${p} sign-in was cancelled.`,
  expired: (p) => `${p} sign-in expired or was started in another tab. Try again.`,
  failed: (p) => `Couldn’t sign you in with ${p}. Try again in a moment.`,
  provider: () => "That sign-in method isn’t available.",
  identity_taken: (p) => `That ${p} account is already connected to a different Garland account.`,
  already_connected: (p) => `You already have a ${p} account connected. Disconnect it first.`,
};

/** Message for an `?error=` code set by the sign-in routes. */
export function signInErrorMessage(code: string | undefined, provider: string | undefined) {
  if (!code) return undefined;
  const label = isProvider(provider) ? PROVIDERS[provider].label : "That provider";
  return (ERRORS[code] ?? ERRORS.failed)(label);
}
