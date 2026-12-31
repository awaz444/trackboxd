import "server-only";
import { createServiceClient } from "./supabase/public";
export const isModerator = (id?: string) =>
  !!id &&
  process.env.TRACKBOXD_MODERATOR_IDS?.split(",")
    .map((s) => s.trim())
    .includes(id) === true;
export async function socialQuery(
  v: string | null,
  q: Record<string, unknown>,
) {
  const rpc =
    q.op === "feed"
      ? "timeline"
      : q.op === "alerts" || q.op === "read"
        ? "social_alerts"
        : q.op === "favourites"
          ? "social_favourites"
          : "converse";
  const { data, error } = await createServiceClient().rpc(rpc, {
    v,
    q,
    ...(rpc === "converse" ? { admin: isModerator(v ?? undefined) } : {}),
  });
  if (error) throw new Error(error.message);
  return data;
}
