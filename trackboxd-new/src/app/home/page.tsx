"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import FirstReviewPrompt from "@/components/home/FirstReviewPrompt";
import { Feed } from "@/components/social/Feed";

function Sidebar() {
  type Suggestion = {
    id: string;
    type: string;
    name: string;
    cover_url?: string;
    image_url?: string;
    artist?: string;
  };
  const [music, setMusic] = useState<Suggestion[]>([]),
    [people, setPeople] = useState<Suggestion[]>([]);
  useEffect(() => {
    if (!matchMedia("(min-width: 1024px)").matches) return;
    const get = (path: string, set: (v: Suggestion[]) => void) =>
      fetch("/api/" + path)
        .then((r) => r.json())
        .then((rows) => {
          if (Array.isArray(rows)) set(rows.slice(0, 5));
        })
        .catch(() => {});
    get("home/popular-on-trackboxd", setMusic);
    get("users/people-you-may-know", setPeople);
  }, []);
  return (
    <aside className="hidden lg:block pt-5 text-sm">
      {music.length > 0 && (
        <h2 className="font-bold text-base mb-4">Popular this week</h2>
      )}
      {music.map((item) => (
        <Link
          key={item.id}
          href={
            "/" +
            (item.type === "album"
              ? "albums"
              : item.type === "playlist"
                ? "playlists"
                : "songs") +
            "/" +
            item.id
          }
          className="flex items-center gap-3 mb-3"
        >
          {item.cover_url && (
            <img alt="" src={item.cover_url} className="size-11 rounded" />
          )}
          <span className="truncate">
            {item.name}
            <small className="block truncate">{item.artist}</small>
          </span>
        </Link>
      ))}
      {people.length > 0 && (
        <h2 className="mt-9 mb-4 font-bold text-base">People to follow</h2>
      )}
      {people.map((u) => (
        <Link
          key={u.id}
          href={"/profile/" + encodeURIComponent(u.name)}
          className="flex items-center gap-3 min-h-11"
        >
          <img
            alt=""
            src={u.image_url || "/default-avatar.jpg"}
            className="size-8 rounded-full"
          />
          {u.name}
        </Link>
      ))}
      <Link href="/explore" className="block underline underline-offset-4 mt-6">
        Explore music
      </Link>
    </aside>
  );
}
export default function Home() {
  const { user } = useAuth(),
    [tab, set] = useState<"latest" | "friends">();
  const key = "home-tab/" + user?.id;
  useEffect(() => {
    if (!user) return;
    const friends = new URLSearchParams(location.search).has("friends");
    if (friends) {
      localStorage.setItem(key, "friends");
      history.replaceState(history.state, "", "/home");
    }
    set(localStorage.getItem(key) === "friends" ? "friends" : "latest");
  }, [key, user]);
  function choose(next: "latest" | "friends") {
    localStorage.setItem(key, next);
    set(next);
  }
  return (
    <main className="max-w-[640px] lg:max-w-[1024px] mx-auto px-5 pb-20 pt-4 lg:grid lg:grid-cols-[minmax(0,640px)_260px] lg:gap-16 text-[#514b31]">
      <section className="min-w-0">
        <nav
          className="flex gap-7 border-b border-[#5C5537]/15 mb-2"
          aria-label="Feed"
        >
          {(["latest", "friends"] as const).map((t) => (
            <button
              className={
                "capitalize text-lg min-h-12 border-b-2 " +
                (tab === t ? "font-bold border-current" : "border-transparent")
              }
              key={t}
              aria-pressed={tab === t}
              onClick={() => choose(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        {user && <FirstReviewPrompt userId={user.id} />}
        {tab && user && (
          <Feed key={key + tab} tab={tab} latest={() => choose("latest")} />
        )}
      </section>
      <Sidebar />
    </main>
  );
}
