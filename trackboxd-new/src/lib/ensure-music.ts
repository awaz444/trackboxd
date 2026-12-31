import "server-only";
import { getAlbumDetails, getTrackDetails } from "@/lib/spotify";
import { createServiceClient } from "@/lib/supabase/public";

// Catalogue writes are server-only. Never accept caller-supplied metadata,
// or use this client for the member's review, annotation or journal.
export async function ensureMusic(id: string, type: "album" | "track") {
  const catalogue = createServiceClient().from("spotify_items");
  const { data, error } = await catalogue
    .select("id,type")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (data) {
    if (data.type !== type) throw new Error("Unexpected music type");
    return;
  }
  if (!/^[A-Za-z0-9]{22}$/.test(id)) throw new Error("Invalid Spotify ID");
  const item =
    type === "album" ? await getAlbumDetails(id) : await getTrackDetails(id);
  if (item.id !== id) throw new Error("Spotify returned a different item");
  const { error: insertError } = await catalogue.upsert(
    {
      id,
      type,
      name: item.name,
      artist: item.artists?.map((a: { name: string }) => a.name).join(", "),
      album: item.album?.name ?? null,
      duration_ms: item.duration_ms ?? null,
      cover_url: (item.album ?? item).images?.[0]?.url ?? null,
      spotify_url: item.external_urls?.spotify ?? null,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (insertError) throw insertError;
}
