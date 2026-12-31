"use client";
import { ReactNode, useState } from "react";
import { Feed } from "../social/Feed";
import Link from "next/link";
export default function ProfileTabs({
  id,
  username,
  journals,
  likes,
}: {
  id: string;
  username: string;
  journals: ReactNode;
  likes: ReactNode;
}) {
  const [tab, choose] = useState<
    "posts" | "replies" | "journals" | "likes" | "ratings"
  >("posts");
  return (
    <section className="max-w-2xl mb-12 text-[#514b31]">
      <div className="flex justify-between sm:justify-start sm:gap-7 border-b border-[#5C5537]/20">
        {(["posts", "replies", "journals", "likes"] as const).map((t) => (
          <button
            className="capitalize border-b-2 border-transparent aria-pressed:border-current aria-pressed:font-bold min-h-12"
            key={t}
            aria-pressed={t === tab}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="flex gap-4 flex-wrap text-xs items-center py-2">
        <button
          className="min-h-11 underline aria-pressed:font-bold"
          aria-pressed={tab === "ratings"}
          onClick={() => choose("ratings")}
        >
          Ratings history
        </button>
        <Link href={"/profile/" + encodeURIComponent(username) + "/reviews"}>
          All reviews
        </Link>
        <Link
          href={"/profile/" + encodeURIComponent(username) + "/annotations"}
        >
          All annotations
        </Link>
      </div>
      {tab === "journals" ? (
        journals
      ) : tab === "likes" ? (
        likes
      ) : (
        <Feed key={tab} tab={tab} profile={id} />
      )}
    </section>
  );
}
