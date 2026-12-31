"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Music, MusicPicker } from "./MusicPicker";
import ReviewForm from "./forms/ReviewForm";
import AnnotationForm from "./forms/AnnotationForm";
import { useAuth } from "@/contexts/AuthContext";
export default function LogFormTabs({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const [music, set] = useState<Music>(),
    [annotate, select] = useState(false),
    [recent, load] = useState<Music[]>([]);
  useEffect(() => {
    load(JSON.parse(localStorage.getItem("music/" + user?.id) || "[]"));
  }, [user]);
  if (!music)
    return (
      <>
        <MusicPicker select={set} initial={recent} />
        <Link
          onClick={onClose}
          className="inline-block mt-6 py-3 underline underline-offset-4"
          href="/journals/new"
        >
          Start a journal
        </Link>
      </>
    );
  return (
    <>
      <button
        className="text-sm mb-4"
        onClick={() => {
          set(undefined);
          select(false);
        }}
      >
        ← Change music
      </button>
      <div className="flex gap-6 mb-4">
        <button
          className="aria-pressed:font-bold min-h-11"
          aria-pressed={!annotate}
          onClick={() => select(false)}
        >
          Rate or review
        </button>
        {music.type === "track" && (
          <button
            className="aria-pressed:font-bold min-h-11"
            aria-pressed={annotate}
            onClick={() => select(true)}
          >
            Annotate a moment
          </button>
        )}
      </div>
      {annotate ? (
        <AnnotationForm initialTrack={music} onClose={onClose} />
      ) : (
        <ReviewForm
          initialTrack={music.type === "track" ? music : undefined}
          initialAlbum={music.type === "album" ? music : undefined}
          onClose={onClose}
        />
      )}
    </>
  );
}
