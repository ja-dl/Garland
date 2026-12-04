// Health check for hosts such as Railway: 200 when the server is up and the
// database answers, 503 otherwise. Reveals nothing about users.
import { connection } from "next/server";
import { get } from "@/lib/server/db";

export async function GET() {
  await connection(); // check live on every request; never prerender this
  try {
    get("SELECT 1 AS ok");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
