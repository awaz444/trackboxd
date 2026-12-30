import { getServerUser } from "@/lib/supabase/get-server-user";
import { socialQuery, isModerator } from "@/lib/social-server";
import { NextResponse } from "next/server";
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const q = await request.json().catch(() => null);
  if (!q || typeof q.op !== "string" || JSON.stringify(q).length > 20000)
    return new Response(null, { status: 400 });
  const user = await getServerUser();
  if (!user && !(q.op === "thread" || q.op === "feed"))
    return new Response(null, { status: 401 });
  if (["queue", "resolve"].includes(q.op) && !isModerator(user?.id))
    return new Response(null, { status: 403 });
  try {
    return NextResponse.json(await socialQuery(user?.id ?? null, q), {
      headers: { "Cache-Control": "private,no-store" },
    });
  } catch (e) {
    const msg = (e as Error).message;
    const safe = [
      "Duplicate comment",
      "Slow down and try again shortly",
      "Comment unavailable",
      "Post unavailable",
      "Repost unavailable",
    ].includes(msg);
    return NextResponse.json(
      { error: safe ? msg : "Couldn’t complete this request. Try again." },
      { status: safe ? 409 : 400 },
    );
  }
}
