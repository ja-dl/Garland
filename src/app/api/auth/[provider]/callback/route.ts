// Where TMDB sends the browser back after the user approves (or denies) the
// request token. Verifies the flow cookie, reads the TMDB account, then signs
// in, creates an account, or links the identity.
import { NextResponse, type NextRequest } from "next/server";
import { isProvider } from "@/lib/providers";
import { appOrigin, completeSignIn, providerEnabled, takeFlow, tmdbAccount, type Profile } from "@/lib/server/oauth";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/auth/[provider]/callback">) {
  const { provider } = await ctx.params;
  const params = request.nextUrl.searchParams;
  const origin = appOrigin(request.nextUrl.origin);
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303);

  if (!isProvider(provider) || !providerEnabled(provider)) return go("/login?error=provider");

  const flow = await takeFlow(provider);
  const fail = (code: string) =>
    go(
      flow?.mode === "link"
        ? `/account?error=${code}&provider=${provider}`
        : `/login?error=${code}&provider=${provider}`,
    );
  if (!flow) return fail("expired");

  // The user clicked "Deny" on TMDB.
  if (params.get("denied") === "true") return fail("cancelled");

  // The token must be the one this browser started with (guards against CSRF).
  const token = params.get("request_token");
  if (!token || token !== flow.requestToken || params.get("approved") !== "true") return fail("expired");

  let profile: Profile;
  try {
    const account = await tmdbAccount(token);
    profile = {
      provider,
      providerUserId: String(account.id),
      email: null, // TMDB doesn't share email addresses
      displayName: account.name || account.username,
      usernameHint: account.username,
    };
  } catch (err) {
    console.error(`${provider} sign-in failed`, err);
    return fail("failed");
  }

  return go(await completeSignIn(profile, flow));
}
