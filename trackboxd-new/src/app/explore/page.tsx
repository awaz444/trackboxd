"use client";
import Link from "next/link";
import Discussion from "@/components/social/Discussion";

import { useState, useEffect, useCallback } from "react";
import Footer from "@/components/Footer";
import useUser from "@/hooks/useUser";
import NewOnTrackboxd from "@/components/home/NewOnTrackboxd";
import PopularOnTrackboxd from "@/components/home/PopularOnTrackboxd";
import RecommendedForYou from "@/components/home/RecommendedForYou";
import PeopleYouMayKnow from "@/components/home/PeopleYouMayKnow";
import PopularUsersSection from "@/components/home/PopularUsersSection";
import JournalsPromoModal from "@/components/home/JournalsPromoModal";
import HomeSectionHeader from "@/components/home/HomeSectionHeader";
import TileRail from "@/components/TileRail";
import {
  TileSkeleton,
  TileGridSkeleton,
  TileRailSkeleton,
  RowListSkeleton,
  ReviewListSkeleton,
} from "@/components/ui/skeleton";

const JOURNALS_PROMO_KEY = "trackboxd_journals_promo_seen";

export default function ExplorePage() {
  const { user } = useUser();

  const [newContent, setNewContent] = useState<any[]>([]);
  const [popularItems, setPopularItems] = useState<any[]>([]);
  const [popularReviews, setPopularReviews] = useState<any[]>([]);
  const [popularAnnotations, setPopularAnnotations] = useState<any[]>([]);
  const [recommended, setRecommended] = useState<any[]>([]);
  const [peopleYouMayKnow, setPeopleYouMayKnow] = useState<any[]>([]);
  const [popularUsers, setPopularUsers] = useState<any[]>([]);
  const [likes, setLikes] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [showJournalsPromo, setShowJournalsPromo] = useState(false);

  const fetchLikeStatuses = useCallback(
    async (items: { id: string; type: string }[]) => {
      if (!user) return;
      const uniqueItems = Array.from(
        new Map(items.map((item) => [item.id, item])).values(),
      );
      const statuses = await Promise.all(
        uniqueItems.map((item) => {
          const endpoint = item.type === "album" ? "album" : "track";
          const queryParam = item.type === "album" ? "albumId" : "trackId";
          return fetch(
            `/api/likes/${endpoint}?userId=${user.id}&${queryParam}=${item.id}`,
          )
            .then((r) => r.json())
            .then((d) => ({ id: item.id, isLiked: d.isLiked }))
            .catch(() => ({ id: item.id, isLiked: false }));
        }),
      );
      setLikes((prev) => {
        const next = { ...prev };
        statuses.forEach(({ id, isLiked }) => {
          next[id] = isLiked;
        });
        return next;
      });
    },
    [user],
  );

  useEffect(() => {
    if (!user) return;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(JOURNALS_PROMO_KEY)) return;

    const timer = setTimeout(() => setShowJournalsPromo(true), 1200);
    return () => clearTimeout(timer);
  }, [user]);

  const dismissJournalsPromo = () => {
    setShowJournalsPromo(false);
    window.localStorage.setItem(JOURNALS_PROMO_KEY, "1");
  };

  useEffect(() => {
    if (!user) return;

    const fetchAll = async () => {
      setLoading(true);
      try {
        const [
          newRes,
          popularRes,
          reviewsRes,
          annotationsRes,
          recommendedRes,
          peopleRes,
          usersRes,
        ] = await Promise.allSettled([
          fetch("/api/home/new-on-trackboxd")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/home/popular-on-trackboxd")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/home/popular-reviews")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/home/popular-annotations")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/home/recommended-for-you")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/users/people-you-may-know")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
          fetch("/api/users/popular")
            .then((r) => r.json())
            .then((value) => (Array.isArray(value) ? value : [])),
        ]);

        let popItems: any[] = [];
        let recItems: any[] = [];
        let newItems: any[] = [];

        if (newRes.status === "fulfilled") {
          newItems = newRes.value || [];
          setNewContent(newItems);
        }
        if (popularRes.status === "fulfilled") {
          popItems = popularRes.value || [];
          setPopularItems(popItems);
        }
        if (reviewsRes.status === "fulfilled") {
          const reviews = reviewsRes.value || [];
          setPopularReviews(reviews);
        }
        if (annotationsRes.status === "fulfilled") {
          const annotations = annotationsRes.value || [];
          setPopularAnnotations(annotations);
        }
        if (recommendedRes.status === "fulfilled") {
          recItems = recommendedRes.value || [];
          setRecommended(recItems);
        }
        if (peopleRes.status === "fulfilled")
          setPeopleYouMayKnow(peopleRes.value || []);
        if (usersRes.status === "fulfilled")
          setPopularUsers(usersRes.value || []);
        const allItems = [
          ...popItems,
          ...recItems,
          ...newItems.map((r) => ({ id: r.item_id, type: r.item_type })),
        ];
        if (allItems.length > 0) {
          fetchLikeStatuses(allItems);
        }
      } catch (err) {
        console.error("Home page fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [user, fetchLikeStatuses]);

  if (loading) {
    return (
      <div
        className="min-h-screen bg-[#FFFBEb]"
        aria-busy="true"
        aria-label="Loading"
      >
        <main className="max-w-6xl mx-auto px-4 pt-4 pb-8 md:py-8">
          <section className="mb-10">
            <HomeSectionHeader title="New on Trackboxd" />
            <TileRail cols="sm:grid-cols-4" itemWidth="w-[42%]">
              {Array.from({ length: 4 }).map((_, i) => (
                <TileSkeleton key={i} poster />
              ))}
            </TileRail>
          </section>

          <section className="mb-10">
            <HomeSectionHeader
              title="Popular on Trackboxd"
              subtitle="Trending now: recent likes, reviews & annotations"
            />
            <RowListSkeleton count={5} rank className="md:hidden" />
            <div className="hidden md:block">
              <TileGridSkeleton count={5} cols="grid-cols-5" />
            </div>
          </section>

          <section className="mb-10">
            <HomeSectionHeader
              title="Popular Reviews This Week"
              subtitle="Most liked reviews in the past week"
            />
            <ReviewListSkeleton count={5} className="space-y-3" />
          </section>

          <section className="mb-10">
            <HomeSectionHeader
              title="Popular Annotations This Week"
              subtitle="Most liked annotations this week"
            />
            <ReviewListSkeleton count={5} className="space-y-3" />
          </section>

          <section className="mb-10">
            <HomeSectionHeader title="Recommended for You" />
            <TileRailSkeleton
              count={5}
              cols="sm:grid-cols-3 md:grid-cols-5"
              itemWidth="w-[38%]"
            />
          </section>
        </main>
        <Footer variant="light" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBEb]">
      <main className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-[#514b31]">Explore</h1>
        <nav className="flex gap-5 py-5 underline underline-offset-4">
          <Link href="/search">Search</Link>
          <Link href="/tracks">Tracks</Link>
          <Link href="/albums">Albums</Link>
          <Link href="#people">People</Link>
        </nav>
        {/* New on Trackboxd */}
        <NewOnTrackboxd data={newContent} likes={likes} />

        {/* Popular on Trackboxd (items) */}
        <PopularOnTrackboxd data={popularItems} likes={likes} />

        <section className="max-w-2xl my-8">
          <HomeSectionHeader title="Popular writing" />
          {[...popularReviews, ...popularAnnotations]
            .sort((a, b) => b.like_count - a.like_count)
            .map((r) => (
              <Discussion key={r.key} entry={r}/>
            ))}
        </section>
        {/* Recommended for You */}
        <RecommendedForYou
          data={recommended}
          fallbackData={popularItems}
          likes={likes}
        />

        {/* People You May Know */}
        <div id="people">
          <PeopleYouMayKnow data={peopleYouMayKnow} />
        </div>

        {/* Popular Users */}
        <PopularUsersSection data={popularUsers} />
      </main>
      <Footer variant="light" />

      {showJournalsPromo && (
        <JournalsPromoModal onClose={dismissJournalsPromo} />
      )}
    </div>
  );
}
