"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ReviewListSkeleton } from "../ui/skeleton";
import { social } from "./client";
import Discussion, { Entry } from "./Discussion";
import RatingStars from "../RatingStars";
import { address, Post } from "./Post";

type Page = { snapshot: string; items: Entry[] };
type Tab = "latest" | "friends" | "posts" | "replies" | "ratings";
export function groups(posts: Entry[]) {
  const list: Entry[][] = [];
  for (const p of posts) {
    const last = list.at(-1),
      prev = last?.at(-1);
    if (
      last &&
      prev &&
      p.journal &&
      p.journal.id === prev.journal?.id &&
      p.user.id === prev.user.id &&
      !p.by &&
      !prev.by &&
      !p.reply &&
      !prev.reply &&
      Date.parse(prev.at) - Date.parse(p.at) <= 3600000
    )
      last.push(p);
    else list.push([p]);
  }
  return list;
}
function Journal({ items }: { items: Entry[] }) {
  const [open, set] = useState(false);
  const first = items[0],
    j = first.journal!;
  return (
    <section className="py-5">
      <p className="text-sm">
        {first.user.name} reviewed {items.length} tracks in
      </p>
      <Link
        className="flex gap-3 items-center my-3 font-bold"
        href={"/journals/" + j.id}
      >
        {j.cover && <img className="size-12 rounded" src={j.cover} alt="" />}
        {j.title}
      </Link>
      {(open ? items : items.slice(0, 3)).map((p) => (
        <Link
          href={address(p)}
          key={p.key}
          className="flex gap-3 items-center min-h-11 justify-between"
        >
          <span className="truncate">{p.track.name}</span>
          <RatingStars rating={p.rating!} />
        </Link>
      ))}
      {items.length > 3 && (
        <button
          className="min-h-11 text-sm underline"
          onClick={() => set(!open)}
        >
          {open ? "Show fewer" : "View all " + items.length + " reviews"}
        </button>
      )}
    </section>
  );
}
// Only the first mount after a browser reload should discard its snapshot.
let initialMount = true;
export function Feed({
  tab,
  profile,
  latest,
}: {
  tab: Tab;
  profile?: string;
  latest?: () => void;
}) {
  const { user } = useAuth();
  const key = ["position", user?.id, profile, tab].join("/");
  const [list, set] = useState<Entry[]>([]),
    [loading, wait] = useState(true),
    [error, fail] = useState(false),
    [more, next] = useState(false),
    [fresh, signal] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null),
    snapshot = useRef(""),
    running = useRef(false),
    alive = useRef(true),
    loaded = useRef(0);
  const pendingScroll = useRef<number | null>(null);
  // Restore only after the requested page is in the DOM.
  useEffect(() => {
    if (loading || pendingScroll.current === null) return;
    const y = pendingScroll.current;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, y);
      pendingScroll.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, list]);
  const current = useRef<Entry[]>([]);
  current.current = list;
  const fetchPage = useCallback(
    (params = {}) => social<Page>("feed", { tab, profile, ...params }),
    [tab, profile],
  );
  const read = useCallback(
    async (append = false, restore = false) => {
      if (running.current) return;
      running.current = true;
      wait(true);
      fail(false);
      try {
        const saved = restore
          ? JSON.parse(sessionStorage.getItem(key) || "null")
          : null;
        let rows = append ? [...current.current] : [],
          page: Page;
        if (saved?.snapshot) snapshot.current = saved.snapshot;
        do {
          const last = rows.at(-1);
          page = await fetchPage({
            ...((append || saved || last) && snapshot.current
              ? { snapshot: snapshot.current }
              : {}),
            ...(last ? { after: last.at, token: last.token } : {}),
          });
          if (!alive.current) return;
          snapshot.current = page.snapshot;
          rows = rows.concat(page.items);
        } while (
          page.items.length === 20 &&
          saved &&
          rows.length < saved.count
        );
        loaded.current = rows.length;
        set(rows);
        next(page.items.length === 20);
        if (!append) {
          if (!saved) sessionStorage.removeItem(key);
          signal(false);
          if (saved) pendingScroll.current = saved.y;
          else if (!restore) window.scrollTo(0, 0);
        }
      } catch {
        if (alive.current) fail(true);
      } finally {
        running.current = false;
        if (alive.current) wait(false);
      }
    },
    [fetchPage, key],
  );
  useEffect(() => {
    alive.current = true;
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const reload = initialMount && navigation?.type === "reload";
    initialMount = false;
    read(false, !reload);
    const save = () => {
      if (loaded.current && pendingScroll.current === null)
        sessionStorage.setItem(
          key,
          JSON.stringify({
            y: window.scrollY,
            count: loaded.current,
            snapshot: snapshot.current,
          }),
        );
    };
    window.addEventListener("click", save, true);
    window.addEventListener("pagehide", save);
    return () => {
      alive.current = false;
      window.removeEventListener("click", save, true);
      window.removeEventListener("pagehide", save);
    };
  }, [key, read]);
  useEffect(() => {
    if (loading || error) return;
    async function check() {
      if (document.hidden || running.current) return;
      try {
        const page = await fetchPage();
        if (!alive.current) return;
        const visible =
          list.length <= 20
            ? await fetchPage({ snapshot: snapshot.current })
            : null;
        if (!alive.current) return;
        // Revalidate the top page independently of the new-post signal.
        if (
          visible &&
          visible.items.map((p) => p.token).join() !==
            list.map((p) => p.token).join()
        )
          set(visible.items);
        if (
          page.items[0]?.token !== list[0]?.token ||
          page.items[0]?.at !== list[0]?.at
        )
          signal(true);
      } catch {
        /* Keep reading existing rows on a failed background check. */
      }
    }
    if (sessionStorage.getItem(key) && list.length <= 20) check();
    const timer = setInterval(check, 90000);
    window.addEventListener("focus", check);
    window.addEventListener("trackboxd:published", check);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && more) read(true);
      },
      { rootMargin: "250px" },
    );
    if (sentinel.current) observer.observe(sentinel.current);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("trackboxd:published", check);
      observer.disconnect();
    };
  }, [list, more, error, loading, fetchPage, read, key]);
  function update(p: Entry) {
    set((old) =>
      old.flatMap((row) => {
        if (row.key !== p.key) return [row];
        if (
          row.by === user?.name &&
          !p.reposted &&
          profile === user?.id &&
          p.user.id !== user?.id
        )
          return [];
        return [
          {
            ...row,
            ...p,
            by: row.by === user?.name && !p.reposted ? undefined : row.by,
          },
        ];
      }),
    );
  }
  return (
    <div className="min-w-0 text-[#514b31]">
      {fresh && (
        <button
          className="sticky top-20 z-10 mx-auto block bg-[#fffbea] shadow-sm px-5 py-3 rounded-full text-sm"
          onClick={() => read()}
        >
          ↑ New posts
        </button>
      )}
      <div className="divide-y divide-[#5C5537]/15">
        {groups(list).map((items) => {
          const p = items[0];
          if (items.length > 1) return <Journal key={p.token} items={items} />;
          if (p.reply)
            return (
              <Link
                className="block py-5 break-words"
                href={address(p) + "#comment-" + p.reply.id}
                key={p.token}
              >
                <span className="text-sm">
                  Replying to {p.user.name} on {p.track.name}
                </span>
                <p className="mt-2">{p.reply.body}</p>
              </Link>
            );
          return tab === "ratings" ? (
            <Post compact key={p.token} post={p} />
          ) : (
            <Discussion key={p.token} entry={p} onChange={update} />
          );
        })}
      </div>
      {loading && <ReviewListSkeleton count={3} />}
      {!loading && !error && !list.length && (
        <div className="py-12 text-center">
          {tab === "friends" ? (
            <>
              <p>No posts from people you follow yet.</p>
              <Link className="underline mr-4" href="/explore#people">
                Find people
              </Link>
              <button className="underline min-h-11" onClick={latest}>
                See Latest
              </button>
            </>
          ) : (
            <p>No {tab === "latest" ? "posts" : tab} yet.</p>
          )}
        </div>
      )}
      {error && (
        <p role="alert">
          Couldn’t load posts.{" "}
          <button
            className="underline min-h-11"
            onClick={() => read(!!list.length)}
          >
            Retry
          </button>
        </p>
      )}
      <div ref={sentinel} />
      {more && !loading && !error && (
        <button className="min-h-11" onClick={() => read(true)}>
          Load more
        </button>
      )}
      {!more && !loading && !error && list.length > 0 && (
        <p className="text-center text-sm py-8">You’re all caught up.</p>
      )}
    </div>
  );
}
