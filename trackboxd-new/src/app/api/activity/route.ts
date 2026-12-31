import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/supabase/get-server-user";
import { socialQuery } from "@/lib/social-server";
export async function GET() {
  const user = await getServerUser();
  if (!user) return new Response(null, { status: 401 });
  return NextResponse.json(
    (await socialQuery(user.id, { op: "feed", tab: "friends" })).items,
  );
}
