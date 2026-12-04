// Live "is this username free?" check for the signup and account forms.
// The signed-in user's own current name counts as available.
import type { NextRequest } from "next/server";
import { getCurrentUser, isUsernameTaken } from "@/lib/server/auth";
import { usernameFormatProblem, type UsernameAvailability } from "@/lib/username";

export async function GET(request: NextRequest) {
  const username = (request.nextUrl.searchParams.get("username") ?? "").trim();
  const reply = (available: boolean, message: string) =>
    Response.json({ username, available, message } satisfies UsernameAvailability, {
      headers: { "Cache-Control": "no-store" },
    });

  const problem = usernameFormatProblem(username);
  if (problem) return reply(false, problem);

  const user = await getCurrentUser();
  if (isUsernameTaken(username, user?.id)) return reply(false, `${username} is already taken.`);
  return reply(true, `${username} is available.`);
}
