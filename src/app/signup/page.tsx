import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignupForm } from "@/components/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/AuthShell";
import { ProviderButtons } from "@/components/ProviderButtons";
import { getCurrentUser, safeNext } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Keep a watchlist, favorites and watch history, rate and review movies, and build your own lists."
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        <Signup searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Signup({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { next } = await searchParams;
  const destination = safeNext(Array.isArray(next) ? next[0] : next);
  if (await getCurrentUser()) redirect(destination);
  return (
    <div className="space-y-4">
      <ProviderButtons next={destination} />
      <SignupForm next={destination} />
    </div>
  );
}
