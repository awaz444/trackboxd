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

    // 14-day rolling window (not Mon–Sun) — better for low-traction platforms
    const fourteenDaysAgo = new Date(
      Date.now() - 14 * 24 * 60 * 60 * 1000
    ).toISOString();

    const posts=await socialQuery(user.id,{op:"feed",tab:"popular-reviews"})
    const reviews=posts.map((p:any)=>({...p,users:p.user,spotify_items:{...p.track,type:p.href.startsWith("/albums")?"album":"track",id:p.href.split("/").pop()},item_id:p.href.split("/").pop(),track_id:p.href.split("/").pop()}))
    const formatted = (reviews || []).map((r: any) => ({
      id: r.id,
      rating: r.rating,
      text: r.text,
      like_count: r.like_count,
      created_at: r.created_at,
      item_id: r.item_id,
      item_type: r.spotify_items?.type,
      item_name: r.spotify_items?.name,
      artist: r.spotify_items?.artist,
      cover_url: r.spotify_items?.cover_url,
      spotify_url: r.spotify_items?.spotify_url,
      user: {
        id: r.users?.id,
        name: r.users?.name,
        image_url: r.users?.image_url,
        username: r.users?.username,
      },
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("popular-reviews error:", error);
    return NextResponse.json([], { status: 200 });
  }
}
