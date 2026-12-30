"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Music, MusicPicker } from "../log/MusicPicker";
import { social } from "../social/client";
type Kind = Music["type"];
type Picks = Partial<Record<Kind, Music[]>>;
const types: Kind[] = ["track", "artist", "album"];
export default function Favourites({
  profile,
  own,
}: {
  profile: string;
  own: boolean;
}) {
  const [data, set] = useState<Picks>(),
    [kind, choose] = useState<Kind>("track"),
    [editing, edit] = useState(false),
    [error, tell] = useState(""),
    [saving, wait] = useState(false);
  useEffect(() => {
    social<Picks>("favourites", { profile })
      .then((d) => {
        set(d);
        if (!own) choose(types.find((k) => d[k]?.length) || "track");
      })
      .catch(() => tell("Couldn’t load favourites."));
  }, [profile, own]);
  const items = data?.[kind] || [];
  async function save(items: Music[]) {
    if (saving) return;
    tell("");
    wait(true);
    try {
      set(await social<Picks>("favourites", { profile, kind, items }));
    } catch {
      tell("Couldn’t save. Check for duplicates and retry.");
    } finally {
      wait(false);
    }
  }
  if (!data) return <p role="status">{error}</p>;
  if (!own && !types.some((k) => data[k]?.length)) return null;
  return (
    <section className="my-7 max-w-xl text-[#514b31]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Favourites</h2>
        {own && (
          <button
            className="min-h-11 underline underline-offset-4 text-sm"
            onClick={() => edit(!editing)}
          >
            {editing ? "Done" : "Edit favourites"}
          </button>
        )}
      </div>
      <div className="flex gap-5 mb-3">
        {types
          .filter((k) => own || data[k]?.length)
          .map((k) => (
            <button
              disabled={saving}
              className="capitalize min-h-11 border-b-2 border-transparent aria-pressed:border-current aria-pressed:font-bold"
              aria-pressed={kind === k}
              key={k}
              onClick={() => {
                choose(k);
                tell("");
              }}
            >
              {k}s
            </button>
          ))}
      </div>
      <div className="grid grid-cols-4 gap-3">
        {items.map((item, i) => (
          <div key={item.id} className="min-w-0">
            <Link
              href={
                kind === "artist"
                  ? "https://open.spotify.com/artist/" + item.id
                  : "/" +
                    (kind === "track" ? "songs" : "albums") +
                    "/" +
                    item.id
              }
            >
              <div
                className={
                  "aspect-square overflow-hidden bg-[#5C5537]/10 " +
                  (kind === "artist" ? "rounded-full" : "rounded-md")
                }
              >
                {item.coverArt && (
                  <img
                    className="object-cover size-full"
                    src={item.coverArt}
                    alt=""
                  />
                )}
              </div>
              <span className="block text-sm truncate mt-2">{item.name}</span>
            </Link>
            {editing && (
              <div className="flex flex-wrap text-sm">
                <button
                  className="size-11"
                  aria-label={"Move " + item.name + " left"}
                  disabled={saving || !i}
                  onClick={() => {
                    const next = items.slice();
                    next.splice(i - 1, 0, ...next.splice(i, 1));
                    save(next);
                  }}
                >
                  ←
                </button>
                <button
                  className="size-11"
                  disabled={saving}
                  aria-label={"Remove " + item.name}
                  onClick={() => save(items.filter((x) => x.id !== item.id))}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {editing && items.length < 4 && (
        <MusicPicker
          key={kind + items.length}
          kind={kind}
          select={(item) => save([...items, item])}
        />
      )}
      {own && !editing && !items.length && (
        <button className="min-h-11" onClick={() => edit(true)}>
          Choose up to four favourite {kind}s
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function BlockedAccounts() {
  const [rows, set] = useState<{ id: string; name: string }[]>([]),
    [error, tell] = useState("");
  useEffect(() => {
    social<typeof rows>("blockedList")
      .then(set)
      .catch(() => tell("Couldn’t load blocked accounts"));
  }, []);
  return (
    <details className="my-4">
      <summary className="cursor-pointer">Blocked accounts</summary>
      {error || (!rows.length && "No blocked accounts.")}
      {rows.map((r) => (
        <p key={r.id}>
          {r.name}{" "}
          <button
            className="min-h-11 underline"
            onClick={async () => {
              try {
                await social("block", { enabled: false, other: r.id });
                set(rows.filter((x) => x.id !== r.id));
              } catch {
                tell("Couldn’t unblock account");
              }
            }}
          >
            Unblock
          </button>
        </p>
      ))}
    </details>
  );
}
