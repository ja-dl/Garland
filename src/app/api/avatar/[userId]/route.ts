// Serves a user's profile picture. Profiles are private, so only the owner
// can load it. URLs carry ?v=<updated_at>, so the browser may cache each one.
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { get } from "@/lib/server/db";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/avatar/[userId]">) {
  const { userId } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || String(user.id) !== userId) return new Response("Not found", { status: 404 });

  const avatar = get<{ image: Uint8Array; mime: string }>("SELECT image, mime FROM avatars WHERE user_id = ?", user.id);
  if (!avatar) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(avatar.image), {
    headers: {
      "Content-Type": avatar.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
