"use client";
import Link from "next/link";
import { useState, useRef, useEffect, ReactNode } from "react";
import { Clock, Disc3, MessageCircle, Share } from "lucide-react";
import RatingStars from "../RatingStars";
import { VipBadge } from "../VipBadge";
import LikeButton from "../share/LikeButton";
import type { Review, Annotation } from "@/app/tracks/types";

export type PostData = {
  id: string;
  kind: "review" | "annotation";
  created_at: string;
  text: string | null;
  rating?: number | null;
  timestamp?: number | null;
  like_count?: number;
  user: { id?: string; name: string; image_url: string | null };
  track: {
    name: string;
    artist: string;
    cover_url: string | null;
    album?: string;
  };
  href: string;
};
export function fromEntry(entry: Review | Annotation): PostData {
  const t = entry.track_details,
    item = entry.item;
  const annotation = "timestamp" in entry;
  return {
    id: entry.id,
    kind: annotation ? "annotation" : "review",
    created_at: entry.created_at,
    text: entry.text,
    rating: annotation ? null : entry.rating,
    timestamp: annotation ? entry.timestamp : null,
    like_count: entry.like_count,
    user: entry.users,
    href:
      "/" +
      (item?.type === "album" ? "albums" : "songs") +
      "/" +
      (item?.id || entry.item_id || (annotation ? entry.track_id : "")),
    track: {
      name: t?.name || item?.name || "Untitled",
      artist: t?.artists?.map((a) => a.name).join(", ") || item?.artist || "",
      album: t?.album?.name || item?.album,
      cover_url: t?.album?.images?.[0]?.url || item?.cover_url,
    },
  };
}
export const address = (p: Pick<PostData, "kind" | "id">) =>
  "/" + p.kind + "s/" + p.id;
export function DateStamp({ date }: { date: string }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const d = new Date(date),
    minutes = Math.floor((now - d.getTime()) / 60000);
  return (
    <time
      dateTime={date}
      title={d.toUTCString()}
      className="text-xs text-[#6B6547]"
    >
      {!now || minutes >= 1440
        ? d.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          })
        : minutes < 1
          ? "now"
          : minutes < 60
            ? minutes + "m"
            : Math.floor(minutes / 60) + "h"}
    </time>
  );
}
export function Post({
  post: p,
  full = false,
  compact = false,
  actions,
  menu,
  children,
}: {
  post: PostData;
  full?: boolean;
  compact?: boolean;
  actions?: ReactNode;
  menu?: ReactNode;
  children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(full),
    [long, setLong] = useState(false),
    [broken, setBroken] = useState(false),
    [notice, setNotice] = useState("");
  const body = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = body.current;
    if (!el || expanded) return;
    const observer = new ResizeObserver(() =>
      setLong(el.scrollHeight > el.clientHeight + 1),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, p.text]);
  const url = address(p),
    sec = Math.floor(p.timestamp ?? 0);
  async function share() {
    try {
      const href = location.origin + url;
      if (navigator.share) await navigator.share({ url: href });
      else {
        await navigator.clipboard.writeText(href);
        setNotice("Link copied");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setNotice("Couldn’t share. Open the post to copy its link.");
    }
  }
  return (
    <article className="min-w-0 py-4 text-[#514b31] [overflow-wrap:anywhere]">
      <header className="flex items-center gap-2 mb-3">
        <Link
          className="flex gap-2 items-center min-w-0 text-sm font-bold hover:underline"
          href={"/profile/" + encodeURIComponent(p.user.name)}
        >
          <img
            className="size-8 rounded-full object-cover"
            alt=""
            src={p.user.image_url || "/default-avatar.jpg"}
          />
          <span className="truncate">{p.user.name}</span>
          <VipBadge username={p.user.name} />
        </Link>
        <Link href={url} className="ml-auto shrink-0 hover:underline">
          <DateStamp date={p.created_at} />
        </Link>
        {menu}
      </header>
      <div className="flex gap-3 items-center">
        <Link
          href={p.href}
          aria-label={p.track.name}
          className={
            (compact ? "size-14" : "size-[68px]") +
            " grid place-items-center bg-[#5C5537]/10 rounded-md overflow-hidden shrink-0"
          }
        >
          {p.track.cover_url && !broken ? (
            <img
              src={p.track.cover_url}
              alt=""
              onError={() => setBroken(true)}
              className="size-full object-cover"
            />
          ) : (
            <Disc3 aria-hidden />
          )}
        </Link>
        <div className="min-w-0">
          <Link
            className="block font-bold leading-snug hover:underline"
            href={p.href}
          >
            {p.track.name}
          </Link>
          <p className="text-sm text-[#6B6547]">
            {p.track.artist}
            {p.track.album && p.track.album !== p.track.name
              ? " · " + p.track.album
              : ""}
          </p>
          <div className="mt-1">
            {p.kind === "review" ? (
              p.rating != null && <RatingStars rating={p.rating} />
            ) : (
              <Link
                href={url}
                className="inline-flex gap-1 items-center text-sm tabular-nums"
              >
                <Clock size={14} />
                {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
              </Link>
            )}
          </div>
        </div>
      </div>
      {p.text && (
        <>
          <p
            ref={body}
            className={
              "mt-3 whitespace-pre-wrap leading-relaxed " +
              (compact ? "text-sm " : "") +
              (expanded ? "" : "line-clamp-6")
            }
          >
            <Link href={url}>{p.text}</Link>
          </p>
          {long && !expanded && (
            <button
              className="font-bold text-sm min-h-11"
              onClick={() => setExpanded(true)}
            >
              Read more
            </button>
          )}
        </>
      )}
      <div className="mt-1 flex items-center text-[#6B6547] text-sm gap-4 [&>button]:min-w-11 [&>button]:min-h-11 [&>button]:inline-flex [&>button]:items-center [&>button]:justify-center [&>button]:gap-1">
        {actions ?? (
          <>
            <LikeButton
              type={p.kind}
              id={p.id}
              initialLikeCount={p.like_count || 0}
              variant="light"
            />
            <Link
              href={url}
              aria-label="Conversation"
              className="size-11 grid place-items-center"
            >
              <MessageCircle size={17} />
            </Link>
          </>
        )}
        <button className="ml-auto" aria-label="Share" onClick={share}>
          <Share size={17} />
        </button>
      </div>
      {notice && (
        <p role="status" className="text-xs">
          {notice}
        </p>
      )}
      {children}
    </article>
  );
}
