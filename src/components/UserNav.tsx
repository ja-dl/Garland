import { avatarUrl } from "@/lib/profile";
import { getCurrentUser } from "@/lib/server/auth";
import { AccountMenu, SignInLinks } from "./AccountMenu";

/** Header account area. Reads the session cookie: render inside <Suspense>. */
export async function UserNav() {
  const user = await getCurrentUser();
  return user ? <AccountMenu username={user.username} avatarUrl={avatarUrl(user)} /> : <SignInLinks />;
}

export function UserNavFallback() {
  return <div className="h-8 w-24 shrink-0" aria-hidden />;
}
