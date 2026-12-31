import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
import { socialQuery } from "@/lib/social-server";
import { getServerUser } from "@/lib/supabase/get-server-user";
import Discussion, { Entry } from "@/components/social/Discussion";
import { Post } from "@/components/social/Post";
export const dynamic = "force-dynamic";
type PageProps = { params: { id: string } };
const getPost = cache(
  async (id: string, viewer: string | null): Promise<Entry | null> =>
    socialQuery(viewer, { op: "feed", post: "review:" + id }),
);
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const review = await getPost(params.id, null);
  if (!review) return { title: "Review not found" };

  const trackName = review.track?.name ?? "Unknown Track";
  const username = review.user?.name ?? "Someone";
  const rating = review.rating;
  const title = `${username}'s ${rating}/5 review of ${trackName}`;
  const description = review.text
    ? review.text.slice(0, 160)
    : `${username} rated ${trackName} ${rating} out of 5 on Trackboxd.`;
  const baseUrl = SITE_URL;
  const pageUrl = `${baseUrl}/reviews/${params.id}`;
  const ogImage = `${baseUrl}/api/share/og?type=review&id=${params.id}`;

  return {
    title,
    description,
    alternates: { canonical: pageUrl },
    openGraph: {
      title,
      description,
      url: pageUrl,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function Page({ params }: PageProps) {
  const user = await getServerUser();
  const p = await getPost(params.id, user?.id ?? null);
  if (!p) notFound();
  return (
    <main className="max-w-2xl mx-auto p-5 pb-24">
      <Link className="text-sm" href={p.href}>
        ← {p.track.name}
      </Link>
      {p.text?.trim() ? <Discussion entry={p} full /> : <Post post={p} full />}
    </main>
  );
}
