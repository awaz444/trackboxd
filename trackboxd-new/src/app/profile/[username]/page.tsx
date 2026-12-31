import Favourites from "@/components/profile/Favourites"
import ProfileTabs from "@/components/profile/ProfileTabs"
import {AccountMenu} from "@/components/social/Discussion"
import React from "react";
import { notFound } from "next/navigation";
import { getServerUser } from "@/lib/supabase/get-server-user";
import { createReader as createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import Footer from "@/components/Footer";
import ProfileHeader from "@/components/profile/ProfileHeader";
import FollowingSection from "@/components/profile/FollowingSection";
import { Heart, Star, MessageCircle, BookOpen, Plus } from "lucide-react";
import Link from "next/link";
import { ProfileJsonLd } from "@/components/seo/JsonLd";
import JournalCard from "@/components/journals/JournalCard";
import LikeSentence from "@/components/profile/LikeSentence";

interface ProfilePageProps {
    params: {
        username: string;
    };
}

import { getProfileByUsername, type ProfileData } from "@/lib/profile-service";
import { SITE_URL } from '@/lib/site';

// Force dynamic rendering
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ProfilePageProps) {
    const { username } = await params;
    const profileData = await getProfileByUsername(username);

    if (!profileData) {
        return {
            title: "User Not Found - Trackboxd",
        };
    }

    const { user, stats } = profileData;

    if (user.profile_private) {
        return {
            title: "Private Profile - Trackboxd",
            description: "This user's profile is private.",
            robots: { index: false, follow: false },
            alternates: {
                canonical: `${SITE_URL}/profile/${params.username}`,
            },
        };
    }

    const reviewedTracks = profileData.recentActivity
        .filter((a) => a.type === 'review')
        .slice(0, 3)
        .map((a) => `${a.track.title} by ${a.track.artist}`);

    const description = reviewedTracks.length > 0
        ? `${user.name} reviewed ${reviewedTracks.join(', ')}${stats.reviews > 3 ? `, and ${stats.reviews - 3} more` : ''} on Trackboxd.`
        : `${user.name} has written ${stats.reviews} reviews and ${stats.annotations} annotations on Trackboxd.`;

    return {
        title: `${user.name} (@${username}) — Trackboxd`,
        description,
        alternates: {
            canonical: `${SITE_URL}/profile/${username}`,
        },
        openGraph: {
            title: `${user.name} (@${username}) — Trackboxd`,
            description,
            images: user.image_url ? [user.image_url] : [],
        },
    };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
    const { username } = await params;
    const currentUser = await getServerUser();
    const profileData = await getProfileByUsername(username, currentUser?.id);

    if (!profileData) {
        notFound();
    }

    const isOwnProfile = currentUser?.id === profileData.user.id;
    const initialIsFollowing = profileData.isFollowing || false;
    const followStatus = profileData.followStatus || 'not_following';

    // Fetch journals (public only for others; all for own profile)
    let journals: any[] = [];
    try {
        const cookieStore = cookies();
        const supabase = createClient(cookieStore);
        const { data: profileUser } = await supabase
            .from("users")
            .select("id")
            .eq("name", username)
            .single();

        if (profileUser) {
            let jq = supabase
                .from("journals")
                .select(`
                    id, title, subtitle, cover_url, is_public, source_type, created_at,
                    journal_items(track_id, review_id, sort_order, spotify_items(cover_url))
                `)
                .eq("user_id", profileUser.id)
                .order("created_at", { ascending: false });

            if (!isOwnProfile) jq = jq.eq("is_public", true);

            const { data: jData } = await jq;
            if (jData && jData.length > 0) {
                journals = jData.map((j: any) => {
                    const { journal_items, ...rest } = j;
                    const items = (journal_items || []) as any[];
                    const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
                    return {
                        ...rest,
                        total_tracks: items.length,
                        reviewed_tracks: items.filter((i) => i.review_id !== null).length,
                        track_covers: sorted.slice(0, 4).map((i) => i.spotify_items?.cover_url ?? null),
                    };
                });
            }
        }
    } catch {
        // Non-critical: journals silently fail
    }

    const {
        user,
        stats = {
            followers: 0,
            following: 0,
            reviews: 0,
            annotations: 0,
        },
        favoriteTracks = [],
        recentActivity = [],
        likesActivity = [],
        following = [],
    } = profileData;

    // Determine if content should be hidden for private profiles
    const isPrivateProfile = user.profile_private;
    const canViewPrivateContent = isOwnProfile || (isPrivateProfile && initialIsFollowing);
    const shouldHideContent = isPrivateProfile && !canViewPrivateContent;

    return (
        <div className="min-h-screen bg-[#FFFBEb]">
            <ProfileJsonLd user={{ ...user, stats } as any} username={username} />
            {/* <Header /> */}

            <div className="max-w-5xl mx-auto px-4 py-8">
                <ProfileHeader
                    user={{
                        id: user.id,
                        name: user.name,
                        image_url: user.image_url,
                        country: user.country,
                        spotify_url: user.spotify_url,
                        instagram_url: (user as any).instagram_url,
                        created_at: user.created_at,
                    }}
                    stats={stats}
                    isOwnProfile={isOwnProfile}
                    username={username}
                    initialIsFollowing={initialIsFollowing}
                    followStatus={followStatus}
                    isPrivateProfile={isPrivateProfile}
                />

                <AccountMenu id={user.id}/>
                {shouldHideContent ? (
                    // Private profile message
                    <div className="text-center py-16">
                        <div className="py-8 max-w-md mx-auto">
                            <div className="text-6xl mb-4">🔒</div>
                            <h3 className="text-xl font-bold text-[#5C5537] mb-2">
                                This account is private
                            </h3>
                            <p className="text-[#6B6547] mb-4">
                                Follow this account to see their activity, favorite tracks, and more.
                            </p>
                            {followStatus === 'requested' && (
                                <p className="text-[#6B6547] text-sm">
                                    Follow request sent
                                </p>
                            )}
                        </div>
                    </div>
                ) : (
                    <>
                        <Favourites profile={user.id} own={isOwnProfile}/>
                        <ProfileTabs id={user.id} username={user.name} likes={
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-2xl font-bold text-[#5C5537]">
                                    Recent likes
                                </h2>
                                {likesActivity && likesActivity.length > 0 && (
                                    <Link
                                        href={`/profile/${username}/likes`}
                                        className="text-sm font-semibold text-[#5C5537] underline hover:text-[#3E3725]"
                                    >
                                        View all likes →
                                    </Link>
                                )}
                            </div>
                            <div className="space-y-3">
                                {(likesActivity || []).map((l) => (
                                    <LikeSentence key={l.id} like={l} />
                                ))}
                                {(!likesActivity || likesActivity.length === 0) && (
                                    <div className="text-center text-[#6B6547] py-8">
                                        No recent likes
                                    </div>
                                )}
                            </div>
                        </div>

                        } journals={journals.length===0&&!isOwnProfile?<p>No journals yet.</p>:(
                            <div className="mb-8">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <BookOpen className="text-[#5C5537] w-5 h-5" />
                                        <h2 className="text-2xl font-bold text-[#5C5537]">
                                            Journals
                                        </h2>
                                    </div>
                                    {isOwnProfile && (
                                        <Link
                                            href="/journals/new"
                                            className="flex items-center gap-1.5 text-xs font-medium bg-[#5C5537]/10 hover:bg-[#5C5537]/15 text-[#5C5537] rounded-full px-3.5 h-9 transition-colors"
                                        >
                                            <Plus className="w-3 h-3" />
                                            New
                                        </Link>
                                    )}
                                </div>
                                {journals.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                        {journals.map((journal: any) => (
                                            <JournalCard
                                                key={journal.id}
                                                id={journal.id}
                                                title={journal.title}
                                                subtitle={journal.subtitle}
                                                cover_url={journal.cover_url}
                                                track_covers={journal.track_covers}
                                                is_public={journal.is_public}
                                                source_type={journal.source_type}
                                                total_tracks={journal.total_tracks}
                                                reviewed_tracks={journal.reviewed_tracks}
                                                reviewedBy={user.name}
                                                reviewedByImage={user.image_url}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-10 bg-[#5C5537]/5 rounded-2xl">
                                        <BookOpen className="w-10 h-10 text-[#5C5537]/20 mx-auto mb-2" />
                                        <p className="text-sm text-[#6B6547]">No journals yet.</p>
                                        <Link
                                            href="/journals/new"
                                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6547] hover:text-[#5C5537] mt-2"
                                        >
                                            <Plus className="w-3 h-3" />
                                            Start your first journal
                                        </Link>
                                    </div>
                                )}
                            </div>
                        )}

                        />
                        {/* Following Section */}
                        <FollowingSection
                            following={following}
                            isOwnProfile={isOwnProfile}
                            username={username}
                            totalFollowing={stats.following}
                        />
                    </>
                )}
            </div>

            <Footer variant="light" />
        </div>
    );
}