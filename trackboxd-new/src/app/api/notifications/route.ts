import { getServerUser } from "@/lib/supabase/get-server-user";
import { socialQuery } from "@/lib/social-server";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getServerUser();
  if (!user) return new Response(null, { status: 401 });
  return NextResponse.json(await socialQuery(user.id, { op: "alerts" }), {
    headers: { "Cache-Control": "private,no-store" },
  });
}
export async function PATCH(request: Request) {
  const user = await getServerUser();
  if (!user) return new Response(null, { status: 401 });
  const body = await request.json();
  const ids = body.markAll
    ? (await socialQuery(user.id, { op: "alerts" })).map(
        (a: { id: string }) => a.id,
      )
    : body.notificationIds;
  if (
    !Array.isArray(ids) ||
    ids.length > 100 ||
    ids.some((i) => typeof i !== "string" || i.length > 300)
  )
    return new Response(null, { status: 400 });
  await socialQuery(user.id, { op: "read", ids });
  return NextResponse.json({ success: true });
}
