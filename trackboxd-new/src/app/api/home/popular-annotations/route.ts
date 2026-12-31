import { socialQuery } from "@/lib/social-server";
import { getServerUser } from "@/lib/supabase/get-server-user";
import type { Entry } from "@/components/social/Discussion";
export async function GET() {
  const user = await getServerUser();
  if (!user) return new Response(null, { status: 401 });
  const posts: Entry[] = await socialQuery(user.id, {
    op: "feed",
    tab: "popular-annotations",
  });
  return Response.json(
    posts.map((p) => ({
      ...p,
      review_id: p.id,
      has_text: !!p.text?.trim(),
      item_id: p.href.split("/").pop(),
      item_type: p.href.startsWith("/albums") ? "album" : "track",
      name: p.track.name,
      artist: p.track.artist,
      cover_url: p.track.cover_url,
    })),
  );
}
