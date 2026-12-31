import { NextRequest, NextResponse } from "next/server";
import { createReader as createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { getRequestUser } from "@/lib/supabase/request-user";
import { canViewUserContent } from "@/lib/supabase/content-access";
import { socialQuery } from "@/lib/social-server";
import { revalidateItemPages } from "@/lib/revalidate";

export async function POST(req: NextRequest) {
  return likeAndRevalidate(req, "POST");
}

export async function DELETE(req: NextRequest) {
  return likeAndRevalidate(req, "DELETE");
}

async function likeAndRevalidate(req: NextRequest, method: "POST" | "DELETE") {
  const body = await req
    .clone()
    .json()
    .catch(() => null);
  const res = await handleReviewLikeRequest(req, method);
  if (res.ok && body?.reviewId)
    revalidateItemPages(null, [`/reviews/${body.reviewId}`]);
  return res;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  const reviewId = searchParams.get("reviewId");

  if (!userId || !reviewId) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const cookieStore = cookies();
    const supabase = createClient(cookieStore);

    // Whether someone liked something is part of their profile: hidden on a
    // private profile the viewer doesn't follow.
    const visible = await canViewUserContent(
      supabase,
      userId,
      async () => (await getRequestUser(req))?.id,
    );
    if (!visible) {
      return NextResponse.json({ isLiked: false });
    }

    const { data } = await supabase
      .from("likes")
      .select("id")
      .match({
        user_id: userId,
        target_type: "review",
        target_id: reviewId,
      })
      .single();

    return NextResponse.json({ isLiked: !!data });
  } catch (error) {
    console.error("GET review like error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

async function handleReviewLikeRequest(
  req: NextRequest,
  method: "POST" | "DELETE",
) {
  const actor = await getRequestUser(req);
  if (!actor)
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const id = (await req.json().catch(() => null))?.reviewId;
  if (!id) return NextResponse.json({ error: "Missing post" }, { status: 400 });
  try {
    await socialQuery(actor.id, {
      op: "likePost",
      post: "review:" + id,
      enabled: method === "POST",
    });
    return NextResponse.json({ success: true, isLiked: method === "POST" });
  } catch {
    return NextResponse.json({ error: "Like unavailable" }, { status: 400 });
  }
}
