import { socialQuery } from "@/lib/social-server"
import { getServerUser } from "@/lib/supabase/get-server-user";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export async function GET() {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  try {
    const user = await getServerUser();
    if (!user) {
      return new NextResponse("Not authenticated", { status: 401 });
    }

    const fourteenDaysAgo = new Date(
      Date.now() - 14 * 24 * 60 * 60 * 1000
    ).toISOString();

    const posts=await socialQuery(user.id,{op:"feed",tab:"popular-annotations"})
    const annotations=posts.map((p:any)=>({...p,users:p.user,spotify_items:{...p.track,type:p.href.startsWith("/albums")?"album":"track",id:p.href.split("/").pop()},item_id:p.href.split("/").pop(),track_id:p.href.split("/").pop()}))
    const formatted = (annotations || []).map((a: any) => ({
      id: a.id,
      text: a.text,
      timestamp: a.timestamp,
      like_count: a.like_count,
      created_at: a.created_at,
      track_id: a.track_id,
      track_name: a.spotify_items?.name,
      artist: a.spotify_items?.artist,
      cover_url: a.spotify_items?.cover_url,
      spotify_url: a.spotify_items?.spotify_url,
      user: {
        id: a.users?.id,
        name: a.users?.name,
        image_url: a.users?.image_url,
        username: a.users?.username,
      },
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("popular-annotations error:", error);
    return NextResponse.json([], { status: 200 });
  }
}
