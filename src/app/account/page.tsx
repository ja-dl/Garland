import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import { AvatarEditor } from "@/components/AvatarEditor";
import {
  ChangePasswordForm,
  CountryForm,
  DeleteAccountForm,
  DisconnectButton,
  SignOutOthersForm,
  UsernameForm,
} from "@/components/AccountForms";
import { AuthFormSkeleton } from "@/components/AuthShell";
import { ProviderIcon, signInErrorMessage } from "@/components/ProviderButtons";
import { Card, FormMessage, secondaryButton } from "@/components/ui";
import { listCountries } from "@/lib/countries";
import { DECADES, EMPTY_PREFERENCES, hasPreferences, languageLabel } from "@/lib/preferences";
import { avatarUrl } from "@/lib/profile";
import { PROVIDERS, isProvider, type Provider } from "@/lib/providers";
import { requireUser } from "@/lib/server/auth";
import { enabledProviders, getIdentities } from "@/lib/server/oauth";
import { getPreferences } from "@/lib/server/preferences";
import { getGenres } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Account settings" };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Account settings</h1>
      <Suspense fallback={<AuthFormSkeleton />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Account({ searchParams }: Pick<PageProps<"/account">, "searchParams">) {
  const params = await searchParams;
  const user = await requireUser("/account");
  const identities = getIdentities(user.id);
  const since = new Date(user.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Show every configured provider, plus any connected one that's since been unconfigured.
  const providers = [
    ...new Set<Provider>([...enabledProviders(), ...(Object.keys(identities) as Provider[])]),
  ];
  const connected = one(params.connected);
  const error = signInErrorMessage(one(params.error), one(params.provider));

  return (
    <>
      {(error || (connected && isProvider(connected))) && (
        <FormMessage
          error={error}
          success={connected && isProvider(connected) ? `${PROVIDERS[connected].label} connected.` : undefined}
        />
      )}

      <Card title="Profile">
        <AvatarEditor username={user.username} url={avatarUrl(user)} />
        <UsernameForm username={user.username} />
        <CountryForm country={user.country} countries={listCountries()} />
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-zinc-500">Email</dt>
          <dd>{user.email ?? <span className="text-zinc-500">Not set</span>}</dd>
          <dt className="text-zinc-500">Member since</dt>
          <dd>{since}</dd>
        </dl>
      </Card>

      <Card title="Preferences">
        <Suspense fallback={<div className="h-16 animate-pulse rounded-lg bg-zinc-900" />}>
          <PreferencesSummary userId={user.id} />
        </Suspense>
      </Card>

      {providers.length > 0 && (
        <Card title="Sign-in methods">
          <ul className="divide-y divide-white/5">
            {providers.map((p) => {
              const identity = identities[p];
              return (
                <li key={p} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-full bg-zinc-800">
                      <ProviderIcon provider={p} />
                    </span>
                    <div>
                      <p className="text-sm font-medium">{PROVIDERS[p].label}</p>
                      <p className="text-xs text-zinc-500">
                        {identity
                          ? `Connected${identity.email || identity.display_name ? ` as ${identity.email ?? identity.display_name}` : ""}`
                          : "Not connected"}
                      </p>
                    </div>
                  </div>
                  {identity ? (
                    <DisconnectButton provider={p} label={PROVIDERS[p].label} />
                  ) : (
                    <a href={`/api/auth/${p}/start?mode=link&next=%2Faccount`} className={secondaryButton}>
                      Connect
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Password">
        <ChangePasswordForm hasPassword={user.has_password} username={user.username} email={user.email} />
      </Card>
      <Card title="Sessions">
        <SignOutOthersForm />
      </Card>
      <Card title="Delete account">
        <DeleteAccountForm hasPassword={user.has_password} username={user.username} />
      </Card>
    </>
  );
}

async function PreferencesSummary({ userId }: { userId: number }) {
  const prefs = getPreferences(userId)?.preferences ?? EMPTY_PREFERENCES;
  const genreNames = new Map<number, string>();
  try {
    for (const g of await getGenres()) genreNames.set(g.id, g.name);
  } catch {}

  const rows = [
    { label: "Genres", values: prefs.genres.map((id) => genreNames.get(id) ?? `#${id}`) },
    { label: "Eras", values: DECADES.filter((d) => prefs.decades.includes(d.key)).map((d) => d.label) },
    { label: "Languages", values: prefs.languages.map(languageLabel) },
  ];

  return (
    <div className="space-y-4">
      {hasPreferences(prefs) ? (
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          {rows.map((r) => (
            <Fragment key={r.label}>
              <dt className="text-zinc-500">{r.label}</dt>
              <dd>{r.values.length ? r.values.join(", ") : <span className="text-zinc-500">Any</span>}</dd>
            </Fragment>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-zinc-400">
          You haven’t picked any yet. Choose genres, eras and languages to get recommendations on your home page.
        </p>
      )}
      <Link href="/welcome?edit=1" className={secondaryButton}>
        {hasPreferences(prefs) ? "Edit preferences" : "Choose preferences"}
      </Link>
    </div>
  );
}
