import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/AuthShell";
import { ProviderButtons, signInErrorMessage } from "@/components/ProviderButtons";
import { FormMessage } from "@/components/ui";
import { getCurrentUser, safeNext } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title="Log in" subtitle="Pick up where you left off: your watchlist, ratings and lists.">
      <Suspense fallback={<AuthFormSkeleton />}>
        <Login searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const destination = safeNext(one(params.next));
  if (await getCurrentUser()) redirect(destination);
  const error = signInErrorMessage(one(params.error), one(params.provider));
  return (
    <div className="space-y-4">
      {error && <FormMessage error={error} />}
      <ProviderButtons next={destination} />
      <LoginForm next={destination} />
    </div>
  );
}
