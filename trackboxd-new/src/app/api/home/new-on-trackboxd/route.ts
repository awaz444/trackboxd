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

    const posts=await socialQuery(user.id,{op:"feed",tab:"new-on-trackboxd"})
    const reviews=posts.map((p:any)=>({...p,users:p.user,spotify_items:{...p.track,type:p.href.startsWith("/albums")?"album":"track",id:p.href.split("/").pop()},item_id:p.href.split("/").pop(),track_id:p.href.split("/").pop()}))
    const formatted = (reviews || []).map((r: any) => ({
      review_id: r.id,
      rating: r.rating,
      has_text: r.text && r.text.trim().length > 0,
      created_at: r.created_at,
      item_id: r.item_id,
      item_type: r.spotify_items?.type,
      name: r.spotify_items?.name,
      artist: r.spotify_items?.artist,
      cover_url: r.spotify_items?.cover_url,
      user: {
        id: r.users?.id,
        name: r.users?.name,
        image_url: r.users?.image_url,
      },
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("new-on-trackboxd error:", error);
    return NextResponse.json([], { status: 200 });
  }
}
