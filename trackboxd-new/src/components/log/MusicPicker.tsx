"use client";
import { useState, useEffect } from "react";
export type Music = {
  id: string;
  name: string;
  artist: string;
  album: string;
  coverArt: string;
  type: "track" | "album" | "artist";
  release_date: string;
};
type Hit = {
  id: string;
  name: string;
  artists?: { name: string }[];
  album?: Hit;
  images?: { url: string }[];
  release_date?: string;
};
export function MusicPicker({
  select,
  kind,
  initial = [],
}: {
  select: (item: Music) => void;
  kind?: Music["type"];
  initial?: Music[];
}) {
  const [term, set] = useState(""),
    [hits, show] = useState<Music[]>([]),
    [status, tell] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    if (!term.trim()) {
      show([]);
      tell("");
      return;
    }
    show([]);
    tell("Searching…");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          "/api/search/spotify?q=" +
            encodeURIComponent(term.trim()) +
            (kind === "artist" ? "&artists=1" : ""),
          { signal: abort.signal },
        );
        if (!res.ok) throw Error();
        const data = await res.json();
        const items = (kind ? [kind] : (["track", "album"] as const)).flatMap(
          (type) =>
            ((data[type + "s"] || []) as Hit[])
              .filter(Boolean)
              .map((h) => ({
                id: h.id,
                name: h.name,
                type,
                artist: h.artists?.map((a) => a.name).join(", ") || "",
                coverArt: (h.album || h).images?.[0]?.url || "",
                album: h.album?.name || "",
                release_date: h.release_date || "",
              })),
        );
        if (!abort.signal.aborted) {
          show(items);
          tell(items.length ? "" : "No matches. Try another search.");
        }
      } catch {
        if (!abort.signal.aborted) tell("Search is unavailable. Try again.");
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term, kind]);
  return (
    <div>
      <input
        type="search"
        autoFocus
        placeholder={
          kind ? "Search for " + kind + "s" : "Search tracks and albums"
        }
        aria-label="Search music"
        value={term}
        onChange={(e) => set(e.target.value)}
        className="w-full rounded-md bg-white/60 px-3 py-3 mb-3"
      />
      <p role="status" className="text-sm">
        {status || (!term && initial.length ? "Recently viewed" : "")}
      </p>
      <div className="max-h-[48dvh] overflow-auto">
        {(term.trim() ? hits : initial).map((h) => (
          <button
            type="button"
            key={h.type + h.id}
            className="flex items-center gap-3 py-2 w-full text-left"
            onClick={() => select(h)}
          >
            {h.coverArt && (
              <img className="size-11 rounded" src={h.coverArt} alt="" />
            )}
            <span className="truncate">
              {h.name}
              <small className="block truncate">
                {h.artist} · {h.type}
              </small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
