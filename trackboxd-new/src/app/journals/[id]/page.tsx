import {socialQuery} from "@/lib/social-server"
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { createReader as createClient } from "@/lib/supabase/server";
import { getServerUser } from "@/lib/supabase/get-server-user";
import JournalDetailClient from "./JournalDetailClient";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

interface Props {
    params: { id: string };
}

export async function generateMetadata({ params }: Props) {
    const { id } = await params;
    const cookieStore = cookies();
    const supabase = createClient(cookieStore);

    const { data: journal } = await supabase
        .from("journals")
        .select("title, subtitle, users(name),user_id,is_public")
        .eq("id", id)
        .single();

    if (!journal?.is_public || !await socialQuery(null,{op:"access",other:journal.user_id})) return { title: "Journal not found - Trackboxd" };

    const user = journal.users as any;
    return {
        title: `${journal.title} — Reviewed by ${user?.name} — Trackboxd`,
        description: journal.subtitle || undefined,
    };
}

export default async function JournalDetailPage({ params }: Props) {
    const { id } = await params;
    const cookieStore = cookies();
    const supabase = createClient(cookieStore);
    const currentUser = await getServerUser();

    const { data: journal, error } = await supabase
        .from("journals")
        .select(`
            *,
            users(id, name, image_url),
            journal_items(
                id, track_id, review_id, is_native_review, sort_order, created_at, removed_from_source,
                spotify_items(id, name, artist, album, cover_url, spotify_url),
                reviews(id, user_id, rating, text, is_public, created_at, like_count)
            )
        `)
        .eq("id", id)
        .order("sort_order", { referencedTable: "journal_items", ascending: true })
        .single();

    if (error || !journal) notFound();

    if ((!journal.is_public && currentUser?.id!==journal.user_id) ||
        !await socialQuery(currentUser?.id??null,{op:"access",other:journal.user_id})) notFound();

    for(const item of (journal.journal_items || []) as any[]){
      if(item.reviews&&!item.reviews.is_public&&item.reviews.user_id!==currentUser?.id){item.reviews=null;item.review_id=null}
    }
    const journalUsername = (journal.users as any)?.name as string | null;

    // Fetch all public comments (annotations) for the tracks in this journal
    // so the shared viewer can see the full conversation around each song.
    const trackIds = (journal.journal_items || []).map((item: any) => item.track_id);
    const annotationsByTrack: Record<string, any[]> = {};

    if (trackIds.length > 0) {
        const { data: annotations } = await supabase
            .from("annotations")
            .select(`
                id, track_id, timestamp, text, created_at,
                users:user_id (id, name, image_url)
            `)
            .in("track_id", trackIds)
            .eq("is_public", true)
            .order("timestamp", { ascending: true });

        for (const annotation of annotations || []) {
            const key = annotation.track_id as string;
            if (!annotationsByTrack[key]) annotationsByTrack[key] = [];
            annotationsByTrack[key].push(annotation);
        }
    }

    // Which of this journal's reviews the viewer has already liked.
    const reviewIds = (journal.journal_items || [])
        .map((item: any) => item.review_id)
        .filter(Boolean) as string[];
    let likedReviewIds: string[] = [];
    if (currentUser && reviewIds.length > 0) {
        const { data: likes } = await supabase
            .from("likes")
            .select("target_id")
            .eq("user_id", currentUser.id)
            .eq("target_type", "review")
            .in("target_id", reviewIds);
        likedReviewIds = (likes || []).map((l) => l.target_id as string);
    }

    return (
        <div className="min-h-screen bg-[#FFFBEb]">
            <div className="max-w-3xl mx-auto px-4 pt-6">
                <Link
                    href={journalUsername ? `/profile/${journalUsername}` : "/"}
                    className="inline-flex items-center gap-1.5 text-sm text-[#6B6547] hover:text-[#5C5537] mb-2"
                >
                    <ArrowLeft className="w-4 h-4" />
                    {journalUsername ? "Back to profile" : "Back home"}
                </Link>
            </div>
            <JournalDetailClient
                journal={{
                    ...journal,
                    items: (journal.journal_items || []) as any,
                }}
                currentUserId={currentUser?.id ?? null}
                annotationsByTrack={annotationsByTrack}
                likedReviewIds={likedReviewIds}
            />
        </div>
    );
}
