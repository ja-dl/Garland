// Starts "Continue with TMDB": gets a request token, remembers where to
// return, then sends the browser to TMDB's approval page.
import { NextResponse, type NextRequest } from "next/server";
import { isProvider } from "@/lib/providers";
import { getCurrentUser, safeNext } from "@/lib/server/auth";
import { appOrigin, callbackUrl, providerEnabled, saveFlow, tmdbRequestToken } from "@/lib/server/oauth";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/auth/[provider]/start">) {
  const { provider } = await ctx.params;
  const origin = appOrigin(request.nextUrl.origin);
  const back = (path: string) => NextResponse.redirect(new URL(path, origin));

  if (!isProvider(provider) || !providerEnabled(provider)) return back("/login?error=provider");

  const params = request.nextUrl.searchParams;
  const mode = params.get("mode") === "link" ? "link" : "login";
  const next = safeNext(params.get("next"));
  if (mode === "link" && !(await getCurrentUser())) return back("/login?next=%2Faccount");

  let url: URL;
  try {
    const requestToken = await tmdbRequestToken();
    url = new URL(`https://www.themoviedb.org/authenticate/${requestToken}`);
    url.searchParams.set("redirect_to", callbackUrl(origin, provider));
    await saveFlow({ provider, mode, next, requestToken });
  } catch (err) {
    console.error(`Starting ${provider} sign-in failed`, err);
    return back(mode === "link" ? `/account?error=failed&provider=${provider}` : `/login?error=failed&provider=${provider}`);
  }

  return NextResponse.redirect(url);
}
